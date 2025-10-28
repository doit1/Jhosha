const fs = require('fs');
const path = require('path');

class PromptLoader {
  constructor() {
    this.cache = {};
    this.promptsDir = path.join(__dirname, 'templates');
  }

  /**
   * Load a prompt from file
   * @param {string} promptName - Name of the prompt file (without .txt extension)
   * @returns {string} Prompt content
   */
  loadPrompt(promptName) {
    // Check cache first
    if (this.cache[promptName]) {
      return this.cache[promptName];
    }

    // Load from file
    const filePath = path.join(this.promptsDir, `${promptName}.txt`);

    if (!fs.existsSync(filePath)) {
      throw new Error(`Prompt file not found: ${filePath}`);
    }

    const content = fs.readFileSync(filePath, 'utf8');

    // Cache it
    this.cache[promptName] = content;

    return content;
  }

  /**
   * Fill prompt template with variables
   * @param {string} template - Prompt template with placeholders like {variable_name}
   * @param {object} variables - Object with variable values
   * @returns {string} Filled prompt
   */
  fillTemplate(template, variables) {
    return template.replace(/{(\w+(?:\.\w+)*)}/g, (match, path) => {
      // Support nested paths like {left_hand.life_line}
      const value = path.split('.').reduce((obj, key) => {
        if (obj && typeof obj === 'object' && key in obj) {
          return obj[key];
        }
        return undefined;
      }, variables);

      // If value is object, stringify it
      if (typeof value === 'object' && value !== null) {
        return JSON.stringify(value);
      }

      return value !== undefined ? value : match;
    });
  }

  /**
   * Get system instruction prompt
   * @returns {string}
   */
  getSystemInstruction() {
    return this.loadPrompt('system_instruction');
  }

  /**
   * Get palm analysis prompt
   * @returns {string}
   */
  getPalmAnalysisPrompt() {
    return this.loadPrompt('palm_analysis');
  }

  /**
   * Get insight generation prompt with filled variables
   * @param {object} variables - Variables to fill in the template
   * @returns {string}
   */
  getInsightPrompt(variables) {
    const template = this.loadPrompt('insight_generation');
    return this.fillTemplate(template, variables);
  }

  /**
   * Clear cache (useful for development/testing)
   */
  clearCache() {
    this.cache = {};
  }
}

// Export singleton instance
module.exports = new PromptLoader();
