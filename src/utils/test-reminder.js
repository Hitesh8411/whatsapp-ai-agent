import prisma from '../config/db.js';
import { startReminderWorker } from '../jobs/reminder.worker.js';
import { reminderQueue } from '../jobs/reminder.queue.js';
import logger from '../config/logger.js';

const runReminderTest = async () => {
  logger.info('======================================');
  logger.info('🧪 Starting Manual Reminder System Test');
  logger.info('======================================');

  try {
    // 1. Ensure a test user exists
    const whatsappId = '19999999999';
    logger.info(`Step 1: Setting up mock user in database (WA ID: ${whatsappId})...`);
    const user = await prisma.user.upsert({
      where: { whatsappId },
      update: {},
      create: { whatsappId, name: 'Jane Tester' },
    });

    // 2. Clear old tasks for this user to keep test output clean
    await prisma.task.deleteMany({
      where: { userId: user.id },
    });

    // 3. Create a task due in 2 hours (within the 24-hour reminder window)
    const dueDate = new Date();
    dueDate.setHours(dueDate.getHours() + 2); // 2 hours from now
    
    logger.info('Step 2: Creating a task due in 2 hours...');
    const task = await prisma.task.create({
      data: {
        userId: user.id,
        description: 'Verify WhatsApp Agent Reminder Service works',
        dueDate,
        status: 'PENDING',
      },
    });
    logger.info(`Task created: "${task.description}" | Due: ${task.dueDate.toISOString()}`);

    // 4. Start the worker to process jobs
    logger.info('Step 3: Booting BullMQ worker...');
    const worker = startReminderWorker();

    // 5. Add a check-due-tasks job directly to the queue to trigger it immediately
    logger.info('Step 4: Adding "check-due-tasks" job to BullMQ queue...');
    await reminderQueue.add('check-due-tasks', {});

    // 6. Wait 5 seconds for the job to finish processing
    logger.info('Step 5: Waiting for worker to process the job...');
    await new Promise((resolve) => setTimeout(resolve, 5000));

    // 7. Verify the worker logged messages in the DB
    logger.info('Step 6: Verifying reminder messages saved in database...');
    const messages = await prisma.message.findMany({
      where: { userId: user.id, sender: 'BOT', content: { contains: 'Reminder' } },
      orderBy: { createdAt: 'desc' },
      take: 1,
    });

    if (messages.length > 0) {
      logger.info('✅ SUCCESS: Worker successfully triggered and logged reminder message:');
      console.log(`\n"${messages[0].content}"\n`);
    } else {
      logger.error('❌ FAILURE: No reminder message logged in database.');
    }

    // 8. Close worker and DB connection
    logger.info('Cleaning up...');
    await worker.close();
    await prisma.$disconnect();
    logger.info('Test completed.');
    process.exit(0);
  } catch (error) {
    logger.error(`Test failed with error: ${error.message}`, { error });
    process.exit(1);
  }
};

runReminderTest();
