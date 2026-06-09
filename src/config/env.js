import dotenv from 'dotenv';
import { z } from 'zod';

// Load environmental variables from .env file
dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().default(3000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL: z.string().url({ message: "DATABASE_URL must be a valid PostgreSQL connection string URL" }),
  WHATSAPP_VERIFY_TOKEN: z.string().min(1, { message: "WHATSAPP_VERIFY_TOKEN is required for webhook verification" }),
  WHATSAPP_ACCESS_TOKEN: z.string().min(1, { message: "WHATSAPP_ACCESS_TOKEN is required for sending WhatsApp messages" }),
  WHATSAPP_PHONE_NUMBER_ID: z.string().min(1, { message: "WHATSAPP_PHONE_NUMBER_ID is required for WhatsApp integration" }),
  WHATSAPP_API_VERSION: z.string().default('v20.0'),
  AI_PROVIDER: z.enum(['openai', 'gemini', 'claude']).default('gemini'),
  OPENAI_API_KEY: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  CLAUDE_API_KEY: z.string().optional(),
  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.coerce.number().default(6379),
  REDIS_PASSWORD: z.string().optional(),
}).refine((data) => {
  if (data.AI_PROVIDER === 'openai' && !data.OPENAI_API_KEY) return false;
  if (data.AI_PROVIDER === 'gemini' && !data.GEMINI_API_KEY) return false;
  if (data.AI_PROVIDER === 'claude' && !data.CLAUDE_API_KEY) return false;
  return true;
}, {
  message: "API key is required for the selected AI_PROVIDER",
  path: ["AI_PROVIDER"]
});

const parseResult = envSchema.safeParse(process.env);

if (!parseResult.success) {
  console.error('❌ Invalid environment variables configuration:');
  console.error(JSON.stringify(parseResult.error.format(), null, 2));
  process.exit(1);
}

export const env = parseResult.data;
