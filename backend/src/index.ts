import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import config from './config';
import { createLogger } from './utils/logger';
import { errorHandler } from './middleware/errorHandler';
import { notFoundHandler } from './middleware/notFoundHandler';
import businessRoutes from './routes/business.routes';
import leadRoutes from './routes/lead.routes';
import proposalRoutes from './routes/proposal.routes';
import analyticsRoutes from './routes/analytics.routes';
import agentRoutes from './routes/agent.routes';

const logger = createLogger('server');
const app = express();

// Security middleware
app.use(helmet());
app.use(cors({
  origin: config.CORS_ORIGIN,
  credentials: true,
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: config.API_RATE_LIMIT,
  message: 'Too many requests from this IP, please try again later.',
});
app.use('/api', limiter);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.url}`);
  next();
});

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    service: 'autonomous-rd-backend',
    version: '1.0.0'
  });
});

// API Routes
app.use('/api/businesses', businessRoutes);
app.use('/api/leads', leadRoutes);
app.use('/api/proposals', proposalRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/agents', agentRoutes);

// API Documentation
app.get('/api-docs', (req, res) => {
  res.json({
    name: 'Autonomous R&D System API',
    version: '1.0.0',
    endpoints: {
      businesses: '/api/businesses',
      leads: '/api/leads',
      proposals: '/api/proposals',
      analytics: '/api/analytics',
      agents: '/api/agents',
    },
    documentation: 'See README.md for detailed API documentation',
  });
});

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

// Start server
const PORT = config.PORT;
app.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
  logger.info(`Environment: ${config.NODE_ENV}`);
  logger.info(`CORS Origin: ${config.CORS_ORIGIN}`);
  logger.info(`API Documentation: http://localhost:${PORT}/api-docs`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  process.exit(0);
});

export default app;