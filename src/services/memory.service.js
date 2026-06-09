import prisma from '../config/db.js';
import logger from '../config/logger.js';
import { AIProviderFactory } from '../providers/provider.factory.js';

export class MemoryService {
  /**
   * Scans incoming message via AI, extracts facts, and persists them to the DB.
   * Runs asynchronously to prevent blocking the user's chat response.
   *
   * @param {string} userId - Internal database User ID
   * @param {string} messageText - The user message content
   */
  static async extractAndStoreMemory(userId, messageText) {
    try {
      logger.debug(`Triggering memory extraction check for user: ${userId}`);
      const provider = AIProviderFactory.getProvider();
      
      const extracted = await provider.extractMemory(messageText);

      if (Array.isArray(extracted) && extracted.length > 0) {
        for (const item of extracted) {
          if (!item.content) continue;
          
          await prisma.memory.create({
            data: {
              userId,
              type: item.type || 'note',
              content: item.content,
            },
          });
          logger.info(`Saved new Memory for User [${userId}]: [Type: ${item.type}] -> "${item.content}"`);
        }
      }
    } catch (error) {
      logger.error(`Error in MemoryService.extractAndStoreMemory: ${error.message}`, { userId });
    }
  }

  /**
   * Retrieves memories that contain matching keywords from the user message,
   * falling back to the 10 most recent memories if no keywords are matched.
   *
   * @param {string} userId - Internal database User ID
   * @param {string} messageText - The user message content
   * @returns {Promise<import('@prisma/client').Memory[]>}
   */
  static async retrieveContextualMemories(userId, messageText) {
    try {
      const memories = await prisma.memory.findMany({
        where: { userId },
        orderBy: { updatedAt: 'desc' },
      });

      if (memories.length === 0) {
        return [];
      }

      // Parse keywords from message text (minimum word length of 3 to skip short stop words)
      const keywords = messageText
        .toLowerCase()
        .replace(/[^\w\s]/g, '')
        .split(/\s+/)
        .filter((word) => word.length >= 3);

      if (keywords.length === 0) {
        // Return recent 10 memories if query is empty or short
        return memories.slice(0, 10);
      }

      // Filter memories that match any keyword in either content or type
      const matched = memories.filter((mem) => {
        const contentLower = mem.content.toLowerCase();
        const typeLower = mem.type.toLowerCase();
        return keywords.some((word) => contentLower.includes(word) || typeLower.includes(word));
      });

      // Return matched memories up to 10. Fallback to 10 most recent if no match
      return matched.length > 0 ? matched.slice(0, 10) : memories.slice(0, 10);
    } catch (error) {
      logger.error(`Error in MemoryService.retrieveContextualMemories: ${error.message}`, { userId });
      return [];
    }
  }
}
