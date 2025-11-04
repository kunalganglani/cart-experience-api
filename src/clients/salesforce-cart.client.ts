/**
 * Salesforce Cart Client Test Double
 * Simulates Salesforce Commerce API behavior including context expiry
 */

import { v4 as uuidv4 } from 'uuid';
import { Cart, CartItem, AddItemRequest } from '../models/cart.model.js';
import { ContextExpiredError, ItemNotFoundError } from '../errors/app-errors.js';

/**
 * Internal cart context with expiry tracking
 */
interface CartContext {
  cart: Cart;
  createdAt: Date;
  expiresAt: Date;
}

/**
 * Configuration for the Salesforce client
 */
export interface SalesforceCartClientConfig {
  /** Context TTL in milliseconds (default: 5 minutes) */
  contextTtlMs?: number;
}

/**
 * Test double for Salesforce Commerce Cart API
 * Simulates realistic behavior including context expiry
 */
export class SalesforceCartClient {
  private contexts: Map<string, CartContext> = new Map();
  private readonly contextTtlMs: number;

  constructor(config: SalesforceCartClientConfig = {}) {
    this.contextTtlMs = config.contextTtlMs ?? 5 * 60 * 1000; // 5 minutes default
  }

  /**
   * Create a new cart context
   * @param initialItem Optional item to add to the cart
   * @returns Cart context ID and initial cart
   */
  async createCart(initialItem?: AddItemRequest): Promise<{ contextId: string; cart: Cart }> {
    // Simulate network delay
    await this.simulateDelay(20, 50);

    const contextId = `cart_sf_${uuidv4()}`;
    const now = new Date();
    const cart: Cart = {
      id: contextId,
      items: [],
      totalAmount: 0,
      createdAt: now,
      updatedAt: now,
    };

    // Add initial item if provided
    if (initialItem) {
      const item = this.createCartItem(initialItem);
      cart.items.push(item);
      cart.totalAmount = item.totalPrice;
    }

    // Store context with expiry
    this.contexts.set(contextId, {
      cart,
      createdAt: now,
      expiresAt: new Date(now.getTime() + this.contextTtlMs),
    });

    return { contextId, cart };
  }

  /**
   * Get cart by context ID
   * @param contextId Salesforce cart context ID
   * @returns Current cart state
   * @throws {ContextExpiredError} If context has expired
   */
  async getCart(contextId: string): Promise<Cart> {
    await this.simulateDelay(10, 30);
    
    const context = this.getContext(contextId);
    return { ...context.cart }; // Return a copy
  }

  /**
   * Add an item to the cart
   * @param contextId Salesforce cart context ID
   * @param item Item to add
   * @returns Updated cart
   * @throws {ContextExpiredError} If context has expired
   */
  async addItem(contextId: string, item: AddItemRequest): Promise<Cart> {
    await this.simulateDelay(20, 50);
    
    const context = this.getContext(contextId);
    
    // Check if product already exists
    const existingItem = context.cart.items.find(i => i.productId === item.productId);
    
    if (existingItem) {
      // Increment quantity
      existingItem.quantity += item.quantity;
      existingItem.totalPrice = existingItem.quantity * existingItem.unitPrice;
    } else {
      // Add new item
      const newItem = this.createCartItem(item);
      context.cart.items.push(newItem);
    }

    // Recalculate total
    context.cart.totalAmount = context.cart.items.reduce(
      (sum, item) => sum + item.totalPrice,
      0
    );
    context.cart.updatedAt = new Date();

    return { ...context.cart };
  }

  /**
   * Update item quantity
   * @param contextId Salesforce cart context ID
   * @param itemId Cart item ID
   * @param quantity New quantity
   * @returns Updated cart
   * @throws {ContextExpiredError} If context has expired
   * @throws {ItemNotFoundError} If item doesn't exist
   */
  async updateItemQuantity(contextId: string, itemId: string, quantity: number): Promise<Cart> {
    await this.simulateDelay(20, 50);
    
    const context = this.getContext(contextId);
    
    const item = context.cart.items.find(i => i.id === itemId);
    if (!item) {
      throw new ItemNotFoundError(itemId);
    }

    item.quantity = quantity;
    item.totalPrice = item.quantity * item.unitPrice;

    // Recalculate total
    context.cart.totalAmount = context.cart.items.reduce(
      (sum, item) => sum + item.totalPrice,
      0
    );
    context.cart.updatedAt = new Date();

    return { ...context.cart };
  }

  /**
   * Remove an item from the cart
   * @param contextId Salesforce cart context ID
   * @param itemId Cart item ID
   * @returns Updated cart
   * @throws {ContextExpiredError} If context has expired
   * @throws {ItemNotFoundError} If item doesn't exist
   */
  async removeItem(contextId: string, itemId: string): Promise<Cart> {
    await this.simulateDelay(20, 50);
    
    const context = this.getContext(contextId);
    
    const itemIndex = context.cart.items.findIndex(i => i.id === itemId);
    if (itemIndex === -1) {
      throw new ItemNotFoundError(itemId);
    }

    context.cart.items.splice(itemIndex, 1);

    // Recalculate total
    context.cart.totalAmount = context.cart.items.reduce(
      (sum, item) => sum + item.totalPrice,
      0
    );
    context.cart.updatedAt = new Date();

    return { ...context.cart };
  }

  /**
   * Clear all items from the cart
   * @param contextId Salesforce cart context ID
   * @returns Updated cart
   * @throws {ContextExpiredError} If context has expired
   */
  async clearCart(contextId: string): Promise<Cart> {
    await this.simulateDelay(20, 50);
    
    const context = this.getContext(contextId);
    
    context.cart.items = [];
    context.cart.totalAmount = 0;
    context.cart.updatedAt = new Date();

    return { ...context.cart };
  }

  /**
   * Check if a context exists and is valid
   * @param contextId Salesforce cart context ID
   */
  isContextValid(contextId: string): boolean {
    const context = this.contexts.get(contextId);
    if (!context) {
      return false;
    }
    return new Date() < context.expiresAt;
  }

  /**
   * Get context and check expiry
   * @throws {ContextExpiredError} If context has expired or doesn't exist
   */
  private getContext(contextId: string): CartContext {
    const context = this.contexts.get(contextId);
    
    if (!context) {
      throw new ContextExpiredError(contextId);
    }

    if (new Date() >= context.expiresAt) {
      // Context expired, remove it
      this.contexts.delete(contextId);
      throw new ContextExpiredError(contextId);
    }

    return context;
  }

  /**
   * Create a cart item from a request
   */
  private createCartItem(request: AddItemRequest): CartItem {
    const totalPrice = request.quantity * request.unitPrice;
    return {
      id: `item_${uuidv4().substring(0, 8)}`,
      productId: request.productId,
      productName: request.productName,
      quantity: request.quantity,
      unitPrice: request.unitPrice,
      totalPrice,
    };
  }

  /**
   * Simulate network delay (for realistic test behavior)
   */
  private async simulateDelay(minMs: number, maxMs: number): Promise<void> {
    const delay = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
    return new Promise(resolve => setTimeout(resolve, delay));
  }

  /**
   * Clear all contexts (for testing)
   */
  clearAll(): void {
    this.contexts.clear();
  }

  /**
   * Get number of active contexts (for testing/debugging)
   */
  getContextCount(): number {
    return this.contexts.size;
  }

  /**
   * Force expire a context (for testing)
   */
  expireContext(contextId: string): void {
    const context = this.contexts.get(contextId);
    if (context) {
      context.expiresAt = new Date(0); // Set to past
    }
  }
}

