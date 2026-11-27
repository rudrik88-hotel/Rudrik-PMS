const { Client } = require('pg');
const https = require('https');

const connectionString = 'postgresql://postgres.tfnusdxtwqzrzblujaju:Koushik%400109@aws-0-ap-south-1.pooler.supabase.com:6543/postgres';
const serviceKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRmbnVzZHh0d3F6cnpibHVqYWp1Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5MDMxOTcyOSwiZXhwIjoyMTA1ODk1NzI5fQ.LNlM959Ngzs3ygKhmHcAXylftYQYxDHBiD9C77MsxzQ';

async function run() {
  const client = new Client({ connectionString });
  await client.connect();

  const emails = ['koushikghosh6099@gmail.com', 'koushikghosh6088@gmail.com', 'admin@stayhub.com'];
  const password = 'StayHub@2026';

  const rolesRes = await client.query("SELECT id FROM roles WHERE code = 'HOTEL_OWNER';");
  const roleId = rolesRes.rows[0].id;
  const props = await client.query("SELECT id FROM properties WHERE status = 'active';");

  for (const email of emails) {
    const existing = await client.query('SELECT id FROM auth.users WHERE email = $1;', [email]);
    let userId;

    if (existing.rows.length > 0) {
      userId = existing.rows[0].id;
      await client.query(`
        UPDATE auth.users
        SET encrypted_password = crypt($1, gen_salt('bf')),
            email_confirmed_at = now(),
            raw_app_meta_data = '{"provider":"email","providers":["email"]}',
            raw_user_meta_data = '{"full_name":"Hotel Owner"}'
        WHERE id = $2;
      `, [password, userId]);
      console.log(`Updated password for ${email}`);
    } else {
      const ins = await client.query(`
        INSERT INTO auth.users (
          instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
          raw_app_meta_data, raw_user_meta_data, created_at, updated_at
        )
        VALUES (
          '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
          $1, crypt($2, gen_salt('bf')), now(),
          '{"provider":"email","providers":["email"]}', '{"full_name":"Hotel Owner"}', now(), now()
        )
        RETURNING id;
      `, [email, password]);
      userId = ins.rows[0].id;
      console.log(`Created new auth user for ${email}`);
    }

    // Profile
    await client.query(`
      INSERT INTO profiles (auth_user_id, full_name, email, status)
      VALUES ($1, 'Hotel Owner', $2, 'active')
      ON CONFLICT (auth_user_id) DO UPDATE SET full_name = 'Hotel Owner';
    `, [userId, email]);

    // Memberships
    for (const p of props.rows) {
      await client.query(`
        INSERT INTO property_memberships (property_id, user_id, role_id, status)
        VALUES ($1, $2, $3, 'active')
        ON CONFLICT (property_id, user_id, role_id) DO NOTHING;
      `, [p.id, userId, roleId]);
    }
  }

  await client.end();
  console.log('\nAll users synchronized in DB! Now testing live login with Supabase GoTrue API...');

  // Test live auth for koushikghosh6099@gmail.com
  for (const email of ['koushikghosh6099@gmail.com', 'admin@stayhub.com']) {
    await testLogin(email, password);
  }
}

function testLogin(email, password) {
  return new Promise((resolve) => {
    const body = JSON.stringify({ email, password });
    const req = https.request({
      hostname: 'tfnusdxtwqzrzblujaju.supabase.co',
      path: '/auth/v1/token?grant_type=password',
      method: 'POST',
      headers: {
        'apikey': serviceKey,
        'Authorization': 'Bearer ' + serviceKey,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body)
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        console.log(`[TEST AUTH] ${email} -> HTTP ${res.statusCode}`);
        if (res.statusCode === 200) {
          console.log(`  ✓ SUCCESS: ${email} can log in!`);
        } else {
          console.error(`  ✗ FAILED: ${data}`);
        }
        resolve();
      });
    });
    req.write(body);
    req.end();
  });
}

run().catch(console.error);
