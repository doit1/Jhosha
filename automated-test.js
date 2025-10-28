// Automated Backend Testing Script
const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');

const BASE_URL = 'http://localhost:3000/api';
const TEST_USER = {
  email: 'testuser@example.com',
  password: 'TestPassword123!',
  full_name: 'Test User',
  date_of_birth: '1990-01-01',
  gender: 'male'
};

let authToken = null;
let sessionId = null;

// Helper function to log results
function logStep(stepNumber, stepName, success, data = null, error = null) {
  console.log('\n' + '='.repeat(70));
  console.log(`STEP ${stepNumber}: ${stepName}`);
  console.log('='.repeat(70));
  console.log(`Status: ${success ? '✅ SUCCESS' : '❌ FAILED'}`);

  if (data) {
    console.log('\nResponse Data:');
    console.log(JSON.stringify(data, null, 2));
  }

  if (error) {
    console.log('\nError:');
    console.log(error.response?.data || error.message);
  }
  console.log('='.repeat(70));
}

// Step 1: Sign up
async function testSignup() {
  try {
    const response = await axios.post(`${BASE_URL}/auth/signup`, TEST_USER);

    if (response.data.data?.session?.access_token) {
      authToken = response.data.data.session.access_token;
    }

    logStep(1, 'USER SIGNUP', true, response.data);
    return true;
  } catch (error) {
    // If user already exists, try logging in instead
    if (error.response?.status === 400 && error.response?.data?.error?.includes('already')) {
      console.log('\nℹ️  User already exists, will login instead...');
      return false;
    }
    logStep(1, 'USER SIGNUP', false, null, error);
    throw error;
  }
}

// Step 2: Login
async function testLogin() {
  try {
    const response = await axios.post(`${BASE_URL}/auth/login`, {
      email: TEST_USER.email,
      password: TEST_USER.password
    });

    if (response.data.data?.session?.access_token) {
      authToken = response.data.data.session.access_token;
    }

    logStep(2, 'USER LOGIN', true, response.data);
    return true;
  } catch (error) {
    logStep(2, 'USER LOGIN', false, null, error);
    throw error;
  }
}

