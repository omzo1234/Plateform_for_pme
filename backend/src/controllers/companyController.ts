import { Request, Response } from 'express';
import { prisma } from '../prisma';

// Get all companies
export const getCompanies = async (req: Request, res: Response) => {
  try {
    const companies = await prisma.company.findMany({
      include: {
        _count: {
          select: {
            users: true,
            clients: true,
            products: true,
            sales: true
          }
        }
      }
    });
    res.json({ companies });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch companies' });
  }
};

// Get company by ID
export const getCompany = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const company = await prisma.company.findUnique({
      where: { id: parseInt(id) },
      include: {
        users: true,
        clients: true,
        products: true,
        _count: {
          select: {
            sales: true
          }
        }
      }
    });

    if (!company) {
      return res.status(404).json({ error: 'Company not found' });
    }

    res.json({ company });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch company' });
  }
};

// Create company
export const createCompany = async (req: Request, res: Response) => {
  try {
    const { name, description, address, phone, email, website } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Company name is required' });
    }

    const company = await prisma.company.create({
      data: {
        name,
        description,
        address,
        phone,
        email,
        website
      }
    });

    res.status(201).json({ company });
  } catch (error) {
    res.status(500).json({ error: 'Failed to create company' });
  }
};

// Update company
export const updateCompany = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, description, address, phone, email, website } = req.body;

    const company = await prisma.company.update({
      where: { id: parseInt(id) },
      data: {
        name,
        description,
        address,
        phone,
        email,
        website
      }
    });

    res.json({ company });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'P2025') {
      return res.status(404).json({ error: 'Company not found' });
    }
    res.status(500).json({ error: 'Failed to update company' });
  }
};

// Delete company
export const deleteCompany = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    await prisma.company.delete({
      where: { id: parseInt(id) }
    });

    res.json({ message: 'Company deleted successfully' });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'P2025') {
      return res.status(404).json({ error: 'Company not found' });
    }
    res.status(500).json({ error: 'Failed to delete company' });
  }
};