import { z } from 'zod';
import { ACCOUNT_TYPES } from '../models/Account.js';
import { PAYMENT_METHODS } from '../models/Transaction.js';

export const createAccountSchema = z.object({
  name: z.string().trim().min(1, 'Account name is required').max(80),
  type: z.enum(ACCOUNT_TYPES).default('bank'),
  isInvestmentAccount: z.boolean().optional(),
  openingBalancePaise: z.number().int('Balance must be an integer in paise').default(0),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP']).default('INR'),
  description: z.string().trim().max(250).optional().default(''),
  icon: z.string().trim().max(40).optional().default('landmark'),
  color: z.string().trim().max(20).optional().default('#059669'),
  clientId: z.string().trim().max(100).optional(),
});

export const updateAccountSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  type: z.enum(ACCOUNT_TYPES).optional(),
  isInvestmentAccount: z.boolean().optional(),
  openingBalancePaise: z.number().int().optional(),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP']).optional(),
  description: z.string().trim().max(250).optional(),
  icon: z.string().trim().max(40).optional(),
  color: z.string().trim().max(20).optional(),
});

export const transferSchema = z.object({
  sourceAccountId: z.string().min(1, 'Source account is required'),
  destinationAccountId: z.string().min(1, 'Destination account is required'),
  amountPaise: z.number().int().positive('Transfer amount must be positive'),
  paymentMethod: z.enum(PAYMENT_METHODS).default('bank_transfer'),
  date: z.string().datetime().or(z.string().min(4)).optional(),
  description: z.string().trim().max(200).optional().default('Account transfer'),
  notes: z.string().trim().max(500).optional().default(''),
  clientId: z.string().trim().max(100).optional(),
  idempotencyKey: z.string().trim().max(120).optional(),
});
