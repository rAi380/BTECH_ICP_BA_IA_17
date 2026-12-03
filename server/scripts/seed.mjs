import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Build } from '../src/models/Build.js';
import { seedModules } from '../src/catalogue/seedModules.js';
import { validateBlueprint } from '../src/schemas/blueprint.schema.js';

async function seed() {
  await connectDB();

  const moduleCount = await seedModules();

  await User.deleteMany({ email: { $in: ['admin@demo.com', 'user@demo.com'] } });

  const [adminHash, userHash] = await Promise.all([
    bcrypt.hash('Admin@123', 10),
    bcrypt.hash('User@123', 10),
  ]);

  const [adminUser, demoUser] = await User.create([
    { name: 'Builder Admin', email: 'admin@demo.com', passwordHash: adminHash, role: 'ADMIN' },
    { name: 'Neha Builder', email: 'user@demo.com', passwordHash: userHash, role: 'USER' },
  ]);

  const existingBuilds = await Build.countDocuments({ ownerId: demoUser._id });
  if (existingBuilds === 0) {
    const sample = validateBlueprint({
      name: 'Bloom Boutique',
      store: {
        currency: 'INR',
        theme: { primary: '#6366f1', accent: '#14b8a6' },
      },
      modules: ['products', 'payments', 'reviews', 'admin'],
      options: {
        products: { variants: true, categories: true },
        payments: { provider: 'mock' },
        auth: { strategy: 'jwt' },
      },
    });
    await Build.create({ ownerId: demoUser._id, ...sample });
  }

  console.log(`Seeded ${moduleCount} modules and demo builder users:`);
  console.log('  ADMIN -> admin@demo.com / Admin@123');
  console.log('  USER  -> user@demo.com  / User@123');
  console.log(`  Sample build created for ${demoUser.email} (adminId=${adminUser._id})`);

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
