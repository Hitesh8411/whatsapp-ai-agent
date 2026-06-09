import prisma from '../config/db.js';
import logger from '../config/logger.js';

export class MessageService {
  /**
   * Save a conversation message in the database.
   * @param {Object} params
   * @param {string} params.userId - Internal database User ID
   * @param {'USER'|'BOT'} params.sender - The sender type
   * @param {string} params.content - The message body text
   * @param {string|null} [params.whatsappMessageId] - The Meta WhatsApp message ID
   * @returns {Promise<import('@prisma/client').Message>}
   */
  static async saveMessage({ userId, sender, content, whatsappMessageId = null }) {
    try {
      const message = await prisma.message.create({
        data: {
          userId,
          sender,
          content,
          whatsappMessageId,
        },
      });
      logger.debug(`Saved message to DB: ${sender} -> User ${userId}`);
      return message;
    } catch (error) {
      logger.error(`Error in MessageService.saveMessage: ${error.message}`, { userId, sender });
      throw error;
    }
  }

  /**
   * Fetch recent message history for a user to provide context to the AI model.
   * @param {string} userId - Internal database User ID
   * @param {number} [limit=20] - Number of recent messages to fetch
   * @returns {Promise<import('@prisma/client').Message[]>}
   */
  static async getConversationHistory(userId, limit = 20) {
    try {
      return await prisma.message.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' }, // Get recent messages first
        take: limit,
      }).then(msgs => msgs.reverse()); // Sort back to chronological order
    } catch (error) {
      logger.error(`Error in MessageService.getConversationHistory: ${error.message}`, { userId });
      throw error;
    }
  }
}
