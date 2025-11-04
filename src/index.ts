/**
 * Application entry point
 */

import { createApp } from './api/server.js';
import { CartService } from './services/cart.service.js';
import { SalesforceCartClient } from './clients/salesforce-cart.client.js';
import { SessionStore } from './storage/session.store.js';

const PORT = process.env.PORT || 3000;

/**
 * Initialize and start the server
 */
function startServer() {
  // Initialize dependencies
  const salesforceClient = new SalesforceCartClient({
    contextTtlMs: 5 * 60 * 1000, // 5 minutes
  });

  const sessionStore = new SessionStore();

  const cartService = new CartService(salesforceClient, sessionStore, {
    maxRetries: 2,
    maxQuantity: 99,
    maxItems: 100,
  });

  // Create Express app
  const app = createApp(cartService);

  // Start listening
  const server = app.listen(PORT, () => {
    console.log(`🚀 Cart API server listening on port ${PORT}`);
    console.log(`📍 Base URL: http://localhost:${PORT}/api/v1`);
    console.log(`❤️  Health check: http://localhost:${PORT}/health`);
  });

  // Graceful shutdown
  process.on('SIGTERM', () => {
    console.log('SIGTERM received, shutting down gracefully...');
    server.close(() => {
      console.log('Server closed');
      process.exit(0);
    });
  });

  process.on('SIGINT', () => {
    console.log('SIGINT received, shutting down gracefully...');
    server.close(() => {
      console.log('Server closed');
      process.exit(0);
    });
  });
}

// Start the server
startServer();

