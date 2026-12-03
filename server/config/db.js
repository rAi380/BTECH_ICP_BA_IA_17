const mongoose = require('mongoose');

/**
 * Connects to MongoDB using Mongoose.
 * Reads MONGODB_URI from environment variables unless a URI is explicitly passed.
 * Throws a clear error if the URI is missing or connection fails.
 */
async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri || typeof uri !== 'string' || !uri.trim()) {
    throw new Error(
      'MONGODB_URI is missing. Please set MONGODB_URI in your .env file before starting the server.'
    );
  }

  try {
    const conn = await mongoose.connect(uri.trim());
    return conn;
  } catch (error) {
    throw new Error(`MongoDB connection failed: ${error.message}`);
  }
}

module.exports = connectDB;
