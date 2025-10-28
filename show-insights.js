// Display full insights from the session
require('dotenv').config();
const supabase = require('./config/supabase');

const sessionId = '4b088806-7f56-4418-86e0-8f3134ac2c85';

async function showInsights() {
  try {
    console.log('\n📖 RETRIEVING INSIGHTS\n');
    console.log('='.repeat(80));
    console.log(`Session ID: ${sessionId}\n`);

    const { data: insights, error } = await supabase
      .from('insights')
      .select(`
        *,
        insight_categories (
          category_name,
          is_free
        )
      `)
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('❌ Error:', error);
      return;
    }

    console.log(`Found ${insights.length} insights\n`);
    console.log('='.repeat(80));

    insights.forEach((insight, index) => {
      console.log(`\n\n📝 INSIGHT ${index + 1}: ${insight.insight_categories.category_name}`);
      console.log('='.repeat(80));
      console.log(`Title: ${insight.title}`);
      console.log(`Free: ${insight.insight_categories.is_free ? 'Yes' : 'No'}`);
      console.log(`Created: ${insight.created_at}`);
      console.log('\n--- FULL CONTENT ---\n');
      console.log(insight.content);
      console.log('\n' + '='.repeat(80));
    });

  } catch (error) {
    console.error('Error:', error);
  }
}

showInsights();
