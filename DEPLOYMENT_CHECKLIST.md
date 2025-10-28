# 🚀 Chat Feature - Deployment Checklist

## ✅ Pre-Deployment Checklist

Use this checklist to deploy the chat feature to production.

---

## 📋 Step 1: Database Migration

### Action Required: ✅
Run the SQL migration in your Supabase SQL Editor

**File Location:**
```
/Users/ekincare/Documents/jhosha/SUPABASE_MIGRATION_CHAT.sql
```

**What it does:**
- Adds 3 columns to `insights` table
- Creates indexes for performance
- Creates `chat_history` view

**Verification:**
```sql
-- Check columns were added
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'insights'
AND column_name IN ('user_question', 'detected_topics', 'insight_type');

-- Should return 3 rows
```

**Status:** ⬜ Not Started | ⬜ In Progress | ⬜ Completed

---

## 📋 Step 2: Environment Variables

### Action Required: ✅
Add OpenAI API key to `.env` file

```env
# Required for chat feature
OPENAI_API_KEY=sk-proj-your-api-key-here

# Optional (has defaults)
OPENAI_VISION_MODEL=gpt-4o
OPENAI_TEXT_MODEL=gpt-4o-mini
```

**Get API Key:**
1. Go to https://platform.openai.com/api-keys
2. Create new secret key
3. Copy and paste into `.env`

**Verification:**
```bash
# Check .env file
grep OPENAI_API_KEY .env

# Should show: OPENAI_API_KEY=sk-proj-...
```

**Status:** ⬜ Not Started | ⬜ In Progress | ⬜ Completed

---

## 📋 Step 3: Install Dependencies (If Needed)

### Action Required: ✅
Ensure `openai` package is installed

```bash
# Check if installed
npm list openai

# If not installed:
npm install openai
```

**Status:** ⬜ Not Started | ⬜ In Progress | ⬜ Completed

---

## 📋 Step 4: Restart Server

### Action Required: ✅
Restart the server to load new routes

```bash
# Stop current server (Ctrl+C in terminal)

# Restart
npm start

# Or if using PM2:
pm2 restart jhosha
```

**Verification:**
```bash
# Test chat endpoint exists
curl http://localhost:3000/api/insights/chat/test-id

# Should return 401 Unauthorized (not 404 Route not found)
```

**Status:** ⬜ Not Started | ⬜ In Progress | ⬜ Completed

---

## 📋 Step 5: Test Basic Functionality

### Action Required: ✅
Run manual tests

```bash
node tests/manual-chat-tests.js
```

**Expected Results:**
- Topic detection: 8/8 tests pass
- Auth tests: Should return proper error codes
- Minimum 80% pass rate overall

**Status:** ⬜ Not Started | ⬜ In Progress | ⬜ Completed

---

## 📋 Step 6: Create Test User & Session

### Action Required: ✅
Create a test user and complete session for integration testing

```bash
# 1. Create test user
curl -X POST http://localhost:3000/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "email": "chattest@yourdomain.com",
    "password": "SecurePass123!",
    "full_name": "Chat Test User",
    "gender": "male",
    "date_of_birth": "1990-01-01"
  }'

# 2. Login to get token
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "chattest@yourdomain.com",
    "password": "SecurePass123!"
  }'

# Save the access_token for next steps
```

**Status:** ⬜ Not Started | ⬜ In Progress | ⬜ Completed

---

## 📋 Step 7: Test Full Chat Flow

### Action Required: ✅
Test end-to-end chat functionality

```bash
# Set your token
TOKEN="your-jwt-token-here"

# 1. Create session
SESSION_ID=$(curl -X POST http://localhost:3000/api/scan/create-session \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" | jq -r '.data.session_id')

echo "Session ID: $SESSION_ID"

# 2. Upload left hand (use a real palm image)
curl -X POST http://localhost:3000/api/scan/upload/$SESSION_ID \
  -H "Authorization: Bearer $TOKEN" \
  -F "image=@/path/to/left-palm.jpg" \
  -F "hand_type=left"

# 3. Upload right hand
curl -X POST http://localhost:3000/api/scan/upload/$SESSION_ID \
  -H "Authorization: Bearer $TOKEN" \
  -F "image=@/path/to/right-palm.jpg" \
  -F "hand_type=right"

# 4. Generate initial insights
curl -X POST http://localhost:3000/api/insights/generate/$SESSION_ID \
  -H "Authorization: Bearer $TOKEN"

# 5. TEST CHAT - Ask a question!
curl -X POST http://localhost:3000/api/insights/chat/$SESSION_ID \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "question": "What does my palm say about my career and love life?"
  }' | jq .

# 6. Verify response
# Should return:
# - success: true
# - detected_topics: ["career", "love"]
# - insight: (AI-generated insight)
# - credits_remaining: (number)
```

