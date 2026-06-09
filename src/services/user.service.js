import prisma from '../config/db.js';
import logger from '../config/logger.js';

export class UserService {
  /**
   * Find a user by their unique WhatsApp ID or create a new user record.
   * @param {string} whatsappId - User's phone number or WhatsApp ID
   * @param {string|null} name - User's WhatsApp profile name if available
   * @returns {Promise<import('@prisma/client').User>}
   */
  static async getOrCreateUser(whatsappId, name = null) {
    try {
      let user = await prisma.user.findUnique({
        where: { whatsappId },
      });

      if (!user) {
        user = await prisma.user.create({
          data: {
            whatsappId,
            name,
          },
        });
        logger.info(`Successfully created new user in DB: ${whatsappId}`);
      } else if (name && user.name !== name) {
        // Optionally update profile name if it changed
        user = await prisma.user.update({
          where: { id: user.id },
          data: { name },
        });
        logger.debug(`Updated profile name for user: ${whatsappId}`);
      }

      return user;
    } catch (error) {
      logger.error(`Error in UserService.getOrCreateUser: ${error.message}`, { whatsappId, name });
      throw error;
    }
  }

  /**
   * Fetch a user by database ID.
   * @param {string} id - The internal user ID
   * @returns {Promise<import('@prisma/client').User|null>}
   */
  static async getUserById(id) {
    try {
      return await prisma.user.findUnique({
        where: { id },
      });
    } catch (error) {
      logger.error(`Error in UserService.getUserById: ${error.message}`, { id });
      throw error;
    }
  }
}
