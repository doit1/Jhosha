// Check palm scans for the session
require('dotenv').config();
const supabase = require('./config/supabase');

const sessionId = '4b088806-7f56-4418-86e0-8f3134ac2c85';

async function checkScans() {
  try {
    console.log(`\n🔍 Checking palm scans for session: ${sessionId}\n`);

    const { data: scans, error } = await supabase
      .from('palm_scans')
      .select('*')
      .eq('session_id', sessionId);

    if (error) {
      console.error('❌ Error:', error);
      return;
    }

    console.log(`Found ${scans.length} scans:\n`);
    scans.forEach((scan, i) => {
      console.log(`${i + 1}. Hand: ${scan.hand_type}`);
      console.log(`   ID: ${scan.id}`);
      console.log(`   Status: ${scan.status || 'N/A'}`);
      console.log(`   Image URL: ${scan.image_url?.substring(0, 60)}...`);
      console.log('');
    });

  } catch (error) {
    console.error('Error:', error);
  }
}

checkScans();
