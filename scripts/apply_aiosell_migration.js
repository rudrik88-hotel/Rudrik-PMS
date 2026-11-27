/**
 * APPLY AIOSELL CHANNEL MANAGER MIGRATION & SEED TEST CONFIG
 */

const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://postgres.tfnusdxtwqzrzblujaju:Koushik%400109@aws-0-ap-south-1.pooler.supabase.com:6543/postgres';

async function run() {
  const client = new Client({ connectionString });
  await client.connect();
  console.log('Connected to PostgreSQL database.');

  const migrationFile = '20261001000001_create_aiosell_channel_manager.sql';
  const migrationsDir = path.join(__dirname, '..', 'supabase', 'migrations');
  console.log(`[APPLYING] Migration: ${migrationFile}...`);
  const sql = fs.readFileSync(path.join(migrationsDir, migrationFile), 'utf8');

  await client.query('BEGIN');
  try {
    await client.query(sql);
    console.log(`[SUCCESS] Migration applied: ${migrationFile}`);

    // Seed default configuration for sandbox-pms linked to first active property
    const propRes = await client.query(`
      SELECT id, name, property_code 
      FROM properties 
      WHERE status = 'active' 
      ORDER BY created_at ASC 
      LIMIT 1;
    `);

    if (propRes.rows.length > 0) {
      const propId = propRes.rows[0].id;
      const propName = propRes.rows[0].name;
      console.log(`Seeding Aiosell config for property: ${propName} (${propId})`);

      await client.query(`
        INSERT INTO aiosell_property_configs (
          property_id, hotel_code, partner_id, api_username, api_password, is_active, auto_assign_room
        )
        VALUES ('${propId}', 'sandbox-pms', 'sample-pms', 'aiosell', 'AIOsell@123', true, true)
        ON CONFLICT (property_id) DO UPDATE 
        SET hotel_code = EXCLUDED.hotel_code, is_active = true;
      `);

      // Seed room mappings for 'executive' and 'suite'
      const roomTypesRes = await client.query(`
        SELECT id, name 
        FROM room_types 
        WHERE property_id = '${propId}' 
        LIMIT 2;
      `);

      if (roomTypesRes.rows.length >= 2) {
        const rt1 = roomTypesRes.rows[0];
        const rt2 = roomTypesRes.rows[1];

        await client.query(`
          INSERT INTO aiosell_room_mappings (
            property_id, aiosell_room_code, aiosell_room_name, room_type_id, aiosell_rateplan_code, is_active
          )
          VALUES 
            ('${propId}', 'executive', 'EXECUTIVE', '${rt1.id}', 'executive-s-ep', true),
            ('${propId}', 'suite', 'SUITE', '${rt2.id}', 'suite-s-cp', true)
          ON CONFLICT (property_id, aiosell_room_code, aiosell_rateplan_code) DO NOTHING;
        `);
        console.log(`Mapped 'executive' -> ${rt1.name}, 'suite' -> ${rt2.name}`);
      }
    }

    await client.query('COMMIT');
    console.log('Aiosell integration database setup complete!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Migration failed:', err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

run();
