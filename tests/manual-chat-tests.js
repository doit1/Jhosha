/**
 * Manual Test Script for Chat Feature
 * Run with: node tests/manual-chat-tests.js
 */

const axios = require('axios');

const BASE_URL = 'http://localhost:3000';
let authToken = null;
let testSessionId = null;
let testResults = {
  passed: 0,
  failed: 0,
  tests: []
};

// Color codes for terminal output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logTest(testName, passed, message = '') {
  const symbol = passed ? '✓' : '✗';
  const color = passed ? 'green' : 'red';
  log(`${symbol} ${testName}${message ? ': ' + message : ''}`, color);

  testResults.tests.push({ testName, passed, message });
  if (passed) testResults.passed++;
  else testResults.failed++;
}

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ======================================
// TEST SUITE
// ======================================

async function runTests() {
  log('\n🧪 Starting Chat Feature Tests\n', 'cyan');

  try {
    await testAuthentication();
    await testInputValidation();
    await testSessionStatus();
    await testCredits();
    await testPalmImages();
    await testTopicDetection();
    await testHappyPath();

  } catch (error) {
    log(`\n❌ Test suite failed: ${error.message}`, 'red');
    console.error(error);
  }

  printResults();
}

// ======================================
// 1. AUTHENTICATION TESTS
// ======================================

async function testAuthentication() {
  log('\n📋 Category 1: Authentication & Authorization', 'blue');

  // TC-001: Without auth token
  try {
    await axios.post(`${BASE_URL}/api/insights/chat/fake-session-id`, {
      question: 'Test question'
    });
    logTest('TC-001: Reject without auth token', false, 'Should have returned 401');
  } catch (error) {
    const passed = error.response?.status === 401;
    logTest('TC-001: Reject without auth token', passed);
  }

  // TC-002: Invalid token
  try {
    await axios.post(`${BASE_URL}/api/insights/chat/fake-session-id`, {
      question: 'Test question'
    }, {
      headers: { 'Authorization': 'Bearer invalid_token_12345' }
    });
    logTest('TC-002: Reject invalid token', false, 'Should have returned 401');
  } catch (error) {
    const passed = error.response?.status === 401;
    logTest('TC-002: Reject invalid token', passed);
  }

  // Login for subsequent tests
  try {
    const loginRes = await axios.post(`${BASE_URL}/api/auth/login`, {
      email: 'test@example.com',
      password: 'password123'
    });

    if (loginRes.data.success && loginRes.data.data.access_token) {
      authToken = loginRes.data.data.access_token;
      logTest('Setup: Login successful', true);
    } else {
      logTest('Setup: Login successful', false, 'No token received');
    }
  } catch (error) {
    logTest('Setup: Login', false, 'Login failed - create test user first');
  }
}

// ======================================
// 2. INPUT VALIDATION TESTS
// ======================================

async function testInputValidation() {
  log('\n📋 Category 2: Input Validation', 'blue');

  if (!authToken) {
    log('⚠️  Skipping (no auth token)', 'yellow');
    return;
  }

  // TC-101: Empty question
  try {
    await axios.post(`${BASE_URL}/api/insights/chat/fake-session-id`, {
      question: ''
    }, {
      headers: { 'Authorization': `Bearer ${authToken}` }
    });
    logTest('TC-101: Reject empty question', false);
  } catch (error) {
    const passed = error.response?.status === 400 &&
                   error.response?.data?.message?.toLowerCase().includes('required');
    logTest('TC-101: Reject empty question', passed);
  }

  // TC-102: Whitespace-only question
  try {
    await axios.post(`${BASE_URL}/api/insights/chat/fake-session-id`, {
      question: '   '
    }, {
      headers: { 'Authorization': `Bearer ${authToken}` }
    });
    logTest('TC-102: Reject whitespace question', false);
  } catch (error) {
    const passed = error.response?.status === 400;
    logTest('TC-102: Reject whitespace question', passed);
  }

  // TC-103: Question too long
  try {
    const longQuestion = 'a'.repeat(501);
    await axios.post(`${BASE_URL}/api/insights/chat/fake-session-id`, {
      question: longQuestion
    }, {
      headers: { 'Authorization': `Bearer ${authToken}` }
    });
    logTest('TC-103: Reject long question (>500 chars)', false);
  } catch (error) {
    const passed = error.response?.status === 400 &&
                   error.response?.data?.message?.toLowerCase().includes('too long');
    logTest('TC-103: Reject long question (>500 chars)', passed);
  }

  // TC-104: Missing question field
  try {
    await axios.post(`${BASE_URL}/api/insights/chat/fake-session-id`, {}, {
      headers: { 'Authorization': `Bearer ${authToken}` }
    });
    logTest('TC-104: Reject missing question', false);
  } catch (error) {
    const passed = error.response?.status === 400;
    logTest('TC-104: Reject missing question', passed);
  }
}

// ======================================
// 3. SESSION STATUS TESTS
// ======================================

async function testSessionStatus() {
  log('\n📋 Category 3: Session Status Validation', 'blue');

  if (!authToken) {
    log('⚠️  Skipping (no auth token)', 'yellow');
    return;
  }

  // TC-201: Non-existent session
  try {
    await axios.post(`${BASE_URL}/api/insights/chat/00000000-0000-0000-0000-000000000000`, {
      question: 'Test'
    }, {
      headers: { 'Authorization': `Bearer ${authToken}` }
    });
    logTest('TC-201: Reject non-existent session', false);
  } catch (error) {
    const passed = error.response?.status === 404;
    logTest('TC-201: Reject non-existent session', passed);
  }
}

