const promptLoader = require('../prompts/promptLoader');

/**
 * Base class for all AI providers
 * Each provider must implement these methods
 */
class BaseAIProvider {
  constructor(name) {
    this.name = name;
    this.promptLoader = promptLoader;
  }

  /**
   * Analyze palm image and extract features
   * @param {string} imageUrl - URL of the palm image
   * @returns {Promise<object>} Palm features object
   */
  async analyzePalmImage(imageUrl) {
    throw new Error(`analyzePalmImage() must be implemented by ${this.name}`);
  }

  /**
   * Generate insight text from prompt
   * @param {string} prompt - The prompt for generating insight
   * @returns {Promise<string>} Generated insight text
   */
  async generateInsightText(prompt) {
    throw new Error(`generateInsightText() must be implemented by ${this.name}`);
  }

  /**
   * Test if the provider is available and configured
   * @returns {Promise<boolean>} True if provider is available
   */
  async isAvailable() {
    throw new Error(`isAvailable() must be implemented by ${this.name}`);
  }

  /**
   * Get provider name
   * @returns {string} Provider name
   */
  getName() {
    return this.name;
  }

  /**
   * Parse JSON from AI response (handles code blocks)
   * @param {string} responseText - Raw response from AI
   * @returns {object} Parsed JSON object
   */
  parseJSONResponse(responseText) {
    try {
      // Remove markdown code blocks if present
      let jsonText = responseText.trim();

      // Remove ```json and ``` markers
      jsonText = jsonText.replace(/^```json\s*/i, '');
      jsonText = jsonText.replace(/^```\s*/, '');
      jsonText = jsonText.replace(/\s*```$/,  '');

      // Parse JSON
      return JSON.parse(jsonText.trim());
    } catch (error) {
      console.error(`[${this.name}] Failed to parse JSON:`, error.message);
      console.error('Response text:', responseText.substring(0, 200));
      throw new Error(`Failed to parse AI response as JSON: ${error.message}`);
    }
  }

  /**
   * Log provider activity
   * @param {string} message - Log message
   * @param {string} level - Log level (info, warn, error)
   */
  log(message, level = 'info') {
    const prefix = `[${this.name}]`;
    const timestamp = new Date().toISOString();

    switch (level) {
      case 'error':
        console.error(`${timestamp} ${prefix} ERROR:`, message);
        break;
      case 'warn':
        console.warn(`${timestamp} ${prefix} WARN:`, message);
        break;
      default:
        console.log(`${timestamp} ${prefix}`, message);
    }
  }
}

module.exports = BaseAIProvider;
