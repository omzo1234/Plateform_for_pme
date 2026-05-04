/* eslint-disable react-hooks/immutability */
'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  analyticsAPI,
  authAPI,
  clientsAPI,
  AnalyticsData,
  Client,
  Company,
  AIAnswer,
  companiesAPI,
  insightsAPI,
  Insight,
  Product,
  productsAPI,
  Sale,
  SalePayload,
  salesAPI,
  User,
  usersAPI,
} from '@/lib/api';

const KPICard = ({
  title,
  value,
  change,
  icon,
}: {
  title: string;
  value: string | number;
  change?: string;
  icon: string;
}) => (
  <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{title}</p>
        <p className="mt-1 text-xl font-bold text-gray-950">{value}</p>
        {change && (
          <p className={`mt-1 text-xs font-medium ${change.startsWith('+') ? 'text-green-600' : 'text-red-600'}`}>
            {change}
          </p>
        )}
      </div>
      <div className="flex h-10 w-10 items-center justify-center rounded-md bg-gray-50 text-xl">{icon}</div>
    </div>
  </div>
);

const DashboardSkeleton = () => (
  <div className="flex h-screen bg-gray-100">
    <div className="w-64 bg-white border-r border-gray-200 p-6">
      <div className="h-6 w-36 rounded bg-gray-200 animate-pulse" />
      <div className="mt-8 space-y-3">
        {[1, 2, 3, 4, 5].map((item) => (
          <div key={item} className="h-9 rounded-md bg-gray-100 animate-pulse" />
        ))}
      </div>
    </div>
    <div className="flex-1 p-8">
      <div className="mb-8 flex items-center justify-between">
        <div className="h-8 w-56 rounded bg-gray-200 animate-pulse" />
        <div className="h-11 w-96 rounded-md bg-gray-200 animate-pulse" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {[1, 2, 3, 4].map((item) => (
          <div key={item} className="h-28 rounded-lg bg-white border border-gray-200 p-4">
            <div className="h-3 w-24 rounded bg-gray-200 animate-pulse" />
            <div className="mt-4 h-7 w-32 rounded bg-gray-200 animate-pulse" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="h-80 rounded-lg bg-white border border-gray-200 animate-pulse" />
        <div className="h-80 rounded-lg bg-white border border-gray-200 animate-pulse" />
      </div>
    </div>
  </div>
);

const EmptyState = ({ title, description }: { title: string; description: string }) => (
  <div className="px-6 py-10 text-center">
    <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-md bg-gray-100 text-gray-500">
      —
    </div>
    <p className="text-sm font-semibold text-gray-900">{title}</p>
    <p className="mt-1 text-sm text-gray-500">{description}</p>
  </div>
);

const getErrorMessage = (err: unknown, fallback: string) => {
  if (
    typeof err === 'object' &&
    err !== null &&
    'response' in err &&
    typeof err.response === 'object' &&
    err.response !== null &&
    'data' in err.response &&
    typeof err.response.data === 'object' &&
    err.response.data !== null &&
    'error' in err.response.data &&
    typeof err.response.data.error === 'string'
  ) {
    return err.response.data.error;
  }

  return fallback;
};

type AIMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  details?: AIAnswer['details'];
  suggestions?: string[];
};

type BusinessNotification = {
  id: string;
  title: string;
  description: string;
  tone: 'warning' | 'success' | 'info';
};

export default function DashboardPage() {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [insights, setInsights] = useState<Insight[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [aiMessages, setAiMessages] = useState<AIMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Pose-moi une question sur tes ventes, tes produits, tes clients, ton stock ou le fonctionnement de la plateforme.',
      suggestions: [
        'Quel produit est le plus vendu ?',
        'Quel client rapporte le plus ?',
        'Quel est le panier moyen ?',
      ],
    },
  ]);
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [globalSearch, setGlobalSearch] = useState('');
  const [salesFilters, setSalesFilters] = useState({
    dateFrom: '',
    dateTo: '',
    clientId: '',
    productId: '',
    companyId: '',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const router = useRouter();

  // Client CRUD state
  const [showClientForm, setShowClientForm] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [clientFormData, setClientFormData] = useState({
    name: '',
    email: '',
    phone: '',
    companyId: '',
  });
  const [clientFormLoading, setClientFormLoading] = useState(false);

  // Product CRUD state
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productFormData, setProductFormData] = useState({
    name: '',
    description: '',
    price: '',
    sku: '',
    category: '',
    stock: '',
    companyId: '',
  });
  const [productFormLoading, setProductFormLoading] = useState(false);

  // Sale CRUD state
  const [showSaleForm, setShowSaleForm] = useState(false);
  const [editingSale, setEditingSale] = useState<Sale | null>(null);
  const [saleFormData, setSaleFormData] = useState({
    clientId: '',
    productId: '',
    companyId: '',
    quantity: '1',
    unitPrice: '',
    notes: '',
  });
  const [saleFormLoading, setSaleFormLoading] = useState(false);

  useEffect(() => {
    // Check if user is authenticated
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }

    fetchDashboardData();
  }, [router]);

  useEffect(() => {
    const savedMessages = localStorage.getItem('aiMessages');
    if (savedMessages) {
      try {
        const parsedMessages = JSON.parse(savedMessages);
        if (Array.isArray(parsedMessages) && parsedMessages.length > 0) {
          setAiMessages(parsedMessages);
        }
      } catch {
        localStorage.removeItem('aiMessages');
      }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('aiMessages', JSON.stringify(aiMessages.slice(-20)));
  }, [aiMessages]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    router.push('/login');
  };

  const showSuccess = (message: string) => {
    setSuccessMessage(message);
    setError('');
  };

  const showError = (message: string) => {
    setError(message);
    setSuccessMessage('');
  };

  // Client CRUD functions
  const validateClientForm = () => {
    if (!clientFormData.name.trim()) {
      setError('Client name is required');
      return false;
    }
    if (!clientFormData.email.trim()) {
      setError('Email is required');
      return false;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(clientFormData.email)) {
      setError('Please enter a valid email address');
      return false;
    }
    if (!clientFormData.companyId) {
      setError('Please select a company');
      return false;
    }
    return true;
  };
  

  const handleCreateClient = async () => {
    if (!validateClientForm()) return;

    setClientFormLoading(true);
    setError('');
    try {
      await clientsAPI.createClient({
        ...clientFormData,
        companyId: Number(clientFormData.companyId),
      });
      setShowClientForm(false);
      setClientFormData({ name: '', email: '', phone: '' , companyId: ''});
      // Refresh clients list
      const response = await clientsAPI.getClients();
      setClients(response.data.clients || []);
      showSuccess('Client created successfully.');
    } catch (err: unknown) {
      console.error('Failed to create client:', err);
      showError(getErrorMessage(err, 'Failed to create client'));
    } finally {
      setClientFormLoading(false);
    }
  };

  const handleEditClient = (client: Client) => {
    setEditingClient(client);
    setClientFormData({
      name: client.name,
      email: client.email,
      phone: client.phone,
      companyId: client.companyId?.toString() || '',
    });
    setShowClientForm(true);
    setError(''); // Clear any previous errors
  };

  const handleUpdateClient = async () => {
    if (!validateClientForm()) return;

    setClientFormLoading(true);
    setError('');
    try {
      await clientsAPI.updateClient(editingClient!.id, {
        ...clientFormData,
        companyId: Number(clientFormData.companyId),
      });
      setShowClientForm(false);
      setEditingClient(null);
      setClientFormData({ name: '', email: '', phone: '' , companyId: ''});
      // Refresh clients list
      const response = await clientsAPI.getClients();
      setClients(response.data.clients || []);
      showSuccess('Client updated successfully.');
    } catch (err: unknown) {
      console.error('Failed to update client:', err);
      showError(getErrorMessage(err, 'Failed to update client'));
    } finally {
      setClientFormLoading(false);
    }
  };

  const handleDeleteClient = async (clientId: number) => {
    if (!confirm('Are you sure you want to delete this client?')) return;

    try {
      await clientsAPI.deleteClient(clientId);
      // Refresh clients list
      const response = await clientsAPI.getClients();
      setClients(response.data.clients || []);
      showSuccess('Client deleted successfully.');
    } catch (err: unknown) {
      console.error('Failed to delete client:', err);
      showError(getErrorMessage(err, 'Failed to delete client'));
    }
  };

  const handleCancelForm = () => {
    setShowClientForm(false);
    setEditingClient(null);
    setClientFormData({ name: '', email: '', phone: '', companyId: '' });
    setError(''); // Clear any errors
  };

  const refreshProducts = async () => {
    const response = await productsAPI.getProducts();
    setProducts(response.data.products || []);
  };

  const validateProductForm = () => {
    if (!productFormData.name.trim()) {
      setError('Product name is required');
      return false;
    }
    if (!productFormData.price || Number(productFormData.price) <= 0) {
      setError('Please enter a valid product price');
      return false;
    }
    if (!productFormData.companyId) {
      setError('Please select a company');
      return false;
    }
    if (productFormData.stock && Number(productFormData.stock) < 0) {
      setError('Stock cannot be negative');
      return false;
    }
    return true;
  };

  const resetProductForm = () => {
    setShowProductForm(false);
    setEditingProduct(null);
    setProductFormData({
      name: '',
      description: '',
      price: '',
      sku: '',
      category: '',
      stock: '',
      companyId: '',
    });
    setError('');
  };

  const productPayload = () => ({
    name: productFormData.name,
    description: productFormData.description,
    price: Number(productFormData.price),
    sku: productFormData.sku,
    category: productFormData.category,
    stock: productFormData.stock ? Number(productFormData.stock) : 0,
    companyId: Number(productFormData.companyId),
  });

  const handleCreateProduct = async () => {
    if (!validateProductForm()) return;

    setProductFormLoading(true);
    setError('');
    try {
      await productsAPI.createProduct(productPayload());
      resetProductForm();
      await refreshProducts();
      showSuccess('Product created successfully.');
    } catch (err: unknown) {
      console.error('Failed to create product:', err);
      showError(getErrorMessage(err, 'Failed to create product'));
    } finally {
      setProductFormLoading(false);
    }
  };

  const handleEditProduct = (product: Product) => {
    setEditingProduct(product);
    setProductFormData({
      name: product.name,
      description: product.description || '',
      price: product.price?.toString() || '',
      sku: product.sku || '',
      category: product.category || '',
      stock: product.stock?.toString() || '',
      companyId: product.companyId?.toString() || product.company?.id.toString() || '',
    });
    setShowProductForm(true);
    setError('');
  };

  const handleUpdateProduct = async () => {
    if (!validateProductForm()) return;

    setProductFormLoading(true);
    setError('');
    try {
      await productsAPI.updateProduct(editingProduct!.id, productPayload());
      resetProductForm();
      await refreshProducts();
      showSuccess('Product updated successfully.');
    } catch (err: unknown) {
      console.error('Failed to update product:', err);
      showError(getErrorMessage(err, 'Failed to update product'));
    } finally {
      setProductFormLoading(false);
    }
  };

  const handleDeleteProduct = async (productId: number) => {
    if (!confirm('Are you sure you want to delete this product?')) return;

    try {
      await productsAPI.deleteProduct(productId);
      await refreshProducts();
      showSuccess('Product deleted successfully.');
    } catch (err: unknown) {
      console.error('Failed to delete product:', err);
      showError(getErrorMessage(err, 'Failed to delete product'));
    }
  };

  const refreshSalesData = async () => {
    const [salesResponse, analyticsResponse, productsResponse, clientsResponse, insightsResponse] = await Promise.all([
      salesAPI.getSales(),
      analyticsAPI.getDashboard(),
      productsAPI.getProducts(),
      clientsAPI.getClients(),
      insightsAPI.getInsights(),
    ]);

    setSales(salesResponse.data.sales || []);
    setAnalytics(analyticsResponse.data);
    setProducts(productsResponse.data.products || []);
    setClients(clientsResponse.data.clients || []);
    setInsights(insightsResponse.data.insights || []);
  };

  const resetSaleForm = () => {
    setShowSaleForm(false);
    setEditingSale(null);
    setSaleFormData({
      clientId: '',
      productId: '',
      companyId: '',
      quantity: '1',
      unitPrice: '',
      notes: '',
    });
    setError('');
  };

  const validateSaleForm = () => {
    if (!saleFormData.clientId) {
      setError('Please select a client');
      return false;
    }
    if (!saleFormData.productId) {
      setError('Please select a product');
      return false;
    }
    if (!saleFormData.companyId) {
      setError('Please select a company');
      return false;
    }
    if (!saleFormData.quantity || Number(saleFormData.quantity) <= 0) {
      setError('Please enter a valid quantity');
      return false;
    }
    if (!saleFormData.unitPrice || Number(saleFormData.unitPrice) <= 0) {
      setError('Please enter a valid unit price');
      return false;
    }

    return true;
  };

  const salePayload = (): SalePayload => ({
    clientId: Number(saleFormData.clientId),
    productId: Number(saleFormData.productId),
    companyId: Number(saleFormData.companyId),
    quantity: Number(saleFormData.quantity),
    unitPrice: Number(saleFormData.unitPrice),
    notes: saleFormData.notes,
  });

  const handleSaleProductChange = (productId: string) => {
    const selectedProduct = products.find((product) => product.id.toString() === productId);
    setSaleFormData({
      ...saleFormData,
      productId,
      unitPrice: selectedProduct?.price.toString() || saleFormData.unitPrice,
      companyId: selectedProduct?.companyId?.toString() || selectedProduct?.company?.id.toString() || saleFormData.companyId,
    });
  };

  const handleCreateSale = async () => {
    if (!validateSaleForm()) return;

    setSaleFormLoading(true);
    setError('');
    try {
      await salesAPI.createSale(salePayload());
      resetSaleForm();
      await refreshSalesData();
      showSuccess('Sale created successfully.');
    } catch (err: unknown) {
      console.error('Failed to create sale:', err);
      showError(getErrorMessage(err, 'Failed to create sale'));
    } finally {
      setSaleFormLoading(false);
    }
  };

  const handleEditSale = (sale: Sale) => {
    setEditingSale(sale);
    setSaleFormData({
      clientId: sale.client.id.toString(),
      productId: sale.product.id.toString(),
      companyId: sale.company.id.toString(),
      quantity: sale.quantity.toString(),
      unitPrice: sale.unitPrice.toString(),
      notes: sale.notes || '',
    });
    setShowSaleForm(true);
    setError('');
  };

  const handleUpdateSale = async () => {
    if (!validateSaleForm()) return;

    setSaleFormLoading(true);
    setError('');
    try {
      await salesAPI.updateSale(editingSale!.id, salePayload());
      resetSaleForm();
      await refreshSalesData();
      showSuccess('Sale updated successfully.');
    } catch (err: unknown) {
      console.error('Failed to update sale:', err);
      showError(getErrorMessage(err, 'Failed to update sale'));
    } finally {
      setSaleFormLoading(false);
    }
  };

  const handleDeleteSale = async (saleId: number) => {
    if (!confirm('Are you sure you want to delete this sale?')) return;

    try {
      await salesAPI.deleteSale(saleId);
      await refreshSalesData();
      showSuccess('Sale deleted successfully.');
    } catch (err: unknown) {
      console.error('Failed to delete sale:', err);
      showError(getErrorMessage(err, 'Failed to delete sale'));
    }
  };

  const handleAskAI = async (questionOverride?: string) => {
    const question = (questionOverride || aiQuestion).trim();
    if (!question || aiLoading) return;
    const history = aiMessages
      .filter((message) => message.id !== 'welcome')
      .slice(-8)
      .map((message) => ({ role: message.role, content: message.content }));

    const userMessage: AIMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: question,
    };

    setAiMessages((currentMessages) => [...currentMessages, userMessage]);
    setAiQuestion('');
    setAiLoading(true);
    setError('');

    try {
      const response = await insightsAPI.askQuestion(question, history);
      setAiMessages((currentMessages) => [
        ...currentMessages,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: response.data.answer,
          details: response.data.details,
          suggestions: response.data.suggestions,
        },
      ]);
    } catch (err: unknown) {
      setAiMessages((currentMessages) => [
        ...currentMessages,
        {
          id: `assistant-error-${Date.now()}`,
          role: 'assistant',
          content: getErrorMessage(err, 'I could not answer that question right now.'),
        },
      ]);
    } finally {
      setAiLoading(false);
    }
  };

  const clearAIHistory = () => {
    const welcomeMessage: AIMessage = {
      id: `welcome-${Date.now()}`,
      role: 'assistant',
      content:
        'Historique efface. Pose-moi une question sur tes ventes, tes produits, tes clients, ton stock ou la plateforme.',
      suggestions: [
        'Comment ajouter un produit ?',
        'Ou voir mes ventes ?',
        'Quels produits sont faibles ?',
      ],
    };

    setAiMessages([welcomeMessage]);
  };

  const handleUpdateUserRole = async (userId: number, nextRole: User['role']) => {
    try {
      await usersAPI.updateRole(userId, nextRole);
      const response = await usersAPI.getUsers();
      setUsers(response.data.users || []);
      showSuccess('User role updated successfully.');
    } catch (err: unknown) {
      showError(getErrorMessage(err, 'Failed to update user role'));
    }
  };

  const downloadFile = (filename: string, content: string, type: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const escapeCsvValue = (value: string | number | undefined | null) => {
    const text = value?.toString() ?? '';
    return `"${text.replace(/"/g, '""')}"`;
  };

  const exportSalesCsv = () => {
    const rows = filteredSales.map((sale) => [
      formatDate(sale.date),
      sale.client?.name,
      sale.client?.email,
      sale.product?.name,
      sale.product?.sku,
      sale.company?.name,
      sale.quantity,
      sale.unitPrice,
      sale.total,
      sale.notes,
    ]);
    const csv = [
      ['Date', 'Client', 'Client Email', 'Product', 'SKU', 'Company', 'Quantity', 'Unit Price', 'Total', 'Notes'],
      ...rows,
    ]
      .map((row) => row.map(escapeCsvValue).join(','))
      .join('\n');

    downloadFile('sales-export.csv', csv, 'text/csv;charset=utf-8');
    showSuccess('Sales CSV exported.');
  };

  const exportProductsCsv = () => {
    const rows = filteredProducts.map((product) => [
      product.name,
      product.sku,
      product.category,
      product.company?.name,
      product.price,
      product.stock,
      product._count?.sales,
      product.description,
    ]);
    const csv = [
      ['Product', 'SKU', 'Category', 'Company', 'Price', 'Stock', 'Sales Count', 'Description'],
      ...rows,
    ]
      .map((row) => row.map(escapeCsvValue).join(','))
      .join('\n');

    downloadFile('products-export.csv', csv, 'text/csv;charset=utf-8');
    showSuccess('Products CSV exported.');
  };

  const exportPdf = (title: string, headers: string[], rows: Array<Array<string | number | undefined | null>>) => {
    const tableRows = rows
      .map(
        (row) =>
          `<tr>${row
            .map((cell) => `<td style="padding:8px;border-bottom:1px solid #e5e7eb;">${cell ?? ''}</td>`)
            .join('')}</tr>`
      )
      .join('');
    const printableWindow = window.open('', '_blank');
    if (!printableWindow) {
      showError('Unable to open print window.');
      return;
    }

    printableWindow.document.write(`
      <html>
        <head>
          <title>${title}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #111827; }
            h1 { font-size: 22px; margin-bottom: 6px; }
            p { color: #6b7280; margin-bottom: 20px; }
            table { width: 100%; border-collapse: collapse; font-size: 12px; }
            th { text-align: left; padding: 8px; border-bottom: 2px solid #d1d5db; background: #f9fafb; }
          </style>
        </head>
        <body>
          <h1>${title}</h1>
          <p>Generated from SaaS Dashboard</p>
          <table>
            <thead><tr>${headers.map((header) => `<th>${header}</th>`).join('')}</tr></thead>
            <tbody>${tableRows}</tbody>
          </table>
        </body>
      </html>
    `);
    printableWindow.document.close();
    printableWindow.focus();
    printableWindow.print();
  };

  const exportSalesPdf = () => {
    exportPdf(
      'Sales Export',
      ['Date', 'Client', 'Product', 'Company', 'Qty', 'Unit Price', 'Total'],
      filteredSales.map((sale) => [
        formatDate(sale.date),
        sale.client?.name,
        sale.product?.name,
        sale.company?.name,
        sale.quantity,
        formatCurrency(sale.unitPrice),
        formatCurrency(sale.total),
      ])
    );
  };

  const exportProductsPdf = () => {
    exportPdf(
      'Products Export',
      ['Product', 'SKU', 'Category', 'Company', 'Price', 'Stock'],
      filteredProducts.map((product) => [
        product.name,
        product.sku || 'No SKU',
        product.category || 'Uncategorized',
        product.company?.name,
        formatCurrency(product.price),
        product.stock ?? 0,
      ])
    );
  };

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [
        userResponse,
        analyticsResponse,
        clientsResponse,
        companiesResponse,
        productsResponse,
        salesResponse,
        insightsResponse,
      ] = await Promise.all([
        authAPI.getCurrentUser(),
        analyticsAPI.getDashboard(),
        clientsAPI.getClients(),
        companiesAPI.getCompanies(),
        productsAPI.getProducts(),
        salesAPI.getSales(),
        insightsAPI.getInsights(),
      ]);
      setCurrentUser(userResponse.data.user);
      setAnalytics(analyticsResponse.data);
      setClients(clientsResponse.data.clients || []);
      setCompanies(companiesResponse.data.companies || []);
      setProducts(productsResponse.data.products || []);
      setSales(salesResponse.data.sales || []);
      setInsights(insightsResponse.data.insights || []);
      if (userResponse.data.user.role === 'admin') {
        const usersResponse = await usersAPI.getUsers();
        setUsers(usersResponse.data.users || []);
      }
    } catch (err: unknown) {
      console.error('Failed to fetch dashboard data:', err);
      setError(getErrorMessage(err, 'Failed to load dashboard data'));
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error && !analytics && clients.length === 0 && companies.length === 0) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-red-600">{error}</div>
      </div>
    );
  }

  // ✅ Fix 3 — Transformer les données pour Recharts
  const topProductsData =
    analytics?.topProducts.map((item) => ({
      name: item.product.name,
      revenue: item.revenue,
    })) ?? [];

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);

  const formatDate = (value: string) =>
    new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value));

  const normalizedSearch = globalSearch.trim().toLowerCase();
  const includesSearch = (...values: Array<string | number | undefined | null>) =>
    !normalizedSearch || values.some((value) => value?.toString().toLowerCase().includes(normalizedSearch));

  const filteredClients = clients.filter((client) =>
    includesSearch(client.name, client.email, client.phone, client.totalPurchases)
  );
  const filteredProducts = products.filter((product) =>
    includesSearch(
      product.name,
      product.sku,
      product.category,
      product.description,
      product.company?.name,
      product.price,
      product.stock
    )
  );
  const filteredSales = sales.filter((sale) => {
    const saleDate = new Date(sale.date);
    const dateFrom = salesFilters.dateFrom ? new Date(`${salesFilters.dateFrom}T00:00:00`) : null;
    const dateTo = salesFilters.dateTo ? new Date(`${salesFilters.dateTo}T23:59:59`) : null;

    const matchesDateFrom = !dateFrom || saleDate >= dateFrom;
    const matchesDateTo = !dateTo || saleDate <= dateTo;
    const matchesClient = !salesFilters.clientId || sale.client?.id.toString() === salesFilters.clientId;
    const matchesProduct = !salesFilters.productId || sale.product?.id.toString() === salesFilters.productId;
    const matchesCompany = !salesFilters.companyId || sale.company?.id.toString() === salesFilters.companyId;
    const matchesGlobalSearch = includesSearch(
      sale.client?.name,
      sale.client?.email,
      sale.product?.name,
      sale.product?.sku,
      sale.company?.name,
      sale.quantity,
      sale.unitPrice,
      sale.total,
      sale.notes
    );

    return matchesDateFrom && matchesDateTo && matchesClient && matchesProduct && matchesCompany && matchesGlobalSearch;
  });
  const globalClientResults = normalizedSearch ? filteredClients.slice(0, 4) : [];
  const globalProductResults = normalizedSearch ? filteredProducts.slice(0, 4) : [];
  const globalSaleResults = normalizedSearch ? filteredSales.slice(0, 4) : [];
  const hasGlobalResults =
    globalClientResults.length > 0 || globalProductResults.length > 0 || globalSaleResults.length > 0;

  const resetSalesFilters = () => {
    setSalesFilters({
      dateFrom: '',
      dateTo: '',
      clientId: '',
      productId: '',
      companyId: '',
    });
  };

  const totalSalesRevenue = filteredSales.reduce((sum, sale) => sum + sale.total, 0);
  const totalUnitsSold = filteredSales.reduce((sum, sale) => sum + sale.quantity, 0);
  const averageOrderValue = filteredSales.length > 0 ? totalSalesRevenue / filteredSales.length : 0;
  const productSalesMap = filteredSales.reduce<Record<string, { name: string; revenue: number; quantity: number }>>(
    (acc, sale) => {
      const productName = sale.product?.name || 'Unknown product';
      if (!acc[productName]) {
        acc[productName] = { name: productName, revenue: 0, quantity: 0 };
      }
      acc[productName].revenue += sale.total;
      acc[productName].quantity += sale.quantity;
      return acc;
    },
    {}
  );
  const productSalesData = Object.values(productSalesMap)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);
  const productCategoryData = filteredProducts.reduce<Record<string, { name: string; value: number }>>((acc, product) => {
    const category = product.category || 'Uncategorized';
    if (!acc[category]) {
      acc[category] = { name: category, value: 0 };
    }
    acc[category].value += 1;
    return acc;
  }, {});
  const categoryChartData = Object.values(productCategoryData);
  const chartColors = ['#4F46E5', '#10B981', '#F59E0B', '#EF4444', '#6366F1'];
  const role = currentUser?.role || 'viewer';
  const canManageProducts = role === 'admin';
  const canManageClients = role === 'admin' || role === 'sales';
  const canDeleteClients = role === 'admin';
  const canManageSales = role === 'admin' || role === 'sales';
  const canDeleteSales = role === 'admin';
  const canManageUsers = role === 'admin';
  const allSoldProductNames = new Set(sales.map((sale) => sale.product?.name).filter(Boolean));
  const soldProductNames = allSoldProductNames;
  const weakProducts = products.filter((product) => !soldProductNames.has(product.name)).slice(0, 5);
  const lowStockProducts = products.filter((product) => (product.stock ?? 0) <= 10).slice(0, 5);
  const clientRevenue = sales.reduce<Record<string, { name: string; revenue: number }>>((acc, sale) => {
    const key = sale.client?.id.toString() || sale.client?.name || 'unknown';
    if (!acc[key]) {
      acc[key] = { name: sale.client?.name || 'Unknown client', revenue: 0 };
    }
    acc[key].revenue += sale.total;
    return acc;
  }, {});
  const topClient = Object.values(clientRevenue).sort((a, b) => b.revenue - a.revenue)[0];
  const sortedSalesByDate = [...sales].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const firstSaleDate = sortedSalesByDate[0] ? new Date(sortedSalesByDate[0].date) : null;
  const lastSaleDate = sortedSalesByDate[sortedSalesByDate.length - 1] ? new Date(sortedSalesByDate[sortedSalesByDate.length - 1].date) : null;
  const activeSalesDays =
    firstSaleDate && lastSaleDate
      ? Math.max(1, Math.ceil((lastSaleDate.getTime() - firstSaleDate.getTime()) / (1000 * 60 * 60 * 24)) + 1)
      : 1;
  const revenueForecast30Days = Math.round((sales.reduce((sum, sale) => sum + sale.total, 0) / activeSalesDays) * 30);
  const businessNotifications: BusinessNotification[] = [
    ...lowStockProducts.map((product) => ({
      id: `stock-${product.id}`,
      title: 'Low stock',
      description: `${product.name} has ${product.stock ?? 0} units left.`,
      tone: 'warning' as const,
    })),
    ...(topClient
      ? [
          {
            id: 'top-client',
            title: 'Important client',
            description: `${topClient.name} generated ${formatCurrency(topClient.revenue)} in revenue.`,
            tone: 'success' as const,
          },
        ]
      : []),
    ...(revenueForecast30Days > 0
      ? [
          {
            id: 'forecast',
            title: 'Simple revenue forecast',
            description: `At the current pace, the next 30 days may reach about ${formatCurrency(revenueForecast30Days)}.`,
            tone: 'info' as const,
          },
        ]
      : []),
    ...weakProducts.slice(0, 2).map((product) => ({
      id: `weak-${product.id}`,
      title: 'Weak product',
      description: `${product.name} has no recorded sales yet.`,
      tone: 'warning' as const,
    })),
  ].slice(0, 6);

  return (
    <div className="flex h-screen bg-slate-50">
      {/* Sidebar */}
      <div className="relative w-64 bg-white shadow-sm border-r border-gray-200">
        <div className="p-5 border-b border-gray-100">
          <h1 className="text-lg font-bold text-gray-950">SaaS Dashboard</h1>
          <p className="mt-1 text-xs font-medium text-gray-500">Business operations</p>
        </div>
        <nav className="mt-4">
          <div className="px-3 space-y-1">
            {[
              { key: 'overview', label: '📊 Overview' },
              { key: 'clients', label: '👥 Clients' },
              { key: 'products', label: '📦 Products' },
              { key: 'sales', label: '💰 Sales' },
              { key: 'insights', label: '🧠 AI Insights' },
              ...(canManageUsers ? [{ key: 'users', label: '🔐 Users' }] : []),
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`w-full text-left px-3 py-2 rounded-md text-sm font-semibold transition-colors ${
                  activeTab === tab.key
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-gray-600 hover:bg-slate-50 hover:text-gray-950'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </nav>
        <div className="absolute bottom-0 w-64 p-4 border-t border-gray-200">
          <button
            onClick={handleLogout}
            className="w-full text-left px-3 py-2 rounded-md text-sm font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900"
          >
            🚪 Logout
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-auto">
        <div className="p-6 lg:p-8">
          <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h2 className="text-2xl font-bold text-gray-950">
                {activeTab === 'overview' && 'Dashboard Overview'}
                {activeTab === 'clients' && 'Client Management'}
                {activeTab === 'products' && 'Product Management'}
                {activeTab === 'sales' && 'Sales Analytics'}
                {activeTab === 'insights' && 'AI Business Insights'}
                {activeTab === 'users' && 'User Roles'}
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Track performance, manage operations, and ask AI about your data.
              </p>
              <div className="mt-3 inline-flex items-center rounded-md bg-white border border-gray-200 px-3 py-1 text-xs font-semibold text-gray-700">
                Role: {role.toUpperCase()}
              </div>
            </div>
            <div className="w-full lg:max-w-md">
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                className="w-full px-4 py-3 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="Search clients, products, sales..."
              />
            </div>
          </div>

          {(successMessage || error) && (
            <div
              className={`mb-6 rounded-lg border px-4 py-3 flex items-start justify-between gap-4 ${
                successMessage
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              <p className="text-sm font-medium">{successMessage || error}</p>
              <button
                onClick={() => {
                  setSuccessMessage('');
                  setError('');
                }}
                className="text-sm font-semibold opacity-70 hover:opacity-100"
              >
                Dismiss
              </button>
            </div>
          )}

          {normalizedSearch && (
            <div className="mb-8 bg-white rounded-lg shadow-sm border border-gray-200">
              <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
                <h3 className="text-lg font-medium text-gray-900">Global Search</h3>
                <button
                  onClick={() => setGlobalSearch('')}
                  className="text-sm font-medium text-gray-600 hover:text-gray-900"
                >
                  Clear
                </button>
              </div>
              {hasGlobalResults ? (
                <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-gray-200">
                  <div className="p-6">
                    <h4 className="text-sm font-semibold text-gray-900 mb-3">Clients</h4>
                    <div className="space-y-3">
                      {globalClientResults.length === 0 ? (
                        <p className="text-sm text-gray-500">No client found.</p>
                      ) : (
                        globalClientResults.map((client) => (
                          <button
                            key={client.id}
                            onClick={() => setActiveTab('clients')}
                            className="block w-full text-left rounded-md border border-gray-200 px-3 py-2 hover:bg-gray-50"
                          >
                            <div className="text-sm font-medium text-gray-900">{client.name}</div>
                            <div className="text-xs text-gray-500">{client.email}</div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                  <div className="p-6">
                    <h4 className="text-sm font-semibold text-gray-900 mb-3">Products</h4>
                    <div className="space-y-3">
                      {globalProductResults.length === 0 ? (
                        <p className="text-sm text-gray-500">No product found.</p>
                      ) : (
                        globalProductResults.map((product) => (
                          <button
                            key={product.id}
                            onClick={() => setActiveTab('products')}
                            className="block w-full text-left rounded-md border border-gray-200 px-3 py-2 hover:bg-gray-50"
                          >
                            <div className="text-sm font-medium text-gray-900">{product.name}</div>
                            <div className="text-xs text-gray-500">
                              {product.sku || 'No SKU'} - {formatCurrency(product.price)}
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                  <div className="p-6">
                    <h4 className="text-sm font-semibold text-gray-900 mb-3">Sales</h4>
                    <div className="space-y-3">
                      {globalSaleResults.length === 0 ? (
                        <p className="text-sm text-gray-500">No sale found.</p>
                      ) : (
                        globalSaleResults.map((sale) => (
                          <button
                            key={sale.id}
                            onClick={() => setActiveTab('sales')}
                            className="block w-full text-left rounded-md border border-gray-200 px-3 py-2 hover:bg-gray-50"
                          >
                            <div className="text-sm font-medium text-gray-900">
                              {sale.product?.name} - {formatCurrency(sale.total)}
                            </div>
                            <div className="text-xs text-gray-500">
                              {sale.client?.name} on {formatDate(sale.date)}
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="px-6 py-8 text-center text-gray-500">No results found.</div>
              )}
            </div>
          )}

          {businessNotifications.length > 0 && (
            <div className="mb-8 bg-white rounded-lg shadow-sm border border-gray-200">
              <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
                <h3 className="text-lg font-medium text-gray-900">Business Notifications</h3>
                <span className="text-xs font-semibold text-gray-500">{businessNotifications.length} active</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-gray-200">
                {businessNotifications.slice(0, 3).map((notification) => (
                  <div key={notification.id} className="p-5">
                    <div
                      className={`mb-3 inline-flex rounded-md px-2 py-1 text-xs font-semibold ${
                        notification.tone === 'warning'
                          ? 'bg-amber-50 text-amber-700'
                          : notification.tone === 'success'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-blue-50 text-blue-700'
                      }`}
                    >
                      {notification.title}
                    </div>
                    <p className="text-sm text-gray-700">{notification.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'overview' && (
            <>
              {/* KPI Cards — ✅ Fix 1 : optional chaining + fallback */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <KPICard
                  title="Total Revenue"
                  value={`$${analytics?.summary.totalRevenue.toLocaleString() ?? 0}`}
                  change="+12.5%"
                  icon="💰"
                />
                <KPICard
                  title="Total Sales"
                  value={analytics?.summary.totalSales.toLocaleString() ?? 0}
                  change="+8.2%"
                  icon="📈"
                />
                <KPICard
                  title="Active Clients"
                  value={analytics?.summary.totalClients ?? 0}
                  change="+15.3%"
                  icon="👥"
                />
                <KPICard
                  title="Products"
                  value={analytics?.summary.totalProducts ?? 0}
                  change="+5.1%"
                  icon="📦"
                />
              </div>

              {/* Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                {/* Line Chart */}
                <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                  <h3 className="text-lg font-medium text-gray-900 mb-4">Monthly Revenue</h3>
                  {(analytics?.monthlyRevenue.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={analytics?.monthlyRevenue ?? []}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="month" />
                        <YAxis />
                        <Tooltip formatter={(value) => [`$${value}`, 'Revenue']} />
                        <Line type="monotone" dataKey="revenue" stroke="#3B82F6" strokeWidth={2} />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState title="No revenue yet" description="Create your first sale to see monthly revenue." />
                  )}
                </div>

                {/* Bar Chart — ✅ Fix 3 : données aplaties */}
                <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                  <h3 className="text-lg font-medium text-gray-900 mb-4">Top Products by Revenue</h3>
                  {topProductsData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={topProductsData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" />
                        <YAxis />
                        <Tooltip formatter={(value) => [`$${value}`, 'Revenue']} />
                        <Bar dataKey="revenue" fill="#10B981" />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState title="No product revenue" description="Product rankings appear after sales are recorded." />
                  )}
                </div>
              </div>
            </>
          )}

          {activeTab === 'clients' && (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200">
              <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                <h3 className="text-lg font-medium text-gray-900">Client Management</h3>
                {canManageClients && (
                  <button
                    onClick={() => setShowClientForm(true)}
                    className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 transition-colors"
                  >
                    Add Client
                  </button>
                )}
              </div>

              {showClientForm && canManageClients && (
                <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                  <h4 className="text-md font-medium text-gray-900 mb-4">
                    {editingClient ? 'Edit Client' : 'Add New Client'}
                  </h4>

                  {error && (
                    <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
                      {error}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Name *
                      </label>
                      <input
                        type="text"
                        value={clientFormData.name}
                        onChange={(e) => setClientFormData({ ...clientFormData, name: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        placeholder="Client name"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Email *
                      </label>
                      <input
                        type="email"
                        value={clientFormData.email}
                        onChange={(e) => setClientFormData({ ...clientFormData, email: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        placeholder="client@example.com"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Phone
                      </label>
                      <input
                        type="tel"
                        value={clientFormData.phone}
                        onChange={(e) => setClientFormData({ ...clientFormData, phone: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        placeholder="+1-555-0123"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Company *
                      </label>
                      <select
                        
                        value={clientFormData.companyId}
                        onChange={(e) => setClientFormData({ ...clientFormData, companyId: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="">Select a company</option>
                        {companies.map((company) => (
                          <option key={company.id} value={company.id.toString()}>
                            {company.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="mt-4 flex gap-2">
                    <button
                      onClick={editingClient ? handleUpdateClient : handleCreateClient}
                      disabled={clientFormLoading}
                      className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {clientFormLoading ? 'Saving...' : (editingClient ? 'Update Client' : 'Create Client')}
                    </button>
                    <button
                      onClick={handleCancelForm}
                      className="bg-gray-500 text-white px-4 py-2 rounded-md hover:bg-gray-600"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      {['Name', 'Email', 'Phone', 'Total Purchases', 'Actions'].map((col) => (
                        <th
                          key={col}
                          className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {filteredClients.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-6 py-8 text-center text-sm text-gray-500">
                          No clients match your search.
                        </td>
                      </tr>
                    )}
                    {filteredClients.map((client) => (
                      <tr key={client.id}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {client.name}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {client.email}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {client.phone}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          ${client.totalPurchases?.toLocaleString() ?? 0}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {canManageClients ? (
                            <>
                              <button
                                onClick={() => handleEditClient(client)}
                                className="text-indigo-600 hover:text-indigo-900 mr-3"
                              >
                                Edit
                              </button>
                              {canDeleteClients && (
                                <button
                                  onClick={() => handleDeleteClient(client.id)}
                                  className="text-red-600 hover:text-red-900"
                                >
                                  Delete
                                </button>
                              )}
                            </>
                          ) : (
                            <span className="text-gray-400">View only</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'products' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <KPICard title="Products" value={filteredProducts.length} icon="📦" />
                <KPICard
                  title="Inventory Units"
                  value={filteredProducts.reduce((sum, product) => sum + (product.stock || 0), 0).toLocaleString()}
                  icon="🏷️"
                />
                <KPICard
                  title="Average Price"
                  value={formatCurrency(
                    filteredProducts.length > 0
                      ? filteredProducts.reduce((sum, product) => sum + product.price, 0) / filteredProducts.length
                      : 0
                  )}
                  icon="💵"
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white rounded-lg shadow-sm border border-gray-200">
                  <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                    <h3 className="text-lg font-medium text-gray-900">Product Catalog</h3>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={exportProductsCsv}
                        className="bg-white border border-gray-300 text-gray-700 px-3 py-2 rounded-md hover:bg-gray-50 transition-colors"
                      >
                        CSV
                      </button>
                      <button
                        onClick={exportProductsPdf}
                        className="bg-white border border-gray-300 text-gray-700 px-3 py-2 rounded-md hover:bg-gray-50 transition-colors"
                      >
                        PDF
                      </button>
                      {canManageProducts && (
                        <button
                          onClick={() => setShowProductForm(true)}
                          className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 transition-colors"
                        >
                          Add Product
                        </button>
                      )}
                    </div>
                  </div>

                  {showProductForm && canManageProducts && (
                    <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                      <h4 className="text-md font-medium text-gray-900 mb-4">
                        {editingProduct ? 'Edit Product' : 'Add New Product'}
                      </h4>

                      {error && (
                        <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
                          {error}
                        </div>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
                          <input
                            type="text"
                            value={productFormData.name}
                            onChange={(e) => setProductFormData({ ...productFormData, name: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            placeholder="Product name"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Price *</label>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={productFormData.price}
                            onChange={(e) => setProductFormData({ ...productFormData, price: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            placeholder="99.00"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Company *</label>
                          <select
                            value={productFormData.companyId}
                            onChange={(e) => setProductFormData({ ...productFormData, companyId: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          >
                            <option value="">Select a company</option>
                            {companies.map((company) => (
                              <option key={company.id} value={company.id.toString()}>
                                {company.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">SKU</label>
                          <input
                            type="text"
                            value={productFormData.sku}
                            onChange={(e) => setProductFormData({ ...productFormData, sku: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            placeholder="SKU-001"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                          <input
                            type="text"
                            value={productFormData.category}
                            onChange={(e) => setProductFormData({ ...productFormData, category: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            placeholder="Software"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Stock</label>
                          <input
                            type="number"
                            min="0"
                            value={productFormData.stock}
                            onChange={(e) => setProductFormData({ ...productFormData, stock: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            placeholder="0"
                          />
                        </div>
                        <div className="md:col-span-3">
                          <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                          <textarea
                            value={productFormData.description}
                            onChange={(e) => setProductFormData({ ...productFormData, description: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            placeholder="Short product description"
                            rows={3}
                          />
                        </div>
                      </div>

                      <div className="mt-4 flex gap-2">
                        <button
                          onClick={editingProduct ? handleUpdateProduct : handleCreateProduct}
                          disabled={productFormLoading}
                          className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {productFormLoading ? 'Saving...' : editingProduct ? 'Update Product' : 'Create Product'}
                        </button>
                        <button
                          onClick={resetProductForm}
                          className="bg-gray-500 text-white px-4 py-2 rounded-md hover:bg-gray-600"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          {['Product', 'Category', 'Company', 'Price', 'Stock', 'Sales', 'Actions'].map((col) => (
                            <th
                              key={col}
                              className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                            >
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {filteredProducts.length === 0 && (
                          <tr>
                            <td colSpan={7} className="px-6 py-8 text-center text-sm text-gray-500">
                              No products match your search.
                            </td>
                          </tr>
                        )}
                        {filteredProducts.map((product) => (
                          <tr key={product.id}>
                            <td className="px-6 py-4 text-sm">
                              <div className="font-medium text-gray-900">{product.name}</div>
                              <div className="text-gray-500">{product.sku || 'No SKU'}</div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {product.category || 'Uncategorized'}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {product.company?.name || 'No company'}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {formatCurrency(product.price)}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {product.stock ?? 0}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {product._count?.sales ?? 0}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {canManageProducts ? (
                                <>
                                  <button
                                    onClick={() => handleEditProduct(product)}
                                    className="text-indigo-600 hover:text-indigo-900 mr-3"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    onClick={() => handleDeleteProduct(product.id)}
                                    className="text-red-600 hover:text-red-900"
                                  >
                                    Delete
                                  </button>
                                </>
                              ) : (
                                <span className="text-gray-400">View only</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                  <h3 className="text-lg font-medium text-gray-900 mb-4">Products by Category</h3>
                  {categoryChartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <PieChart>
                        <Pie data={categoryChartData} dataKey="value" nameKey="name" outerRadius={90} label>
                          {categoryChartData.map((entry, index) => (
                            <Cell key={entry.name} fill={chartColors[index % chartColors.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState title="No products yet" description="Add products to see category distribution." />
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'sales' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <KPICard title="Sales Revenue" value={formatCurrency(totalSalesRevenue)} icon="💰" />
                <KPICard title="Transactions" value={filteredSales.length.toLocaleString()} icon="🧾" />
                <KPICard title="Units Sold" value={totalUnitsSold.toLocaleString()} icon="📦" />
                <KPICard title="Avg. Order Value" value={formatCurrency(averageOrderValue)} icon="📈" />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                  <h3 className="text-lg font-medium text-gray-900 mb-4">Revenue by Product</h3>
                  {productSalesData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={productSalesData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" />
                        <YAxis />
                        <Tooltip formatter={(value) => [formatCurrency(Number(value)), 'Revenue']} />
                        <Bar dataKey="revenue" fill="#4F46E5" />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState title="No matching sales" description="Adjust filters or create a new sale." />
                  )}
                </div>

                <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                  <h3 className="text-lg font-medium text-gray-900 mb-4">Monthly Revenue</h3>
                  {(analytics?.monthlyRevenue.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={analytics?.monthlyRevenue ?? []}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="month" />
                        <YAxis />
                        <Tooltip formatter={(value) => [formatCurrency(Number(value)), 'Revenue']} />
                        <Line type="monotone" dataKey="revenue" stroke="#10B981" strokeWidth={2} />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState title="No monthly revenue" description="Create sales to build a revenue trend." />
                  )}
                </div>
              </div>

              <div className="bg-white rounded-lg shadow-sm border border-gray-200">
                <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                  <h3 className="text-lg font-medium text-gray-900">Sales</h3>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={exportSalesCsv}
                      className="bg-white border border-gray-300 text-gray-700 px-3 py-2 rounded-md hover:bg-gray-50 transition-colors"
                    >
                      CSV
                    </button>
                    <button
                      onClick={exportSalesPdf}
                      className="bg-white border border-gray-300 text-gray-700 px-3 py-2 rounded-md hover:bg-gray-50 transition-colors"
                    >
                      PDF
                    </button>
                    {canManageSales && (
                      <button
                        onClick={() => setShowSaleForm(true)}
                        className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 transition-colors"
                      >
                        Add Sale
                      </button>
                    )}
                  </div>
                </div>

                {showSaleForm && canManageSales && (
                  <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                    <h4 className="text-md font-medium text-gray-900 mb-4">
                      {editingSale ? 'Edit Sale' : 'Add New Sale'}
                    </h4>

                    {error && (
                      <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
                        {error}
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
                      <div className="lg:col-span-2">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Client *</label>
                        <select
                          value={saleFormData.clientId}
                          onChange={(e) => setSaleFormData({ ...saleFormData, clientId: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                          <option value="">Select a client</option>
                          {clients.map((client) => (
                            <option key={client.id} value={client.id.toString()}>
                              {client.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="lg:col-span-2">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Product *</label>
                        <select
                          value={saleFormData.productId}
                          onChange={(e) => handleSaleProductChange(e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                          <option value="">Select a product</option>
                          {products.map((product) => (
                            <option key={product.id} value={product.id.toString()}>
                              {product.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Quantity *</label>
                        <input
                          type="number"
                          min="1"
                          value={saleFormData.quantity}
                          onChange={(e) => setSaleFormData({ ...saleFormData, quantity: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Unit Price *</label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={saleFormData.unitPrice}
                          onChange={(e) => setSaleFormData({ ...saleFormData, unitPrice: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>

                      <div className="lg:col-span-2">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Company *</label>
                        <select
                          value={saleFormData.companyId}
                          onChange={(e) => setSaleFormData({ ...saleFormData, companyId: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                          <option value="">Select a company</option>
                          {companies.map((company) => (
                            <option key={company.id} value={company.id.toString()}>
                              {company.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="lg:col-span-4">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                        <input
                          type="text"
                          value={saleFormData.notes}
                          onChange={(e) => setSaleFormData({ ...saleFormData, notes: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          placeholder="Optional sale notes"
                        />
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3">
                      <div className="text-sm text-gray-600">
                        Total: {formatCurrency((Number(saleFormData.quantity) || 0) * (Number(saleFormData.unitPrice) || 0))}
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={editingSale ? handleUpdateSale : handleCreateSale}
                          disabled={saleFormLoading}
                          className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {saleFormLoading ? 'Saving...' : editingSale ? 'Update Sale' : 'Create Sale'}
                        </button>
                        <button
                          onClick={resetSaleForm}
                          className="bg-gray-500 text-white px-4 py-2 rounded-md hover:bg-gray-600"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">From</label>
                      <input
                        type="date"
                        value={salesFilters.dateFrom}
                        onChange={(e) => setSalesFilters({ ...salesFilters, dateFrom: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">To</label>
                      <input
                        type="date"
                        value={salesFilters.dateTo}
                        onChange={(e) => setSalesFilters({ ...salesFilters, dateTo: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Client</label>
                      <select
                        value={salesFilters.clientId}
                        onChange={(e) => setSalesFilters({ ...salesFilters, clientId: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="">All clients</option>
                        {clients.map((client) => (
                          <option key={client.id} value={client.id.toString()}>
                            {client.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Product</label>
                      <select
                        value={salesFilters.productId}
                        onChange={(e) => setSalesFilters({ ...salesFilters, productId: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="">All products</option>
                        {products.map((product) => (
                          <option key={product.id} value={product.id.toString()}>
                            {product.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Company</label>
                      <select
                        value={salesFilters.companyId}
                        onChange={(e) => setSalesFilters({ ...salesFilters, companyId: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="">All companies</option>
                        {companies.map((company) => (
                          <option key={company.id} value={company.id.toString()}>
                            {company.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-end">
                      <button
                        onClick={resetSalesFilters}
                        className="w-full bg-white border border-gray-300 text-gray-700 px-4 py-2 rounded-md hover:bg-gray-50"
                      >
                        Reset
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 text-sm text-gray-600">
                    Showing {filteredSales.length} of {sales.length} sales
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        {['Date', 'Client', 'Product', 'Company', 'Qty', 'Unit Price', 'Total', 'Actions'].map((col) => (
                          <th
                            key={col}
                            className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                          >
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {filteredSales.length === 0 && (
                        <tr>
                          <td colSpan={8} className="px-6 py-8 text-center text-sm text-gray-500">
                            No sales match the current filters.
                          </td>
                        </tr>
                      )}
                      {filteredSales.map((sale) => (
                        <tr key={sale.id}>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {formatDate(sale.date)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm">
                            <div className="font-medium text-gray-900">{sale.client?.name}</div>
                            <div className="text-gray-500">{sale.client?.email}</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm">
                            <div className="font-medium text-gray-900">{sale.product?.name}</div>
                            <div className="text-gray-500">{sale.product?.sku}</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {sale.company?.name}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {sale.quantity}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {formatCurrency(sale.unitPrice)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                            {formatCurrency(sale.total)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {canManageSales ? (
                              <>
                                <button
                                  onClick={() => handleEditSale(sale)}
                                  className="text-indigo-600 hover:text-indigo-900 mr-3"
                                >
                                  Edit
                                </button>
                                {canDeleteSales && (
                                  <button
                                    onClick={() => handleDeleteSale(sale.id)}
                                    className="text-red-600 hover:text-red-900"
                                  >
                                    Delete
                                  </button>
                                )}
                              </>
                            ) : (
                              <span className="text-gray-400">View only</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'insights' && (
            <div className="space-y-6">
              <div className="bg-white rounded-lg shadow-sm border border-gray-200">
                <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between gap-4">
                  <h3 className="text-lg font-medium text-gray-900">Ask AI About Your Business</h3>
                  <button
                    onClick={clearAIHistory}
                    className="bg-white border border-gray-300 text-gray-700 px-3 py-2 rounded-md hover:bg-gray-50"
                  >
                    Clear history
                  </button>
                </div>

                <div className="p-6">
                  <div className="mb-5 flex flex-wrap gap-2">
                    {[
                      'Donne-moi des recommandations business',
                      'Quels produits sont faibles ?',
                      'Prévois mon revenu du mois prochain',
                      'Comment ajouter un produit ?',
                      'Ou voir mes ventes ?',
                    ].map((suggestion) => (
                      <button
                        key={suggestion}
                        onClick={() => handleAskAI(suggestion)}
                        disabled={aiLoading}
                        className="rounded-md border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-4 max-h-96 overflow-y-auto pr-2">
                    {aiMessages.map((message) => (
                      <div
                        key={message.id}
                        className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-3xl rounded-lg px-4 py-3 ${
                            message.role === 'user'
                              ? 'bg-indigo-600 text-white'
                              : 'bg-gray-50 border border-gray-200 text-gray-900'
                          }`}
                        >
                          <p className="text-sm leading-6">{message.content}</p>

                          {message.details && message.details.length > 0 && (
                            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2">
                              {message.details.map((detail) => (
                                <div
                                  key={`${message.id}-${detail.label}`}
                                  className="rounded-md bg-white px-3 py-2 text-sm border border-gray-200"
                                >
                                  <div className="font-medium text-gray-900">{detail.label}</div>
                                  <div className="text-gray-600">{detail.value}</div>
                                </div>
                              ))}
                            </div>
                          )}

                          {message.suggestions && message.suggestions.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-2">
                              {message.suggestions.map((suggestion) => (
                                <button
                                  key={`${message.id}-${suggestion}`}
                                  onClick={() => handleAskAI(suggestion)}
                                  disabled={aiLoading}
                                  className="rounded-md border border-indigo-200 bg-white px-3 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
                                >
                                  {suggestion}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}

                    {aiLoading && (
                      <div className="flex justify-start">
                        <div className="rounded-lg bg-gray-50 border border-gray-200 px-4 py-3 text-sm text-gray-600">
                          Analyse de tes donnees...
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mt-6 flex gap-3">
                    <input
                      type="text"
                      value={aiQuestion}
                      onChange={(e) => setAiQuestion(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          handleAskAI();
                        }
                      }}
                      className="flex-1 px-4 py-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      placeholder="Demande: quel produit est le plus vendu ?"
                    />
                    <button
                      onClick={() => handleAskAI()}
                      disabled={aiLoading || !aiQuestion.trim()}
                      className="bg-indigo-600 text-white px-5 py-3 rounded-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Demander
                    </button>
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                <h3 className="text-lg font-medium text-gray-900 mb-4">AI Business Insights</h3>
                <p className="text-gray-600 mb-6">
                  AI-powered analysis of your sales data to help you make better business decisions.
                </p>

                {insights.length === 0 ? (
                  <div className="text-center py-8">
                    <div className="text-4xl mb-4">🧠</div>
                    <p className="text-gray-500">Generating insights...</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {insights.map((insight) => (
                      <div
                        key={insight.id}
                        className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div className={`px-2 py-1 rounded-full text-xs font-medium ${
                            insight.category === 'revenue' ? 'bg-green-100 text-green-800' :
                            insight.category === 'sales' ? 'bg-blue-100 text-blue-800' :
                            insight.category === 'products' ? 'bg-purple-100 text-purple-800' :
                            insight.category === 'clients' ? 'bg-orange-100 text-orange-800' :
                            'bg-gray-100 text-gray-800'
                          }`}>
                            {insight.category.charAt(0).toUpperCase() + insight.category.slice(1)}
                          </div>
                          <div className={`px-2 py-1 rounded-full text-xs font-medium ${
                            insight.impact === 'positive' ? 'bg-green-100 text-green-800' :
                            insight.impact === 'neutral' ? 'bg-yellow-100 text-yellow-800' :
                            'bg-red-100 text-red-800'
                          }`}>
                            {insight.impact.charAt(0).toUpperCase() + insight.impact.slice(1)} Impact
                          </div>
                        </div>

                        <h4 className="font-semibold text-gray-900 mb-2">{insight.title}</h4>
                        <p className="text-gray-600 text-sm mb-3">{insight.description}</p>

                        <div className="flex items-center justify-between">
                          <div className="text-xs text-gray-500">
                            Confidence: {Math.round(insight.confidence * 100)}%
                          </div>
                          {insight.recommendation && (
                            <div className="text-xs text-indigo-600 font-medium">
                              💡 Recommendation available
                            </div>
                          )}
                        </div>

                        {insight.recommendation && (
                          <div className="mt-3 p-3 bg-indigo-50 rounded-md">
                            <p className="text-sm text-indigo-800">
                              <strong>Recommendation:</strong> {insight.recommendation}
                            </p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'users' && canManageUsers && (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200">
              <div className="px-6 py-4 border-b border-gray-200">
                <h3 className="text-lg font-medium text-gray-900">Role Management</h3>
                <p className="mt-1 text-sm text-gray-500">
                  Admin can manage everything, sales can manage clients and sales, viewer can only read data.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      {['User', 'Email', 'Role', 'Actions'].map((col) => (
                        <th
                          key={col}
                          className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {users.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-6 py-8 text-center text-sm text-gray-500">
                          No users found.
                        </td>
                      </tr>
                    )}
                    {users.map((user) => (
                      <tr key={user.id}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {user.name || 'Unnamed user'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {user.email}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          <span className="rounded-md bg-gray-100 px-2 py-1 font-semibold text-gray-700">
                            {user.role.toUpperCase()}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          <select
                            value={user.role}
                            disabled={currentUser?.id === user.id}
                            onChange={(e) => handleUpdateUserRole(user.id, e.target.value as User['role'])}
                            className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-100 disabled:text-gray-400"
                          >
                            <option value="admin">Admin</option>
                            <option value="sales">Sales</option>
                            <option value="viewer">Viewer</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
