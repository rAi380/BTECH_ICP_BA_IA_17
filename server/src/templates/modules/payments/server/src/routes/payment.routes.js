import { Router } from 'express';
import { z } from 'zod';
import { createPayment, verifyPayment } from '../controllers/payment.controller.js';
import { protect } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const router = Router();
router.use(protect);

const createSchema = z.object({
  orderId: z.string().min(1),
});

const verifySchema = z.object({
  orderId: z.string().min(1),
  paymentId: z.string().min(1),
  signature: z.string().optional(),
  providerOrderId: z.string().optional(),
});

router.post('/create', validate(createSchema), createPayment);
router.post('/verify', validate(verifySchema), verifyPayment);

export default router;
