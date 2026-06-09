import OpenAI from 'openai';
import { env } from '../config/env.js';
import { AIProvider } from './AIProvider.js';
import logger from '../config/logger.js';

export class OpenAIProvider extends AIProvider {
  constructor() {
    super();
    this.client = new OpenAI({
      apiKey: env.OPENAI_API_KEY,
    });
    this.model = 'gpt-4o-mini';
  }

  async generateResponse(systemContext, userMessage, history) {
    try {
      const messages = [
        { role: 'system', content: systemContext },
        ...history.map((msg) => ({
          role: msg.sender === 'USER' ? 'user' : 'assistant',
          content: msg.content,
        })),
        { role: 'user', content: userMessage },
      ];

      const completion = await this.client.chat.completions.create({
        model: this.model,
        messages,
        temperature: 0.7,
      });

      return completion.choices[0].message.content || '';
    } catch (error) {
      logger.error('Error in OpenAIProvider.generateResponse:', { error: error.message });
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

Example statement: "Hi, how are you?"
Output: []

If there are no facts worth remembering, return an empty array [].
You MUST output raw JSON only. Do not wrap the JSON in markdown code blocks like \`\`\`json.`;

      const completion = await this.client.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: messageText },
        ],
        temperature: 0.1,
      });

      const responseText = completion.choices[0].message.content || '[]';
      try {
        const cleanedText = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
        const json = JSON.parse(cleanedText);
        return Array.isArray(json) ? json : [];
      } catch (e) {
        logger.warn('Failed parsing JSON in OpenAI extractMemory response:', { text: responseText, error: e.message });
        return [];
      }
    } catch (error) {
      logger.error('Error in OpenAIProvider.extractMemory:', { error: error.message });
      return [];
    }
  }
}
