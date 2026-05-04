import { Request, Response } from 'express';
import { prisma } from '../prisma';

// Get all clients (optionally filter by company)
export const getClients = async (req: Request, res: Response) => {
  try {
    const { companyId } = req.query;
    const where = companyId ? { companyId: parseInt(companyId as string) } : {};

    const clients = await prisma.client.findMany({
      where,
      include: {
        company: {
          select: {
            id: true,
            name: true
          }
        },
        _count: {
          select: {
            sales: true
          }
        }
      }
    });
    res.json({ clients });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch clients' });
  }
};

// Get client by ID
export const getClient = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const client = await prisma.client.findUnique({
      where: { id: parseInt(id) },
      include: {
        company: {
          select: {
            id: true,
            name: true
          }
        },
        sales: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                price: true
              }
            },
            user: {
              select: {
                id: true,
                name: true,
                email: true
              }
            }
          }
        }
      }
    });

    if (!client) {
      return res.status(404).json({ error: 'Client not found' });
    }

    res.json({ client });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch client' });
  }
};

// Create client
export const createClient = async (req: Request, res: Response) => {
  try {
    const { name, email, phone, address, companyId } = req.body;

    if (!name || !companyId) {
      return res.status(400).json({ error: 'Client name and company ID are required' });
    }

    // Verify company exists
    const company = await prisma.company.findUnique({
      where: { id: parseInt(companyId) }
    });

    if (!company) {
      return res.status(404).json({ error: 'Company not found' });
    }

    const client = await prisma.client.create({
      data: {
        name,
        email,
        phone,
        address,
        companyId: parseInt(companyId)
      },
      include: {
        company: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });

    res.status(201).json({ client });
  } catch (error) {
    res.status(500).json({ error: 'Failed to create client' });
  }
};

// Update client
export const updateClient = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, email, phone, address } = req.body;

    const client = await prisma.client.update({
      where: { id: parseInt(id) },
      data: {
        name,
        email,
        phone,
        address
      },
      include: {
        company: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });

    res.json({ client });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'P2025') {
      return res.status(404).json({ error: 'Client not found' });
    }
    res.status(500).json({ error: 'Failed to update client' });
  }
};

// Delete client
export const deleteClient = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    await prisma.client.delete({
      where: { id: parseInt(id) }
    });

    res.json({ message: 'Client deleted successfully' });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'P2025') {
      return res.status(404).json({ error: 'Client not found' });
    }
    res.status(500).json({ error: 'Failed to delete client' });
  }
};