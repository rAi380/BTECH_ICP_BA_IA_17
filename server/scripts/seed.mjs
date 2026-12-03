import '../src/config/env.js';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
// @seed-imports

async function run() {
  await connectDB();
  // @seed-run
  console.log('Seed complete');
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});