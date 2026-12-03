require('dotenv').config();

const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');

async function seedDemoUser() {
  const demoName = process.env.DEMO_NAME || 'Demo User';
  const demoEmail = (process.env.DEMO_EMAIL || 'demo@ps17builder.dev').toLowerCase().trim();
  const demoPassword = process.env.DEMO_PASSWORD || 'DemoUser@123';

  await connectDB();

  try {
    const existing = await User.findOne({ email: demoEmail });
    if (existing) {
      console.log(`Demo user already exists: ${demoEmail} (id: ${existing._id})`);
      return;
    }

    const passwordHash = await User.hashPassword(demoPassword);

    const user = await User.create({
      name: demoName.trim(),
      email: demoEmail,
      passwordHash,
      role: 'user'
    });

    console.log(`Demo user created successfully: ${user.email} (id: ${user._id})`);
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  seedDemoUser()
    .then(() => {
      process.exit(0);
    })
    .catch((error) => {
      console.error(`Demo user seed failed: ${error.message}`);
      process.exit(1);
    });
}

module.exports = seedDemoUser;
