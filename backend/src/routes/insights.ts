import { Router } from 'express';
import { askAIInsights, getAIInsights } from '../controllers/insightsController';
import { authenticateToken, requireRole } from '../middleware/authMiddleware';

const router = Router();

router.use(authenticateToken);

// Get AI-generated business insights
router.get('/', requireRole('admin', 'sales', 'viewer'), getAIInsights);
router.post('/ask', requireRole('admin', 'sales', 'viewer'), askAIInsights);

export default router;
