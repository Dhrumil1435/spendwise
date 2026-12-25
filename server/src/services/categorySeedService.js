import { Category } from '../models/Category.js';

export const DEFAULT_CATEGORIES = [
  { name: 'Food', type: 'expense', icon: 'utensils', color: '#F97316', subcategories: ['Groceries', 'Dining Out', 'Snacks'] },
  { name: 'Travel', type: 'expense', icon: 'plane', color: '#0EA5E9', subcategories: ['Commute', 'Fuel', 'Trips'] },
  { name: 'Shopping', type: 'expense', icon: 'shopping-bag', color: '#EC4899', subcategories: ['Clothing', 'Electronics', 'Home'] },
  { name: 'Education', type: 'expense', icon: 'graduation-cap', color: '#6366F1', subcategories: ['Courses', 'Books', 'Tuition'] },
  { name: 'Entertainment', type: 'expense', icon: 'film', color: '#8B5CF6', subcategories: ['Streaming', 'Movies', 'Games'] },
  { name: 'Healthcare', type: 'expense', icon: 'heart-pulse', color: '#EF4444', subcategories: ['Pharmacy', 'Doctor', 'Fitness'] },
  { name: 'Recharge', type: 'expense', icon: 'smartphone', color: '#14B8A6', subcategories: ['Mobile', 'DTH', 'Broadband'] },
  { name: 'Bills', type: 'expense', icon: 'receipt', color: '#EAB308', subcategories: ['Electricity', 'Water', 'Rent'] },
  { name: 'Personal', type: 'both', icon: 'user', color: '#10B981', subcategories: ['Self Care', 'Gifts'] },
  { name: 'Investment', type: 'both', icon: 'trending-up', color: '#4F46E5', subcategories: ['Mutual Funds', 'Stocks', 'FD'] },
  { name: 'Other', type: 'both', icon: 'layers', color: '#64748B', subcategories: ['Salary', 'Misc'] },
];

export async function ensureDefaultCategoriesForUser(userId) {
  const count = await Category.countDocuments({ userId });
  if (count > 0) return;

  const docs = DEFAULT_CATEGORIES.map((cat) => ({
    ...cat,
    userId,
    isDefault: true,
  }));

  await Category.insertMany(docs, { ordered: false }).catch(() => {});
}
