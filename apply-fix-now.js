// Apply SQL fix directly using Supabase
require('dotenv').config();
const { Pool } = require('pg');

async function applyFix() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || process.env.SUPABASE_DB_URL,
    ssl: { rejectUnauthorized: false }
  });

  try {
    console.log('\n🔧 Applying SQL fix to make category_id nullable...\n');

    const result = await pool.query(`
      ALTER TABLE insights
      ALTER COLUMN category_id DROP NOT NULL;
    `);

    console.log('✅ SUCCESS! category_id is now nullable!\n');
    console.log('Chat insights can now be stored without a category.\n');

  } catch (error) {
    console.error('❌ Error:', error.message);
    console.log('\n⚠️  Using Supabase SQL query instead...\n');

    // Try alternative using Supabase SDK
    const supabase = require('./config/supabase');

    const { error: sqlError } = await supabase.rpc('exec', {
      query: 'ALTER TABLE insights ALTER COLUMN category_id DROP NOT NULL;'
    });

    if (sqlError) {
      console.error('❌ Supabase RPC Error:', sqlError);
      console.log('\n📝 Please manually run FIX_CATEGORY_NULL.sql in Supabase Dashboard\n');
    }
  } finally {
    await pool.end();
  }
}

applyFix();
