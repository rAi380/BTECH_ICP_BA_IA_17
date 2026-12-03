import mongoose from 'mongoose';

const moduleSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    icon: { type: String, default: 'box' },
    dependsOn: { type: [String], default: [] },
    options: { type: mongoose.Schema.Types.Mixed, default: {} },
    templates: {
      type: [
        {
          _id: false,
          path: { type: String, required: true },
          engine: { type: String, default: 'ejs' },
        },
      ],
      default: [],
    },
    envKeys: {
      type: [
        {
          _id: false,
          key: { type: String, required: true },
          example: { type: String, default: '' },
          comment: { type: String, default: '' },
          required: { type: Boolean, default: false },
        },
      ],
      default: [],
    },
    category: { type: String, default: 'general' },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Module = mongoose.model('Module', moduleSchema);
