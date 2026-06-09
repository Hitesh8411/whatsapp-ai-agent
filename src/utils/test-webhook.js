import app from '../app.js';
import { UserService } from '../services/user.service.js';
import { MessageService } from '../services/message.service.js';
import { WhatsappService } from '../services/whatsapp.service.js';

import { AIProviderFactory } from '../providers/provider.factory.js';
import { MemoryService } from '../services/memory.service.js';

// Mock DB Services and WhatsApp Service to test routing, controller, and payloads in-memory
const mockUser = { id: 'mock-user-uuid', whatsappId: '1234567890', name: 'John Doe' };
UserService.getOrCreateUser = async (whatsappId, name) => {
  console.log(`[MOCK DB] getOrCreateUser called for: ${whatsappId} (${name})`);
  return { ...mockUser, whatsappId, name };
};

UserService.getUserById = async (id) => {
  console.log(`[MOCK DB] getUserById called for: ${id}`);
  return mockUser;
};

MessageService.saveMessage = async ({ userId, sender, content, whatsappMessageId }) => {
  console.log(`[MOCK DB] saveMessage: [User: ${userId}] [Sender: ${sender}] [Content: ${content}] [MsgId: ${whatsappMessageId}]`);
  return { id: 'mock-message-uuid', userId, sender, content, whatsappMessageId, createdAt: new Date() };
};

MessageService.getConversationHistory = async (userId, limit) => {
  console.log(`[MOCK DB] getConversationHistory called for: ${userId}`);
  return [];
};

WhatsappService.sendTextMessage = async (to, text) => {
  console.log(`[MOCK API] sendTextMessage sending to: ${to} | Text: ${text}`);
  return { success: true, whatsappMessageId: 'mock-meta-message-id' };
};

// Mock MemoryService operations
MemoryService.retrieveContextualMemories = async (userId, messageText) => {
  console.log(`[MOCK DB] retrieveContextualMemories called for: ${userId}`);
  return [{ id: 'mock-mem-id', userId, type: 'deadline', content: 'Project deadline is 20 June', createdAt: new Date(), updatedAt: new Date() }];
};

MemoryService.extractAndStoreMemory = async (userId, messageText) => {
  console.log(`[MOCK DB] extractAndStoreMemory async check for: "${messageText}"`);
  return;
};

// Mock TaskService operations
import { TaskService } from '../services/task.service.js';

TaskService.createTask = async ({ userId, description, dueDate }) => {
  console.log(`[MOCK DB] createTask: [User: ${userId}] [Desc: ${description}] [Due: ${dueDate}]`);
  return { id: 'mock-task-uuid', userId, description, dueDate, status: 'PENDING', createdAt: new Date(), updatedAt: new Date() };
};

TaskService.getPendingTasks = async (userId) => {
  console.log(`[MOCK DB] getPendingTasks called for: ${userId}`);
  return [
    { id: 'mock-task-1', userId, description: 'Fix landing page', dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000), status: 'PENDING', createdAt: new Date(), updatedAt: new Date() },
    { id: 'mock-task-2', userId, description: 'Deploy Express App', dueDate: null, status: 'PENDING', createdAt: new Date(), updatedAt: new Date() }
  ];
};

// Mock AI Provider Factory & response generation
const mockProvider = {
  generateResponse: async (systemContext, userMessage, history) => {
    console.log(`[MOCK AI] generateResponse called | System prompt length: ${systemContext.length}`);
    return `Hi, I remember you told me that your project deadline is 20 June. How can I help you today?`;
  },
  extractMemory: async (messageText) => {
    return [];
  }
};

AIProviderFactory.getProvider = () => {
  console.log('[MOCK FACTORY] getProvider called, returning mock provider');
  return mockProvider;
};

