import { Router } from 'express';
import {
  getClients,
  getClient,
  createClient,
  updateClient,
  deleteClient
} from '../controllers/clientController';
import { authenticateToken, requireRole } from '../middleware/authMiddleware';

const router = Router();

router.use(authenticateToken);

router.get('/', requireRole('admin', 'sales', 'viewer'), getClients);
router.get('/:id', requireRole('admin', 'sales', 'viewer'), getClient);
router.post('/', requireRole('admin', 'sales'), createClient);
router.put('/:id', requireRole('admin', 'sales'), updateClient);
router.delete('/:id', requireRole('admin'), deleteClient);

export default router;
