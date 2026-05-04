import { Router } from 'express';
import {
  getRevenueAnalytics,
  getGrowthRateAnalytics,
  getTopProductsAnalytics,
  getAnalyticsDashboard
} from '../controllers/analyticsController';
import { authenticateToken, requireRole } from '../middleware/authMiddleware';

const router = Router();

router.use(authenticateToken);

// Revenue analytics
router.get('/revenue', requireRole('admin', 'sales', 'viewer'), getRevenueAnalytics);

// Growth rate analytics
router.get('/growth', requireRole('admin', 'sales', 'viewer'), getGrowthRateAnalytics);

// Top products analytics
router.get('/top-products', requireRole('admin', 'sales', 'viewer'), getTopProductsAnalytics);

// Comprehensive analytics dashboard
router.get('/dashboard', requireRole('admin', 'sales', 'viewer'), getAnalyticsDashboard);

export default router;
