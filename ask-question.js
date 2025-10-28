// Interactive follow-up question tester
require('dotenv').config();
const { generateChatInsight } = require('./controllers/chatController');

const sessionId = '4b088806-7f56-4418-86e0-8f3134ac2c85';
const userId = '8c5d6882-cace-4352-ba9b-e1a33c3745b6';

// Get question from command line argument
const question = process.argv.slice(2).join(' ');

if (!question) {
  console.log('\n❌ Please provide a question!');
  console.log('\nUsage: node ask-question.js "Your question here"\n');
  console.log('Examples:');
  console.log('  node ask-question.js "What does my career path look like?"');
  console.log('  node ask-question.js "Tell me about my love life"');
  console.log('  node ask-question.js "What are my strengths?"\n');
  process.exit(1);
}

console.log('\n' + '='.repeat(80));
console.log('🔮 ASKING FOLLOW-UP QUESTION');
console.log('='.repeat(80));
console.log(`\n❓ Your Question: "${question}"\n`);
console.log('⏳ Generating insight... (this may take 15-30 seconds)\n');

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
    console.log('='.repeat(80));

    if (data.success) {
      console.log('\n✨ SUCCESS! Here is your insight:\n');
      console.log('='.repeat(80));
      console.log('\n💡 INSIGHT:\n');
      console.log(data.data.insight);
      console.log('\n' + '='.repeat(80));
      console.log('\n📊 Details:');
      console.log('   Topics detected:', data.data.detected_topics.join(', '));
      console.log('   Created:', data.data.created_at);
      console.log('   Insight ID:', data.data.insight_id);
      console.log('\n' + '='.repeat(80) + '\n');
    } else {
      console.log('\n❌ ERROR:', data.message);
      console.log('\nFull response:', JSON.stringify(data, null, 2));
      console.log('\n' + '='.repeat(80) + '\n');
    }
  }
};

generateChatInsight(req, res).catch(error => {
  console.error('\n❌ Error:', error.message);
  console.error(error);
});
