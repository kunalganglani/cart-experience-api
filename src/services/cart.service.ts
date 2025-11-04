/**
 * Cart Service
 * Business logic layer for cart operations with session and context management
 */

import { v4 as uuidv4 } from 'uuid';
import { SalesforceCartClient } from '../clients/salesforce-cart.client.js';
import { SessionStore } from '../storage/session.store.js';
import { Cart, AddItemRequest, UpdateItemRequest } from '../models/cart.model.js';
import {
  ContextExpiredError,
  ValidationError,
  QuantityExceededError,
} from '../errors/app-errors.js';

/**
 * Configuration for cart service
 */
export interface CartServiceConfig {
  /** Maximum retry attempts for context expiry */
  maxRetries?: number;
  /** Maximum quantity per line item */
  maxQuantity?: number;
  /** Maximum items in cart */
  maxItems?: number;
}

/**
 * Cart service with transparent context expiry handling
 */
export class CartService {
  private readonly maxRetries: number;
  private readonly maxQuantity: number;
  private readonly maxItems: number;

  constructor(
    private readonly salesforceClient: SalesforceCartClient,
    private readonly sessionStore: SessionStore,
    config: CartServiceConfig = {}
  ) {
    this.maxRetries = config.maxRetries ?? 2;
    this.maxQuantity = config.maxQuantity ?? 99;
    this.maxItems = config.maxItems ?? 100;
  }

  /**
   * Create a new cart session
   * @param initialItem Optional item to add to the cart
   * @returns Session ID and initial cart
   */
  async createCart(initialItem?: AddItemRequest): Promise<{ sessionId: string; cart: Cart }> {
    // Validate initial item if provided
    if (initialItem) {
      this.validateAddItemRequest(initialItem);
    }

    // Create cart in Salesforce
    const { contextId, cart } = await this.salesforceClient.createCart(initialItem);

    // Generate session ID and store mapping
    const sessionId = `sess_${uuidv4()}`;
    this.sessionStore.create(sessionId, contextId);

    console.log(`[CartService] Created session ${sessionId} with SF context ${contextId}`);

    return { sessionId, cart };
  }

  /**
   * Get cart by session ID
   * @param sessionId Client session identifier
   * @returns Current cart state
   */
  async getCart(sessionId: string): Promise<Cart> {
    return this.executeWithRetry(
      sessionId,
      async (contextId) => {
        return await this.salesforceClient.getCart(contextId);
      },
      'getCart'
    );
  }

  /**
   * Add an item to the cart
   * @param sessionId Client session identifier
   * @param item Item to add
   * @returns Updated cart
   */
  async addItem(sessionId: string, item: AddItemRequest): Promise<Cart> {
    this.validateAddItemRequest(item);

    return this.executeWithRetry(
      sessionId,
      async (contextId) => {
        // Check cart size before adding
        const currentCart = await this.salesforceClient.getCart(contextId);
        if (currentCart.items.length >= this.maxItems) {
          throw new ValidationError(
            `Cart cannot exceed ${this.maxItems} items`,
            { currentItems: currentCart.items.length, maxItems: this.maxItems }
          );
        }

        return await this.salesforceClient.addItem(contextId, item);
      },
      'addItem'
    );
  }

  /**
   * Update item quantity
   * @param sessionId Client session identifier
   * @param itemId Cart item ID
   * @param request Update request with new quantity
   * @returns Updated cart
   */
  async updateItemQuantity(
    sessionId: string,
    itemId: string,
    request: UpdateItemRequest
  ): Promise<Cart> {
    this.validateUpdateItemRequest(request);

    return this.executeWithRetry(
      sessionId,
      async (contextId) => {
        return await this.salesforceClient.updateItemQuantity(
          contextId,
          itemId,
          request.quantity
        );
      },
      'updateItemQuantity'
    );
  }

  /**
   * Remove an item from the cart
   * @param sessionId Client session identifier
   * @param itemId Cart item ID
   * @returns Updated cart
   */
  async removeItem(sessionId: string, itemId: string): Promise<Cart> {
    return this.executeWithRetry(
      sessionId,
      async (contextId) => {
        return await this.salesforceClient.removeItem(contextId, itemId);
      },
      'removeItem'
    );
  }

