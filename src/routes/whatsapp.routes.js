import { Router } from 'express';
import { WhatsappController } from '../controllers/whatsapp.controller.js';
import { webhookLimiter } from '../middleware/rateLimiter.js';

const router = Router();

/**
 * @route GET /api/webhook/whatsapp
 * @desc Webhook verification endpoint for Meta API setup.
 */
router.get('/whatsapp', WhatsappController.verifyWebhook);

/**
 * @route POST /api/webhook/whatsapp
 * @desc Handle incoming WhatsApp messages and notifications. Protected by rate limiting.
 */
router.post('/whatsapp', webhookLimiter, WhatsappController.handleWebhook);

export default router;
