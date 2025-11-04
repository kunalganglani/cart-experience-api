/**
 * Express server setup
 */

import express, { Express } from 'express';
import { CartService } from '../services/cart.service.js';
import { createCartRoutes } from './routes/cart.routes.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';

/**
 * Create and configure Express application
 * @param cartService Cart service instance
 */
export function createApp(cartService: CartService): Express {
  const app = express();

  // Body parsing middleware
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Request logging (simple console log)
  app.use((req, _res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
    next();
  });

  // Health check endpoint
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // API routes
  app.use('/api/v1/cart', createCartRoutes(cartService));

  // 404 handler
  app.use(notFoundHandler);

  // Error handler (must be last)
  app.use(errorHandler);

  return app;
}

