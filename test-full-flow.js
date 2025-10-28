const axios = require('axios');

const BASE_URL = 'http://localhost:3000/api';
const TEST_USER = {
  email: 'chandresh.gelda1@gmail.com',
  password: 'Durgagelda@1313'
};

let authToken = null;
let sessionId = '4b088806-7f56-4418-86e0-8f3134ac2c85';

async function login() {
  console.log('🔐 Logging in...\n');

  try {
    const response = await axios.post(`${BASE_URL}/auth/login`, TEST_USER);
    authToken = response.data.data.session.access_token;
    console.log('✅ Login successful');
    console.log('Token:', authToken.substring(0, 50) + '...\n');
    return true;
  } catch (error) {
    console.error('❌ Login failed:', error.response?.data || error.message);
    return false;
  }
}

async function generateInsights() {
  console.log('🔮 Generating insights with updated OpenAI configuration...\n');

  try {
    const response = await axios.post(
      `${BASE_URL}/insights/generate/${sessionId}`,
      {},
      {
        headers: {
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json'
        }
      }
    );

    console.log('✅ SUCCESS! Insights generated:\n');
    console.log(JSON.stringify(response.data, null, 2));
    return true;
  } catch (error) {
    console.error('❌ Error:', error.response?.data || error.message);
    return false;
  }
}

async function runTest() {
  console.log('🧪 TESTING PALM READING INSIGHTS GENERATION\n');
  console.log('=' .repeat(70) + '\n');

  // Login
  const loginSuccess = await login();
  if (!loginSuccess) {
    process.exit(1);
  }

  // Generate insights
  await generateInsights();

  console.log('\n' + '='.repeat(70));
  console.log('✨ Test complete!');
}

runTest().then(() => process.exit(0)).catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
