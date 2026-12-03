import { Router } from 'express';
import { z } from 'zod';
import {
  getCart,
  addItem,
  updateItem,
  removeItem,
  clearCart,
} from '../controllers/cart.controller.js';
import { protect } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const router = Router();
router.use(protect);

const addSchema = z.object({
  productId: z.string().min(1),
  qty: z.number().int().min(1).max(99).default(1),
  variant: z.string().optional().default(''),
});

const updateSchema = z.object({
  qty: z.number().int().min(0).max(99),
  variant: z.string().optional().default(''),
});

router.get('/', getCart);
router.post('/items', validate(addSchema), addItem);
router.patch('/items/:productId', validate(updateSchema), updateItem);
router.delete('/items/:productId', removeItem);
router.delete('/', clearCart);

export default router;
