import { Review } from '../../src/models/Review.js';
import { User } from '../../src/models/User.js';
import { Product } from '../../src/models/Product.js';

export async function seedReviews() {
  await Review.deleteMany({});
  const [customer, product] = await Promise.all([
    User.findOne({ email: 'user@demo.com' }),
    Product.findOne({ isActive: true }),
  ]);

  if (customer && product) {
    await Review.create({
      product: product._id,
      user: customer._id,
      rating: 5,
      comment: 'Great quality and fast shipping!',
    });
    await Product.updateOne({ _id: product._id }, { $set: { rating: 5, reviewCount: 1 } });
    console.log('Seeded 1 demo review');
  }
}
