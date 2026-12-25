import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError } from '../middleware/errorHandler.js';
import { clearAuthCookie, setAuthCookie, signAuthToken } from '../middleware/authMiddleware.js';
import { sendTransactionalEmail } from '../services/emailService.js';
import { ensureDefaultCategoriesForUser } from '../services/categorySeedService.js';
import {
  changePasswordSchema,
  deleteAccountSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
} from '../validators/authValidators.js';

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export async function register(req, res, next) {
  try {
    const parsed = registerSchema.parse(req.body);

    const existing = await User.findOne({ email: parsed.email });
    if (existing) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
    }

    const passwordHash = await bcrypt.hash(parsed.password, env.bcryptRounds);
    const rawVerifyToken = crypto.randomBytes(32).toString('hex');

    const user = await User.create({
      name: parsed.name,
      email: parsed.email,
      passwordHash,
      emailVerificationTokenHash: hashToken(rawVerifyToken),
      emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
      lastLoginAt: new Date(),
    });

    await ensureDefaultCategoriesForUser(user._id);

    await sendTransactionalEmail({
      to: user.email,
      subject: 'Verify your SpendWise email',
      text: `Verification URL: ${env.clientUrl}/verify-email?token=${rawVerifyToken}`,
      token: rawVerifyToken,
      type: 'verify-email',
    });

    const token = signAuthToken(user._id);
    setAuthCookie(res, token);

    res.status(201).json({
      success: true,
      data: {
        user: user.toSafeJSON(),
        token,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const parsed = loginSchema.parse(req.body);
    const user = await User.findOne({ email: parsed.email }).select('+passwordHash');

    if (!user) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    const matches = await bcrypt.compare(parsed.password, user.passwordHash);
    if (!matches) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signAuthToken(user._id);
    setAuthCookie(res, token);

    res.json({
      success: true,
      data: {
        user: user.toSafeJSON(),
        token,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(_req, res) {
  clearAuthCookie(res);
  res.json({
    success: true,
    data: { message: 'Logged out successfully' },
  });
}

export async function getMe(req, res) {
  res.json({
    success: true,
    data: {
      user: req.user.doc.toSafeJSON(),
    },
  });
}

export async function updateProfile(req, res, next) {
  try {
    const parsed = updateProfileSchema.parse(req.body);
    const user = req.user.doc;

    if (parsed.name !== undefined) user.name = parsed.name;
    if (parsed.currency !== undefined) user.currency = parsed.currency;
    if (parsed.themePreference !== undefined) user.themePreference = parsed.themePreference;
    if (parsed.defaultMonthlyBudgetPaise !== undefined) {
      user.defaultMonthlyBudgetPaise = parsed.defaultMonthlyBudgetPaise;
    }
    if (parsed.notificationPreferences !== undefined) {
      user.notificationPreferences = {
        ...user.notificationPreferences?.toObject?.(),
        ...user.notificationPreferences,
        ...parsed.notificationPreferences,
      };
    }
    if (parsed.appLockPin !== undefined) {
      user.appLockPinHash = await bcrypt.hash(parsed.appLockPin, 10);
      user.appLockEnabled = true;
    } else if (parsed.appLockEnabled === false) {
      user.appLockEnabled = false;
      user.appLockPinHash = undefined;
    } else if (parsed.appLockEnabled === true) {
      const withPin = await User.findById(user._id).select('+appLockPinHash');
      if (!withPin?.appLockPinHash) {
        throw new AppError('Set a 4-6 digit PIN to enable app lock', 400, 'PIN_REQUIRED');
      }
      user.appLockEnabled = true;
    }

    await user.save();

    res.json({
      success: true,
      data: { user: user.toSafeJSON() },
    });
  } catch (err) {
    next(err);
  }
}

export async function verifyAppLockPin(req, res, next) {
  try {
    const pin = String(req.body?.pin || '');
    if (!/^\d{4,6}$/.test(pin)) {
      throw new AppError('Invalid PIN format', 400, 'INVALID_PIN');
    }
    const user = await User.findById(req.user.id).select('+appLockPinHash');
    if (!user?.appLockEnabled || !user.appLockPinHash) {
      return res.json({ success: true, data: { unlocked: true } });
    }
    const ok = await bcrypt.compare(pin, user.appLockPinHash);
    if (!ok) {
      throw new AppError('Incorrect app lock PIN', 401, 'INVALID_PIN');
    }
    res.json({ success: true, data: { unlocked: true } });
  } catch (err) {
    next(err);
  }
}

export async function changePassword(req, res, next) {
  try {
    const parsed = changePasswordSchema.parse(req.body);
    const user = await User.findById(req.user.id).select('+passwordHash');

    const matches = await bcrypt.compare(parsed.currentPassword, user.passwordHash);
    if (!matches) {
      throw new AppError('Current password is incorrect', 401, 'INVALID_CREDENTIALS');
    }

    user.passwordHash = await bcrypt.hash(parsed.newPassword, env.bcryptRounds);
    await user.save();

    res.json({
      success: true,
      data: { message: 'Password updated successfully' },
    });
  } catch (err) {
    next(err);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    const parsed = forgotPasswordSchema.parse(req.body);
    const user = await User.findOne({ email: parsed.email });

    if (user) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      user.resetPasswordTokenHash = hashToken(rawToken);
      user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000);
      await user.save();

      await ensureDefaultCategoriesForUser(user._id);

    await sendTransactionalEmail({
        to: user.email,
        subject: 'SpendWise Password Reset',
        text: `Reset URL: ${env.clientUrl}/reset-password?token=${rawToken}`,
        token: rawToken,
        type: 'reset-password',
      });
    }

    // Always return generic confirmation to avoid email enumeration
    res.json({
      success: true,
      data: {
        message: 'If an account exists for that email, password reset instructions have been issued.',
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const parsed = resetPasswordSchema.parse(req.body);
    const tokenHash = hashToken(parsed.token);

    const user = await User.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpires: { $gt: new Date() },
    }).select('+resetPasswordTokenHash +resetPasswordExpires');

    if (!user) {
      throw new AppError('Reset token is invalid or has expired', 400, 'INVALID_RESET_TOKEN');
    }

    user.passwordHash = await bcrypt.hash(parsed.password, env.bcryptRounds);
    user.resetPasswordTokenHash = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    res.json({
      success: true,
      data: { message: 'Password has been reset successfully. You can now log in.' },
    });
  } catch (err) {
    next(err);
  }
}

export async function verifyEmail(req, res, next) {
  try {
    const rawToken = String(req.body?.token || req.query?.token || '');
    if (!rawToken) {
      throw new AppError('Verification token is required', 400, 'MISSING_TOKEN');
    }

    const tokenHash = hashToken(rawToken);
    const user = await User.findOne({
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpires: { $gt: new Date() },
    });

    if (!user) {
      throw new AppError('Verification link is invalid or expired', 400, 'INVALID_VERIFICATION_TOKEN');
    }

    user.emailVerified = true;
    user.emailVerificationTokenHash = undefined;
    user.emailVerificationExpires = undefined;
    await user.save();

    res.json({
      success: true,
      data: { message: 'Email verified successfully', user: user.toSafeJSON() },
    });
  } catch (err) {
    next(err);
  }
}

export async function resendVerification(req, res, next) {
  try {
    const user = req.user.doc;
    if (user.emailVerified) {
      return res.json({ success: true, data: { message: 'Email is already verified' } });
    }

    const rawVerifyToken = crypto.randomBytes(32).toString('hex');
    user.emailVerificationTokenHash = hashToken(rawVerifyToken);
    user.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save();

    await ensureDefaultCategoriesForUser(user._id);

    await sendTransactionalEmail({
      to: user.email,
      subject: 'Verify your SpendWise email',
      text: `Verification URL: ${env.clientUrl}/verify-email?token=${rawVerifyToken}`,
      token: rawVerifyToken,
      type: 'verify-email',
    });

    res.json({
      success: true,
      data: { message: 'Verification instructions sent.' },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteAccount(req, res, next) {
  try {
    const parsed = deleteAccountSchema.parse(req.body);
    const user = await User.findById(req.user.id).select('+passwordHash');

    const matches = await bcrypt.compare(parsed.password, user.passwordHash);
    if (!matches) {
      throw new AppError('Password is incorrect', 401, 'INVALID_CREDENTIALS');
    }

    // Cascade delete across all user-owned collections registered with Mongoose
    const userId = user._id;
    for (const model of Object.values(mongoose.models)) {
      if (model.modelName === 'User') continue;
      if (model.schema.path('userId')) {
        await model.deleteMany({ userId });
      }
    }

    await User.deleteOne({ _id: userId });
    clearAuthCookie(res);

    res.json({
      success: true,
      data: { message: 'Account and all associated financial records deleted permanently.' },
    });
  } catch (err) {
    next(err);
  }
}
