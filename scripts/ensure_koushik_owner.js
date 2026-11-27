const { Client } = require('pg');

const client = new Client({
  connectionString: 'postgresql://postgres.tfnusdxtwqzrzblujaju:Koushik%400109@aws-0-ap-south-1.pooler.supabase.com:6543/postgres'
});

async function run() {
  await client.connect();
  const email = 'koushikghosh6088@gmail.com';

  const userRes = await client.query('SELECT id FROM auth.users WHERE email = $1;', [email]);
  if (userRes.rows.length === 0) {
    console.log('User not found');
    await client.end();
    return;
  }
  const userId = userRes.rows[0].id;

  // Ensure profile
  await client.query(`
    INSERT INTO profiles (auth_user_id, full_name, email, status)
    VALUES ($1, 'Koushik Ghosh (Owner)', $2, 'active')
    ON CONFLICT (auth_user_id) DO UPDATE SET full_name = 'Koushik Ghosh (Owner)';
  `, [userId, email]);

  // Ensure HOTEL_OWNER role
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

  console.log('SUCCESS: koushikghosh6088@gmail.com has HOTEL_OWNER permissions on all properties!');
  await client.end();
}

run().catch(console.error);
