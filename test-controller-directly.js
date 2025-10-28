// Test the insights controller directly
const { getInsights } = require('./controllers/insightsController');

// Mock request and response objects
const req = {
  params: {
    sessionId: '4b088806-7f56-4418-86e0-8f3134ac2c85'
  },
  user: {
    id: '8c5d6882-cace-4352-ba9b-e1a33c3745b6'
  }
};

const res = {
  status: function(code) {
    this.statusCode = code;
    return this;
  },
  json: function(data) {
    console.log('\n📊 CONTROLLER RESPONSE:\n');
    console.log('Status Code:', this.statusCode || 200);
    console.log('\nResponse Data:');
    console.log(JSON.stringify(data, null, 2));

    if (data.success && data.data.insights) {
      console.log(`\n✅ Successfully retrieved ${data.data.insights.length} insights!`);
      console.log('\n📝 Insights Summary:\n');
      data.data.insights.forEach((insight, i) => {
        console.log(`${i + 1}. ${insight.category}`);
        console.log(`   - Free: ${insight.is_free}`);
        console.log(`   - Created: ${insight.created_at}`);
        console.log(`   - Content length: ${insight.insight?.length || 0} chars\n`);
      });
    }
  }
};

console.log('\n🧪 Testing Insights Controller\n');
console.log('Session ID:', req.params.sessionId);
console.log('User ID:', req.user.id);
console.log('');

getInsights(req, res);
