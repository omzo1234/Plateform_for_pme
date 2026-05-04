import { Request, Response } from 'express';
import { prisma } from '../prisma';

// Get revenue analytics
export const getRevenueAnalytics = async (req: Request, res: Response) => {
  try {
    const { companyId, period = 'month', startDate, endDate } = req.query;

    let whereClause: any = {};
    if (companyId) whereClause.companyId = parseInt(companyId as string);

    // Date filtering
    if (startDate || endDate) {
      whereClause.date = {};
      if (startDate) whereClause.date.gte = new Date(startDate as string);
      if (endDate) whereClause.date.lte = new Date(endDate as string);
    }

    // Get revenue data based on period
    let revenueData;
    if (period === 'day') {
      revenueData = await prisma.sale.groupBy({
        by: ['date'],
        where: whereClause,
        _sum: { total: true },
        orderBy: { date: 'asc' }
      });
    } else {
      // For month/year periods, we'll use a simpler approach with existing data
      const sales = await prisma.sale.findMany({
        where: whereClause,
        select: {
          date: true,
          total: true
        },
        orderBy: { date: 'asc' }
      });

      // Group by period manually
      const groupedData = new Map();
      sales.forEach(sale => {
        let periodKey: string;
        if (period === 'month') {
          periodKey = `${sale.date.getFullYear()}-${String(sale.date.getMonth() + 1).padStart(2, '0')}`;
        } else { // year
          periodKey = `${sale.date.getFullYear()}`;
        }

        if (!groupedData.has(periodKey)) {
          groupedData.set(periodKey, { period: periodKey, revenue: 0 });
        }
        groupedData.get(periodKey).revenue += sale.total;
      });

      revenueData = Array.from(groupedData.values()).sort((a, b) => a.period.localeCompare(b.period));
    }

    // Calculate total revenue
    const totalRevenue = await prisma.sale.aggregate({
      where: whereClause,
      _sum: { total: true }
    });

    res.json({
      period,
      totalRevenue: totalRevenue._sum.total || 0,
      data: revenueData
    });
  } catch (error) {
    console.error('Revenue analytics error:', error);
    res.status(500).json({ error: 'Failed to fetch revenue analytics' });
  }
};

// Get growth rate analytics
export const getGrowthRateAnalytics = async (req: Request, res: Response) => {
  try {
    const { companyId, period = 'month', periods = 12 } = req.query;
    const numPeriods = parseInt(periods as string);

    let whereClause: any = {};
    if (companyId) whereClause.companyId = parseInt(companyId as string);

    // Get sales data for the last N periods
    const sales = await prisma.sale.findMany({
      where: whereClause,
      select: {
        date: true,
        total: true
      },
      orderBy: { date: 'asc' }
    });

    // Group by period manually
    const groupedData = new Map<string, { period: string; revenue: number }>();
    sales.forEach(sale => {
      let periodKey: string;
      if (period === 'month') {
        periodKey = `${sale.date.getFullYear()}-${String(sale.date.getMonth() + 1).padStart(2, '0')}`;
      } else if (period === 'year') {
        periodKey = `${sale.date.getFullYear()}`;
      } else { // day
        periodKey = sale.date.toISOString().split('T')[0];
      }

      if (!groupedData.has(periodKey)) {
        groupedData.set(periodKey, { period: periodKey, revenue: 0 });
      }
      groupedData.get(periodKey)!.revenue += sale.total;
    });

    const revenueData = Array.from(groupedData.values())
      .sort((a, b) => a.period.localeCompare(b.period))
      .slice(-numPeriods); // Get last N periods

    // Calculate growth rates
    const growthData = [];
    for (let i = 1; i < revenueData.length; i++) {
      const current = revenueData[i].revenue;
      const previous = revenueData[i - 1].revenue;
      const growthRate = previous > 0 ? ((current - previous) / previous) * 100 : 0;

      growthData.push({
        period: revenueData[i].period,
        revenue: current,
        previousRevenue: previous,
        growthRate: Math.round(growthRate * 100) / 100 // Round to 2 decimal places
      });
    }

    // Calculate overall growth rate
    const firstPeriod = revenueData[0]?.revenue || 0;
    const lastPeriod = revenueData[revenueData.length - 1]?.revenue || 0;
    const overallGrowthRate = firstPeriod > 0 ? ((lastPeriod - firstPeriod) / firstPeriod) * 100 : 0;

    res.json({
      period,
      periods: numPeriods,
      overallGrowthRate: Math.round(overallGrowthRate * 100) / 100,
      growthData
    });
  } catch (error) {
    console.error('Growth rate analytics error:', error);
    res.status(500).json({ error: 'Failed to fetch growth rate analytics' });
  }
};

