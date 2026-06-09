import { env } from '../config/env.js';
import logger from '../config/logger.js';
import { UserService } from '../services/user.service.js';
import { MessageService } from '../services/message.service.js';
import { WhatsappService } from '../services/whatsapp.service.js';
import { AIProviderFactory } from '../providers/provider.factory.js';
import { MemoryService } from '../services/memory.service.js';
import { CommandParser } from '../utils/commandParser.js';
import { TaskService } from '../services/task.service.js';

export class WhatsappController {
  /**
   * Verify Webhook (GET request from Meta Developer Console)
   */
  static verifyWebhook(req, res) {
    try {
      const mode = req.query['hub.mode'];
      const token = req.query['hub.verify_token'];
      const challenge = req.query['hub.challenge'];

      if (mode && token) {
        if (mode === 'subscribe' && token === env.WHATSAPP_VERIFY_TOKEN) {
          logger.info('Webhook verified successfully by Meta Cloud API.');
          return res.status(200).send(challenge);
        } else {
          logger.warn('Webhook verification failed: Invalid verify token.');
          return res.sendStatus(403);
        }
      }

      logger.warn('Webhook verification failed: Missing query parameters.');
      return res.sendStatus(400);
    } catch (error) {
      logger.error(`Error in verifyWebhook: ${error.message}`, { error });
      return res.sendStatus(500);
    }
  }

  /**
   * Handle Webhook Events (POST request from Meta when a message is received)
   */
  static async handleWebhook(req, res, next) {
    try {
      const body = req.body;

      logger.debug('Received WhatsApp webhook payload:', body);

      // Verify that this is from a WhatsApp Business Account
      if (body.object !== 'whatsapp_business_account') {
        return res.status(404).json({ success: false, message: 'Invalid object type' });
      }

      const entry = body.entry?.[0];
      const change = entry?.changes?.[0];
      const value = change?.value;

      // Check if this is a message status update (sent, delivered, read) to avoid infinite response loops
      if (value?.statuses) {
        const statusUpdate = value.statuses[0];
        logger.debug(`Received message status update: [ID: ${statusUpdate.id}] -> [Status: ${statusUpdate.status}]`);
        return res.status(200).json({ success: true, message: 'Status acknowledged' });
      }

      // If it has messages, process the incoming messages
      if (value?.messages) {
        const messages = value.messages;
        const contacts = value.contacts;

        for (const message of messages) {
          // Only support text messages for now
          if (message.type !== 'text') {
            logger.info(`Ignored non-text message type: ${message.type} from ${message.from}`);
            continue;
          }

          const whatsappId = message.from;
          const messageId = message.id;
          const textBody = message.text?.body?.trim();

          // Find contact profile name
          const contact = contacts?.find(c => c.wa_id === whatsappId);
          const profileName = contact?.profile?.name || null;

          if (!textBody) {
            continue;
          }

          logger.info(`Received WhatsApp message from ${whatsappId} (${profileName}): "${textBody}"`);

          // 1. Get or create the user record (ensures data isolation per user)
          const user = await UserService.getOrCreateUser(whatsappId, profileName);

          // 2. Save incoming user message to the DB
          await MessageService.saveMessage({
            userId: user.id,
            sender: 'USER',
            content: textBody,
            whatsappMessageId: messageId,
          });

          // Intercept Task Management Commands
          const command = CommandParser.parse(textBody);
          if (command) {
            let replyText = '';
            if (command.type === 'TASK_CREATE') {
              const task = await TaskService.createTask({
                userId: user.id,
                description: command.description,
                dueDate: command.dueDate,
              });
              const dateString = command.dueDate ? ` (due: ${command.dueDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})` : '';
              replyText = `✅ Task added: "${task.description}"${dateString}.`;
            } else if (command.type === 'TODO') {
              const tasks = await TaskService.getPendingTasks(user.id);
              if (tasks.length === 0) {
                replyText = '📝 You have no pending tasks!';
              } else {
                const taskList = tasks
                  .map((t, index) => {
                    const dateStr = t.dueDate ? ` [due: ${new Date(t.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}]` : '';
                    return `${index + 1}. ${t.description}${dateStr}`;
                  })
                  .join('\n');
                replyText = `📋 Your Pending Tasks:\n\n${taskList}`;
              }
            }

            // Send command response via Meta API
            const sendResult = await WhatsappService.sendTextMessage(whatsappId, replyText);

            // Save command bot response to database
            await MessageService.saveMessage({
              userId: user.id,
              sender: 'BOT',
              content: replyText,
              whatsappMessageId: sendResult.whatsappMessageId,
            });

            continue; // Skip conversation and memory extraction for command inputs
          }

          // 3. Retrieve recent conversation history
          const history = await MessageService.getConversationHistory(user.id, 10);

          // 4. Retrieve contextual user memories matching keywords
          const contextualMemories = await MemoryService.retrieveContextualMemories(user.id, textBody);

          // 5. Build system prompt instructions with user memory context
          const currentTimestamp = new Date().toLocaleString('en-US', { timeZone: 'UTC' }) + ' UTC';
          let memoriesContext = "No stored memories found for this user.";
          if (contextualMemories.length > 0) {
            memoriesContext = contextualMemories
              .map((m) => `- [Type: ${m.type}] ${m.content}`)
              .join('\n');
          }

          const systemPrompt = `You are a production-ready WhatsApp AI Agent with Task Management and Memory.
Your goal is to converse with the user and answer questions based on previous conversation history and their stored memories.
You have isolated data access; you can only see this user's context.

CURRENT TIME: ${currentTimestamp}

STORED USER MEMORIES:
${memoriesContext}

INSTRUCTIONS:
1. Use the "STORED USER MEMORIES" above to answer questions about their preferences, deadlines, requirements, and client info.
2. Be helpful, concise, and professional. Keep answers short since they are delivered via WhatsApp (maximum 3-4 sentences unless explaining details).
3. If they ask about project details, deadlines, or requirements, refer directly to their stored memories.
4. If a piece of information is not in the stored memories or history, do not make it up. Simply state that you don't know or don't have it saved yet.`;

          // 6. Generate response via active AI Provider
          const provider = AIProviderFactory.getProvider();
          const replyText = await provider.generateResponse(systemPrompt, textBody, history);

          // 7. Send response via Meta API
          const sendResult = await WhatsappService.sendTextMessage(whatsappId, replyText);

          // 8. Save outgoing response to the DB
          await MessageService.saveMessage({
            userId: user.id,
            sender: 'BOT',
            content: replyText,
            whatsappMessageId: sendResult.whatsappMessageId,
          });

          // 9. Asynchronously extract memory from user message to update database (non-blocking)
          MemoryService.extractAndStoreMemory(user.id, textBody);
        }
      }

      // Always return 200 OK to Meta to acknowledge receipt of the event
      return res.status(200).json({ success: true, message: 'Event processed successfully' });
    } catch (error) {
      logger.error(`Error in handleWebhook: ${error.message}`, { error });
      // We pass to error handler, but return 200 to WhatsApp to avoid Meta retrying repeatedly and flooding server
      res.status(200).json({ success: false, error: error.message });
    }
  }
}
