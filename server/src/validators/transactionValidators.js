import { z } from 'zod';
import { PAYMENT_METHODS, TRANSACTION_TYPES } from '../models/Transaction.js';

const recurringRuleSchema = z
  .object({
    frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
    nextRunDate: z.string().optional(),
  })
  .optional();

export const createTransactionSchema = z.object({
  type: z.enum(TRANSACTION_TYPES),
  amountPaise: z.number().int().positive('Amount must be greater than zero'),
  accountId: z.string().min(1, 'Account is required'),
  destinationAccountId: z.string().nullable().optional(),
  categoryId: z.string().nullable().optional(),
  categoryName: z.string().trim().max(60).optional().default(''),
  subcategory: z.string().trim().max(60).optional().default(''),
  paymentMethod: z.enum(PAYMENT_METHODS).default('upi'),
  date: z.string().optional(),
  description: z.string().trim().max(200).optional().default(''),
  merchant: z.string().trim().max(100).optional().default(''),
  notes: z.string().trim().max(500).optional().default(''),
  isRecurring: z.boolean().optional().default(false),
  recurringRule: recurringRuleSchema,
  clientId: z.string().trim().max(100).optional(),
  idempotencyKey: z.string().trim().max(120).optional(),
});

export const updateTransactionSchema = createTransactionSchema.partial();
