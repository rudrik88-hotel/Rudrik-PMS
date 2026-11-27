const { createClient } = require('@supabase/supabase-js');
const { Client } = require('pg');

const supabaseUrl = 'https://tfnusdxtwqzrzblujaju.supabase.co';
const serviceRoleKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRmbnVzZHh0d3F6cnpibHVqYWp1Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5MDMxOTcyOSwiZXhwIjoyMTA1ODk1NzI5fQ.LNlM959Ngzs3ygKhmHcAXylftYQYxDHBiD9C77MsxzQ';
const connectionString = 'postgresql://postgres.tfnusdxtwqzrzblujaju:Koushik%400109@aws-0-ap-south-1.pooler.supabase.com:6543/postgres';

const adminSupabase = createClient(supabaseUrl, serviceRoleKey);
const pgClient = new Client({ connectionString });

async function setup() {
  await pgClient.connect();
  const email = 'admin@stayhub.com';
  const password = 'Password@123';

  const { data: uList } = await adminSupabase.auth.admin.listUsers();
  let user = uList?.users?.find(u => u.email === email);
  if (!user) {
    const { data: created, error } = await adminSupabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: 'Hotel Chain Administrator' }
    });
    if (error) console.error('Error creating user:', error);
    user = created?.user;
  } else {
    await adminSupabase.auth.admin.updateUserById(user.id, { password, email_confirm: true });
  }

  if (user) {
    await pgClient.query(`
      INSERT INTO profiles (auth_user_id, full_name, email, status)
      VALUES ($1, 'Hotel Chain Administrator', $2, 'active')
      ON CONFLICT (auth_user_id) DO UPDATE SET full_name = 'Hotel Chain Administrator';
    `, [user.id, email]);

    const rolesRes = await pgClient.query("SELECT id FROM roles WHERE code = 'HOTEL_OWNER';");
    const roleId = rolesRes.rows[0].id;
    const props = await pgClient.query("SELECT id FROM properties WHERE status = 'active' LIMIT 5;");
    for (const p of props.rows) {
      await pgClient.query(`
        INSERT INTO property_memberships (property_id, user_id, role_id, status)
        VALUES ($1, $2, $3, 'active')
        ON CONFLICT (property_id, user_id, role_id) DO NOTHING;
      `, [p.id, user.id, roleId]);
    }
    console.log('SUCCESS: admin@stayhub.com is configured with password Password@123');
  }
  await pgClient.end();
}

setup().catch(console.error);
