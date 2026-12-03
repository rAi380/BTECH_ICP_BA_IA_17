/**
 * Pure declarative catalogue data (no runtime logic).
 * Shared by the generator resolver, Zod blueprint schema, MongoDB seeding,
 * and the public GET /api/v1/modules endpoint.
 */

export const MODULES = [
  {
    key: 'auth',
    name: 'Authentication',
    description: 'User registration, login, and protected routes.',
    icon: 'lock',
    category: 'core',
    dependsOn: [],
    options: {
      strategy: {
        type: 'enum',
        values: ['jwt'],
        default: 'jwt',
        label: 'Auth Strategy',
      },
    },
    envKeys: [
      {
        key: 'JWT_SECRET',
        example: 'replace_with_a_long_random_secret',
        comment: 'Secret key used to sign and verify JWT tokens',
        required: true,
      },
    ],
  },
  {
    key: 'products',
    name: 'Products',
    description: 'Product catalog, search, filtering, and product detail pages.',
    icon: 'package',
    category: 'catalog',
    dependsOn: [],
    options: {
      variants: {
        type: 'boolean',
        default: true,
        label: 'Product Variants',
      },
      categories: {
        type: 'boolean',
        default: true,
        label: 'Product Categories',
      },
    },
    envKeys: [],
  },
  {
    key: 'cart',
    name: 'Shopping Cart',
    description: 'Persistent shopping cart with quantity and item management.',
    icon: 'shopping-cart',
    category: 'commerce',
    dependsOn: ['products', 'auth'],
    options: {},
    envKeys: [],
  },
  {
    key: 'orders',
    name: 'Orders',
    description: 'Checkout flow, order placement, and order history.',
    icon: 'clipboard-list',
    category: 'commerce',
    dependsOn: ['cart', 'products', 'auth'],
    options: {},
    envKeys: [],
  },
  {
    key: 'payments',
    name: 'Payments',
    description: 'Payment gateway integration for completing orders.',
    icon: 'credit-card',
    category: 'commerce',
    dependsOn: ['orders'],
    options: {
      provider: {
        type: 'enum',
        values: ['razorpay', 'mock'],
        default: 'razorpay',
        label: 'Payment Provider',
      },
    },
    envKeys: [
      {
        key: 'RAZORPAY_KEY_ID',
        example: 'rzp_test_xxxxxxxxxxxx',
        comment: 'Razorpay public key ID (required when provider is razorpay)',
        required: false,
      },
      {
        key: 'RAZORPAY_KEY_SECRET',
        example: 'your_razorpay_key_secret',
        comment: 'Razorpay secret key (required when provider is razorpay)',
        required: false,
      },
    ],
  },
  {
    key: 'admin',
    name: 'Admin Dashboard',
    description: 'Protected admin dashboard for store management.',
    icon: 'shield',
    category: 'management',
    dependsOn: ['auth'],
    options: {},
    envKeys: [],
  },
  {
    key: 'reviews',
    name: 'Reviews',
    description: 'Customer star ratings and written reviews on products.',
    icon: 'star',
    category: 'engagement',
    dependsOn: ['products', 'auth'],
    options: {},
    envKeys: [],
  },
];

export default MODULES;
