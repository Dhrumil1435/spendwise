import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    currency: {
      type: String,
      default: 'INR',
      enum: ['INR', 'USD', 'EUR', 'GBP'],
    },
    themePreference: {
      type: String,
      default: 'system',
      enum: ['light', 'dark', 'system'],
    },
    defaultMonthlyBudgetPaise: {
      type: Number,
      default: 200000, // ₹2,000 suggested initial monthly budget
      min: 0,
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerificationTokenHash: {
      type: String,
      select: false,
    },
    emailVerificationExpires: {
      type: Date,
      select: false,
    },
    resetPasswordTokenHash: {
      type: String,
      select: false,
    },
    resetPasswordExpires: {
      type: Date,
      select: false,
    },
    appLockEnabled: {
      type: Boolean,
      default: false,
    },
    appLockPinHash: {
      type: String,
      select: false,
    },
    notificationPreferences: {
      budgetAlerts: { type: Boolean, default: true },
      syncStatusAlerts: { type: Boolean, default: true },
      recurringReminders: { type: Boolean, default: true },
    },
    lastLoginAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    currency: this.currency,
    themePreference: this.themePreference,
    defaultMonthlyBudgetPaise: this.defaultMonthlyBudgetPaise,
    emailVerified: this.emailVerified,
    appLockEnabled: this.appLockEnabled,
    notificationPreferences: this.notificationPreferences,
    lastLoginAt: this.lastLoginAt,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const User = mongoose.model('User', userSchema);
