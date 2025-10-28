# 🚀 Chat Feature - Quick Start Guide

## ⚡ 3-Minute Setup

### 1. Run Database Migration
```sql
-- Execute in Supabase SQL Editor:
/Users/ekincare/Documents/jhosha/SUPABASE_MIGRATION_CHAT.sql
```

### 2. Add OpenAI API Key to .env
```bash
OPENAI_API_KEY=sk-proj-your-key-here
```

### 3. Restart Server
```bash
npm start
```

---

## 📡 API Endpoints

### Ask a Question
```bash
POST /api/insights/chat/:sessionId

Body:
{
  "question": "What does my palm say about my career?"
}

Response:
{
  "success": true,
  "data": {
    "insight": "Your fate line shows...",
    "detected_topics": ["career"],
    "credits_remaining": 2
  }
}
```

### Get Chat History
```bash
GET /api/insights/chat/:sessionId/history

Response:
{
  "success": true,
  "data": {
    "total_insights": 8,
    "history": [...]
  }
}
```

---

## 🎯 Supported Topics (8 Total)

1. **Career** - Job, work, profession, business
2. **Love** - Romance, dating, relationships
3. **Marriage** - Spouse, wedding, commitment
4. **Health** - Wellness, vitality, fitness
5. **Wealth** - Money, finance, prosperity
6. **Family** - Children, parents, relatives
7. **Personality** - Character, traits, talents
8. **Life Purpose** - Destiny, spirituality, calling

---

## 🧠 How It Works

1. User asks question
2. System detects topic(s) automatically
3. Fetches palm images + last 5 insights
4. Sends to OpenAI Vision API (gpt-4o)
5. Stores insight in database
6. Deducts 1 credit
7. Returns response

---

## 💡 Key Features

✅ **Multi-topic support** - Ask about "career and love" in one question
✅ **Context-aware** - Remembers last 5 insights
✅ **No contradictions** - Built-in consistency rules
✅ **Progressive revelation** - Each answer reveals NEW info
✅ **Automatic topic detection** - Keywords + AI fallback
✅ **Vision-powered** - Analyzes actual palm images each time

---

## 💰 Costs

~$0.03 per chat question (OpenAI gpt-4o with 2 high-detail images)

**Optimize:**
- Use `detail: 'low'` → $0.006 per question
- Use gpt-4o-mini → $0.006 per question

---

## 📁 Files Created

```
SUPABASE_MIGRATION_CHAT.sql          - Database migration
controllers/chatController.js         - Main chat logic
utils/topicDetection.js              - Topic detection
utils/prompts/templates/chat_base.txt - Base chat prompt
utils/prompts/topics/                - 8 topic prompts
  ├── career.txt
  ├── love.txt
  ├── marriage.txt
  ├── health.txt
  ├── wealth.txt
  ├── family.txt
  ├── personality.txt
  └── life_purpose.txt
routes/insights.js                   - Updated with chat routes
CHAT_FEATURE_IMPLEMENTATION.md       - Full documentation
```

---

## ✅ Testing

```bash
# Test single topic
curl -X POST http://localhost:3000/api/insights/chat/YOUR_SESSION_ID \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"question": "Tell me about my career"}'

# Test multi-topic
curl -X POST http://localhost:3000/api/insights/chat/YOUR_SESSION_ID \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"question": "What about career and love?"}'

# Get history
curl -X GET http://localhost:3000/api/insights/chat/YOUR_SESSION_ID/history \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

## 🐛 Troubleshooting

| Issue | Solution |
|-------|----------|
| "Insufficient credits" | Add credits in Supabase `user_profiles` table |
| "Session not found" | Verify session exists and status='analyzed' |
| "Question required" | Send non-empty question in request body |
| Images not loading | Check Supabase storage URLs are public |

---

**Ready to use!** 🎉

See `CHAT_FEATURE_IMPLEMENTATION.md` for complete documentation.
