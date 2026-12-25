import mongoose from 'mongoose';

const categoryLimitSchema = new mongoose.Schema(
  {
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
    },
    categoryName: {
      type: String,
      required: true,
      trim: true,
    },
    limitPaise: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'limitPaise must be an integer',
      },
    },
  },
  { _id: false }
);

const budgetSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    month: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}$/,
    },
    totalLimitPaise: {
      type: Number,
      required: true,
      default: 200000, // ₹2,000
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'totalLimitPaise must be an integer',
      },
    },
    rolloverEnabled: {
      type: Boolean,
      default: false,
    },
    rolloverAmountPaise: {
      type: Number,
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: 'rolloverAmountPaise must be an integer',
      },
    },
    categoryLimits: {
      type: [categoryLimitSchema],
      default: [],
    },
    alertsSent: {
      type: [Number],
      default: [],
    },
    clientId: {
      type: String,
      trim: true,
      index: true,
    },
    syncVersion: {
      type: Number,
      default: 1,
    },
  },
  { timestamps: true }
);

budgetSchema.index({ userId: 1, month: 1 }, { unique: true });

export const Budget = mongoose.model('Budget', budgetSchema);
