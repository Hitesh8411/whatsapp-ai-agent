import { env } from '../config/env.js';
import { OpenAIProvider } from './OpenAIProvider.js';
import { GeminiProvider } from './GeminiProvider.js';
import { ClaudeProvider } from './ClaudeProvider.js';
import logger from '../config/logger.js';

let providerInstance = null;

export class AIProviderFactory {
  /**
   * Resolves and returns the singleton instance of the configured AI Provider.
   * @returns {import('./AIProvider.js').AIProvider}
   */
  static getProvider() {
    if (providerInstance) {
      return providerInstance;
    }

    const providerType = env.AI_PROVIDER;
    logger.info(`Initializing AI provider: ${providerType.toUpperCase()}`);

    switch (providerType) {
      case 'openai':
        providerInstance = new OpenAIProvider();
        break;
      case 'gemini':
        providerInstance = new GeminiProvider();
        break;
      case 'claude':
        providerInstance = new ClaudeProvider();
        break;
      default:
        logger.error(`Unsupported provider type: "${providerType}". Falling back to GEMINI.`);
        providerInstance = new GeminiProvider();
        break;
    }

    return providerInstance;
  }
}
