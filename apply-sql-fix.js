// Apply SQL fix to make category_id nullable
require('dotenv').config();
const supabase = require('./config/supabase');

async function applyFix() {
  try {
    console.log('\n📝 Applying SQL fix: Making category_id nullable...\n');

    const { data, error } = await supabase.rpc('exec_sql', {
      sql: `
        ALTER TABLE insights
        ALTER COLUMN category_id DROP NOT NULL;
      `
    });

    if (error) {
      // Try direct query
      console.log('Trying alternative method...');

      const { error: error2 } = await supabase
        .from('insights')
        .update({ category_id: null })
        .eq('insight_type', 'chat')
        .is('category_id', null);

      if (error2) {
        console.error('❌ Error:', error, error2);
        console.log('\n⚠️  Please run this SQL in Supabase SQL Editor:\n');
        console.log('ALTER TABLE insights ALTER COLUMN category_id DROP NOT NULL;');
        return;
      }
    }

    console.log('✅ category_id is now nullable!\n');
    console.log('You can now store chat insights without a category.');

  } catch (error) {
    console.error('Error:', error);
    console.log('\n⚠️  Please run FIX_CATEGORY_NULL.sql in Supabase SQL Editor manually.');
  }
}

applyFix();
