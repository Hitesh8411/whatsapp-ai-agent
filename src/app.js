import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import logger from './config/logger.js';
import whatsappRoutes from './routes/whatsapp.routes.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();

// Standard Production Middlewares
app.use(cors());
app.use(express.json());

// Bind Morgan HTTP Logging to our Winston Logger Stream
const morganFormat = ':remote-addr - :method :url :status - :response-time ms';
app.use(
  morgan(morganFormat, {
    stream: {
      write: (message) => logger.info(message.trim()),
    },
  })
);

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// Routes
app.use('/api/webhook', whatsappRoutes);

// Catch 404 routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Resource not found: ${req.method} ${req.originalUrl}`,
  });
});

// Centralized Global Error Handler
app.use(errorHandler);

export default app;
