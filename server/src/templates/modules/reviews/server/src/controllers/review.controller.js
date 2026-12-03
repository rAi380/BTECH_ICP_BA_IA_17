import mongoose from 'mongoose';
import { Review } from '../models/Review.js';
import { Product } from '../models/Product.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, round2 } from '../utils/apiResponse.js';

async function recomputeProductRating(productId) {
  const stats = await Review.aggregate([
    { $match: { product: new mongoose.Types.ObjectId(productId) } },
    { $group: { _id: '$product', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);

  const rating = stats[0] ? round2(stats[0].avg) : 0;
  const reviewCount = stats[0] ? stats[0].count : 0;
  await Product.updateOne({ _id: productId }, { $set: { rating, reviewCount } });
}

export const listReviews = asyncHandler(async (req, res) => {
  const productId = req.query.product;
  if (!productId) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Query param "product" is required');
  }

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const filter = { product: productId };

  const [items, total] = await Promise.all([
    Review.find(filter)
      .populate('user', 'name')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Review.countDocuments(filter),
  ]);

  return ok(res, {
    items,
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

export const createReview = asyncHandler(async (req, res) => {
  const { productId, rating, comment } = req.body;
  const product = await Product.findOne({ _id: productId, isActive: true });
  if (!product) {
    throw new AppError(404, 'NOT_FOUND', 'Product not found');
  }

  const existing = await Review.findOne({ product: productId, user: req.user._id });
  if (existing) {
    throw new AppError(409, 'CONFLICT', 'You have already reviewed this product');
  }

  const review = await Review.create({
    product: productId,
    user: req.user._id,
    rating,
    comment,
  });

  await recomputeProductRating(productId);
  return ok(res, review, 'Review added', 201);
});

export const updateReview = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) {
    throw new AppError(404, 'NOT_FOUND', 'Review not found');
  }

  const isOwner = review.user.toString() === req.user._id.toString();
  if (!isOwner && req.user.role !== 'ADMIN') {
    throw new AppError(403, 'FORBIDDEN', 'You can only update your own review');
  }

  if (req.body.rating !== undefined) review.rating = req.body.rating;
  if (req.body.comment !== undefined) review.comment = req.body.comment;
  await review.save();

  await recomputeProductRating(review.product.toString());
  return ok(res, review, 'Review updated');
});

export const deleteReview = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) {
    throw new AppError(404, 'NOT_FOUND', 'Review not found');
  }

  const isOwner = review.user.toString() === req.user._id.toString();
  if (!isOwner && req.user.role !== 'ADMIN') {
    throw new AppError(403, 'FORBIDDEN', 'You can only delete your own review');
  }

  const productId = review.product.toString();
  await review.deleteOne();
  await recomputeProductRating(productId);

  return ok(res, { id: req.params.id }, 'Review deleted');
});
