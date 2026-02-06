import express from 'express';
import { env, validateEnv } from './config/env.js';
import logger from './config/logger.js';
import { corsMiddleware, errorHandler } from './middleware/index.js';
import routes from './routes/index.js';

// Validate environment variables
try {
  validateEnv();
} catch (error: any) {
  logger.error(`Configuration error: ${error.message}`);
  process.exit(1);
}

const app = express();

// Middleware
app.use(express.json());
app.use(corsMiddleware);

// Logging middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.info({
      method: req.method,
      path: req.path,
      status: res.statusCode,
      duration: `${duration}ms`,
    });
  });
  next();
});

// Health check endpoint (before auth routes)
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: env.NODE_ENV,
  });
});

// API routes
app.use('/api', routes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Error handler (must be last)
app.use(errorHandler);

// Start server
const port = env.PORT;
app.listen(port, () => {
  logger.info(`Server running on port ${port} (${env.NODE_ENV})`);
});

export default app;
