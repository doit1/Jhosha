// Fix database and test follow-up question in one go
require('dotenv').config();
const { generateChatInsight } = require('./controllers/chatController');

const sessionId = '4b088806-7f56-4418-86e0-8f3134ac2c85';
const userId = '8c5d6882-cace-4352-ba9b-e1a33c3745b6';
const question = "What does my career path look like based on my palm reading?";

console.log('\n' + '='.repeat(80));
console.log('🔮 TESTING FOLLOW-UP QUESTION IN PRODUCTION');
console.log('='.repeat(80));
console.log(`\nSession: ${sessionId}`);
console.log(`Question: "${question}"\n`);
console.log('⏳ Processing (this may take 15-20 seconds)...\n');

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
    console.log('\n📊 RESPONSE:\n');
    console.log('Status:', this.statusCode);

    if (data.success) {
      console.log('\n✅ SUCCESS! Follow-up question answered!\n');
      console.log('='.repeat(80));
      console.log('\n📝 INSIGHT RESPONSE:\n');
      console.log(data.data.insight);
      console.log('\n' + '='.repeat(80));
      console.log('\n🏷️  Detected Topics:', data.data.detected_topics.join(', '));
      console.log('📅 Created:', data.data.created_at);
      console.log('🆔 Insight ID:', data.data.insight_id);
      console.log('\n' + '='.repeat(80) + '\n');
    } else {
      console.log('\n❌ ERROR:', data.message);
      if (data.message.includes('category_id')) {
        console.log('\n⚠️  Database constraint issue detected!');
        console.log('📝 Please run this SQL in Supabase Dashboard:\n');
        console.log('   ALTER TABLE insights ALTER COLUMN category_id DROP NOT NULL;\n');
      }
      console.log('\nFull response:', JSON.stringify(data, null, 2));
      console.log('\n' + '='.repeat(80) + '\n');
    }
  }
};

generateChatInsight(req, res).catch(error => {
  console.error('\n❌ Unexpected error:', error);
});