  /**
   * Clear all items from the cart
   * @param sessionId Client session identifier
   * @returns Updated cart
   */
  async clearCart(sessionId: string): Promise<Cart> {
    return this.executeWithRetry(
      sessionId,
      async (contextId) => {
        return await this.salesforceClient.clearCart(contextId);
      },
      'clearCart'
    );
  }

  /**
   * Execute an operation with automatic retry on context expiry
   * @param sessionId Client session identifier
   * @param operation The operation to execute
   * @param operationName Name for logging
   * @returns Result of the operation
   */
  private async executeWithRetry<T>(
    sessionId: string,
    operation: (contextId: string) => Promise<T>,
    _operationName: string
  ): Promise<T> {
    let attempts = 0;

    while (attempts <= this.maxRetries) {
      try {
        // Get current Salesforce context
        const session = this.sessionStore.get(sessionId);
        const contextId = session.salesforceContextId;

        // Execute the operation
        return await operation(contextId);
      } catch (error) {
        if (error instanceof ContextExpiredError && attempts < this.maxRetries) {
          attempts++;
          console.log(
            `[CartService] Context expired for session ${sessionId}, ` +
            `attempt ${attempts}/${this.maxRetries} to refresh`
          );

          // Refresh the context
          await this.refreshContext(sessionId);

          // Retry the operation
          continue;
        }

        // Re-throw if not a context expiry error or max retries exceeded
        throw error;
      }
    }

    // Should never reach here, but TypeScript doesn't know that
    throw new Error('Unexpected: exceeded max retries without throwing');
  }

  /**
   * Refresh the Salesforce context for a session
   * Creates a new cart context and updates the session mapping
   * @param sessionId Client session identifier
   */
  private async refreshContext(sessionId: string): Promise<void> {
    try {
      // Get the old session data
      const oldSession = this.sessionStore.get(sessionId);
      const oldContextId = oldSession.salesforceContextId;

      // Try to get the cart state before it expired (may fail)
      let oldCart: Cart | null = null;
      try {
        oldCart = await this.salesforceClient.getCart(oldContextId);
      } catch (error) {
        console.log(
          `[CartService] Could not retrieve old cart for context ${oldContextId}, ` +
          `creating empty cart`
        );
      }

      // Create a new cart context
      const { contextId: newContextId } =
        await this.salesforceClient.createCart();

      // Try to restore items from old cart (best effort)
      if (oldCart && oldCart.items.length > 0) {
        console.log(
          `[CartService] Attempting to restore ${oldCart.items.length} items to new context`
        );
        
        for (const item of oldCart.items) {
          try {
            await this.salesforceClient.addItem(newContextId, {
              productId: item.productId,
              productName: item.productName,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
            });
          } catch (error) {
            console.error(
              `[CartService] Failed to restore item ${item.id} to new context:`,
              error
            );
            // Continue with other items
          }
        }
      }

      // Update the session mapping
      this.sessionStore.updateContext(sessionId, newContextId);

      console.log(
        `[CartService] Context refreshed for session ${sessionId}: ` +
        `${oldContextId} → ${newContextId}`
      );
    } catch (error) {
      console.error(
        `[CartService] Failed to refresh context for session ${sessionId}:`,
        error
      );
      throw error;
    }
  }

  /**
   * Validate add item request
   */
  private validateAddItemRequest(request: AddItemRequest): void {
    if (!request.productId || request.productId.trim() === '') {
      throw new ValidationError('Product ID is required');
    }

    if (!request.productName || request.productName.trim() === '') {
      throw new ValidationError('Product name is required');
    }

    if (!Number.isInteger(request.quantity) || request.quantity < 1) {
      throw new ValidationError('Quantity must be a positive integer', {
        quantity: request.quantity,
      });
    }

    if (request.quantity > this.maxQuantity) {
      throw new QuantityExceededError(request.quantity, this.maxQuantity);
    }

    if (request.unitPrice <= 0) {
      throw new ValidationError('Unit price must be positive', {
        unitPrice: request.unitPrice,
      });
    }
  }

  /**
   * Validate update item request
   */
  private validateUpdateItemRequest(request: UpdateItemRequest): void {
    if (!Number.isInteger(request.quantity) || request.quantity < 1) {
      throw new ValidationError('Quantity must be a positive integer', {
        quantity: request.quantity,
      });
    }

    if (request.quantity > this.maxQuantity) {
      throw new QuantityExceededError(request.quantity, this.maxQuantity);
    }
  }
}

