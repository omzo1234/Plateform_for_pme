import { Router } from 'express';
import {
  getCompanies,
  getCompany,
  createCompany,
  updateCompany,
  deleteCompany
} from '../controllers/companyController';
import { authenticateToken, requireRole } from '../middleware/authMiddleware';

const router = Router();

router.use(authenticateToken);

router.get('/', requireRole('admin', 'sales', 'viewer'), getCompanies);
router.get('/:id', requireRole('admin', 'sales', 'viewer'), getCompany);
router.post('/', requireRole('admin'), createCompany);
router.put('/:id', requireRole('admin'), updateCompany);
router.delete('/:id', requireRole('admin'), deleteCompany);

export default router;
