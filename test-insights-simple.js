// Simple test script to check if a session has insights
// Run with: node test-insights-simple.js <sessionId>

const axios = require('axios');

const BASE_URL = 'http://localhost:3000';
const authToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJhdWQiOiJhdXRoZW50aWNhdGVkIiwiZXhwIjoxNzYwOTY2NjkyLCJpYXQiOjE3Mjk0MzA2OTIsImlzcyI6Imh0dHBzOi8vbXRscHVwbnBlbG51ZmxudmxhZnMuc3VwYWJhc2UuY28vYXV0aC92MSIsInN1YiI6IjhjNWQ2ODgyLWNhY2UtNDM1Mi1iYTliLWUxYTMzYzM3NDViNiIsImVtYWlsIjoiY2hhbmRyZXNoLmdlbGRhMUBnbWFpbC5jb20iLCJwaG9uZSI6IiIsImFwcF9tZXRhZGF0YSI6eyJwcm92aWRlciI6ImVtYWlsIiwicHJvdmlkZXJzIjpbImVtYWlsIl19LCJ1c2VyX21ldGFkYXRhIjp7ImRhdGVfb2ZfYmlydGgiOiIxOTk4LTAzLTAxIiwiZnVsbF9uYW1lIjoiQ2hhbmRyZXNoIEdlbGRhIiwiZ2VuZGVyIjoibWFsZSJ9LCJyb2xlIjoiYXV0aGVudGljYXRlZCIsImFhbCI6ImFhbDEiLCJhbXIiOlt7Im1ldGhvZCI6InBhc3N3b3JkIiwidGltZXN0YW1wIjoxNzI5NDMwNjkyfV0sInNlc3Npb25faWQiOiI5MDU3NDFlNy01ZTUzLTRjZmQtOWYxNy04YjRjZDcyYTU2MDEiLCJpc19hbm9ueW1vdXMiOmZhbHNlfQ.efAa10KNbHMQPqmW4-OjJsGh3_bLFTbwX19x5Y-z7QQ';

// Get session ID from command line or use default
const sessionId = process.argv[2] || '4b088806-7f56-4418-86e0-8f3134ac2c85';

console.log(`\n🔍 Testing Insights for Session: ${sessionId}\n`);

// Test GET insights endpoint
async function testGetInsights() {
  try {
    console.log('📥 Fetching insights...');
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
        console.log(`${index + 1}. ${insight.category || 'Unknown Category'}`);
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
  }
}

testGetInsights();
