/**
 * Application-specific error types
 */

/**
 * Base error class for all application errors
 */
export class AppError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly statusCode: number = 500,
    public readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = this.constructor.name;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Thrown when Salesforce cart context has expired
 */
export class ContextExpiredError extends AppError {
  constructor(contextId: string) {
    super(
      `Salesforce cart context ${contextId} has expired`,
      'CONTEXT_EXPIRED',
      500,
      { contextId }
    );
  }
}

/**
 * Thrown when session ID is not found
 */
export class SessionNotFoundError extends AppError {
  constructor(sessionId: string) {
    super(
      `Session ${sessionId} does not exist`,
      'SESSION_NOT_FOUND',
      404,
      { sessionId }
    );
  }
}

/**
 * Thrown when request validation fails
 */
export class ValidationError extends AppError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 'VALIDATION_ERROR', 400, details);
  }
}

/**
 * Thrown when a product is not found
 */
export class ProductNotFoundError extends AppError {
  constructor(productId: string) {
    super(
      `Product ${productId} not found`,
      'PRODUCT_NOT_FOUND',
      404,
      { productId }
    );
  }
}

/**
 * Thrown when quantity limits are exceeded
 */
export class QuantityExceededError extends AppError {
  constructor(quantity: number, max: number) {
    super(
      `Quantity ${quantity} exceeds maximum allowed (${max})`,
      'QUANTITY_EXCEEDED',
      400,
      { quantity, max }
    );
  }
}

/**
 * Thrown when an item is not found in the cart
 */
export class ItemNotFoundError extends AppError {
  constructor(itemId: string) {
    super(
      `Item ${itemId} not found in cart`,
      'ITEM_NOT_FOUND',
      404,
      { itemId }
    );
  }
}

