require('dotenv').config();

const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');

async function seedAdmin() {
  const adminName = process.env.ADMIN_NAME;
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminName || !adminEmail || !adminPassword) {
    throw new Error(
      'Missing required environment variables: ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD must all be set.'
    );
  }

  const normalizedEmail = adminEmail.toLowerCase().trim();

  await connectDB();

  try {
    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      if (existingUser.role === 'admin') {
        console.log(`Admin account already exists for ${normalizedEmail}. No changes made.`);
      } else {
        console.log(
          `A non-admin account already exists for ${normalizedEmail}. Skipping to avoid overwriting.`
        );
      }
      return;
    }

    const passwordHash = await User.hashPassword(adminPassword);

    const admin = await User.create({
      name: adminName.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'admin'
    });

    console.log(`Admin account created successfully: ${admin.email} (id: ${admin._id})`);
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  seedAdmin()
    .then(() => {
      process.exit(0);
    })
    .catch((error) => {
      console.error(`Admin seed failed: ${error.message}`);
      process.exit(1);
    });
}

module.exports = seedAdmin;