**Expected Response:**
```json
{
  "success": true,
  "message": "Chat insight generated successfully",
  "data": {
    "insight_id": "uuid-here",
    "session_id": "session-uuid",
    "user_question": "What does my palm say about my career and love life?",
    "detected_topics": ["career", "love"],
    "topic_names": ["Career & Success", "Love & Relationships"],
    "insight": "Looking at your fate line in both palms...",
    "credits_used": 1,
    "credits_remaining": 2,
    "created_at": "2025-10-27T..."
  }
}
```

**Status:** ⬜ Not Started | ⬜ In Progress | ⬜ Completed

---

## 📋 Step 8: Test Chat History

### Action Required: ✅
Verify chat history retrieval

```bash
# Get chat history
curl -X GET http://localhost:3000/api/insights/chat/$SESSION_ID/history \
  -H "Authorization: Bearer $TOKEN" | jq .
```

**Expected Response:**
```json
{
  "success": true,
  "message": "Chat history retrieved successfully",
  "data": {
    "session_id": "session-uuid",
    "total_insights": 4,
    "history": [
      {
        "id": "uuid",
        "type": "generated",
        "question": null,
        "insight": "Initial insight...",
        "topics": null,
        "category": "Life Path",
        "created_at": "..."
      },
      {
        "id": "uuid",
        "type": "chat",
        "question": "What about my career?",
        "insight": "Your career shows...",
        "topics": ["career"],
        "topic_names": ["Career & Success"],
        "category": null,
        "created_at": "..."
      }
    ]
  }
}
```

**Status:** ⬜ Not Started | ⬜ In Progress | ⬜ Completed

---

## 📋 Step 9: Monitor OpenAI Costs

### Action Required: ✅
Set up cost monitoring

**Initial Cost Estimate:**
- ~$0.03 per chat question (gpt-4o with high-detail images)
- ~$0.006 per question (if using gpt-4o-mini or low-detail)

**Monitoring:**
1. Go to https://platform.openai.com/usage
2. Set up usage alerts
3. Monitor daily costs

**Optimization Options:**
```javascript
// In controllers/chatController.js, change:

// Option 1: Use low detail for images (cheaper)
image_url: {
  url: leftHandImage,
  detail: 'low' // Change from 'high' to 'low'
}

// Option 2: Use gpt-4o-mini (cheaper)
model: 'gpt-4o-mini' // Change from 'gpt-4o'

// Option 3: Reduce max_tokens
max_tokens: 400 // Change from 800
```

**Status:** ⬜ Not Started | ⬜ In Progress | ⬜ Completed

---

## 📋 Step 10: Update Frontend

### Action Required: ✅
Integrate chat feature in frontend

**New Endpoints Available:**
```
POST /api/insights/chat/:sessionId
GET  /api/insights/chat/:sessionId/history
```

**Frontend Integration:**
```javascript
// Ask a question
async function askQuestion(sessionId, question) {
  const res = await fetch(`/api/insights/chat/${sessionId}`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ question })
  });

  const data = await res.json();

  if (data.success) {
    return {
      insight: data.data.insight,
      topics: data.data.topic_names,
      creditsRemaining: data.data.credits_remaining
    };
  }
}

// Get history
async function getChatHistory(sessionId) {
  const res = await fetch(`/api/insights/chat/${sessionId}/history`, {
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  const data = await res.json();
  return data.data.history;
}
```

**Status:** ⬜ Not Started | ⬜ In Progress | ⬜ Completed

---

## 📋 Step 11: Production Deployment

### Action Required: ✅
Deploy to production environment

