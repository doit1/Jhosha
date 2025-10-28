# AI Provider Setup Guide

## Overview

The Jhosha Palm Reading backend now supports **multiple AI providers** with automatic cascading fallback:

1. **Groq** (Primary) - Fast, cost-effective, llama-3.2-90b-vision
2. **OpenAI** (Secondary) - Reliable fallback, gpt-4o-mini
3. **Gemini** (Tertiary) - Final fallback, gemini-2.0-flash-exp

## Architecture

```
Request → AI Service Router
              ↓
         Try Groq
              ↓ (if fails)
         Try OpenAI
              ↓ (if fails)
         Try Gemini
              ↓ (if all fail)
         Return Error
```

## Configuration

### 1. Get API Keys

**Groq (Recommended Primary):**
- Sign up at: https://console.groq.com
- Get API key from dashboard
- Free tier available with generous limits

**OpenAI:**
- Sign up at: https://platform.openai.com
- Get API key from dashboard
- Requires billing setup

**Gemini (Already configured):**
- Already have key: `AIzaSyD9dyQwmPhYdKdGZBviOjTihMoXMZCTbpI`

### 2. Update .env File

```env
# Groq Configuration (PRIMARY)
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxxx
GROQ_VISION_MODEL=llama-3.2-90b-vision-preview
GROQ_TEXT_MODEL=llama-3.3-70b-versatile

# OpenAI Configuration (SECONDARY FALLBACK)
OPENAI_API_KEY=sk-proj-xxxxxxxxxxxx
OPENAI_VISION_MODEL=gpt-4o-mini
OPENAI_TEXT_MODEL=gpt-4o-mini

# Gemini Configuration (TERTIARY FALLBACK)
GEMINI_API_KEY=AIzaSyD9dyQwmPhYdKdGZBviOjTihMoXMZCTbpI
GEMINI_MODEL=gemini-2.0-flash-exp
```

## How It Works

### Automatic Fallback

The system automatically tries providers in order:

```javascript
const aiService = require('./utils/aiService');

// This will use Groq, falling back to OpenAI, then Gemini
const palmFeatures = await aiService.analyzePalmImage(imageUrl);
const insight = await aiService.generateInsightText(prompt);
```

### Prompt Management

All prompts are stored in template files:

```
utils/prompts/templates/
├── system_instruction.txt     - System role for AI
├── palm_analysis.txt          - Palm analysis instructions
└── insight_generation.txt     - Insight generation template
```

**To change prompts:** Edit the `.txt` files - no code changes needed!

## Provider Comparison

| Provider | Speed | Cost | Vision | Text Quality | Availability |
|----------|-------|------|--------|--------------|--------------|
| **Groq** | ⚡⚡⚡ | 💰 | ✅ llama-3.2-90b | ⭐⭐⭐⭐ | High |
| **OpenAI** | ⚡⚡ | 💰💰 | ✅ gpt-4o-mini | ⭐⭐⭐⭐⭐ | Very High |
| **Gemini** | ⚡⚡ | 💰 | ✅ gemini-2.0 | ⭐⭐⭐⭐ | High |

### Recommended Setup

**For Development:**
```env
GROQ_API_KEY=your-key        # Primary (fast + free tier)
OPENAI_API_KEY=your-key      # Fallback (reliable)
GEMINI_API_KEY=your-key      # Already configured
```

**For Production:**
```env
GROQ_API_KEY=your-key        # Primary (cost-effective)
OPENAI_API_KEY=your-key      # Fallback (high availability)
GEMINI_API_KEY=your-key      # Last resort
```

## Testing

### Test Groq Connection

```bash
node -e "
const GroqProvider = require('./utils/providers/groqProvider');
const provider = new GroqProvider();

provider.isAvailable().then(available => {
  console.log('Groq available:', available);
  process.exit(0);
});
"
```

### Test Full Fallback Chain

```bash
node -e "
const aiService = require('./utils/aiService');

aiService.initialize().then(() => {
  console.log('Current provider:', aiService.getCurrentProvider().getName());
  console.log('Stats:', aiService.getStats());
  process.exit(0);
});
"
```

### Test Palm Analysis

```bash
# Run the existing test
node -e "
const aiService = require('./utils/aiService');

const imageUrl = 'https://example.com/palm.jpg';

aiService.analyzePalmImage(imageUrl)
  .then(features => {
    console.log('Analysis successful!');
    console.log('Features:', Object.keys(features));
  })
  .catch(error => {
    console.error('Error:', error.message);
  })
  .finally(() => process.exit(0));
"
```

## Troubleshooting

### Issue: "No AI providers available"

**Solution:** At least one provider must be configured. Add API key to `.env`:
```env
GROQ_API_KEY=your-key-here
```

### Issue: Provider fails silently

**Solution:** Check logs for provider-specific errors:
```
[Groq] ERROR: Failed to analyze palm image
[OpenAI] Attempting palm analysis...
```

### Issue: All providers fail

**Solution:** Check:
1. API keys are valid
2. Billing is set up (OpenAI)
3. Rate limits not exceeded
4. Internet connection working
5. Image URLs are accessible

## Cost Optimization

### Groq (Recommended)
- **Free Tier:** 14,400 requests/day
- **Cost:** Free or very low
- **Best for:** Development, testing, production

### OpenAI
- **Cost:** ~$0.00015 per request (gpt-4o-mini)
- **Best for:** Fallback when Groq unavailable

### Gemini
- **Free Tier:** 1500 requests/day
- **Cost:** Free within limits
- **Best for:** Final fallback

## Monitoring

Check which provider is being used:

```javascript
const aiService = require('./utils/aiService');
await aiService.initialize();

console.log('Current provider:', aiService.getCurrentProvider().getName());
console.log('All providers:', aiService.getStats());
```

## Advanced: Custom Provider

To add a new provider (e.g., Anthropic Claude):

1. Create `utils/providers/claudeProvider.js`:
```javascript
const BaseAIProvider = require('./baseProvider');

class ClaudeProvider extends BaseAIProvider {
  constructor() {
    super('Claude');
    // Initialize Claude client
  }

  async analyzePalmImage(imageUrl) {
    // Implement using Claude API
  }

  async generateInsightText(prompt) {
    // Implement using Claude API
  }

  async isAvailable() {
    // Test Claude connection
  }
}

module.exports = ClaudeProvider;
```

2. Add to `utils/aiService.js`:
```javascript
const ClaudeProvider = require('./providers/claudeProvider');

this.providers = [
  new GroqProvider(),
  new ClaudeProvider(),  // Add here
  new OpenAIProvider(),
  new GeminiProvider()
];
```

## Summary

✅ **Easy Setup:** Just add API keys to `.env`
✅ **Automatic Fallback:** No code changes needed
✅ **Cost Effective:** Use free Groq tier
✅ **Reliable:** Multiple providers ensure uptime
✅ **Flexible Prompts:** Edit .txt files, no code changes

Your palm reading service now has enterprise-grade reliability! 🎉
