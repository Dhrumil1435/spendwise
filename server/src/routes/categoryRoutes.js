import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import {
  createCategory,
  deleteCategory,
  listCategories,
  toggleArchiveCategory,
  updateCategory,
} from '../controllers/categoryController.js';

const router = Router();
router.use(requireAuth);

router.get('/', listCategories);
router.post('/', createCategory);
router.put('/:id', updateCategory);
router.patch('/:id/archive', toggleArchiveCategory);
router.delete('/:id', deleteCategory);

export default router;
