// Test GET insights endpoint with automatic login
const axios = require('axios');

const BASE_URL = 'http://localhost:3000';
const sessionId = process.argv[2] || '4b088806-7f56-4418-86e0-8f3134ac2c85';
const email = 'chandresh.gelda1@gmail.com';
const password = 'Chandresh@123';

let authToken = '';

async function run() {
  try {
    // Step 1: Login
    console.log('\n🔑 Logging in...');
    const loginRes = await axios.post(`${BASE_URL}/api/auth/login`, {
      email,
      password
    });
    authToken = loginRes.data.data.token;
    console.log('✅ Login successful!\n');

    // Step 2: Get insights
    console.log(`📥 Fetching insights for session: ${sessionId}...`);
    const response = await axios.get(
      `${BASE_URL}/api/insights/${sessionId}`,
      {
        headers: { Authorization: `Bearer ${authToken}` }
      }
    );

    console.log('\n✅ SUCCESS!\n');
    console.log(JSON.stringify(response.data, null, 2));

    // Show insights summary
    if (response.data.data && response.data.data.insights) {
      const insights = response.data.data.insights;
      console.log(`\n📊 Found ${insights.length} insights:\n`);

      insights.forEach((insight, index) => {
        console.log(`${index + 1}. ${insight.category || 'Unknown'}`);
        console.log(`   Free: ${insight.is_free}`);
        console.log(`   Created: ${insight.created_at}`);
        if (insight.insight) {
          console.log(`   Preview: ${insight.insight.substring(0, 100)}...`);
        }
        console.log('');
      });
    }

  } catch (error) {
    console.error('\n❌ ERROR:\n');
    console.error('Status:', error.response?.status);
    console.error('Data:', JSON.stringify(error.response?.data, null, 2));
    console.error('Message:', error.message);
    process.exit(1);
  }
}

run();
