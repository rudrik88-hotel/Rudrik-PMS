const { Client } = require('pg');

const client = new Client({
  connectionString: 'postgresql://postgres.tfnusdxtwqzrzblujaju:Koushik%400109@aws-0-ap-south-1.pooler.supabase.com:6543/postgres'
});

async function run() {
  await client.connect();
  console.log('Connected to DB');

  // Find property with existing room types and rooms
  const propRes = await client.query(`
    SELECT p.id, p.name, p.property_code, COUNT(rt.id) as room_type_count
    FROM properties p
    JOIN room_types rt ON rt.property_id = p.id
    GROUP BY p.id, p.name, p.property_code
    ORDER BY room_type_count DESC
    LIMIT 1;
  `);

  const prop = propRes.rows[0];
  console.log(`Linking Aiosell to Property: ${prop.name} (${prop.id})`);

  // Clear any existing config with 'sandbox-pms'
  await client.query("DELETE FROM aiosell_property_configs WHERE hotel_code = 'sandbox-pms';");

  // Insert config for this property
  await client.query(`
    INSERT INTO aiosell_property_configs (
      property_id, hotel_code, partner_id, api_username, api_password, is_active, auto_assign_room
    )
    VALUES ($1, 'sandbox-pms', 'sample-pms', 'aiosell', 'AIOsell@123', true, true)
    ON CONFLICT (property_id) DO UPDATE 
    SET hotel_code = 'sandbox-pms', is_active = true;
  `, [prop.id]);

  // Fetch room types
  const rts = await client.query(
    'SELECT id, name, base_rate FROM room_types WHERE property_id = $1 ORDER BY base_rate ASC;',
    [prop.id]
  );
  console.log('Room types found:', rts.rows.map(r => `${r.name} (${r.id})`));

  if (rts.rows.length >= 2) {
    const rt1 = rts.rows[0].id;
    const rt2 = rts.rows[1].id;

    await client.query(`
      INSERT INTO aiosell_room_mappings (
        property_id, aiosell_room_code, aiosell_room_name, room_type_id, aiosell_rateplan_code, is_active
      )
      VALUES 
        ($1, 'executive', 'EXECUTIVE', $2, 'executive-s-ep', true),
        ($1, 'suite', 'SUITE', $3, 'suite-s-cp', true)
      ON CONFLICT (property_id, aiosell_room_code, aiosell_rateplan_code) DO UPDATE
      SET room_type_id = EXCLUDED.room_type_id, is_active = true;
    `, [prop.id, rt1, rt2]);

    console.log(`Mapped 'executive' -> ${rts.rows[0].name}, 'suite' -> ${rts.rows[1].name}`);
  }

  const mappings = await client.query(`
    SELECT arm.aiosell_room_code, arm.aiosell_rateplan_code, rt.name as room_type_name
    FROM aiosell_room_mappings arm
    JOIN room_types rt ON rt.id = arm.room_type_id
    WHERE arm.property_id = $1;
  `, [prop.id]);
  console.log('Active Room Mappings:', mappings.rows);

  await client.end();
}

run().catch(console.error);