const runTests = async () => {
  const PORT = 4567;
  const server = app.listen(PORT, async () => {
    console.log(`\n======================================`);
    console.log(`🧪 Test Server running on port ${PORT}`);
    console.log(`======================================\n`);

    try {
      // Test Case 1: Webhook Verification with correct token
      console.log('Test Case 1: GET webhook verification (Correct token)');
      const res1 = await fetch(`http://localhost:${PORT}/api/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=mock_verify_token_123&hub.challenge=my_test_challenge`);
      const body1 = await res1.text();
      console.log(`Response Status: ${res1.status}`);
      console.log(`Response Body: "${body1}"`);
      if (res1.status === 200 && body1 === 'my_test_challenge') {
        console.log('✅ PASS');
      } else {
        console.error('❌ FAIL');
        process.exitCode = 1;
      }
      console.log('--------------------------------------');

      // Test Case 2: Webhook Verification with incorrect token
      console.log('Test Case 2: GET webhook verification (Incorrect token)');
      const res2 = await fetch(`http://localhost:${PORT}/api/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=wrong_token&hub.challenge=my_test_challenge`);
      console.log(`Response Status: ${res2.status}`);
      if (res2.status === 403) {
        console.log('✅ PASS');
      } else {
        console.error('❌ FAIL');
        process.exitCode = 1;
      }
      console.log('--------------------------------------');

      // Test Case 3: Post webhook incoming message payload
      console.log('Test Case 3: POST incoming message webhook payload');
      const mockPayload = {
        object: 'whatsapp_business_account',
        entry: [
          {
            id: '123456789',
            changes: [
              {
                value: {
                  messaging_product: 'whatsapp',
                  metadata: {
                    display_phone_number: '15555555555',
                    phone_number_id: '999999999'
                  },
                  contacts: [
                    {
                      profile: {
                        name: 'Alice Smith'
                      },
                      wa_id: '1234567890'
                    }
                  ],
                  messages: [
                    {
                      from: '1234567890',
                      id: 'wamid.HBgLMTIzNDU2Nzg5MEBzLndoYXRzYXBwLm5ldBIA',
                      timestamp: '1623838491',
                      text: {
                        body: 'Hello Agent, remember my deadline is June 20th!'
                      },
                      type: 'text'
                    }
                  ]
                },
                field: 'messages'
              }
            ]
          }
        ]
      };

      const res3 = await fetch(`http://localhost:${PORT}/api/webhook/whatsapp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(mockPayload),
      });
      const body3 = await res3.json();
      console.log(`Response Status: ${res3.status}`);
      console.log('Response Body:', JSON.stringify(body3, null, 2));
      if (res3.status === 200 && body3.success === true) {
        console.log('✅ PASS');
      } else {
        console.error('❌ FAIL');
        process.exitCode = 1;
      }
      console.log('--------------------------------------');

      // Test Case 4: POST webhook status updates (should acknowledge without replying)
      console.log('Test Case 4: POST status updates payload');
      const statusPayload = {
        object: 'whatsapp_business_account',
        entry: [
          {
            id: '123456789',
            changes: [
              {
                value: {
                  messaging_product: 'whatsapp',
                  metadata: {
                    display_phone_number: '15555555555',
                    phone_number_id: '999999999'
                  },
                  statuses: [
                    {
                      id: 'wamid.HBgLMTIzNDU2Nzg5MEBzLndoYXRzYXBwLm5ldBIA',
                      status: 'delivered',
                      timestamp: '1623838495',
                      recipient_id: '1234567890'
                    }
                  ]
                },
                field: 'messages'
              }
            ]
          }
        ]
      };

      const res4 = await fetch(`http://localhost:${PORT}/api/webhook/whatsapp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(statusPayload),
      });
      const body4 = await res4.json();
      console.log(`Response Status: ${res4.status}`);
      console.log('Response Body:', JSON.stringify(body4, null, 2));
      if (res4.status === 200 && body4.message === 'Status acknowledged') {
        console.log('✅ PASS');
      } else {
        console.error('❌ FAIL');
        process.exitCode = 1;
      }
      console.log('--------------------------------------');

      // Test Case 5: POST webhook command /task
      console.log('Test Case 5: POST task creation command payload');
      const taskPayload = {
        object: 'whatsapp_business_account',
        entry: [
          {
            id: '12345',
            changes: [
              {
                value: {
                  messaging_product: 'whatsapp',
                  contacts: [{ profile: { name: 'Alice Smith' }, wa_id: '1234567890' }],
                  messages: [{
                    from: '1234567890',
                    id: 'wamid.taskMessage001',
                    text: { body: '/task Fix landing page by tomorrow' },
                    type: 'text'
                  }]
                },
                field: 'messages'
              }
            ]
          }
        ]
      };

      const res5 = await fetch(`http://localhost:${PORT}/api/webhook/whatsapp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(taskPayload),
      });
      const body5 = await res5.json();
      console.log(`Response Status: ${res5.status}`);
      console.log('Response Body:', JSON.stringify(body5, null, 2));
      if (res5.status === 200 && body5.success === true) {
        console.log('✅ PASS');
      } else {
        console.error('❌ FAIL');
        process.exitCode = 1;
      }
      console.log('--------------------------------------');

      // Test Case 6: POST webhook command /todo
      console.log('Test Case 6: POST list todo command payload');
      const todoPayload = {
        object: 'whatsapp_business_account',
        entry: [
          {
            id: '12345',
            changes: [
              {
                value: {
                  messaging_product: 'whatsapp',
                  contacts: [{ profile: { name: 'Alice Smith' }, wa_id: '1234567890' }],
                  messages: [{
                    from: '1234567890',
                    id: 'wamid.todoMessage001',
                    text: { body: '/todo' },
                    type: 'text'
                  }]
                },
                field: 'messages'
              }
            ]
          }
        ]
      };

      const res6 = await fetch(`http://localhost:${PORT}/api/webhook/whatsapp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(todoPayload),
      });
      const body6 = await res6.json();
      console.log(`Response Status: ${res6.status}`);
      console.log('Response Body:', JSON.stringify(body6, null, 2));
      if (res6.status === 200 && body6.success === true) {
        console.log('✅ PASS');
      } else {
        console.error('❌ FAIL');
        process.exitCode = 1;
      }
      console.log('======================================');

    } catch (err) {
      console.error('Test execution error:', err);
      process.exitCode = 1;
    } finally {
      console.log('Stopping test server...');
      server.close(() => {
        console.log('Test server stopped.');
        process.exit(process.exitCode || 0);
      });
    }
  });
};

runTests();
