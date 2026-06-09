import app from './app.js';
import { env } from './config/env.js';
import logger from './config/logger.js';
import prisma from './config/db.js';
import { scheduleReminderJob } from './jobs/reminder.queue.js';
import { startReminderWorker } from './jobs/reminder.worker.js';

const startServer = async () => {
  try {
    logger.info('Initializing WhatsApp AI Agent Server...');

    // Verify database connectivity
    logger.info('Verifying database connection...');
    await prisma.$connect();
    logger.info('PostgreSQL connection verified successfully.');

    // Initialize BullMQ Queue Scheduler and Worker
    logger.info('Initializing BullMQ reminder queue & scheduler...');
    await scheduleReminderJob();
    const worker = startReminderWorker();
    logger.info('BullMQ queue worker and scheduler online.');

    // Start HTTP Server
    const server = app.listen(env.PORT, () => {
      logger.info(`🚀 Server is running on port ${env.PORT} in [${env.NODE_ENV}] mode`);
    });

    // Graceful Shutdown
    const handleShutdown = async (signal) => {
      logger.info(`Received ${signal}. Shutting down server gracefully...`);
      server.close(async () => {
        logger.info('Express server closed.');
        logger.info('Closing BullMQ worker...');
        await worker.close();
        logger.info('BullMQ worker closed.');
        await prisma.$disconnect();
        logger.info('Prisma database connection disconnected.');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => handleShutdown('SIGTERM'));
    process.on('SIGINT', () => handleShutdown('SIGINT'));
  } catch (error) {
    logger.error(`Fatal error during server startup: ${error.message}`, { error });
    process.exit(1);
  }
};

startServer();
