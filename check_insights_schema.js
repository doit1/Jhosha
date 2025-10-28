const { Client } = require('pg');
require('dotenv').config();

async function checkSchema() {
  // Extract connection details from SUPABASE_URL
  const supabaseUrl = process.env.SUPABASE_URL;
  const projectRef = supabaseUrl.match(/https:\/\/(.*?)\.supabase\.co/)[1];

  const client = new Client({
    host: `db.${projectRef}.supabase.co`,
    port: 5432,
    database: 'postgres',
    user: 'postgres',
    password: process.env.SUPABASE_SERVICE_KEY,
    ssl: { rejectUnauthorized: false }
  });

  try {
    await client.connect();
    console.log('Connected to database');

    const result = await client.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'insights'
        AND table_schema = 'public'
      ORDER BY ordinal_position;
    `);

    console.log('\nInsights table columns:');
    console.table(result.rows);

  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await client.end();
  }
}

checkSchema();
