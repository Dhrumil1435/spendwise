import { z } from 'zod';
import { Category } from '../models/Category.js';
import { Transaction } from '../models/Transaction.js';
import { AppError } from '../middleware/errorHandler.js';
import { ensureDefaultCategoriesForUser } from '../services/categorySeedService.js';

const categorySchema = z.object({
  name: z.string().trim().min(1, 'Category name is required').max(60),
  type: z.enum(['expense', 'income', 'both']).default('expense'),
  icon: z.string().trim().max(40).default('tag'),
  color: z.string().trim().max(20).default('#059669'),
  subcategories: z.array(z.string().trim().min(1).max(60)).optional().default([]),
  clientId: z.string().trim().max(100).optional(),
});

export async function listCategories(req, res, next) {
  try {
    await ensureDefaultCategoriesForUser(req.user.id);
    const includeArchived = req.query.includeArchived === 'true';
    const filter = { userId: req.user.id };
    if (!includeArchived) {
      filter.isArchived = false;
    }

    const categories = await Category.find(filter).sort({ isArchived: 1, isDefault: -1, name: 1 });
    res.json({ success: true, data: { categories } });
  } catch (err) {
    next(err);
  }
}

export async function createCategory(req, res, next) {
  try {
    const parsed = categorySchema.parse(req.body);

    if (parsed.clientId) {
      const existingByClient = await Category.findOne({ userId: req.user.id, clientId: parsed.clientId });
      if (existingByClient) {
        return res.status(200).json({ success: true, data: { category: existingByClient, deduplicated: true } });
      }
    }

    const category = await Category.create({
      userId: req.user.id,
      name: parsed.name,
      type: parsed.type,
      icon: parsed.icon,
      color: parsed.color,
      subcategories: Array.from(new Set(parsed.subcategories)),
      isDefault: false,
      clientId: parsed.clientId || undefined,
    });

    res.status(201).json({ success: true, data: { category } });
  } catch (err) {
    next(err);
  }
}

export async function updateCategory(req, res, next) {
  try {
    const parsed = categorySchema.partial().parse(req.body);
    const category = await Category.findOne({ _id: req.params.id, userId: req.user.id });
    if (!category) {
      throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
    }

    const oldName = category.name;
    if (parsed.name !== undefined) category.name = parsed.name;
    if (parsed.type !== undefined) category.type = parsed.type;
    if (parsed.icon !== undefined) category.icon = parsed.icon;
    if (parsed.color !== undefined) category.color = parsed.color;
    if (parsed.subcategories !== undefined) {
      category.subcategories = Array.from(new Set(parsed.subcategories));
    }
    category.syncVersion = (category.syncVersion || 1) + 1;

    await category.save();

    if (parsed.name && parsed.name !== oldName) {
      await Transaction.updateMany(
        { userId: req.user.id, categoryId: category._id },
        { $set: { categoryName: parsed.name } }
      );
    }

    res.json({ success: true, data: { category } });
  } catch (err) {
    next(err);
  }
}

export async function toggleArchiveCategory(req, res, next) {
  try {
    const category = await Category.findOne({ _id: req.params.id, userId: req.user.id });
    if (!category) {
      throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
    }
    const nextArchived = req.body?.isArchived !== undefined ? Boolean(req.body.isArchived) : !category.isArchived;
    category.isArchived = nextArchived;
    category.syncVersion = (category.syncVersion || 1) + 1;
    await category.save();

    res.json({ success: true, data: { category } });
  } catch (err) {
    next(err);
  }
}

export async function deleteCategory(req, res, next) {
  try {
    const category = await Category.findOne({ _id: req.params.id, userId: req.user.id });
    if (!category) {
      throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
    }

    const usedCount = await Transaction.countDocuments({
      userId: req.user.id,
      isDeleted: false,
      $or: [{ categoryId: category._id }, { categoryName: category.name }],
    });

    if (usedCount > 0) {
      // Preserve historical records by archiving instead of hard deletion
      category.isArchived = true;
      category.syncVersion = (category.syncVersion || 1) + 1;
      await category.save();
      return res.json({
        success: true,
        data: {
          archivedInstead: true,
          category,
          message: 'Category has historical transactions and was archived to preserve records.',
        },
      });
    }

    await Category.deleteOne({ _id: category._id, userId: req.user.id });
    res.json({ success: true, data: { deletedId: category._id.toString(), archivedInstead: false } });
  } catch (err) {
    next(err);
  }
}