// ======================================
// 4. CREDITS TESTS
// ======================================

async function testCredits() {
  log('\n📋 Category 4: Credits & Payment', 'blue');

  if (!authToken) {
    log('⚠️  Skipping (no auth token)', 'yellow');
    return;
  }

  // TC-301: Insufficient credits test (needs real session)
  log('⚠️  TC-301: Insufficient credits - requires manual setup', 'yellow');
}

// ======================================
// 5. PALM IMAGES TESTS
// ======================================

async function testPalmImages() {
  log('\n📋 Category 5: Palm Images Validation', 'blue');

  if (!authToken) {
    log('⚠️  Skipping (no auth token)', 'yellow');
    return;
  }

  log('⚠️  Palm image tests require manual session setup', 'yellow');
}

// ======================================
// 6. TOPIC DETECTION TESTS
// ======================================

async function testTopicDetection() {
  log('\n📋 Category 6: Topic Detection', 'blue');

  try {
    const { detectTopicsByKeywords } = require('../utils/topicDetection');

    // TC-501: Single topic
    const topics1 = detectTopicsByKeywords('Tell me about my career');
    logTest('TC-501: Detect single topic (career)', topics1.includes('career'));

    // TC-502: Multiple topics
    const topics2 = detectTopicsByKeywords('What about my career and love life?');
    logTest('TC-502: Detect multiple topics',
      topics2.includes('career') && topics2.includes('love'));

    // TC-503: Health topic
    const topics3 = detectTopicsByKeywords('Will I have good health?');
    logTest('TC-503: Detect health topic', topics3.includes('health'));

    // TC-504: Marriage topic
    const topics4 = detectTopicsByKeywords('When will I get married?');
    logTest('TC-504: Detect marriage topic', topics4.includes('marriage'));

    // TC-505: Wealth topic
    const topics5 = detectTopicsByKeywords('Tell me about money and wealth');
    logTest('TC-505: Detect wealth topic', topics5.includes('wealth'));

    // TC-506: Family topic
    const topics6 = detectTopicsByKeywords('Will I have children?');
    logTest('TC-506: Detect family topic', topics6.includes('family'));

    // TC-507: Personality topic
    const topics7 = detectTopicsByKeywords('What is my personality like?');
    logTest('TC-507: Detect personality topic', topics7.includes('personality'));

    // TC-508: Life purpose topic
    const topics8 = detectTopicsByKeywords('What is my life purpose and destiny?');
    logTest('TC-508: Detect life purpose topic', topics8.includes('life_purpose'));

  } catch (error) {
    log(`⚠️  Topic detection module error: ${error.message}`, 'yellow');
  }
}

// ======================================
// 7. HAPPY PATH TESTS
// ======================================

async function testHappyPath() {
  log('\n📋 Category 7: Happy Path (Integration)', 'blue');

  if (!authToken) {
    log('⚠️  Skipping (no auth token)', 'yellow');
    return;
  }

  log('⚠️  TC-601: Full integration test - requires complete session setup', 'yellow');
  log('   Manual steps:', 'yellow');
  log('   1. Create session via POST /api/scan/create-session', 'yellow');
  log('   2. Upload both hands via POST /api/scan/upload/:sessionId', 'yellow');
  log('   3. Generate insights via POST /api/insights/generate/:sessionId', 'yellow');
  log('   4. Then test chat via POST /api/insights/chat/:sessionId', 'yellow');

  // TC-602: Get chat history (if we have a session)
  if (testSessionId) {
    try {
      const res = await axios.get(`${BASE_URL}/api/insights/chat/${testSessionId}/history`, {
        headers: { 'Authorization': `Bearer ${authToken}` }
      });

      const passed = res.status === 200 &&
                     res.data.success &&
                     Array.isArray(res.data.data.history);
      logTest('TC-602: Get chat history', passed);
    } catch (error) {
      logTest('TC-602: Get chat history', false, error.response?.data?.message || error.message);
    }
  }
}

// ======================================
// RESULTS
// ======================================

function printResults() {
  log('\n' + '='.repeat(50), 'cyan');
  log('TEST RESULTS SUMMARY', 'cyan');
  log('='.repeat(50), 'cyan');

  log(`\nTotal Tests: ${testResults.passed + testResults.failed}`);
  log(`Passed: ${testResults.passed}`, 'green');
  log(`Failed: ${testResults.failed}`, testResults.failed > 0 ? 'red' : 'green');

  const passRate = ((testResults.passed / (testResults.passed + testResults.failed)) * 100).toFixed(1);
  log(`Pass Rate: ${passRate}%`, passRate >= 80 ? 'green' : 'yellow');

  if (testResults.failed > 0) {
    log('\n❌ Failed Tests:', 'red');
    testResults.tests
      .filter(t => !t.passed)
      .forEach(t => log(`   - ${t.testName}${t.message ? ': ' + t.message : ''}`, 'red'));
  }

  log('\n' + '='.repeat(50) + '\n', 'cyan');
}

// ======================================
// RUN
// ======================================

runTests().catch(error => {
  log(`\n❌ Fatal error: ${error.message}`, 'red');
  console.error(error);
  process.exit(1);
});