// Get top products analytics
export const getTopProductsAnalytics = async (req: Request, res: Response) => {
  try {
    const { companyId, limit = 10, startDate, endDate } = req.query;

    let whereClause: any = {};
    if (companyId) whereClause.companyId = parseInt(companyId as string);

    // Date filtering
    if (startDate || endDate) {
      whereClause.date = {};
      if (startDate) whereClause.date.gte = new Date(startDate as string);
      if (endDate) whereClause.date.lte = new Date(endDate as string);
    }

    const topProducts = await prisma.sale.groupBy({
      by: ['productId'],
      where: whereClause,
      _sum: {
        total: true,
        quantity: true
      },
      _count: {
        id: true
      },
      orderBy: {
        _sum: {
          total: 'desc'
        }
      },
      take: parseInt(limit as string)
    });

    // Get product details for each top product
    const productIds = topProducts.map(item => item.productId);
    const products = await prisma.product.findMany({
      where: {
        id: { in: productIds }
      },
      select: {
        id: true,
        name: true,
        sku: true,
        price: true,
        category: true
      }
    });

    // Combine the data
    const topProductsWithDetails = topProducts.map(saleData => {
      const product = products.find(p => p.id === saleData.productId);
      return {
        product,
        salesCount: saleData._count.id,
        totalQuantity: saleData._sum.quantity,
        totalRevenue: saleData._sum.total
      };
    });

    res.json({
      limit: parseInt(limit as string),
      topProducts: topProductsWithDetails
    });
  } catch (error) {
    console.error('Top products analytics error:', error);
    res.status(500).json({ error: 'Failed to fetch top products analytics' });
  }
};

// Get comprehensive analytics dashboard
export const getAnalyticsDashboard = async (req: Request, res: Response) => {
  try {
    const { companyId } = req.query;

    let whereClause: any = {};
    if (companyId) whereClause.companyId = parseInt(companyId as string);

    // Get all analytics data in parallel
    const [
      totalRevenue,
      totalSales,
      totalClients,
      totalProducts,
      monthlyRevenue,
      topProducts
    ] = await Promise.all([
      // Total revenue
      prisma.sale.aggregate({
        where: whereClause,
        _sum: { total: true }
      }),

      // Total sales count
      prisma.sale.count({ where: whereClause }),

      // Total clients
      prisma.client.count({
        where: companyId ? { companyId: parseInt(companyId as string) } : {}
      }),

      // Total products
      prisma.product.count({
        where: companyId ? { companyId: parseInt(companyId as string) } : {}
      }),

      // Monthly revenue for the last 12 months - simplified approach
      (async () => {
        const sales = await prisma.sale.findMany({
          where: {
            ...whereClause,
            date: {
              gte: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000) // Last 12 months
            }
          },
          select: {
            date: true,
            total: true
          }
        });

        const monthlyData = new Map();
        sales.forEach(sale => {
          const monthKey = `${sale.date.getFullYear()}-${String(sale.date.getMonth() + 1).padStart(2, '0')}`;
          if (!monthlyData.has(monthKey)) {
            monthlyData.set(monthKey, { month: monthKey, revenue: 0 });
          }
          monthlyData.get(monthKey).revenue += sale.total;
        });

        return Array.from(monthlyData.values()).sort((a, b) => a.month.localeCompare(b.month));
      })(),

      // Top 5 products
      prisma.sale.groupBy({
        by: ['productId'],
        where: whereClause,
        _sum: { total: true },
        orderBy: { _sum: { total: 'desc' } },
        take: 5
      })
    ]);

    // Get product details for top products
    const productIds = topProducts.map(item => item.productId);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, name: true, sku: true }
    });

    const topProductsWithDetails = topProducts.map(saleData => ({
      product: products.find(p => p.id === saleData.productId),
      revenue: saleData._sum.total
    }));

    res.json({
      summary: {
        totalRevenue: totalRevenue._sum.total || 0,
        totalSales,
        totalClients,
        totalProducts
      },
      monthlyRevenue,
      topProducts: topProductsWithDetails
    });
  } catch (error) {
    console.error('Analytics dashboard error:', error);
    res.status(500).json({ error: 'Failed to fetch analytics dashboard' });
  }
};