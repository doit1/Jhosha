const OpenAI = require('openai');
const BaseAIProvider = require('./baseProvider');

class OpenAIProvider extends BaseAIProvider {
  constructor() {
    super('OpenAI');

    this.apiKey = process.env.OPENAI_API_KEY;
    this.visionModel = process.env.OPENAI_VISION_MODEL || 'gpt-4o-mini';
    this.textModel = process.env.OPENAI_TEXT_MODEL || 'gpt-4o-mini';

    if (this.apiKey) {
      this.client = new OpenAI({ apiKey: this.apiKey });
    }
  }

  /**
   * Check if OpenAI is available and configured
   */
  async isAvailable() {
    if (!this.apiKey) {
      this.log('API key not configured', 'warn');
      return false;
    }

    try {
      // Test with a simple request
      await this.client.chat.completions.create({
        messages: [{ role: 'user', content: 'test' }],
        model: this.textModel,
        max_tokens: 10
      });
      return true;
    } catch (error) {
      this.log(`Availability check failed: ${error.message}`, 'error');
      return false;
    }
  }

  /**
   * Analyze palm image using OpenAI's vision model
   */
  async analyzePalmImage(imageUrl) {
    this.log(`Analyzing palm image: ${imageUrl.substring(0, 50)}...`);

    try {
      const systemPrompt = this.promptLoader.getSystemInstruction();
      const analysisPrompt = this.promptLoader.getPalmAnalysisPrompt();

      const completion = await this.client.chat.completions.create({
        model: this.visionModel,
        messages: [
          {
            role: 'system',
            content: systemPrompt
          },
          {
            role: 'user',
            content: [
              { type: 'text', text: analysisPrompt },
              { type: 'image_url', image_url: { url: imageUrl } }
            ]
          }
        ],
        temperature: 0.7,
        max_tokens: 2000
      });

      const responseText = completion.choices[0]?.message?.content;

      if (!responseText) {
        throw new Error('Empty response from OpenAI');
      }

      this.log('Palm analysis completed successfully');

      // Parse JSON response
      return this.parseJSONResponse(responseText);
    } catch (error) {
      this.log(`Palm analysis failed: ${error.message}`, 'error');
      throw error;
    }
  }

  /**
   * Generate insight text using OpenAI's text model
   */
  async generateInsightText(prompt) {
    this.log('Generating insight text...');

    try {
      const systemPrompt = this.promptLoader.getSystemInstruction();

      const completion = await this.client.chat.completions.create({
        model: this.textModel,
        messages: [
          {
            role: 'system',
            content: systemPrompt
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.8,
        max_tokens: 1500
      });

      const responseText = completion.choices[0]?.message?.content;

      if (!responseText) {
        throw new Error('Empty response from OpenAI');
      }

      this.log(`Generated insight (${responseText.length} characters)`);

      return responseText;
    } catch (error) {
      this.log(`Insight generation failed: ${error.message}`, 'error');
      throw error;
    }
  }
}

module.exports = OpenAIProvider;
