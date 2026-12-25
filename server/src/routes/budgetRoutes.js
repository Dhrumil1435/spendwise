import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import {
  getMonthlyBudget,
  listBudgetHistory,
  upsertMonthlyBudget,
} from '../controllers/budgetController.js';

const router = Router();
router.use(requireAuth);

router.get('/history', listBudgetHistory);
router.get('/', getMonthlyBudget);
router.get('/:month', getMonthlyBudget);
router.put('/:month', upsertMonthlyBudget);

export default router;
