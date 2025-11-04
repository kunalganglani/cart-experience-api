/**
 * Domain models for cart entities
 */

/**
 * Represents a single line item in the cart
 */
export interface CartItem {
  /** Unique identifier for this cart item */
  id: string;
  /** Product identifier from catalog */
  productId: string;
  /** Display name of the product */
  productName: string;
  /** Quantity of this product */
  quantity: number;
  /** Price per unit */
  unitPrice: number;
  /** Total price (quantity * unitPrice) */
  totalPrice: number;
}

/**
 * Represents a shopping cart
 */
export interface Cart {
  /** Unique identifier for this cart (Salesforce context ID) */
  id: string;
  /** Array of items in the cart */
  items: CartItem[];
  /** Total amount for all items */
  totalAmount: number;
  /** When the cart was created */
  createdAt: Date;
  /** When the cart was last modified */
  updatedAt: Date;
}

/**
 * Request payload for adding an item to cart
 */
export interface AddItemRequest {
  /** Product identifier */
  productId: string;
  /** Product display name */
  productName: string;
  /** Quantity to add (1-99) */
  quantity: number;
  /** Price per unit */
  unitPrice: number;
}

/**
 * Request payload for updating item quantity
 */
export interface UpdateItemRequest {
  /** New quantity (1-99) */
  quantity: number;
}

/**
 * Response for cart operations
 */
export interface CartResponse {
  /** Session ID for client reference */
  sessionId: string;
  /** The cart data */
  cart: Cart;
}

/**
 * Response for creating a new cart
 */
export interface CreateCartResponse extends CartResponse {
  /** Session ID is required on creation */
  sessionId: string;
}

