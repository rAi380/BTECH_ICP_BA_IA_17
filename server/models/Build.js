const mongoose = require('mongoose');

const buildSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Build owner (user) is required'],
      index: true
    },
    name: {
      type: String,
      required: [true, 'Build name is required'],
      trim: true,
      minlength: [2, 'Build name must be at least 2 characters'],
      maxlength: [120, 'Build name cannot exceed 120 characters']
    },
    currency: {
      type: String,
      default: 'INR',
      trim: true,
      uppercase: true,
      maxlength: [10, 'Currency code cannot exceed 10 characters']
    },
    theme: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    modules: {
      type: [String],
      default: []
    },
    options: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    }
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      }
    }
  }
);

const Build = mongoose.model('Build', buildSchema);

module.exports = Build;
