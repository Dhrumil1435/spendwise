import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import {
  createAccount,
  getAccount,
  getAccountHistory,
  listAccounts,
  toggleArchiveAccount,
  transferBetweenAccounts,
  updateAccount,
} from '../controllers/accountController.js';

const router = Router();

router.use(requireAuth);

router.get('/', listAccounts);
router.post('/', createAccount);
router.post('/transfer', transferBetweenAccounts);
router.get('/:id', getAccount);
router.put('/:id', updateAccount);
router.patch('/:id/archive', toggleArchiveAccount);
router.get('/:id/history', getAccountHistory);

export default router;
