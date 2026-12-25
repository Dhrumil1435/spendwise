import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must include at least one letter')
    .regex(/[0-9]/, 'Password must include at least one number'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, 'Invalid reset token'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must include at least one letter')
    .regex(/[0-9]/, 'Password must include at least one number'),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP']).optional(),
  themePreference: z.enum(['light', 'dark', 'system']).optional(),
  defaultMonthlyBudgetPaise: z.number().int().min(0).optional(),
  notificationPreferences: z
    .object({
      budgetAlerts: z.boolean().optional(),
      syncStatusAlerts: z.boolean().optional(),
      recurringReminders: z.boolean().optional(),
    })
    .optional(),
  appLockEnabled: z.boolean().optional(),
  appLockPin: z.string().regex(/^\d{4,6}$/, 'PIN must be 4 to 6 digits').optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must include at least one letter')
    .regex(/[0-9]/, 'Password must include at least one number'),
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Password confirmation is required'),
});
