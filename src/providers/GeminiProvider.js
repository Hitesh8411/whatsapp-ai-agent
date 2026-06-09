import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env.js";
import { AIProvider } from "./AIProvider.js";
import logger from "../config/logger.js";

export class GeminiProvider extends AIProvider {
  constructor() {
    super();
    this.ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
    this.modelName = "gemini-2.5-flash";
  }

  async generateResponse(systemContext, userMessage, history) {
    try {
      const contents = [
        ...history.map((msg) => ({
          role: msg.sender === "USER" ? "user" : "model",
          parts: [{ text: msg.content }],
        })),
        { role: "user", parts: [{ text: userMessage }] },
      ];

      const response = await this.ai.models.generateContent({
        model: this.modelName,
        contents,
        config: {
          systemInstruction: systemContext,
          temperature: 0.7,
        },
      });

      return response.text || "";
    } catch (error) {
      logger.error("Error in GeminiProvider.generateResponse:", {
        error: error.message,
      });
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

      const response = await this.ai.models.generateContent({
        model: this.modelName,
        contents: [{ role: "user", parts: [{ text: messageText }] }],
        config: {
          systemInstruction: systemPrompt,
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      });

      const responseText = response.text || "[]";
      try {
        const json = JSON.parse(responseText.trim());
        return Array.isArray(json) ? json : [];
      } catch (e) {
        logger.warn("Failed parsing JSON in Gemini extractMemory response:", {
          text: responseText,
          error: e.message,
        });
        return [];
      }
    } catch (error) {
      logger.error("Error in GeminiProvider.extractMemory:", {
        error: error.message,
      });
      return [];
    }
  }
}
