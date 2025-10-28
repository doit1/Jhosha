const { GoogleGenerativeAI } = require('@google/generative-ai');
const BaseAIProvider = require('./baseProvider');

class GeminiProvider extends BaseAIProvider {
  constructor() {
    super('Gemini');

    this.apiKey = process.env.GEMINI_API_KEY;
    this.model = process.env.GEMINI_MODEL || 'gemini-2.0-flash-exp';

    if (this.apiKey) {
      this.genAI = new GoogleGenerativeAI(this.apiKey);
    }
  }

  /**
   * Check if Gemini is available and configured
   */
  async isAvailable() {
    if (!this.apiKey) {
      this.log('API key not configured', 'warn');
      return false;
    }

    try {
      // Test with a simple request
      const model = this.genAI.getGenerativeModel({ model: this.model });
      await model.generateContent('test');
      return true;
    } catch (error) {
      this.log(`Availability check failed: ${error.message}`, 'error');
      return false;
    }
  }

  /**
   * Analyze palm image using Gemini's vision capabilities
   */
  async analyzePalmImage(imageUrl) {
    this.log(`Analyzing palm image: ${imageUrl.substring(0, 50)}...`);

    try {
      const systemPrompt = this.promptLoader.getSystemInstruction();
      const analysisPrompt = this.promptLoader.getPalmAnalysisPrompt();

      // Fetch image and convert to base64
      const response = await fetch(imageUrl);
      const imageBuffer = await response.arrayBuffer();
      const base64Image = Buffer.from(imageBuffer).toString('base64');

      // Detect MIME type from URL or default to jpeg
      const mimeType = imageUrl.includes('.png') ? 'image/png' : 'image/jpeg';

      const model = this.genAI.getGenerativeModel({
        model: this.model,
        systemInstruction: systemPrompt
      });

      const result = await model.generateContent([
        { inlineData: { data: base64Image, mimeType } },
        analysisPrompt
      ]);

      const responseText = result.response.text();

      if (!responseText) {
        throw new Error('Empty response from Gemini');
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
   * Generate insight text using Gemini
   */
  async generateInsightText(prompt) {
    this.log('Generating insight text...');

    try {
      const systemPrompt = this.promptLoader.getSystemInstruction();

      const model = this.genAI.getGenerativeModel({
        model: this.model,
        systemInstruction: systemPrompt
      });

      const result = await model.generateContent(prompt);
      const responseText = result.response.text();

      if (!responseText) {
        throw new Error('Empty response from Gemini');
      }

      this.log(`Generated insight (${responseText.length} characters)`);

      return responseText;
    } catch (error) {
      this.log(`Insight generation failed: ${error.message}`, 'error');
      throw error;
    }
  }
}

module.exports = GeminiProvider;
