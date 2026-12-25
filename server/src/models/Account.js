import mongoose from 'mongoose';

export const ACCOUNT_TYPES = ['bank', 'cash', 'wallet', 'credit_card', 'investment', 'savings', 'other'];

const accountSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 80,
    },
    type: {
      type: String,
      required: true,
      enum: ACCOUNT_TYPES,
      default: 'bank',
    },
    isInvestmentAccount: {
      type: Boolean,
      default: false,
    },
    openingBalancePaise: {
      type: Number,
      required: true,
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: 'openingBalancePaise must be an integer',
      },
    },
    currentBalancePaise: {
      type: Number,
      required: true,
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: 'currentBalancePaise must be an integer',
      },
    },
    currency: {
      type: String,
      default: 'INR',
      enum: ['INR', 'USD', 'EUR', 'GBP'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: 250,
      default: '',
    },
    icon: {
      type: String,
      default: 'landmark',
      maxlength: 40,
    },
    color: {
      type: String,
      default: '#059669',
      maxlength: 20,
    },
    isArchived: {
      type: Boolean,
      default: false,
      index: true,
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

accountSchema.index({ userId: 1, isArchived: 1, name: 1 });
accountSchema.index(
  { userId: 1, clientId: 1 },
  { unique: true, partialFilterExpression: { clientId: { $type: 'string' } } }
);

accountSchema.pre('save', function syncInvestmentFlag(next) {
  if (this.type === 'investment') {
    this.isInvestmentAccount = true;
  }
  next();
});

export const Account = mongoose.model('Account', accountSchema);