// Step 3: Get current user
async function testGetCurrentUser() {
  try {
    const response = await axios.get(`${BASE_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });

    logStep(3, 'GET CURRENT USER', true, response.data);
    return true;
  } catch (error) {
    logStep(3, 'GET CURRENT USER', false, null, error);
    throw error;
  }
}

// Step 4: Check payment status
async function testPaymentStatus() {
  try {
    const response = await axios.get(`${BASE_URL}/payment/status`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });

    logStep(4, 'CHECK PAYMENT STATUS', true, response.data);
    return true;
  } catch (error) {
    logStep(4, 'CHECK PAYMENT STATUS', false, null, error);
    throw error;
  }
}

// Step 5: Create palm reading session
async function testCreateSession() {
  try {
    const response = await axios.post(
      `${BASE_URL}/scan/create-session`,
      {},
      { headers: { Authorization: `Bearer ${authToken}` } }
    );

    sessionId = response.data.data.session_id;
    logStep(5, 'CREATE PALM READING SESSION', true, response.data);
    return true;
  } catch (error) {
    logStep(5, 'CREATE PALM READING SESSION', false, null, error);
    throw error;
  }
}

// Step 6: Upload left hand
async function testUploadLeftHand() {
  try {
    const imagePath = path.join(__dirname, 'test.png');

    if (!fs.existsSync(imagePath)) {
      throw new Error(`Image file not found: ${imagePath}`);
    }

    const formData = new FormData();
    formData.append('image', fs.createReadStream(imagePath));
    formData.append('hand_type', 'left');

    const response = await axios.post(
      `${BASE_URL}/scan/upload/${sessionId}`,
      formData,
      {
        headers: {
          ...formData.getHeaders(),
          Authorization: `Bearer ${authToken}`
        }
      }
    );

    logStep(6, 'UPLOAD LEFT HAND', true, response.data);
    return true;
  } catch (error) {
    logStep(6, 'UPLOAD LEFT HAND', false, null, error);
    throw error;
  }
}

// Step 7: Upload right hand
async function testUploadRightHand() {
  try {
    const imagePath = path.join(__dirname, 'test.png');

    const formData = new FormData();
    formData.append('image', fs.createReadStream(imagePath));
    formData.append('hand_type', 'right');

    const response = await axios.post(
      `${BASE_URL}/scan/upload/${sessionId}`,
      formData,
      {
        headers: {
          ...formData.getHeaders(),
          Authorization: `Bearer ${authToken}`
        }
      }
    );

    logStep(7, 'UPLOAD RIGHT HAND', true, response.data);
    return true;
  } catch (error) {
    logStep(7, 'UPLOAD RIGHT HAND', false, null, error);
    throw error;
  }
}

// Step 8: Generate insights
async function testGenerateInsights() {
  try {
    const response = await axios.post(
      `${BASE_URL}/insights/generate/${sessionId}`,
      {},
      { headers: { Authorization: `Bearer ${authToken}` } }
    );

    logStep(8, 'GENERATE INSIGHTS', true, response.data);
    return true;
  } catch (error) {
    logStep(8, 'GENERATE INSIGHTS', false, null, error);

    // If payment required, show payment options
    if (error.response?.status === 402) {
      console.log('\n💰 Payment Required! Available options:');
      console.log('   - Session: $3 for 1 hour access');
      console.log('   - Monthly: $10 for 30 days unlimited access');
    }

    throw error;
  }
}

// Step 9: Get insights
async function testGetInsights() {
  try {
    const response = await axios.get(
      `${BASE_URL}/insights/${sessionId}`,
      { headers: { Authorization: `Bearer ${authToken}` } }
    );

    logStep(9, 'GET INSIGHTS', true, response.data);
    return true;
  } catch (error) {
    logStep(9, 'GET INSIGHTS', false, null, error);
    throw error;
  }
}

// Main test execution
async function runTests() {
  console.log('\n🧪 JHOSHA BACKEND AUTOMATED TESTING');
  console.log('🚀 Starting comprehensive API tests...\n');

  const startTime = Date.now();
  let passedTests = 0;
  let failedTests = 0;

  try {
    // Step 1 & 2: Signup or Login
    const signupSuccess = await testSignup();
    if (!signupSuccess) {
      await testLogin();
    }
    passedTests++;

    // Step 3: Get current user
    await testGetCurrentUser();
    passedTests++;

    // Step 4: Check payment status
    await testPaymentStatus();
    passedTests++;

    // Step 5: Create session
    await testCreateSession();
    passedTests++;

    // Step 6: Upload left hand
    await testUploadLeftHand();
    passedTests++;

    // Step 7: Upload right hand
    await testUploadRightHand();
    passedTests++;

    // Step 8: Generate insights
    try {
      await testGenerateInsights();
      passedTests++;
    } catch (error) {
      failedTests++;
      if (error.response?.status !== 402) {
        throw error;
      }
    }

    // Step 9: Get insights (even if generation failed)
    try {
      await testGetInsights();
      passedTests++;
    } catch (error) {
      failedTests++;
    }

  } catch (error) {
    failedTests++;
    console.log('\n❌ Testing stopped due to critical error');
  }

  const duration = ((Date.now() - startTime) / 1000).toFixed(2);

  console.log('\n' + '='.repeat(70));
  console.log('📊 TEST SUMMARY');
  console.log('='.repeat(70));
  console.log(`✅ Passed: ${passedTests}`);
  console.log(`❌ Failed: ${failedTests}`);
  console.log(`⏱️  Duration: ${duration}s`);
  console.log('='.repeat(70));

  if (authToken) {
    console.log('\n🔑 Authentication Token (save for manual testing):');
    console.log(authToken);
  }

  if (sessionId) {
    console.log('\n🆔 Session ID (save for manual testing):');
    console.log(sessionId);
  }
}

// Run the tests
runTests().then(() => {
  console.log('\n✨ Testing complete!');
  process.exit(0);
}).catch((error) => {
  console.error('\n💥 Testing failed with error:', error.message);
  process.exit(1);
});
