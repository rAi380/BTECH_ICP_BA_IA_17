import bcrypt from 'bcryptjs';
import { User } from '../../src/models/User.js';

export async function seedUsers() {
  await User.deleteMany({});

  const [adminHash, userHash] = await Promise.all([
    bcrypt.hash('Admin@123', 10),
    bcrypt.hash('User@123', 10),
  ]);

  const users = await User.create([
    { name: 'Store Admin', email: 'admin@demo.com', passwordHash: adminHash, role: 'ADMIN' },
    { name: 'Demo Customer', email: 'user@demo.com', passwordHash: userHash, role: 'USER' },
  ]);

  console.log('Seeded users:');
  console.log('  ADMIN: admin@demo.com / Admin@123');
  console.log('  USER : user@demo.com  / User@123');
  return users;
}
