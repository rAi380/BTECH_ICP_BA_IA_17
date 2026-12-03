import { Cart } from '../../src/models/Cart.js';
import { User } from '../../src/models/User.js';
import { Product } from '../../src/models/Product.js';

export async function seedCart() {
  await Cart.deleteMany({});
  const [customer, firstProduct] = await Promise.all([
    User.findOne({ email: 'user@demo.com' }),
    Product.findOne({ isActive: true }),
  ]);

  if (customer && firstProduct) {
    await Cart.create({
      user: customer._id,
      items: [
        {
          product: firstProduct._id,
          variant: firstProduct.variants?.[0]?.label || '',
          qty: 1,
        },
      ],
    });
    console.log('Seeded demo cart for user@demo.com');
  }
}
