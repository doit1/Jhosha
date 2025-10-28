// Test follow-up question feature
require('dotenv').config();
const { generateChatInsight } = require('./controllers/chatController');

const sessionId = '4b088806-7f56-4418-86e0-8f3134ac2c85';
const userId = '8c5d6882-cace-4352-ba9b-e1a33c3745b6';

// Test questions
const testQuestions = [
  "What does my career path look like based on my palm reading?",
  "Tell me more about my love life and relationships",
  "What are my strengths and weaknesses?"
];

// Mock request and response
function createMockReqRes(question) {
  const req = {
    params: { sessionId },
    body: { question },
    user: { id: userId }
  };

  const res = {
    statusCode: 200,
    status: function(code) {
      this.statusCode = code;
      return this;
    },
    json: function(data) {
      console.log('\n📊 RESPONSE:\n');
      console.log('Status:', this.statusCode);
      console.log('\n' + JSON.stringify(data, null, 2));

      if (data.success && data.data) {
        console.log('\n✅ Follow-up question answered successfully!');
        console.log('\n--- INSIGHT RESPONSE ---\n');
        console.log(data.data.insight);
        console.log('\n--- DETECTED TOPICS ---');
        console.log(data.data.detected_topics?.join(', ') || 'None');
        console.log('\n' + '='.repeat(80));
      }
    }
  };

  return { req, res };
}

async function testFollowUpQuestion(question, index) {
  console.log('\n' + '='.repeat(80));
  console.log(`\n🔮 TEST ${index + 1}: Follow-up Question`);
  console.log('='.repeat(80));
  console.log(`\nSession: ${sessionId}`);
  console.log(`Question: "${question}"\n`);
  console.log('Processing... (this may take 10-20 seconds)\n');

  const { req, res } = createMockReqRes(question);

  try {
    await generateChatInsight(req, res);
  } catch (error) {
    console.error('\n❌ ERROR:', error.message);
    console.error(error);
  }
}

async function runTests() {
  console.log('\n🚀 Testing Follow-up Question Feature\n');
  console.log('='.repeat(80));

  // Test first question
  await testFollowUpQuestion(testQuestions[0], 0);

  console.log('\n\n✨ Test Complete!\n');
  console.log('You can test more questions by running:');
  console.log('node test-followup-question.js\n');
}

runTests();
