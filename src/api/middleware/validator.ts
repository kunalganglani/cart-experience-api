/**
 * Request validation middleware using Zod
 */

import { Request, Response, NextFunction } from 'express';
import { z, ZodError } from 'zod';
import { ValidationError } from '../../errors/app-errors.js';

/**
 * Zod schema for adding an item
 */
export const addItemSchema = z.object({
  productId: z.string().min(1, 'Product ID is required'),
  productName: z.string().min(1, 'Product name is required'),
  quantity: z.number().int().min(1).max(99),
  unitPrice: z.number().positive(),
});

/**
 * Zod schema for updating item quantity
 */
export const updateItemSchema = z.object({
  quantity: z.number().int().min(1).max(99),
});

/**
 * Zod schema for creating a cart with optional initial item
 */
export const createCartSchema = z.object({
  initialItem: addItemSchema.optional(),
});

/**
 * Validate request body against a Zod schema
 */
export function validateBody<T>(schema: z.ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const details = error.errors.map(err => ({
          path: err.path.join('.'),
          message: err.message,
        }));
        next(new ValidationError('Request validation failed', { errors: details }));
      } else {
        next(error);
      }
    }
  };
}

