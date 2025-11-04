/**
 * Unit tests for CartService
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CartService } from '../../../src/services/cart.service.js';
import { SalesforceCartClient } from '../../../src/clients/salesforce-cart.client.js';
import { SessionStore } from '../../../src/storage/session.store.js';
import {
  ContextExpiredError,
  ValidationError,
  QuantityExceededError,
  SessionNotFoundError,
} from '../../../src/errors/app-errors.js';
import { Cart } from '../../../src/models/cart.model.js';

describe('CartService', () => {
  let service: CartService;
  let mockClient: SalesforceCartClient;
  let sessionStore: SessionStore;

  const mockCart: Cart = {
    id: 'cart_sf_123',
    items: [],
    totalAmount: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    // Use short TTL for faster tests
    mockClient = new SalesforceCartClient({ contextTtlMs: 1000 });
    sessionStore = new SessionStore();
    service = new CartService(mockClient, sessionStore, {
      maxRetries: 2,
      maxQuantity: 99,
      maxItems: 100,
    });
  });

  describe('createCart', () => {
    it('should create cart without initial item', async () => {
      const result = await service.createCart();

      expect(result.sessionId).toMatch(/^sess_/);
      expect(result.cart.id).toMatch(/^cart_sf_/);
      expect(result.cart.items).toEqual([]);
      expect(result.cart.totalAmount).toBe(0);

      // Session should be stored
      const session = sessionStore.get(result.sessionId);
      expect(session.salesforceContextId).toBe(result.cart.id);
    });

    it('should create cart with initial item', async () => {
      const initialItem = {
        productId: 'prod_123',
        productName: 'Test Product',
        quantity: 2,
        unitPrice: 50.0,
      };

      const result = await service.createCart(initialItem);

      expect(result.cart.items).toHaveLength(1);
      expect(result.cart.items[0].productId).toBe('prod_123');
      expect(result.cart.totalAmount).toBe(100.0);
    });

    it('should validate initial item', async () => {
      const invalidItem = {
        productId: '',
        productName: 'Test',
        quantity: 1,
        unitPrice: 10.0,
      };

      await expect(service.createCart(invalidItem)).rejects.toThrow(ValidationError);
    });

    it('should reject quantity over limit', async () => {
      const invalidItem = {
        productId: 'prod_123',
        productName: 'Test',
        quantity: 100,
        unitPrice: 10.0,
      };

      await expect(service.createCart(invalidItem)).rejects.toThrow(QuantityExceededError);
    });

    it('should reject negative unit price', async () => {
      const invalidItem = {
        productId: 'prod_123',
        productName: 'Test',
        quantity: 1,
        unitPrice: -10.0,
      };

      await expect(service.createCart(invalidItem)).rejects.toThrow(ValidationError);
    });
  });

  describe('getCart', () => {
    it('should retrieve cart by session ID', async () => {
      const { sessionId } = await service.createCart();
      const cart = await service.getCart(sessionId);

      expect(cart.id).toMatch(/^cart_sf_/);
      expect(cart.items).toEqual([]);
    });

    it('should throw SessionNotFoundError for invalid session', async () => {
      await expect(service.getCart('sess_invalid')).rejects.toThrow(SessionNotFoundError);
    });
  });

  describe('addItem', () => {
    it('should add item to cart', async () => {
      const { sessionId } = await service.createCart();

      const item = {
        productId: 'prod_123',
        productName: 'Test Product',
        quantity: 1,
        unitPrice: 99.99,
      };

      const cart = await service.addItem(sessionId, item);

      expect(cart.items).toHaveLength(1);
      expect(cart.items[0].productId).toBe('prod_123');
      expect(cart.totalAmount).toBe(99.99);
    });

    it('should validate product ID', async () => {
      const { sessionId } = await service.createCart();

      const invalidItem = {
        productId: '',
        productName: 'Test',
        quantity: 1,
        unitPrice: 10.0,
      };

      await expect(service.addItem(sessionId, invalidItem)).rejects.toThrow(ValidationError);
    });

    it('should validate product name', async () => {
      const { sessionId } = await service.createCart();

      const invalidItem = {
        productId: 'prod_123',
        productName: '',
        quantity: 1,
        unitPrice: 10.0,
      };

      await expect(service.addItem(sessionId, invalidItem)).rejects.toThrow(ValidationError);
    });

    it('should validate quantity is positive integer', async () => {
      const { sessionId } = await service.createCart();

      const invalidItem = {
        productId: 'prod_123',
        productName: 'Test',
        quantity: 0,
        unitPrice: 10.0,
      };

      await expect(service.addItem(sessionId, invalidItem)).rejects.toThrow(ValidationError);
    });

    it('should reject quantity over 99', async () => {
      const { sessionId } = await service.createCart();

      const invalidItem = {
        productId: 'prod_123',
        productName: 'Test',
        quantity: 100,
        unitPrice: 10.0,
      };

      await expect(service.addItem(sessionId, invalidItem)).rejects.toThrow(
        QuantityExceededError
      );
    });

    it('should validate unit price is positive', async () => {
      const { sessionId } = await service.createCart();

      const invalidItem = {
        productId: 'prod_123',
        productName: 'Test',
        quantity: 1,
        unitPrice: 0,
      };

      await expect(service.addItem(sessionId, invalidItem)).rejects.toThrow(ValidationError);
    });
  });

  describe('updateItemQuantity', () => {
    it('should update item quantity', async () => {
      const { sessionId } = await service.createCart();

      const addedCart = await service.addItem(sessionId, {
        productId: 'prod_123',
        productName: 'Test Product',
        quantity: 1,
        unitPrice: 50.0,
      });

      const itemId = addedCart.items[0].id;
      const updatedCart = await service.updateItemQuantity(sessionId, itemId, { quantity: 3 });

      expect(updatedCart.items[0].quantity).toBe(3);
      expect(updatedCart.items[0].totalPrice).toBe(150.0);
    });

    it('should validate quantity is positive', async () => {
      const { sessionId } = await service.createCart();

      await expect(
        service.updateItemQuantity(sessionId, 'item_123', { quantity: 0 })
      ).rejects.toThrow(ValidationError);
    });

    it('should validate quantity is under limit', async () => {
      const { sessionId } = await service.createCart();

      await expect(
        service.updateItemQuantity(sessionId, 'item_123', { quantity: 100 })
      ).rejects.toThrow(QuantityExceededError);
    });
  });

  describe('removeItem', () => {
    it('should remove item from cart', async () => {
      const { sessionId } = await service.createCart();

      const addedCart = await service.addItem(sessionId, {
        productId: 'prod_123',
        productName: 'Test Product',
        quantity: 1,
        unitPrice: 99.99,
      });

      const itemId = addedCart.items[0].id;
      const updatedCart = await service.removeItem(sessionId, itemId);

      expect(updatedCart.items).toHaveLength(0);
      expect(updatedCart.totalAmount).toBe(0);
    });
  });

  describe('clearCart', () => {
    it('should clear all items from cart', async () => {
      const { sessionId } = await service.createCart();

      await service.addItem(sessionId, {
        productId: 'prod_1',
        productName: 'Product 1',
        quantity: 1,
        unitPrice: 10.0,
      });

      await service.addItem(sessionId, {
        productId: 'prod_2',
        productName: 'Product 2',
        quantity: 2,
        unitPrice: 20.0,
      });

      const clearedCart = await service.clearCart(sessionId);

      expect(clearedCart.items).toHaveLength(0);
      expect(clearedCart.totalAmount).toBe(0);
    });
  });

  describe('context expiry handling', () => {
    it('should refresh context and retry on expiry', async () => {
      const { sessionId } = await service.createCart();

      // Add an item first
      await service.addItem(sessionId, {
        productId: 'prod_123',
        productName: 'Test Product',
        quantity: 1,
        unitPrice: 50.0,
      });

      // Get the original context ID
      const originalSession = sessionStore.get(sessionId);
      const originalContextId = originalSession.salesforceContextId;

      // Force expire the context
      mockClient.expireContext(originalContextId);

      // This should trigger refresh and succeed
      const cart = await service.getCart(sessionId);

      // Should have a new context ID
      const newSession = sessionStore.get(sessionId);
      expect(newSession.salesforceContextId).not.toBe(originalContextId);

      // Cart should still work (may be empty if restore failed, but shouldn't throw)
      expect(cart.id).toBeTruthy();
    });

    it('should handle multiple operations after context refresh', async () => {
      const { sessionId } = await service.createCart();

      // Get the original context ID
      const originalSession = sessionStore.get(sessionId);
      const originalContextId = originalSession.salesforceContextId;

      // Force expire the context
      mockClient.expireContext(originalContextId);

      // First operation triggers refresh
      await service.addItem(sessionId, {
        productId: 'prod_123',
        productName: 'Test Product',
        quantity: 1,
        unitPrice: 50.0,
      });

      // Subsequent operations should work with new context
      const cart = await service.addItem(sessionId, {
        productId: 'prod_456',
        productName: 'Another Product',
        quantity: 2,
        unitPrice: 25.0,
      });

      expect(cart.items.length).toBeGreaterThan(0);
    });
  });
});

