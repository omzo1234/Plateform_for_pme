import { Router } from 'express';
import { prisma } from '../prisma';
import { authenticateToken, AuthenticatedRequest, requireRole } from '../middleware/authMiddleware';

const router = Router();

const normalizeRole = (role?: string) => {
  if (role === 'admin' || role === 'sales' || role === 'viewer') {
    return role;
  }

  return 'viewer';
};

router.use(authenticateToken);
router.use(requireRole('admin'));

router.get('/', async (_req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    res.json({
      users: users.map((user) => ({
        ...user,
        role: normalizeRole(user.role),
      })),
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

router.put('/:id/role', async (req: AuthenticatedRequest, res) => {
  try {
    const userId = parseInt(req.params.id);
    const role = normalizeRole(req.body.role);

    if (!['admin', 'sales', 'viewer'].includes(req.body.role)) {
      return res.status(400).json({ error: 'Role must be admin, sales, or viewer' });
    }

    if (req.user?.userId === userId && role !== 'admin') {
      return res.status(400).json({ error: 'You cannot remove your own admin role.' });
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data: { role },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
      },
    });

    res.json({ user });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update user role' });
  }
});

export default router;
