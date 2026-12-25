import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import {
  getDashboardAnalytics,
  getMonthlyReport,
  getYearlyReport,
} from '../controllers/analyticsController.js';

const router = Router();
router.use(requireAuth);

router.get('/dashboard', getDashboardAnalytics);
router.get('/monthly', getMonthlyReport);
router.get('/yearly', getYearlyReport);

export default router;
