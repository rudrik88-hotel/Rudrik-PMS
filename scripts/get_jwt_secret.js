const { Client } = require('pg');

const client = new Client({
  connectionString: 'postgresql://postgres.tfnusdxtwqzrzblujaju:Koushik%400109@aws-0-ap-south-1.pooler.supabase.com:6543/postgres'
});

async function run() {
  await client.connect();
  const res = await client.query("SELECT current_setting('app.settings.jwt_secret', true) as secret;");
  console.log('JWT Secret:', res.rows[0]);

  // Also check vault if any
  try {
    const vault = await client.query("SELECT * FROM vault.decrypted_secrets;");
    console.log('Vault secrets:', vault.rows);
  } catch (_) {}

  await client.end();
}

run().catch(console.error);
