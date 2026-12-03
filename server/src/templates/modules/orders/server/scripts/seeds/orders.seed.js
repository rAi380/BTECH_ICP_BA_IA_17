import { Order } from '../../src/models/Order.js';
import { User } from '../../src/models/User.js';
import { Product } from '../../src/models/Product.js';

export async function seedOrders() {
  await Order.deleteMany({});
  const [customer, product] = await Promise.all([
    User.findOne({ email: 'user@demo.com' }),
    Product.findOne({ isActive: true }),
  ]);

  if (customer && product) {
    await Order.create({
      user: customer._id,
      items: [
        {
          product: product._id,
          name: product.name,
          variant: product.variants?.[0]?.label || '',
          price: product.price,
          qty: 1,
        },
      ],
      total: product.price,
      status: 'PAID',
      shippingAddress: {
        name: customer.name,
        phone: '9876543210',
        line1: '42 MG Road',
        city: 'Bengaluru',
        pincode: '560001',
      },
      paymentMethod: 'SEEDED',
    });
    console.log('Seeded 1 demo order');
  }
}
