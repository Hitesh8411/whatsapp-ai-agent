import prisma from '../config/db.js';
import logger from '../config/logger.js';

export class TaskService {
  /**
   * Create a new task for a user.
   * @param {Object} params
   * @param {string} params.userId - Internal user ID
   * @param {string} params.description - Task details
   * @param {Date|null} params.dueDate - Optional resolved due date
   * @returns {Promise<import('@prisma/client').Task>}
   */
  static async createTask({ userId, description, dueDate = null }) {
    try {
      const task = await prisma.task.create({
        data: {
          userId,
          description,
          dueDate,
          status: 'PENDING',
        },
      });
      logger.info(`Saved new Task for User [${userId}]: "${description}" | Due: ${dueDate ? dueDate.toISOString() : 'None'}`);
      return task;
    } catch (error) {
      logger.error(`Error in TaskService.createTask: ${error.message}`, { userId });
      throw error;
    }
  }

  /**
   * Retrieve all pending tasks for a specific user.
   * @param {string} userId - Internal user ID
   * @returns {Promise<import('@prisma/client').Task[]>}
   */
  static async getPendingTasks(userId) {
    try {
      return await prisma.task.findMany({
        where: {
          userId,
          status: 'PENDING',
        },
        orderBy: {
          createdAt: 'asc',
        },
      });
    } catch (error) {
      logger.error(`Error in TaskService.getPendingTasks: ${error.message}`, { userId });
      throw error;
    }
  }
}
