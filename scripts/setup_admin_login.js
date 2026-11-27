const { Client } = require('pg');

const client = new Client({
  connectionString: 'postgresql://postgres.tfnusdxtwqzrzblujaju:Koushik%400109@aws-0-ap-south-1.pooler.supabase.com:6543/postgres'
});

async function run() {
  await client.connect();
  const email = 'admin@stayhub.com';

  const existing = await client.query('SELECT id FROM auth.users WHERE email = $1;', [email]);
  let userId;
  if (existing.rows.length > 0) {
    userId = existing.rows[0].id;
    await client.query(`
      UPDATE auth.users 
      SET encrypted_password = crypt('Password@123', gen_salt('bf')),
          email_confirmed_at = now(),
          raw_app_meta_data = '{"provider":"email","providers":["email"]}',
          raw_user_meta_data = '{"full_name":"Hotel Owner"}'
      WHERE id = $1;
    `, [userId]);
  } else {
    const res = await client.query(`
      INSERT INTO auth.users (
        instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at
      )
      VALUES (
        '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
        $1, crypt('Password@123', gen_salt('bf')), now(),
        '{"provider":"email","providers":["email"]}', '{"full_name":"Hotel Owner"}', now(), now()
      )
      RETURNING id;
    `, [email]);
    userId = res.rows[0].id;
  }

  await client.query(`
    INSERT INTO profiles (auth_user_id, full_name, email, status)
    VALUES ($1, 'Hotel Owner', $2, 'active')
    ON CONFLICT (auth_user_id) DO UPDATE SET full_name = 'Hotel Owner';
  `, [userId, email]);

  const roleRes = await client.query("SELECT id FROM roles WHERE code = 'HOTEL_OWNER';");
  const roleId = roleRes.rows[0].id;

  const props = await client.query("SELECT id FROM properties WHERE status = 'active';");
  for (const p of props.rows) {
    await client.query(`
      INSERT INTO property_memberships (property_id, user_id, role_id, status)
      VALUES ($1, $2, $3, 'active')
      ON CONFLICT (property_id, user_id, role_id) DO NOTHING;
    `, [p.id, userId, roleId]);
  }

  console.log('SUCCESS: admin@stayhub.com / Password@123 is active and has HOTEL_OWNER role on all properties!');
  await client.end();
}

run().catch(console.error);
