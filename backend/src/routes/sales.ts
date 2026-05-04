import { Router } from 'express';
import {
  getSales,
  getSale,
  createSale,
  updateSale,
  deleteSale,
  getSalesStats
} from '../controllers/saleController';
import { authenticateToken, requireRole } from '../middleware/authMiddleware';

const router = Router();

router.use(authenticateToken);

router.get('/', requireRole('admin', 'sales', 'viewer'), getSales);
router.get('/stats', requireRole('admin', 'sales', 'viewer'), getSalesStats);
router.get('/:id', requireRole('admin', 'sales', 'viewer'), getSale);
router.post('/', requireRole('admin', 'sales'), createSale);
router.put('/:id', requireRole('admin', 'sales'), updateSale);
router.delete('/:id', requireRole('admin'), deleteSale);

export default router;
