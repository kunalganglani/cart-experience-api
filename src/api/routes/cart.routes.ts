/**
 * Cart API routes
 */

import { Router, Request, Response, NextFunction } from 'express';
import { CartService } from '../../services/cart.service.js';
import {
  validateBody,
  createCartSchema,
  addItemSchema,
  updateItemSchema,
} from '../middleware/validator.js';
import { AddItemRequest, UpdateItemRequest } from '../../models/cart.model.js';

/**
 * Create cart routes
 * @param cartService Cart service instance
 */
export function createCartRoutes(cartService: CartService): Router {
  const router = Router();

  /**
   * POST /cart
   * Create a new cart session
   */
  router.post(
    '/',
    validateBody(createCartSchema),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { initialItem } = req.body;
        const result = await cartService.createCart(initialItem as AddItemRequest | undefined);
        
        res.status(201).json({
          sessionId: result.sessionId,
          cart: result.cart,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  /**
   * GET /cart/:sessionId
   * Get cart by session ID
   */
  router.get(
    '/:sessionId',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { sessionId } = req.params;
        const cart = await cartService.getCart(sessionId);
        
        res.status(200).json({
          sessionId,
          cart,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  /**
   * POST /cart/:sessionId/items
   * Add an item to the cart
   */
  router.post(
    '/:sessionId/items',
    validateBody(addItemSchema),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { sessionId } = req.params;
        const item = req.body as AddItemRequest;
        const cart = await cartService.addItem(sessionId, item);
        
        res.status(200).json({
          sessionId,
          cart,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  /**
   * PATCH /cart/:sessionId/items/:itemId
   * Update item quantity
   */
  router.patch(
    '/:sessionId/items/:itemId',
    validateBody(updateItemSchema),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { sessionId, itemId } = req.params;
        const updateRequest = req.body as UpdateItemRequest;
        const cart = await cartService.updateItemQuantity(sessionId, itemId, updateRequest);
        
        res.status(200).json({
          sessionId,
          cart,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  /**
   * DELETE /cart/:sessionId/items/:itemId
   * Remove an item from the cart
   */
  router.delete(
    '/:sessionId/items/:itemId',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { sessionId, itemId } = req.params;
        const cart = await cartService.removeItem(sessionId, itemId);
        
        res.status(200).json({
          sessionId,
          cart,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  /**
   * DELETE /cart/:sessionId
   * Clear all items from the cart
   */
  router.delete(
    '/:sessionId',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { sessionId } = req.params;
        const cart = await cartService.clearCart(sessionId);
        
        res.status(200).json({
          sessionId,
          cart,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  return router;
}

