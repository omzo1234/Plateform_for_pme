import { Request, Response } from 'express';
import { prisma } from '../prisma';

// Get all sales (optionally filter by company, client, or user)
export const getSales = async (req: Request, res: Response) => {
  try {
    const { companyId, clientId, userId } = req.query;
    const where: any = {};

    if (companyId) where.companyId = parseInt(companyId as string);
    if (clientId) where.clientId = parseInt(clientId as string);
    if (userId) where.userId = parseInt(userId as string);

    const sales = await prisma.sale.findMany({
      where,
      include: {
        client: {
          select: {
            id: true,
            name: true,
            email: true
          }
        },
        product: {
          select: {
            id: true,
            name: true,
            price: true,
            sku: true
          }
        },
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        },
        company: {
          select: {
            id: true,
            name: true
          }
        }
      },
      orderBy: {
        date: 'desc'
      }
    });
    res.json({ sales });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch sales' });
  }
};

// Get sale by ID
export const getSale = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const sale = await prisma.sale.findUnique({
      where: { id: parseInt(id) },
      include: {
        client: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            address: true
          }
        },
        product: {
          select: {
            id: true,
            name: true,
            description: true,
            price: true,
            sku: true,
            category: true
          }
        },
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        },
        company: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true
          }
        }
      }
    });

    if (!sale) {
      return res.status(404).json({ error: 'Sale not found' });
    }

    res.json({ sale });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch sale' });
  }
};

// Create sale
export const createSale = async (req: Request, res: Response) => {
  try {
    const { quantity, unitPrice, clientId, productId, userId, companyId, notes } = req.body;

    if (!quantity || !unitPrice || !clientId || !productId || !companyId) {
      return res.status(400).json({
        error: 'Quantity, unit price, client ID, product ID, and company ID are required'
      });
    }

    // Verify related entities exist
    const [client, product, company] = await Promise.all([
      prisma.client.findUnique({ where: { id: parseInt(clientId) } }),
      prisma.product.findUnique({ where: { id: parseInt(productId) } }),
      prisma.company.findUnique({ where: { id: parseInt(companyId) } })
    ]);

    if (!client) {
      return res.status(404).json({ error: 'Client not found' });
    }
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }
    if (!company) {
      return res.status(404).json({ error: 'Company not found' });
    }

    // Verify user exists if provided
    if (userId) {
      const user = await prisma.user.findUnique({ where: { id: parseInt(userId) } });
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
    }

    const total = parseInt(quantity) * parseFloat(unitPrice);

    const sale = await prisma.sale.create({
      data: {
        quantity: parseInt(quantity),
        unitPrice: parseFloat(unitPrice),
        total,
        clientId: parseInt(clientId),
        productId: parseInt(productId),
        userId: userId ? parseInt(userId) : null,
        companyId: parseInt(companyId),
        notes
      },
      include: {
        client: {
          select: {
            id: true,
            name: true,
            email: true
          }
        },
        product: {
          select: {
            id: true,
            name: true,
            price: true,
            sku: true
          }
        },
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        },
        company: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });

    res.status(201).json({ sale });
  } catch (error) {
    res.status(500).json({ error: 'Failed to create sale' });
  }
};

// Update sale
export const updateSale = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { quantity, unitPrice, clientId, productId, companyId, notes } = req.body;

    const updateData: any = {};
    if (quantity) updateData.quantity = parseInt(quantity);
    if (unitPrice) updateData.unitPrice = parseFloat(unitPrice);
    if (clientId) updateData.clientId = parseInt(clientId);
    if (productId) updateData.productId = parseInt(productId);
    if (companyId) updateData.companyId = parseInt(companyId);
    if (notes !== undefined) updateData.notes = notes;

    if (clientId || productId || companyId) {
      const [client, product, company] = await Promise.all([
        clientId ? prisma.client.findUnique({ where: { id: parseInt(clientId) } }) : Promise.resolve(true),
        productId ? prisma.product.findUnique({ where: { id: parseInt(productId) } }) : Promise.resolve(true),
        companyId ? prisma.company.findUnique({ where: { id: parseInt(companyId) } }) : Promise.resolve(true)
      ]);

      if (!client) {
        return res.status(404).json({ error: 'Client not found' });
      }
      if (!product) {
        return res.status(404).json({ error: 'Product not found' });
      }
      if (!company) {
        return res.status(404).json({ error: 'Company not found' });
      }
    }

    // Recalculate total if quantity or unitPrice changed
    if (quantity || unitPrice) {
      const sale = await prisma.sale.findUnique({ where: { id: parseInt(id) } });
      if (sale) {
        const newQuantity = quantity ? parseInt(quantity) : sale.quantity;
        const newUnitPrice = unitPrice ? parseFloat(unitPrice) : sale.unitPrice;
        updateData.total = newQuantity * newUnitPrice;
      }
    }

    const sale = await prisma.sale.update({
      where: { id: parseInt(id) },
      data: updateData,
      include: {
        client: {
          select: {
            id: true,
            name: true,
            email: true
          }
        },
        product: {
          select: {
            id: true,
            name: true,
            price: true,
            sku: true
          }
        },
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        },
        company: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });

    res.json({ sale });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'P2025') {
      return res.status(404).json({ error: 'Sale not found' });
    }
    res.status(500).json({ error: 'Failed to update sale' });
  }
};

// Delete sale
export const deleteSale = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    await prisma.sale.delete({
      where: { id: parseInt(id) }
    });

    res.json({ message: 'Sale deleted successfully' });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'P2025') {
      return res.status(404).json({ error: 'Sale not found' });
    }
    res.status(500).json({ error: 'Failed to delete sale' });
  }
};

// Get sales statistics
export const getSalesStats = async (req: Request, res: Response) => {
  try {
    const { companyId } = req.query;
    const where = companyId ? { companyId: parseInt(companyId as string) } : {};

    const [totalSales, totalRevenue, salesCount] = await Promise.all([
      prisma.sale.count({ where }),
      prisma.sale.aggregate({
        where,
        _sum: {
          total: true
        }
      }),
      prisma.sale.groupBy({
        by: ['productId'],
        where,
        _count: {
          id: true
        },
        _sum: {
          total: true
        },
        orderBy: {
          _sum: {
            total: 'desc'
          }
        },
        take: 5
      })
    ]);

    res.json({
      stats: {
        totalSales,
        totalRevenue: totalRevenue._sum.total || 0,
        topProducts: salesCount
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch sales statistics' });
  }
};
