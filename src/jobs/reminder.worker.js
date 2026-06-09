import { Worker } from 'bullmq';
import prisma from '../config/db.js';
import redisConfig from '../config/redis.js';
import logger from '../config/logger.js';
import { WhatsappService } from '../services/whatsapp.service.js';
import { MessageService } from '../services/message.service.js';

/**
 * Initializes and starts the BullMQ Worker listening on the 'reminders' queue.
 * @returns {Worker}
 */
export const startReminderWorker = () => {
  const worker = new Worker(
    'reminders',
    async (job) => {
      if (job.name !== 'check-due-tasks') {
        return;
      }

      logger.info('🔔 Executing scheduled job: checking for upcoming task deadlines...');

      try {
        const now = new Date();
        const next24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

        // Retrieve tasks due within the next 24 hours
        const tasks = await prisma.task.findMany({
          where: {
            status: 'PENDING',
            dueDate: {
              gte: now,
              lte: next24Hours,
            },
          },
          include: {
            user: true,
          },
        });

        logger.info(`Found ${tasks.length} pending tasks due within the next 24 hours.`);

        if (tasks.length === 0) {
          return;
        }

        // Group tasks by User to prevent sending multiple notification spams
        const tasksByUser = {};
        for (const task of tasks) {
          const userId = task.userId;
          if (!tasksByUser[userId]) {
            tasksByUser[userId] = {
              user: task.user,
              tasks: [],
            };
          }
          tasksByUser[userId].tasks.push(task);
        }

        // Deliver batch task notifications per user
        for (const userId of Object.keys(tasksByUser)) {
          const { user, tasks: userTasks } = tasksByUser[userId];

          const taskItems = userTasks
            .map((t) => {
              const dueTime = new Date(t.dueDate).toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
              });
              return `• ${t.description} (due at ${dueTime})`;
            })
            .join('\n');

          const reminderMessage = `⏰ *Friendly Reminder!* You have tasks due in the next 24 hours:\n\n${taskItems}\n\nMake sure to complete them!`;

          logger.info(`Dispatching due-task alerts to user WA ID: ${user.whatsappId}`);

          // Send WhatsApp notification
          const sendResult = await WhatsappService.sendTextMessage(user.whatsappId, reminderMessage);

          // Log bot message to history
          await MessageService.saveMessage({
            userId: user.id,
            sender: 'BOT',
            content: reminderMessage,
            whatsappMessageId: sendResult.whatsappMessageId,
          });
        }
      } catch (error) {
        logger.error(`Error encountered in reminder worker job execution: ${error.message}`, { error });
        throw error;
      }
    },
    {
      connection: redisConfig,
    }
  );

  worker.on('completed', (job) => {
    logger.info(`Reminder worker successfully processed job: ${job.id}`);
  });

  worker.on('failed', (job, err) => {
    logger.error(`Reminder worker job ${job?.id} failed: ${err.message}`);
  });

  return worker;
};
