import { Router } from 'express';
import { z } from 'zod';
import {
  listReviews,
  createReview,
  updateReview,
  deleteReview,
} from '../controllers/review.controller.js';
import { protect } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const router = Router();

const createReviewSchema = z.object({
  productId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(2).max(1000),
});

const updateReviewSchema = z.object({
  rating: z.number().int().min(1).max(5).optional(),
  comment: z.string().trim().min(2).max(1000).optional(),
});

router.get('/', listReviews);
router.post('/', protect, validate(createReviewSchema), createReview);
router.patch('/:id', protect, validate(updateReviewSchema), updateReview);
router.delete('/:id', protect, deleteReview);

export default router;
