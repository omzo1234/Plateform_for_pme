import axios, { AxiosResponse } from 'axios';

// Types
export interface User {
  id: number;
  email: string;
  name?: string;
  role: 'admin' | 'sales' | 'viewer';
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface AnalyticsSummary {
  totalRevenue: number;
  totalSales: number;
  totalClients: number;
  totalProducts: number;
}

export interface MonthlyRevenue {
  month: string;
  revenue: number;
}

export interface TopProduct {
  product: {
    id: number;
    name: string;
    sku: string;
  };
  revenue: number;
}

export interface AnalyticsData {
  summary: AnalyticsSummary;
  monthlyRevenue: MonthlyRevenue[];
  topProducts: TopProduct[];
}

export interface Client {
  id: number;
  name: string;
  email: string;
  phone: string;
  companyId?: number;
  totalPurchases?: number;
}

export interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
  sku: string;
  category?: string;
  stock?: number;
  companyId?: number;
  company?: {
    id: number;
    name: string;
  };
  _count?: {
    sales: number;
  };
}

export interface Sale {
  id: number;
  quantity: number;
  unitPrice: number;
  total: number;
  date: string;
  notes?: string;
  client: {
    id: number;
    name: string;
    email: string;
  };
  product: {
    id: number;
    name: string;
    price: number;
    sku: string;
  };
  company: {
    id: number;
    name: string;
  };
  user?: {
    id: number;
    name: string;
    email: string;
  };
}

export interface SalePayload {
  quantity: number;
  unitPrice: number;
  clientId: number;
  productId: number;
  companyId: number;
  notes?: string;
}

type QueryParams = Record<string, string | number | boolean | undefined>;

export interface SalesStats {
  totalSales: number;
  totalRevenue: number;
  topProducts: {
    productId: number;
    _count: {
      id: number;
    };
    _sum: {
      total: number | null;
    };
  }[];
}

export interface Company {
  id: number;
  name: string;
  description: string;
  address: string;
  phone: string;
  email: string;
  website: string;
}

export interface Insight {
  id: string;
  title: string;
  description: string;
  category: string;
  confidence: number;
  impact: 'positive' | 'neutral' | 'negative';
  recommendation?: string;
}

export interface AIAnswer {
  answer: string;
  details?: {
    label: string;
    value: string;
  }[];
  suggestions?: string[];
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor for adding auth token
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Response interceptor for handling errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid
      if (typeof window !== 'undefined') {
        localStorage.removeItem('token');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  login: (email: string, password: string): Promise<AxiosResponse<LoginResponse>> =>
    api.post('/auth/login', { email, password }),

  register: (userData: { email: string; password: string; name: string }): Promise<AxiosResponse<User>> =>
    api.post('/auth/register', userData),

  getCurrentUser: (): Promise<AxiosResponse<{ user: User }>> =>
    api.get('/auth/me'),
};

export const analyticsAPI = {
  getRevenue: (params?: QueryParams): Promise<AxiosResponse<{ data: MonthlyRevenue[] }>> =>
    api.get('/api/analytics/revenue', { params }),

  getGrowth: (params?: QueryParams): Promise<AxiosResponse<{ data: unknown }>> =>
    api.get('/api/analytics/growth', { params }),

  getTopProducts: (params?: QueryParams): Promise<AxiosResponse<{ data: TopProduct[] }>> =>
    api.get('/api/analytics/top-products', { params }),

  getDashboard: (params?: QueryParams): Promise<AxiosResponse<AnalyticsData>> =>
    api.get('/api/analytics/dashboard', { params }),
};

export const clientsAPI = {
  getClients: (params?: QueryParams): Promise<AxiosResponse<{ clients: Client[] }>> =>
    api.get('/api/clients', { params }),

  getClient: (id: number): Promise<AxiosResponse<Client>> =>
    api.get(`/api/clients/${id}`),

  createClient: (clientData: Omit<Client, 'id'>): Promise<AxiosResponse<Client>> =>
    api.post('/api/clients', clientData),

  updateClient: (id: number, clientData: Partial<Client>): Promise<AxiosResponse<Client>> =>
    api.put(`/api/clients/${id}`, clientData),

  deleteClient: (id: number): Promise<AxiosResponse<void>> =>
    api.delete(`/api/clients/${id}`),
};

export const productsAPI = {
  getProducts: (params?: QueryParams): Promise<AxiosResponse<{ products: Product[] }>> =>
    api.get('/api/products', { params }),

  getProduct: (id: number): Promise<AxiosResponse<Product>> =>
    api.get(`/api/products/${id}`),

  createProduct: (productData: Omit<Product, 'id'>): Promise<AxiosResponse<Product>> =>
    api.post('/api/products', productData),

  updateProduct: (id: number, productData: Partial<Product>): Promise<AxiosResponse<Product>> =>
    api.put(`/api/products/${id}`, productData),

  deleteProduct: (id: number): Promise<AxiosResponse<void>> =>
    api.delete(`/api/products/${id}`),
};

export const salesAPI = {
  getSales: (params?: QueryParams): Promise<AxiosResponse<{ sales: Sale[] }>> =>
    api.get('/api/sales', { params }),

  getStats: (params?: QueryParams): Promise<AxiosResponse<{ stats: SalesStats }>> =>
    api.get('/api/sales/stats', { params }),

  createSale: (saleData: SalePayload): Promise<AxiosResponse<{ sale: Sale }>> =>
    api.post('/api/sales', saleData),

  updateSale: (id: number, saleData: Partial<SalePayload>): Promise<AxiosResponse<{ sale: Sale }>> =>
    api.put(`/api/sales/${id}`, saleData),

  deleteSale: (id: number): Promise<AxiosResponse<void>> =>
    api.delete(`/api/sales/${id}`),
};

export const companiesAPI = {
  getCompanies: (params?: QueryParams): Promise<AxiosResponse<{ companies: Company[] }>> =>
    api.get('/api/companies', { params }),

  getCompany: (id: number): Promise<AxiosResponse<Company>> =>
    api.get(`/api/companies/${id}`),

  createCompany: (companyData: Omit<Company, 'id'>): Promise<AxiosResponse<Company>> =>
    api.post('/api/companies', companyData),

  updateCompany: (id: number, companyData: Partial<Company>): Promise<AxiosResponse<Company>> =>
    api.put(`/api/companies/${id}`, companyData),

  deleteCompany: (id: number): Promise<AxiosResponse<void>> =>
    api.delete(`/api/companies/${id}`),
};

export const insightsAPI = {
  getInsights: (params?: QueryParams): Promise<AxiosResponse<{ insights: Insight[] }>> =>
    api.get('/api/insights', { params }),

  askQuestion: (
    question: string,
    history?: { role: 'user' | 'assistant'; content: string }[]
  ): Promise<AxiosResponse<AIAnswer>> =>
    api.post('/api/insights/ask', { question, history }),
};

export const usersAPI = {
  getUsers: (): Promise<AxiosResponse<{ users: User[] }>> =>
    api.get('/api/users'),

  updateRole: (id: number, role: User['role']): Promise<AxiosResponse<{ user: User }>> =>
    api.put(`/api/users/${id}/role`, { role }),
};

export default api;
