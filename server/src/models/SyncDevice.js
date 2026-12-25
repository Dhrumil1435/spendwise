import mongoose from 'mongoose';

const syncDeviceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    deviceId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    deviceName: {
      type: String,
      trim: true,
      maxlength: 120,
      default: 'Web Browser',
    },
    platform: {
      type: String,
      trim: true,
      maxlength: 60,
      default: 'web',
    },
    lastSyncAt: {
      type: Date,
      default: Date.now,
    },
    lastPullCursor: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

syncDeviceSchema.index({ userId: 1, deviceId: 1 }, { unique: true });

export const SyncDevice = mongoose.model('SyncDevice', syncDeviceSchema);
