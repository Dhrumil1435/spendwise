import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import {
  createTransaction,
  deleteTransaction,
  getTransaction,
  listTransactions,
  processDueRecurringTransactions,
  updateTransaction,
} from '../controllers/transactionController.js';

const router = Router();

router.use(requireAuth);

router.get('/', listTransactions);
router.post('/', createTransaction);
router.post('/process-recurring', processDueRecurringTransactions);
router.get('/:id', getTransaction);
router.put('/:id', updateTransaction);
router.delete('/:id', deleteTransaction);

export default router;
