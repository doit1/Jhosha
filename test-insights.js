// Test script for insights feature
// Run with: node test-insights.js

const axios = require('axios');

const BASE_URL = 'http://localhost:3000';

// Use your actual auth token from the existing user
const authToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJhdWQiOiJhdXRoZW50aWNhdGVkIiwiZXhwIjoxNzYwOTY2NjkyLCJpYXQiOjE3Mjk0MzA2OTIsImlzcyI6Imh0dHBzOi8vbXRscHVwbnBlbG51ZmxudmxhZnMuc3VwYWJhc2UuY28vYXV0aC92MSIsInN1YiI6IjhjNWQ2ODgyLWNhY2UtNDM1Mi1iYTliLWUxYTMzYzM3NDViNiIsImVtYWlsIjoiY2hhbmRyZXNoLmdlbGRhMUBnbWFpbC5jb20iLCJwaG9uZSI6IiIsImFwcF9tZXRhZGF0YSI6eyJwcm92aWRlciI6ImVtYWlsIiwicHJvdmlkZXJzIjpbImVtYWlsIl19LCJ1c2VyX21ldGFkYXRhIjp7ImRhdGVfb2ZfYmlydGgiOiIxOTk4LTAzLTAxIiwiZnVsbF9uYW1lIjoiQ2hhbmRyZXNoIEdlbGRhIiwiZ2VuZGVyIjoibWFsZSJ9LCJyb2xlIjoiYXV0aGVudGljYXRlZCIsImFhbCI6ImFhbDEiLCJhbXIiOlt7Im1ldGhvZCI6InBhc3N3b3JkIiwidGltZXN0YW1wIjoxNzI5NDMwNjkyfV0sInNlc3Npb25faWQiOiI5MDU3NDFlNy01ZTUzLTRjZmQtOWYxNy04YjRjZDcyYTU2MDEiLCJpc19hbm9ueW1vdXMiOmZhbHNlfQ.efAa10KNbHMQPqmW4-OjJsGh3_bLFTbwX19x5Y-z7QQ';

let sessionId = '';

// Helper function to log results
function logResult(step, success, data = null, error = null) {
  console.log('\n' + '='.repeat(60));
  console.log(`${success ? '✅' : '❌'} ${step}`);
  if (data) {
    console.log('Response:', JSON.stringify(data, null, 2));
  }
  if (error) {
    console.log('Error:', error.response?.data || error.message);
  }
  console.log('='.repeat(60));
}

// Step 1: Create a new session
async function createSession() {
  try {
    const response = await axios.post(
      `${BASE_URL}/api/scan/create-session`,
      {},
      {
        headers: { Authorization: `Bearer ${authToken}` }
      }
    );
    sessionId = response.data.data.session_id;
    logResult('Create Session', true, response.data.data);
    return true;
  } catch (error) {
    logResult('Create Session', false, null, error);
    return false;
  }
}

// Step 2: Upload left hand (mock - you'll need actual image in production)
async function uploadLeftHand() {
  try {
    // Using a mock base64 image (1x1 pixel PNG)
    const mockImage = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    const response = await axios.post(
      `${BASE_URL}/api/scan/${sessionId}/upload`,
      {
        handType: 'left',
        imageData: mockImage
      },
      {
        headers: { Authorization: `Bearer ${authToken}` }
      }
    );
    logResult('Upload Left Hand', true, response.data);
    return true;
  } catch (error) {
    logResult('Upload Left Hand', false, null, error);
    return false;
  }
}

// Step 3: Upload right hand
async function uploadRightHand() {
  try {
    const mockImage = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    const response = await axios.post(
      `${BASE_URL}/api/scan/${sessionId}/upload`,
      {
        handType: 'right',
        imageData: mockImage
      },
      {
        headers: { Authorization: `Bearer ${authToken}` }
      }
    );
    logResult('Upload Right Hand', true, response.data);
    return true;
  } catch (error) {
    logResult('Upload Right Hand', false, null, error);
    return false;
  }
}

// Step 4: Generate insights
async function generateInsights() {
  try {
    console.log('\n⏳ Generating insights (this may take 30-60 seconds)...');
    const response = await axios.post(
      `${BASE_URL}/api/insights/generate/${sessionId}`,
      {},
      {
        headers: { Authorization: `Bearer ${authToken}` },
        timeout: 120000 // 2 minutes timeout
      }
    );
    logResult('Generate Insights', true, response.data);
    return true;
  } catch (error) {
    logResult('Generate Insights', false, null, error);
    return false;
  }
}

// Step 5: Get insights
async function getInsights() {
  try {
    const response = await axios.get(
      `${BASE_URL}/api/insights/${sessionId}`,
      {
        headers: { Authorization: `Bearer ${authToken}` }
      }
    );
    logResult('Get Insights', true, response.data);

    // Show insight details
    if (response.data.data.insights && response.data.data.insights.length > 0) {
      console.log('\n📊 INSIGHTS SUMMARY:');
      response.data.data.insights.forEach((insight, index) => {
        console.log(`\n${index + 1}. ${insight.category}`);
        console.log(`   Free: ${insight.is_free}`);
        console.log(`   Content: ${insight.insight?.substring(0, 100)}...`);
      });
    }

    return true;
  } catch (error) {
    logResult('Get Insights', false, null, error);
    return false;
  }
}

// Main test flow
async function runTests() {
  console.log('\n🚀 Starting Insights Feature Test\n');
  console.log(`Base URL: ${BASE_URL}`);
  console.log(`User: chandresh.gelda1@gmail.com`);

  // Run tests sequentially
  const step1 = await createSession();
  if (!step1) return;

  const step2 = await uploadLeftHand();
  if (!step2) return;

  const step3 = await uploadRightHand();
  if (!step3) return;

  const step4 = await generateInsights();
  if (!step4) return;

  const step5 = await getInsights();

  console.log('\n✨ Test Complete!\n');
}

// Run the tests
runTests().catch(error => {
  console.error('Unhandled error:', error);
  process.exit(1);
});
