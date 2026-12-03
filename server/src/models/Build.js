import mongoose from 'mongoose';

const buildSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    store: {
      name: { type: String, trim: true },
      slug: { type: String, trim: true },
      currency: { type: String, required: true, uppercase: true, minlength: 3, maxlength: 3 },
      theme: {
        primary: { type: String, required: true },
        accent: { type: String, required: true },
      },
      logoUrl: { type: String },
    },
    modules: { type: [String], required: true },
    options: { type: mongoose.Schema.Types.Mixed, default: {} },
    lastGeneratedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Build = mongoose.model('Build', buildSchema);
