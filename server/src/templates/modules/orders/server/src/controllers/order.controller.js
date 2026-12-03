import { Order } from '../models/Order.js';
import { Cart } from '../models/Cart.js';
import { Product } from '../models/Product.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, round2 } from '../utils/apiResponse.js';

export const createOrder = asyncHandler(async (req, res) => {
  const { shippingAddress, paymentMethod = 'COD' } = req.body;
  const cart = await Cart.findOne({ user: req.user._id }).populate('items.product');

  if (!cart || cart.items.length === 0) {
    throw new AppError(400, 'EMPTY_CART', 'Your cart is empty');
  }

  const orderItems = [];
  const reserved = [];
  let total = 0;

  try {
    for (const entry of cart.items) {
      const product = entry.product;
      if (!product || !product.isActive) {
        throw new AppError(400, 'PRODUCT_UNAVAILABLE', 'A product in your cart is unavailable');
      }

      // Atomic stock decrement prevents overselling on concurrent checkouts.
      const updated = await Product.findOneAndUpdate(
        { _id: product._id, isActive: true, stock: { $gte: entry.qty } },
        { $inc: { stock: -entry.qty } },
        { new: true }
      );
      if (!updated) {
        throw new AppError(400, 'INSUFFICIENT_STOCK', `Insufficient stock for ${product.name}`);
      }

      reserved.push({ productId: product._id, qty: entry.qty });
      const unitPrice = product.priceFor(entry.variant);
      total = round2(total + unitPrice * entry.qty);

      orderItems.push({
        product: product._id,
        name: product.name,
        variant: entry.variant || '',
        price: unitPrice,
        qty: entry.qty,
      });
    }

    const order = await Order.create({
      user: req.user._id,
      items: orderItems,
      total,
      shippingAddress,
      paymentMethod,
    });

    cart.items = [];
    await cart.save();

    return ok(res, order, 'Order created', 201);
  } catch (err) {
    // Roll back any stock already decremented if a later line item fails.
    for (const r of reserved) {
      await Product.updateOne({ _id: r.productId }, { $inc: { stock: r.qty } }).catch(() => {});
    }
    throw err;
  }
});

export const myOrders = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const filter = { user: req.user._id };

  const [items, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Order.countDocuments(filter),
  ]);

  return ok(res, {
    items,
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

export const allOrders = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

  const [items, total] = await Promise.all([
    Order.find({})
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Order.countDocuments({}),
  ]);

  return ok(res, {
    items,
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

export const getOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate('user', 'name email');
  if (!order) {
    throw new AppError(404, 'NOT_FOUND', 'Order not found');
  }

  const isOwner = order.user?._id?.toString() === req.user._id.toString();
  if (!isOwner && req.user.role !== 'ADMIN') {
    throw new AppError(404, 'NOT_FOUND', 'Order not found');
  }

  return ok(res, order);
});

export const updateOrderStatus = asyncHandler(async (req, res) => {
  const order = await Order.findByIdAndUpdate(
    req.params.id,
    { $set: { status: req.body.status } },
    { new: true, runValidators: true }
  );
  if (!order) {
    throw new AppError(404, 'NOT_FOUND', 'Order not found');
  }
  return ok(res, order, 'Order status updated');
});
