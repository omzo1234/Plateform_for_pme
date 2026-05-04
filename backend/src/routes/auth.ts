import { Router } from 'express';
import { login, register } from '../controllers/authController';
import { authenticateToken, AuthenticatedRequest } from '../middleware/authMiddleware';

const router = Router();

router.post('/register', register);
router.post('/login', login);

router.get('/me', authenticateToken, (req: AuthenticatedRequest, res) => {
  return res.json({
    user: {
      id: req.user?.userId,
      email: req.user?.email,
      role: req.user?.role || 'viewer',
    },
  });
});

export default router;
