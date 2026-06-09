import { env } from './env.js';
import logger from './logger.js';

const getRedisConfig = () => {
  const config = {
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    maxRetriesPerRequest: null, // Critical requirement: Must be set to null for BullMQ compatibility
  };

  if (env.REDIS_PASSWORD) {
    config.password = env.REDIS_PASSWORD;
  }

  return config;
};

const redisConfig = getRedisConfig();

logger.debug(`Redis configuration resolved. Host: ${redisConfig.host} | Port: ${redisConfig.port}`);

export default redisConfig;
