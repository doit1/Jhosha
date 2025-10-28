const Groq = require('groq-sdk');
const BaseAIProvider = require('./baseProvider');

class GroqProvider extends BaseAIProvider {
  constructor() {
    super('Groq');

    this.apiKey = process.env.GROQ_API_KEY;
    this.visionModel = process.env.GROQ_VISION_MODEL || 'llama-3.2-90b-vision-preview';
    this.textModel = process.env.GROQ_TEXT_MODEL || 'llama-3.3-70b-versatile';

    if (this.apiKey) {
      this.client = new Groq({ apiKey: this.apiKey });
    }
  }

  /**
   * Check if Groq is available and configured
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
   * Analyze palm image using Groq's vision model
   */
  async analyzePalmImage(imageUrl) {
    this.log(`Analyzing palm image: ${imageUrl.substring(0, 50)}...`);

    try {
      const systemPrompt = this.promptLoader.getSystemInstruction();
      const analysisPrompt = this.promptLoader.getPalmAnalysisPrompt();

      const completion = await this.client.chat.completions.create({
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
        model: this.visionModel,
        temperature: 0.7,
        max_tokens: 2000
      });

      const responseText = completion.choices[0]?.message?.content;

      if (!responseText) {
        throw new Error('Empty response from Groq');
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
   * Generate insight text using Groq's text model
   */
  async generateInsightText(prompt) {
    this.log('Generating insight text...');

    try {
      const systemPrompt = this.promptLoader.getSystemInstruction();

      const completion = await this.client.chat.completions.create({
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
        model: this.textModel,
        temperature: 0.8,
        max_tokens: 1500
      });

      const responseText = completion.choices[0]?.message?.content;

      if (!responseText) {
        throw new Error('Empty response from Groq');
      }

      this.log(`Generated insight (${responseText.length} characters)`);

      return responseText;
    } catch (error) {
      this.log(`Insight generation failed: ${error.message}`, 'error');
      throw error;
    }
  }
}

module.exports = GroqProvider;
