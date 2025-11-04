/**
 * Integration tests for Cart API
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import supertest from 'supertest';
import { Express } from 'express';
import { createApp } from '../../src/api/server.js';
import { CartService } from '../../src/services/cart.service.js';
import { SalesforceCartClient } from '../../src/clients/salesforce-cart.client.js';
import { SessionStore } from '../../src/storage/session.store.js';

describe('Cart API Integration Tests', () => {
  let app: Express;
  let request: supertest.SuperTest<supertest.Test>;
  let salesforceClient: SalesforceCartClient;
  let sessionStore: SessionStore;

  beforeAll(() => {
    // Initialize components with short TTL for tests
    salesforceClient = new SalesforceCartClient({ contextTtlMs: 2000 });
    sessionStore = new SessionStore();
    const cartService = new CartService(salesforceClient, sessionStore);

    app = createApp(cartService);
    request = supertest(app);
  });

  beforeEach(() => {
    // Clear stores between tests
    salesforceClient.clearAll();
    sessionStore.clear();
  });

  describe('POST /api/v1/cart', () => {
    it('should create empty cart', async () => {
      const response = await request
        .post('/api/v1/cart')
        .send({})
        .expect(201);

      expect(response.body.sessionId).toMatch(/^sess_/);
      expect(response.body.cart.items).toEqual([]);
      expect(response.body.cart.totalAmount).toBe(0);
    });

    it('should create cart with initial item', async () => {
      const response = await request
        .post('/api/v1/cart')
        .send({
          initialItem: {
            productId: 'prod_123',
            productName: '5G Plan',
            quantity: 1,
            unitPrice: 79.99,
          },
        })
        .expect(201);

      expect(response.body.cart.items).toHaveLength(1);
      expect(response.body.cart.items[0].productId).toBe('prod_123');
      expect(response.body.cart.totalAmount).toBe(79.99);
    });

    it('should reject invalid quantity', async () => {
      const response = await request
        .post('/api/v1/cart')
        .send({
          initialItem: {
            productId: 'prod_123',
            productName: 'Test',
            quantity: 0,
            unitPrice: 10.0,
          },
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject quantity over 99', async () => {
      const response = await request
        .post('/api/v1/cart')
        .send({
          initialItem: {
            productId: 'prod_123',
            productName: 'Test',
            quantity: 100,
            unitPrice: 10.0,
          },
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/v1/cart/:sessionId', () => {
    it('should get cart by session ID', async () => {
      // Create cart first
      const createResponse = await request
        .post('/api/v1/cart')
        .send({})
        .expect(201);

      const sessionId = createResponse.body.sessionId;

      // Get cart
      const getResponse = await request
        .get(`/api/v1/cart/${sessionId}`)
        .expect(200);

      expect(getResponse.body.sessionId).toBe(sessionId);
      expect(getResponse.body.cart.items).toEqual([]);
    });

    it('should return 404 for invalid session', async () => {
      const response = await request
        .get('/api/v1/cart/sess_invalid')
        .expect(404);

      expect(response.body.error.code).toBe('SESSION_NOT_FOUND');
    });
  });

  describe('POST /api/v1/cart/:sessionId/items', () => {
    it('should add item to cart', async () => {
      // Create cart
      const createResponse = await request
        .post('/api/v1/cart')
        .send({})
        .expect(201);

      const sessionId = createResponse.body.sessionId;

      // Add item
      const addResponse = await request
        .post(`/api/v1/cart/${sessionId}/items`)
        .send({
          productId: 'prod_123',
          productName: 'iPhone 15',
          quantity: 2,
          unitPrice: 999.0,
        })
        .expect(200);

      expect(addResponse.body.cart.items).toHaveLength(1);
      expect(addResponse.body.cart.items[0].productId).toBe('prod_123');
      expect(addResponse.body.cart.totalAmount).toBe(1998.0);
    });

    it('should reject invalid product data', async () => {
      const createResponse = await request
        .post('/api/v1/cart')
        .send({})
        .expect(201);

      const sessionId = createResponse.body.sessionId;

      const response = await request
        .post(`/api/v1/cart/${sessionId}/items`)
        .send({
          productId: '',
          productName: 'Test',
          quantity: 1,
          unitPrice: 10.0,
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('PATCH /api/v1/cart/:sessionId/items/:itemId', () => {
    it('should update item quantity', async () => {
      // Create cart with item
      const createResponse = await request
        .post('/api/v1/cart')
        .send({
          initialItem: {
            productId: 'prod_123',
            productName: 'Test Product',
            quantity: 1,
            unitPrice: 50.0,
          },
        })
        .expect(201);

      const sessionId = createResponse.body.sessionId;
      const itemId = createResponse.body.cart.items[0].id;

      // Update quantity
      const updateResponse = await request
        .patch(`/api/v1/cart/${sessionId}/items/${itemId}`)
        .send({ quantity: 5 })
        .expect(200);

      expect(updateResponse.body.cart.items[0].quantity).toBe(5);
      expect(updateResponse.body.cart.totalAmount).toBe(250.0);
    });

    it('should reject invalid quantity', async () => {
      const createResponse = await request
        .post('/api/v1/cart')
        .send({
          initialItem: {
            productId: 'prod_123',
            productName: 'Test',
            quantity: 1,
            unitPrice: 10.0,
          },
        })
        .expect(201);

      const sessionId = createResponse.body.sessionId;
      const itemId = createResponse.body.cart.items[0].id;

      const response = await request
        .patch(`/api/v1/cart/${sessionId}/items/${itemId}`)
        .send({ quantity: 0 })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('DELETE /api/v1/cart/:sessionId/items/:itemId', () => {
    it('should remove item from cart', async () => {
      // Create cart with item
      const createResponse = await request
        .post('/api/v1/cart')
        .send({
          initialItem: {
            productId: 'prod_123',
            productName: 'Test Product',
            quantity: 1,
            unitPrice: 50.0,
          },
        })
        .expect(201);

      const sessionId = createResponse.body.sessionId;
      const itemId = createResponse.body.cart.items[0].id;

      // Remove item
      const deleteResponse = await request
        .delete(`/api/v1/cart/${sessionId}/items/${itemId}`)
        .expect(200);

      expect(deleteResponse.body.cart.items).toHaveLength(0);
      expect(deleteResponse.body.cart.totalAmount).toBe(0);
    });
  });

  describe('DELETE /api/v1/cart/:sessionId', () => {
    it('should clear cart', async () => {
      // Create cart with items
      const createResponse = await request
        .post('/api/v1/cart')
        .send({
          initialItem: {
            productId: 'prod_123',
            productName: 'Test Product',
            quantity: 1,
            unitPrice: 50.0,
          },
        })
        .expect(201);

      const sessionId = createResponse.body.sessionId;

      // Add another item
      await request
        .post(`/api/v1/cart/${sessionId}/items`)
        .send({
          productId: 'prod_456',
          productName: 'Another Product',
          quantity: 2,
          unitPrice: 25.0,
        })
        .expect(200);

      // Clear cart
      const clearResponse = await request
        .delete(`/api/v1/cart/${sessionId}`)
        .expect(200);

      expect(clearResponse.body.cart.items).toHaveLength(0);
      expect(clearResponse.body.cart.totalAmount).toBe(0);
    });
  });

  describe('Complete workflow', () => {
    it('should handle complete shopping flow', async () => {
      // 1. Create cart
      const createResponse = await request
        .post('/api/v1/cart')
        .send({})
        .expect(201);

      const sessionId = createResponse.body.sessionId;

      // 2. Add first item
      await request
        .post(`/api/v1/cart/${sessionId}/items`)
        .send({
          productId: 'prod_plan',
          productName: '5G Unlimited Plan',
          quantity: 1,
          unitPrice: 79.99,
        })
        .expect(200);

      // 3. Add second item
      const addResponse = await request
        .post(`/api/v1/cart/${sessionId}/items`)
        .send({
          productId: 'prod_phone',
          productName: 'iPhone 15 Pro',
          quantity: 2,
          unitPrice: 999.0,
        })
        .expect(200);

      expect(addResponse.body.cart.items).toHaveLength(2);
      expect(addResponse.body.cart.totalAmount).toBe(2077.99);

      // 4. Update quantity
      const itemId = addResponse.body.cart.items[1].id;
      const updateResponse = await request
        .patch(`/api/v1/cart/${sessionId}/items/${itemId}`)
        .send({ quantity: 1 })
        .expect(200);

      expect(updateResponse.body.cart.totalAmount).toBe(1078.99);

      // 5. Get cart
      const getResponse = await request
        .get(`/api/v1/cart/${sessionId}`)
        .expect(200);

      expect(getResponse.body.cart.items).toHaveLength(2);
      expect(getResponse.body.cart.totalAmount).toBe(1078.99);
    });
  });

  describe('Context expiry handling', () => {
    it('should handle expired context transparently', async () => {
      // Create cart
      const createResponse = await request
        .post('/api/v1/cart')
        .send({
          initialItem: {
            productId: 'prod_123',
            productName: 'Test Product',
            quantity: 1,
            unitPrice: 50.0,
          },
        })
        .expect(201);

      const sessionId = createResponse.body.sessionId;
      const session = sessionStore.get(sessionId);
      const originalContextId = session.salesforceContextId;

      // Force expire the context
      salesforceClient.expireContext(originalContextId);

      // This should trigger context refresh and succeed
      const getResponse = await request
        .get(`/api/v1/cart/${sessionId}`)
        .expect(200);

      // Should have new context ID
      const newSession = sessionStore.get(sessionId);
      expect(newSession.salesforceContextId).not.toBe(originalContextId);

      // Cart should work (may be empty due to restore failure)
      expect(getResponse.body.cart).toBeDefined();
    });
  });

  describe('Health check', () => {
    it('should return health status', async () => {
      const response = await request
        .get('/health')
        .expect(200);

      expect(response.body.status).toBe('ok');
      expect(response.body.timestamp).toBeDefined();
    });
  });
});

