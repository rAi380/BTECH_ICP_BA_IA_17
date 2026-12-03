import mongoose from 'mongoose';

const generationSchema = new mongoose.Schema(
  {
    buildId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Build',
      required: true,
      index: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    resolvedModules: { type: [String], required: true },
    fileCount: { type: Number, required: true },
    sizeBytes: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['SUCCESS', 'FAILED', 'ABORTED'],
      default: 'SUCCESS',
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const Generation = mongoose.model('Generation', generationSchema);
