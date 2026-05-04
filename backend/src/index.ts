import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/auth';
import companyRoutes from './routes/companies';
import clientRoutes from './routes/clients';
import productRoutes from './routes/products';
import saleRoutes from './routes/sales';
import analyticsRoutes from './routes/analytics';
import insightsRoutes from './routes/insights';
import userRoutes from './routes/users';
import { config } from './config';

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

app.use('/auth', authRoutes);
app.use('/api/companies', companyRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/products', productRoutes);
app.use('/api/sales', saleRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/insights', insightsRoutes);
app.use('/api/users', userRoutes);

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'Server is running' });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(config.port, () => {
  console.log(`Server running at http://localhost:${config.port}`);
});
