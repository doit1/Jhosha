// Direct test of insights using Supabase client
require('dotenv').config();
const supabase = require('./config/supabase');

const sessionId = process.argv[2] || '4b088806-7f56-4418-86e0-8f3134ac2c85';

async function testInsights() {
  try {
    console.log(`\n📥 Testing insights for session: ${sessionId}\n`);

    // Fetch insights directly from database
    const { data: insights, error: insightsError } = await supabase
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

    if (insightsError) {
      console.error('❌ Error fetching insights:', insightsError);
      return;
    }

    console.log(`✅ Found ${insights.length} insights\n`);

    if (insights.length === 0) {
      console.log('No insights found for this session. Try generating insights first.');
      return;
    }

    // Display insights
    insights.forEach((insight, index) => {
      console.log(`${index + 1}. ${insight.insight_categories?.category_name || 'Unknown Category'}`);
      console.log(`   ID: ${insight.id}`);
      console.log(`   Title: ${insight.title}`);
      console.log(`   Free: ${insight.insight_categories?.is_free}`);
      console.log(`   Created: ${insight.created_at || 'N/A'}`);
      console.log(`   Summary: ${insight.summary?.substring(0, 100)}...`);
      console.log(`   Content: ${insight.content?.substring(0, 150)}...`);
      console.log('');
    });

    // Test the controller format
    console.log('\n📊 Testing controller response format:\n');

    const formattedInsights = insights.map(i => ({
      id: i.id,
      title: i.title,
      category: i.insight_categories?.category_name,
      insight: i.content,
      summary: i.summary,
      is_free: i.insight_categories?.is_free,
      created_at: i.created_at
    }));

    console.log(JSON.stringify({ insights: formattedInsights }, null, 2));

  } catch (error) {
    console.error('❌ Unexpected error:', error);
  }
}

testInsights();
