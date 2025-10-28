// Script to check existing palm reading sessions in the database
require('dotenv').config();
const supabase = require('./config/supabase');

async function checkDatabase() {
  try {
    console.log('\n🔍 Checking database for existing sessions...\n');

    // 1. Check palm_reading_sessions
    const { data: sessions, error: sessionsError } = await supabase
      .from('palm_reading_sessions')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(5);

    if (sessionsError) {
      console.error('❌ Error fetching sessions:', sessionsError);
    } else {
      console.log(`📋 Found ${sessions.length} recent sessions:\n`);
      sessions.forEach((session, index) => {
        console.log(`${index + 1}. Session ID: ${session.session_id}`);
        console.log(`   User ID: ${session.user_id}`);
        console.log(`   Status: ${session.status}`);
        console.log(`   Left Hand: ${session.left_hand_uploaded ? '✅' : '❌'}`);
        console.log(`   Right Hand: ${session.right_hand_uploaded ? '✅' : '❌'}`);
        console.log(`   Reading #: ${session.reading_number}`);
        console.log(`   Created: ${session.created_at}`);
        console.log('');
      });
    }

    // 2. Check palm_scans for images
    const { data: scans, error: scansError } = await supabase
      .from('palm_scans')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(10);

    if (scansError) {
      console.error('❌ Error fetching scans:', scansError);
    } else {
      console.log(`\n📷 Found ${scans.length} recent palm scans:\n`);
      scans.forEach((scan, index) => {
        console.log(`${index + 1}. Scan ID: ${scan.id}`);
        console.log(`   Session ID: ${scan.session_id}`);
        console.log(`   Hand Type: ${scan.hand_type}`);
        console.log(`   Image URL: ${scan.image_url ? scan.image_url.substring(0, 50) + '...' : 'None'}`);
        console.log('');
      });
    }

    // 3. Check insights table
    const { data: insights, error: insightsError } = await supabase
      .from('insights')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(5);

    if (insightsError) {
      console.error('❌ Error fetching insights:', insightsError);
    } else {
      console.log(`\n💡 Found ${insights.length} recent insights:\n`);
      insights.forEach((insight, index) => {
        console.log(`${index + 1}. Insight ID: ${insight.id}`);
        console.log(`   Session ID: ${insight.session_id}`);
        console.log(`   User ID: ${insight.user_id}`);
        console.log(`   Category ID: ${insight.category_id}`);
        console.log(`   Title: ${insight.title}`);
        console.log(`   Created: ${insight.created_at || 'N/A'}`);
        console.log('');
      });
    }

    // 4. Find a complete session (both hands uploaded, ready for insights)
    const { data: readySessions, error: readyError } = await supabase
      .from('palm_reading_sessions')
      .select('*')
      .eq('left_hand_uploaded', true)
      .eq('right_hand_uploaded', true)
      .order('created_at', { ascending: false })
      .limit(3);

    if (readyError) {
      console.error('❌ Error fetching ready sessions:', readyError);
    } else {
      console.log(`\n✅ Found ${readySessions.length} sessions ready for insights:\n`);
      readySessions.forEach((session, index) => {
        console.log(`${index + 1}. Session ID: ${session.session_id}`);
        console.log(`   User ID: ${session.user_id}`);
        console.log(`   Status: ${session.status}`);
        console.log(`   Reading #: ${session.reading_number}`);
        console.log('');
      });

      if (readySessions.length > 0) {
        console.log(`\n💡 You can test with this session: ${readySessions[0].session_id}`);
        console.log(`   Run: node test-get-insights.js ${readySessions[0].session_id}\n`);
      }
    }

  } catch (error) {
    console.error('❌ Unexpected error:', error);
  }
}

checkDatabase();
