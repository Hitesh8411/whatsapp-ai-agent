import Anthropic from '@anthropic-ai/sdk';
import { env } from '../config/env.js';
import { AIProvider } from './AIProvider.js';
import logger from '../config/logger.js';

export class ClaudeProvider extends AIProvider {
  constructor() {
    super();
    this.client = new Anthropic({
      apiKey: env.CLAUDE_API_KEY,
    });
    this.model = 'claude-3-5-sonnet-20241022';
  }

  async generateResponse(systemContext, userMessage, history) {
    try {
      const messages = [
        ...history.map((msg) => ({
          role: msg.sender === 'USER' ? 'user' : 'assistant',
          content: msg.content,
        })),
        { role: 'user', content: userMessage },
      ];

      const response = await this.client.messages.create({
        model: this.model,
        system: systemContext,
        messages,
        max_tokens: 1024,
        temperature: 0.7,
      });

      return response.content[0]?.text || '';
    } catch (error) {
      logger.error('Error in ClaudeProvider.generateResponse:', { error: error.message });
      throw error;
    }
  }

  async extractMemory(messageText) {
    try {
      const systemPrompt = `You are a memory extractor system. Analyze the user's statement for any facts they want you to remember (such as project requirements, deadlines, notes, client information, tasks, or preferences).
Extract these facts into a structured JSON array.
Each item in the array must be an object with:
- "type": a short string classification (e.g. "deadline", "note", "preference", "project_requirement")
- "content": the specific detail to remember (concise but complete, preserving dates and names)

Example statement: "Remember that our project deadline is 20 June"
Output: [{"type": "deadline", "content": "Project deadline is 20 June"}]

Example statement: "I prefer working on mornings"
Output: [{"type": "preference", "content": "User prefers working on mornings"}]

If there are no facts worth remembering, return an empty array [].
You MUST output raw JSON only. Do not wrap the JSON in markdown code blocks like \`\`\`json.`;

      const response = await this.client.messages.create({
        model: this.model,
        system: systemPrompt,
        messages: [{ role: 'user', content: messageText }],
        max_tokens: 1024,
        temperature: 0.1,
      });

      const responseText = response.content[0]?.text || '[]';
      try {
        const cleanedText = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
        const json = JSON.parse(cleanedText);
        return Array.isArray(json) ? json : [];
      } catch (e) {
        logger.warn('Failed parsing JSON in Claude extractMemory response:', { text: responseText, error: e.message });
        return [];
      }
    } catch (error) {
      logger.error('Error in ClaudeProvider.extractMemory:', { error: error.message });
      return [];
    }
  }
}
