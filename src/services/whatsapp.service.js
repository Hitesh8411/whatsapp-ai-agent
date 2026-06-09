import axios from 'axios';
import { env } from '../config/env.js';
import logger from '../config/logger.js';

export class WhatsappService {
  /**
   * Send a text message to a user via Meta WhatsApp Cloud API.
   * @param {string} to - Recipient phone number with country code (e.g. "1234567890")
   * @param {string} text - Message content text
   * @returns {Promise<Object>} Response object from Meta API containing message ID
   */
  static async sendTextMessage(to, text) {
    try {
      // Check if mock access token is in use to bypass actual Meta request during local testing/dev
      if (env.WHATSAPP_ACCESS_TOKEN.startsWith('mock_')) {
        logger.info(`[MOCK WHATSAPP API] Bypassed HTTP request. to: ${to} | body: "${text}"`);
        return {
          success: true,
          whatsappMessageId: `wamid.mock_${Math.random().toString(36).substring(2, 15)}`,
          data: { mock: true },
        };
      }

      const url = `https://graph.facebook.com/${env.WHATSAPP_API_VERSION}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
      
      const payload = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'text',
        text: {
          preview_url: false,
          body: text,
        },
      };

      logger.debug(`Sending WhatsApp message to ${to}`, { textLength: text.length });

      const response = await axios.post(url, payload, {
        headers: {
          Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
          'Content-Type': 'application/json',
        },
      });

      const messageId = response.data?.messages?.[0]?.id;
      logger.info(`Successfully sent WhatsApp message to ${to} | Meta Message ID: ${messageId}`);
      
      return {
        success: true,
        whatsappMessageId: messageId,
        data: response.data,
      };
    } catch (error) {
      const status = error.response?.status;
      const data = error.response?.data;
      
      logger.error(`Failed to send WhatsApp message: Meta API Error [Status: ${status}]`, {
        to,
        error: data || error.message,
      });

      throw new Error(`WhatsApp API send error: ${JSON.stringify(data) || error.message}`);
    }
  }
}
