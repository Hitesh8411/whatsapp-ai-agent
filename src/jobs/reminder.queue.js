import { Queue } from 'bullmq';
import redisConfig from '../config/redis.js';
import logger from '../config/logger.js';

// Instantiate the reminders queue
export const reminderQueue = new Queue('reminders', {
  connection: redisConfig,
});

/**
 * Schedule a repeatable job to run at minute 0 of every hour (cron: '0 * * * *').
 */
export const scheduleReminderJob = async () => {
  try {
    const cronPattern = '0 * * * *'; // Runs hourly

    logger.info(`Scheduling repeatable reminder job with pattern: "${cronPattern}"`);

    // Add task to scheduler
    await reminderQueue.add(
      'check-due-tasks',
      {},
      {
        repeat: {
          pattern: cronPattern,
        },
        // Avoid duplicates by enforcing a unique repeat job ID
        jobId: 'hourly-reminder-job',
        removeOnComplete: true,
        removeOnFail: true,
      }
    );
    logger.info('Repeatable reminder job registered successfully with BullMQ.');
  } catch (error) {
    logger.error(`Failed to schedule repeatable reminder job: ${error.message}`, { error });
  }
};
