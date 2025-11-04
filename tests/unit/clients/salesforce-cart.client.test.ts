/**
 * Unit tests for SalesforceCartClient
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SalesforceCartClient } from '../../../src/clients/salesforce-cart.client.js';
import { ContextExpiredError, ItemNotFoundError } from '../../../src/errors/app-errors.js';

describe('SalesforceCartClient', () => {
  let client: SalesforceCartClient;

  beforeEach(() => {
    // Use a short TTL for tests (1 second)
    client = new SalesforceCartClient({ contextTtlMs: 1000 });
  });

  describe('createCart', () => {
    it('should create an empty cart when no initial item', async () => {
      const { contextId, cart } = await client.createCart();

      expect(contextId).toMatch(/^cart_sf_/);
      expect(cart.id).toBe(contextId);
      expect(cart.items).toEqual([]);
      expect(cart.totalAmount).toBe(0);
      expect(cart.createdAt).toBeInstanceOf(Date);
      expect(cart.updatedAt).toBeInstanceOf(Date);
    });

    it('should create cart with initial item', async () => {
      const initialItem = {
        productId: 'prod_123',
        productName: 'Test Product',
        quantity: 2,
        unitPrice: 50.0,
      };

      const { contextId, cart } = await client.createCart(initialItem);

      expect(cart.items).toHaveLength(1);
      expect(cart.items[0].productId).toBe('prod_123');
      expect(cart.items[0].productName).toBe('Test Product');
      expect(cart.items[0].quantity).toBe(2);
      expect(cart.items[0].unitPrice).toBe(50.0);
      expect(cart.items[0].totalPrice).toBe(100.0);
      expect(cart.totalAmount).toBe(100.0);
    });
  });

  describe('getCart', () => {
    it('should retrieve cart by context ID', async () => {
      const { contextId, cart: createdCart } = await client.createCart();
      const retrievedCart = await client.getCart(contextId);

      expect(retrievedCart.id).toBe(createdCart.id);
      expect(retrievedCart.items).toEqual(createdCart.items);
    });

    it('should throw ContextExpiredError for expired context', async () => {
      const { contextId } = await client.createCart();

      // Wait for context to expire (1 second TTL + buffer)
      await new Promise(resolve => setTimeout(resolve, 1100));

      await expect(client.getCart(contextId)).rejects.toThrow(ContextExpiredError);
    });

    it('should throw ContextExpiredError for non-existent context', async () => {
      await expect(client.getCart('cart_sf_nonexistent')).rejects.toThrow(ContextExpiredError);
    });
  });

  describe('addItem', () => {
    it('should add new item to cart', async () => {
      const { contextId } = await client.createCart();

      const newItem = {
        productId: 'prod_123',
        productName: 'Test Product',
        quantity: 1,
        unitPrice: 99.99,
      };

      const updatedCart = await client.addItem(contextId, newItem);

      expect(updatedCart.items).toHaveLength(1);
      expect(updatedCart.items[0].productId).toBe('prod_123');
      expect(updatedCart.totalAmount).toBe(99.99);
    });

    it('should increment quantity when adding duplicate product', async () => {
      const { contextId } = await client.createCart();

      const item = {
        productId: 'prod_123',
        productName: 'Test Product',
        quantity: 2,
        unitPrice: 50.0,
      };

      await client.addItem(contextId, item);
      const updatedCart = await client.addItem(contextId, item);

      expect(updatedCart.items).toHaveLength(1);
      expect(updatedCart.items[0].quantity).toBe(4);
      expect(updatedCart.items[0].totalPrice).toBe(200.0);
      expect(updatedCart.totalAmount).toBe(200.0);
    });

    it('should add multiple different products', async () => {
      const { contextId } = await client.createCart();

      await client.addItem(contextId, {
        productId: 'prod_1',
        productName: 'Product 1',
        quantity: 1,
        unitPrice: 10.0,
      });

      const updatedCart = await client.addItem(contextId, {
        productId: 'prod_2',
        productName: 'Product 2',
        quantity: 2,
        unitPrice: 20.0,
      });

      expect(updatedCart.items).toHaveLength(2);
      expect(updatedCart.totalAmount).toBe(50.0);
    });

    it('should throw ContextExpiredError for expired context', async () => {
      const { contextId } = await client.createCart();
      await new Promise(resolve => setTimeout(resolve, 1100));

      await expect(
        client.addItem(contextId, {
          productId: 'prod_1',
          productName: 'Product',
          quantity: 1,
          unitPrice: 10.0,
        })
      ).rejects.toThrow(ContextExpiredError);
    });
  });

  describe('updateItemQuantity', () => {
    it('should update item quantity', async () => {
      const { contextId } = await client.createCart();

      const addedCart = await client.addItem(contextId, {
        productId: 'prod_123',
        productName: 'Test Product',
        quantity: 2,
        unitPrice: 50.0,
      });

      const itemId = addedCart.items[0].id;
      const updatedCart = await client.updateItemQuantity(contextId, itemId, 5);

      expect(updatedCart.items[0].quantity).toBe(5);
      expect(updatedCart.items[0].totalPrice).toBe(250.0);
      expect(updatedCart.totalAmount).toBe(250.0);
    });

    it('should throw ItemNotFoundError for non-existent item', async () => {
      const { contextId } = await client.createCart();

      await expect(
        client.updateItemQuantity(contextId, 'item_nonexistent', 5)
      ).rejects.toThrow(ItemNotFoundError);
    });

    it('should recalculate total correctly with multiple items', async () => {
      const { contextId } = await client.createCart();

      await client.addItem(contextId, {
        productId: 'prod_1',
        productName: 'Product 1',
        quantity: 1,
        unitPrice: 10.0,
      });

      const cart = await client.addItem(contextId, {
        productId: 'prod_2',
        productName: 'Product 2',
        quantity: 2,
        unitPrice: 20.0,
      });

      const itemId = cart.items[1].id;
      const updatedCart = await client.updateItemQuantity(contextId, itemId, 3);

      expect(updatedCart.totalAmount).toBe(70.0); // 10 + (3 * 20)
    });
  });

  describe('removeItem', () => {
    it('should remove item from cart', async () => {
      const { contextId } = await client.createCart();

      const cart = await client.addItem(contextId, {
        productId: 'prod_123',
        productName: 'Test Product',
        quantity: 1,
        unitPrice: 99.99,
      });

      const itemId = cart.items[0].id;
      const updatedCart = await client.removeItem(contextId, itemId);

      expect(updatedCart.items).toHaveLength(0);
      expect(updatedCart.totalAmount).toBe(0);
    });

    it('should throw ItemNotFoundError for non-existent item', async () => {
      const { contextId } = await client.createCart();

      await expect(client.removeItem(contextId, 'item_nonexistent')).rejects.toThrow(
        ItemNotFoundError
      );
    });

    it('should recalculate total after removing item', async () => {
      const { contextId } = await client.createCart();

      await client.addItem(contextId, {
        productId: 'prod_1',
        productName: 'Product 1',
        quantity: 1,
        unitPrice: 10.0,
      });

      const cart = await client.addItem(contextId, {
        productId: 'prod_2',
        productName: 'Product 2',
        quantity: 2,
        unitPrice: 20.0,
      });

      const itemToRemove = cart.items[0].id;
      const updatedCart = await client.removeItem(contextId, itemToRemove);

      expect(updatedCart.items).toHaveLength(1);
      expect(updatedCart.totalAmount).toBe(40.0);
    });
  });

  describe('clearCart', () => {
    it('should remove all items from cart', async () => {
      const { contextId } = await client.createCart();

      await client.addItem(contextId, {
        productId: 'prod_1',
        productName: 'Product 1',
        quantity: 1,
        unitPrice: 10.0,
      });

      await client.addItem(contextId, {
        productId: 'prod_2',
        productName: 'Product 2',
        quantity: 2,
        unitPrice: 20.0,
      });

      const clearedCart = await client.clearCart(contextId);

      expect(clearedCart.items).toHaveLength(0);
      expect(clearedCart.totalAmount).toBe(0);
    });

    it('should work on already empty cart', async () => {
      const { contextId } = await client.createCart();
      const clearedCart = await client.clearCart(contextId);

      expect(clearedCart.items).toHaveLength(0);
      expect(clearedCart.totalAmount).toBe(0);
    });
  });

  describe('isContextValid', () => {
    it('should return true for valid context', async () => {
      const { contextId } = await client.createCart();
      expect(client.isContextValid(contextId)).toBe(true);
    });

    it('should return false for expired context', async () => {
      const { contextId } = await client.createCart();
      await new Promise(resolve => setTimeout(resolve, 1100));

      expect(client.isContextValid(contextId)).toBe(false);
    });

    it('should return false for non-existent context', () => {
      expect(client.isContextValid('cart_sf_nonexistent')).toBe(false);
    });
  });

  describe('expireContext', () => {
    it('should force expire a context', async () => {
      const { contextId } = await client.createCart();
      expect(client.isContextValid(contextId)).toBe(true);

      client.expireContext(contextId);
      expect(client.isContextValid(contextId)).toBe(false);

      await expect(client.getCart(contextId)).rejects.toThrow(ContextExpiredError);
    });
  });
});

