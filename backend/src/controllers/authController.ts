import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { prisma } from '../prisma';
import { config } from '../config';

const normalizeRole = (role?: string) => {
  if (role === 'admin' || role === 'sales' || role === 'viewer') {
    return role;
  }

  return 'viewer';
};

const signToken = (userId: number, email: string, role: string) => {
  return jwt.sign({ userId, email, role: normalizeRole(role) }, config.jwtSecret, { expiresIn: '1h' });
};

export const register = async (req: Request, res: Response) => {
  const { email, password, name } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const existingUser = await prisma.user.findUnique({
    where: { email }
  });

  if (existingUser) {
    return res.status(409).json({ error: 'A user with that email already exists.' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const usersCount = await prisma.user.count();

  const user = await prisma.user.create({
    data: {
      email,
      password: hashedPassword,
      name,
      role: usersCount === 0 ? 'admin' : 'viewer'
    }
  });

  return res.status(201).json({
    id: user.id,
    email: user.email,
    name: user.name,
    role: normalizeRole(user.role),
    createdAt: user.createdAt
  });
};

export const login = async (req: Request, res: Response) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const user = await prisma.user.findUnique({
    where: { email }
  });

  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const passwordMatches = await bcrypt.compare(password, user.password);

  if (!passwordMatches) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const token = signToken(user.id, user.email, user.role);

  return res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: normalizeRole(user.role)
    }
  });
};
