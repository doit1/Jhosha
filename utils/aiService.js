const GroqProvider = require('./providers/groqProvider');
const OpenAIProvider = require('./providers/openaiProvider');
const GeminiProvider = require('./providers/geminiProvider');

/**
 * AI Service with cascading fallback support
 * Priority: Groq (primary) → OpenAI (secondary) → Gemini (tertiary)
 */
class AIService {
  constructor() {
    this.providers = [
      new GroqProvider(),
      new OpenAIProvider(),
      new GeminiProvider()
    ];

    this.currentProvider = null;
    this.initialized = false;
  }

  /**
   * Initialize the service by finding first available provider
   */
  async initialize() {
    if (this.initialized) {
      return;
    }

    console.log('🤖 Initializing AI Service...');

    for (const provider of this.providers) {
      console.log(`   Checking ${provider.getName()}...`);

      if (await provider.isAvailable()) {
        this.currentProvider = provider;
        console.log(`✅ Using ${provider.getName()} as primary provider`);
        this.initialized = true;
        return;
      }
    }

    throw new Error('No AI providers available! Please configure at least one provider.');
  }

  /**
   * Get current active provider
   */
  getCurrentProvider() {
    return this.currentProvider;
  }

  /**
   * Execute operation with automatic fallback
   * @param {string} operation - Operation name
   * @param {function} fn - Function to execute
   * @param  {...any} args - Arguments to pass to function
   */
  async executeWithFallback(operation, fn, ...args) {
    const errors = [];

    for (const provider of this.providers) {
      try {
        provider.log(`Attempting ${operation}...`);
        const result = await fn.call(provider, ...args);
        return result;
      } catch (error) {
        const errorMsg = `${provider.getName()} failed: ${error.message}`;
        errors.push(errorMsg);
        provider.log(errorMsg, 'error');

        // Continue to next provider
        continue;
      }
    }

    // All providers failed
    const errorMessage = `All providers failed for ${operation}:\n${errors.join('\n')}`;
    console.error('❌', errorMessage);
    throw new Error(errorMessage);
  }

  /**
   * Analyze palm image with automatic fallback
   * @param {string} imageUrl - URL of palm image
   * @returns {Promise<object>} Palm features
   */
  async analyzePalmImage(imageUrl) {
    await this.initialize();

    return this.executeWithFallback(
      'palm analysis',
      async function(url) {
        return await this.analyzePalmImage(url);
      },
      imageUrl
    );
  }

  /**
   * Generate insight text with automatic fallback
   * @param {string} prompt - Prompt for insight generation
   * @returns {Promise<string>} Generated insight text
   */
  async generateInsightText(prompt) {
    await this.initialize();

    return this.executeWithFallback(
      'insight generation',
      async function(promptText) {
        return await this.generateInsightText(promptText);
      },
      prompt
    );
  }

  /**
   * Get statistics about provider usage
   */
  getStats() {
    return {
      providers: this.providers.map(p => ({
        name: p.getName(),
        isConfigured: p.apiKey ? true : false
      })),
      currentProvider: this.currentProvider?.getName() || 'None'
    };
  }
}

// Export singleton instance
module.exports = new AIService();