**Pre-deployment:**
- [ ] Run migration on production database
- [ ] Add OpenAI API key to production env vars
- [ ] Test on staging environment first
- [ ] Set up error monitoring (Sentry, etc.)
- [ ] Configure rate limiting (optional)

**Deployment:**
```bash
# If using Vercel/Heroku/Railway
git add .
git commit -m "feat: Add AI chat feature with multi-topic support"
git push origin main

# If using PM2
pm2 reload jhosha
pm2 save

# If using Docker
docker build -t jhosha-backend .
docker push your-registry/jhosha-backend:latest
```

**Post-deployment verification:**
```bash
# Test production endpoint
curl -X POST https://your-domain.com/api/insights/chat/test-id \
  -H "Content-Type: application/json" \
  -d '{"question":"test"}'

# Should return 401 (auth required), not 404
```

**Status:** ⬜ Not Started | ⬜ In Progress | ⬜ Completed

---

## 📋 Step 12: Documentation Update

### Action Required: ✅
Update API documentation

**Add to API docs:**
- New chat endpoints
- Request/response examples
- Topic list
- Error codes
- Rate limits

**Documentation files created:**
- ✅ `CHAT_FEATURE_IMPLEMENTATION.md` - Complete technical docs
- ✅ `CHAT_QUICK_START.md` - Quick reference
- ✅ `TEST_RESULTS_SUMMARY.md` - Test coverage
- ✅ `DEPLOYMENT_CHECKLIST.md` - This file

**Status:** ⬜ Not Started | ⬜ In Progress | ⬜ Completed

---

## 🎯 Final Verification Checklist

Before marking deployment complete, verify:

- [ ] Database migration executed successfully
- [ ] OpenAI API key configured and working
- [ ] Server restarted and routes accessible
- [ ] Tests passing (minimum 80%)
- [ ] Test user created and functional
- [ ] Full chat flow working (create session → upload → generate → chat)
- [ ] Chat history retrieval working
- [ ] Credits deducted correctly
- [ ] Topic detection working (all 8 topics)
- [ ] Error handling tested
- [ ] OpenAI costs monitored
- [ ] Frontend integrated
- [ ] Production deployed
- [ ] Documentation updated

---

## 📊 Success Metrics

Track these metrics after deployment:

### Technical Metrics
- [ ] API response time < 5 seconds (OpenAI call)
- [ ] Error rate < 1%
- [ ] Topic detection accuracy > 95%
- [ ] Zero contradictions in responses

### Business Metrics
- [ ] Chat usage rate (questions per session)
- [ ] Credit conversion (free → paid)
- [ ] User satisfaction
- [ ] Average questions per user

---

## 🆘 Troubleshooting

### Issue: Route not found (404)
**Solution:** Restart server to load new routes

### Issue: "Insufficient credits"
**Solution:**
```sql
UPDATE user_profiles SET free_credits = 10 WHERE id = 'user-id';
```

### Issue: OpenAI API error
**Solution:**
1. Check API key is valid
2. Check account has credits
3. Verify rate limits not exceeded

### Issue: Palm images not found
**Solution:**
1. Verify session status is 'analyzed'
2. Check both palm_scans exist with status='complete'
3. Verify image URLs are accessible

### Issue: Topics not detected
**Solution:**
1. Check question contains topic keywords
2. Verify AI fallback working (needs OpenAI key)
3. Check logs for errors

---

## 📞 Support

**Documentation:**
- Technical: `CHAT_FEATURE_IMPLEMENTATION.md`
- Quick Start: `CHAT_QUICK_START.md`
- Tests: `TEST_RESULTS_SUMMARY.md`

**Code Locations:**
- Controller: `/controllers/chatController.js`
- Routes: `/routes/insights.js`
- Topic Detection: `/utils/topicDetection.js`
- Prompts: `/utils/prompts/topics/`

---

## ✅ Deployment Sign-off

**Deployed By:** ________________

**Deployment Date:** ________________

**Production URL:** ________________

**Verified By:** ________________

**Notes:**
_______________________________________
_______________________________________
_______________________________________

---

**Checklist Version:** 1.0
**Last Updated:** October 27, 2025
**Status:** Ready for Deployment ✅
