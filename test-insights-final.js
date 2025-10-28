const axios = require('axios');

async function testInsights() {
  try {
    console.log('🔐 Step 1: Login\n');
    const loginResponse = await axios.post('http://localhost:3000/api/auth/login', {
      email: 'chandresh.gelda1@gmail.com',
      password: 'Durgagelda@1313'
    });

    const authToken = loginResponse.data.data.session.access_token;
    console.log('✅ Logged in\n');

    // Use existing session with uploaded images
    const sessionId = '4b088806-7f56-4418-86e0-8f3134ac2c85';

    console.log('🔮 Generating insights with Gemini 2.0 Flash...\n');
    console.log('   This may take 30-60 seconds...\n');

    const insightsResponse = await axios.post(
      `http://localhost:3000/api/insights/generate/${sessionId}`,
      {},
      { headers: { 'Authorization': `Bearer ${authToken}` }, timeout: 120000 }
    );

    console.log('✅ SUCCESS!\n');
    const insights = insightsResponse.data.data.insights;
    console.log(`📊 Generated ${insights.length} palm reading insights:\n`);

    insights.forEach((insight, index) => {
      console.log('\n' + '═'.repeat(70));
      console.log(`INSIGHT ${index + 1}: ${insight.category.toUpperCase()}`);
      console.log('═'.repeat(70) + '\n');
      console.log(insight.insight);
    });

    console.log('\n\n🎉 Palm reading complete!');

  } catch (error) {
    console.error('❌ Error:', error.response?.data || error.message);
  }
}

testInsights().then(() => process.exit(0));
