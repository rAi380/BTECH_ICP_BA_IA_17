import { Router } from 'express';
import { z } from 'zod';
import {
  createOrder,
  myOrders,
  allOrders,
  getOrder,
  updateOrderStatus,
} from '../controllers/order.controller.js';
import { protect, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const router = Router();
router.use(protect);

const createOrderSchema = z.object({
  shippingAddress: z.object({
    name: z.string().trim().min(2),
    phone: z.string().trim().min(7).max(20),
    line1: z.string().trim().min(4),
    city: z.string().trim().min(2),
    pincode: z.string().trim().min(4).max(12),
  }),
  paymentMethod: z.string().trim().default('COD'),
});

const statusSchema = z.object({
  status: z.enum(['PENDING', 'PAID', 'SHIPPED', 'DELIVERED', 'CANCELLED']),
});

router.post('/', validate(createOrderSchema), createOrder);
router.get('/mine', myOrders);
router.get('/', authorize('ADMIN'), allOrders);
router.get('/:id', getOrder);
router.patch('/:id/status', authorize('ADMIN'), validate(statusSchema), updateOrderStatus);

export default router;
