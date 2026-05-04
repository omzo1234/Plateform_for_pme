import { Request, Response } from 'express';
import { prisma } from '../prisma';
import { config } from '../config';

type SalesMetric = {
  name: string;
  count: number;
  quantity: number;
  revenue: number;
};

type AIAnswer = {
  answer: string;
  details?: {
    label: string;
    value: string;
  }[];
  suggestions?: string[];
};

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);

const normalizeQuestion = (question: string) =>
  question
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const sortByRevenue = (items: SalesMetric[]) => [...items].sort((a, b) => b.revenue - a.revenue);
const sortByQuantity = (items: SalesMetric[]) => [...items].sort((a, b) => b.quantity - a.quantity);
const sortByCount = (items: SalesMetric[]) => [...items].sort((a, b) => b.count - a.count);

const getSalesSummary = async () => {
  const [sales, products, clients] = await Promise.all([
    prisma.sale.findMany({
      include: {
        client: true,
        product: true,
        company: true,
      },
      orderBy: {
        date: 'desc',
      },
    }),
    prisma.product.findMany({
      include: {
        company: true,
        _count: {
          select: {
            sales: true,
          },
        },
      },
    }),
    prisma.client.findMany(),
  ]);

  const productMetrics = sales.reduce<Record<string, SalesMetric>>((acc, sale) => {
    const name = sale.product.name;
    if (!acc[name]) {
      acc[name] = { name, count: 0, quantity: 0, revenue: 0 };
    }
    acc[name].count += 1;
    acc[name].quantity += sale.quantity;
    acc[name].revenue += sale.total;
    return acc;
  }, {});

  const clientMetrics = sales.reduce<Record<string, SalesMetric>>((acc, sale) => {
    const name = sale.client.name;
    if (!acc[name]) {
      acc[name] = { name, count: 0, quantity: 0, revenue: 0 };
    }
    acc[name].count += 1;
    acc[name].quantity += sale.quantity;
    acc[name].revenue += sale.total;
    return acc;
  }, {});

  const categoryMetrics = sales.reduce<Record<string, SalesMetric>>((acc, sale) => {
    const name = sale.product.category || 'Uncategorized';
    if (!acc[name]) {
      acc[name] = { name, count: 0, quantity: 0, revenue: 0 };
    }
    acc[name].count += 1;
    acc[name].quantity += sale.quantity;
    acc[name].revenue += sale.total;
    return acc;
  }, {});

  const revenue = sales.reduce((sum, sale) => sum + sale.total, 0);
  const units = sales.reduce((sum, sale) => sum + sale.quantity, 0);

  return {
    sales,
    products,
    clients,
    productMetrics: Object.values(productMetrics),
    clientMetrics: Object.values(clientMetrics),
    categoryMetrics: Object.values(categoryMetrics),
    revenue,
    units,
  };
};

const buildRankingAnswer = (title: string, items: SalesMetric[], sortBy: 'revenue' | 'quantity' | 'count') => {
  const sorted =
    sortBy === 'quantity' ? sortByQuantity(items) : sortBy === 'count' ? sortByCount(items) : sortByRevenue(items);

  if (sorted.length === 0) {
    return {
      answer: 'Je n’ai pas encore assez de ventes pour répondre à cette question.',
      suggestions: ['Ajoute des ventes puis demande-moi quel produit performe le mieux.'],
    };
  }

  const leader = sorted[0];
  const details = sorted.slice(0, 5).map((item, index) => ({
    label: `${index + 1}. ${item.name}`,
    value:
      sortBy === 'revenue'
        ? `${formatCurrency(item.revenue)} - ${item.quantity} unités`
        : `${item.quantity} unités - ${formatCurrency(item.revenue)}`,
  }));

  return {
    answer:
      sortBy === 'revenue'
        ? `${title}: ${leader.name}, avec ${formatCurrency(leader.revenue)} de chiffre d'affaires et ${leader.quantity} unités vendues.`
        : `${title}: ${leader.name}, avec ${leader.quantity} unités vendues et ${formatCurrency(leader.revenue)} de chiffre d'affaires.`,
    details,
    suggestions: [
      'Quel client rapporte le plus ?',
      'Quelle catégorie génère le plus de revenu ?',
      'Quel est le panier moyen ?',
    ],
  };
};

const extractOpenAIText = (response: unknown) => {
  if (
    typeof response === 'object' &&
    response !== null &&
    'output_text' in response &&
    typeof response.output_text === 'string'
  ) {
    return response.output_text;
  }

  if (
    typeof response === 'object' &&
    response !== null &&
    'output' in response &&
    Array.isArray(response.output)
  ) {
    return response.output
      .flatMap((item) => {
        if (
          typeof item === 'object' &&
          item !== null &&
          'content' in item &&
          Array.isArray(item.content)
        ) {
          return item.content.map((contentItem: unknown) => {
            if (
              typeof contentItem === 'object' &&
              contentItem !== null &&
              'text' in contentItem &&
              typeof contentItem.text === 'string'
            ) {
              return contentItem.text;
            }

            return '';
          });
        }

        return [];
      })
      .filter(Boolean)
      .join('\n');
  }

  return '';
};

const parseAIAnswer = (text: string): AIAnswer => {
  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed.answer === 'string') {
      return {
        answer: parsed.answer,
        details: Array.isArray(parsed.details) ? parsed.details : undefined,
        suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : undefined,
      };
    }
  } catch {
    // Fall back to plain text when the model does not return JSON.
  }

  return { answer: text };
};

const buildPlatformContext = (summary: Awaited<ReturnType<typeof getSalesSummary>>) => {
  const productLeaders = sortByRevenue(summary.productMetrics).slice(0, 5);
  const clientLeaders = sortByRevenue(summary.clientMetrics).slice(0, 5);
  const categoryLeaders = sortByRevenue(summary.categoryMetrics).slice(0, 5);
  const lowStockProducts = [...summary.products].sort((a, b) => a.stock - b.stock).slice(0, 8);
  const soldProductNames = new Set(summary.productMetrics.map((product) => product.name));
  const weakProducts = summary.products
    .filter((product) => !soldProductNames.has(product.name))
    .slice(0, 8)
    .map((product) => ({
      name: product.name,
      reason: 'No recorded sales',
      stock: product.stock,
      price: product.price,
    }));
  const oldestSale = summary.sales[summary.sales.length - 1];
  const newestSale = summary.sales[0];
  const activeDays =
    oldestSale && newestSale
      ? Math.max(1, Math.ceil((newestSale.date.getTime() - oldestSale.date.getTime()) / (1000 * 60 * 60 * 24)) + 1)
      : 1;
  const dailyRevenue = summary.revenue / activeDays;
  const revenueForecast = {
    next7Days: Math.round(dailyRevenue * 7 * 100) / 100,
    next30Days: Math.round(dailyRevenue * 30 * 100) / 100,
    basis: `${activeDays} days of recorded sales`,
  };
  const recentSales = summary.sales.slice(0, 8).map((sale) => ({
    date: sale.date.toISOString().slice(0, 10),
    product: sale.product.name,
    client: sale.client.name,
    company: sale.company.name,
    quantity: sale.quantity,
    total: sale.total,
  }));

  return {
    app: {
      name: 'SaaS Dashboard',
      features: [
        'Dashboard overview with revenue, sales, clients and products KPIs',
        'Client management with create, update and delete',
        'Product catalog with create, update, delete, category and stock tracking',
        'Sales analytics with revenue by product, monthly revenue and recent sales',
        'AI insights and business question answering',
      ],
    },
    metrics: {
      revenue: summary.revenue,
      salesCount: summary.sales.length,
      unitsSold: summary.units,
      productsCount: summary.products.length,
      clientsCount: summary.clients.length,
      averageOrderValue: summary.sales.length > 0 ? summary.revenue / summary.sales.length : 0,
    },
    productLeaders,
    clientLeaders,
    categoryLeaders,
    weakProducts,
    revenueForecast,
    lowStockProducts: lowStockProducts.map((product) => ({
      name: product.name,
      category: product.category,
      stock: product.stock,
      price: product.price,
      company: product.company.name,
    })),
    recentSales,
  };
};

const askOpenAI = async (
  question: string,
  summary: Awaited<ReturnType<typeof getSalesSummary>>,
  history?: { role: 'user' | 'assistant'; content: string }[]
) => {
  if (!config.openaiApiKey) {
    return null;
  }

  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.openaiApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: config.openaiModel,
      instructions:
        'Tu es l’assistant IA intégré à une plateforme SaaS de gestion commerciale. ' +
        'Réponds librement en français, de manière utile et concrète. ' +
        'Base tes réponses uniquement sur le contexte fourni. Si une donnée manque, dis-le clairement. ' +
        'Tu peux répondre aux questions sur les fonctionnalités de la plateforme, les ventes, produits, clients, stock, catégories et recommandations business. ' +
        'Quand la question porte sur les produits faibles, utilise weakProducts et explique quoi faire. ' +
        'Quand la question porte sur les prévisions, utilise revenueForecast et précise que c’est une estimation simple. ' +
        'Pour les questions "comment faire", réponds avec des étapes courtes adaptées à cette interface. ' +
        'Retourne toujours un JSON valide avec les clés: answer (string), details (array optionnel de {label,value}), suggestions (array optionnel de strings).',
      input: [
        {
          role: 'user',
          content: [
            {
              type: 'input_text',
              text: JSON.stringify({
                question,
                conversationHistory: Array.isArray(history) ? history.slice(-8) : [],
                platformContext: buildPlatformContext(summary),
              }),
            },
          ],
        },
      ],
      text: {
        format: {
          type: 'json_schema',
          name: 'platform_ai_answer',
          schema: {
            type: 'object',
            additionalProperties: false,
            properties: {
              answer: { type: 'string' },
              details: {
                type: 'array',
                items: {
                  type: 'object',
                  additionalProperties: false,
                  properties: {
                    label: { type: 'string' },
                    value: { type: 'string' },
                  },
                  required: ['label', 'value'],
                },
              },
              suggestions: {
                type: 'array',
                items: { type: 'string' },
              },
            },
            required: ['answer'],
          },
        },
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenAI request failed: ${response.status} ${errorText}`);
  }

  const data = await response.json();
  const text = extractOpenAIText(data);

  return parseAIAnswer(text);
};

// Mock AI insights generator
const generateAIInsights = async () => {
  try {
    // Get comprehensive sales data
    const sales = await prisma.sale.findMany({
      include: {
        client: true,
        product: true,
        company: true,
        user: true,
      },
      orderBy: {
        date: 'desc'
      }
    });

    // Get analytics data
    const totalRevenue = await prisma.sale.aggregate({
      _sum: { total: true }
    });

    const salesCount = await prisma.sale.count();

    // Calculate insights
    const insights = [];

    // Revenue insight
    const revenue = totalRevenue._sum.total || 0;
    if (revenue > 5000) {
      insights.push({
        type: 'revenue',
        title: 'Strong Revenue Performance',
        description: `Your total revenue of $${revenue.toLocaleString()} shows excellent business growth.`,
        impact: 'positive',
        confidence: 95
      });
    } else if (revenue > 1000) {
      insights.push({
        type: 'revenue',
        title: 'Steady Revenue Growth',
        description: `Revenue of $${revenue.toLocaleString()} indicates consistent business performance.`,
        impact: 'neutral',
        confidence: 85
      });
    }

    // Sales volume insight
    if (salesCount > 3) {
      insights.push({
        type: 'sales_volume',
        title: 'High Sales Activity',
        description: `You've completed ${salesCount} sales transactions, showing strong market engagement.`,
        impact: 'positive',
        confidence: 90
      });
    }

    // Product performance analysis
    const productSales = sales.reduce((acc, sale) => {
      const productName = sale.product.name;
      if (!acc[productName]) {
        acc[productName] = { count: 0, revenue: 0 };
      }
      acc[productName].count += 1;
      acc[productName].revenue += sale.total;
      return acc;
    }, {} as Record<string, { count: number; revenue: number }>);

    const topProduct = Object.entries(productSales)
      .sort(([, a], [, b]) => b.revenue - a.revenue)[0];

    if (topProduct) {
      insights.push({
        type: 'product_performance',
        title: 'Top Performing Product',
        description: `"${topProduct[0]}" is your best-selling product with $${topProduct[1].revenue.toLocaleString()} in revenue.`,
        impact: 'positive',
        confidence: 88
      });
    }

    // Client analysis
    const clientSales = sales.reduce((acc, sale) => {
      const clientName = sale.client.name;
      if (!acc[clientName]) {
        acc[clientName] = { count: 0, revenue: 0 };
      }
      acc[clientName].count += 1;
      acc[clientName].revenue += sale.total;
      return acc;
    }, {} as Record<string, { count: number; revenue: number }>);

    const topClient = Object.entries(clientSales)
      .sort(([, a], [, b]) => b.revenue - a.revenue)[0];

    if (topClient) {
      insights.push({
        type: 'client_loyalty',
        title: 'Valuable Client Relationship',
        description: `"${topClient[0]}" is your most valuable client with $${topClient[1].revenue.toLocaleString()} in total purchases.`,
        impact: 'positive',
        confidence: 92
      });
    }

    // Recent activity insight
    const recentSales = sales.filter(sale => {
      const saleDate = new Date(sale.date);
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      return saleDate > weekAgo;
    });

    if (recentSales.length > 0) {
      insights.push({
        type: 'recent_activity',
        title: 'Recent Sales Momentum',
        description: `You've had ${recentSales.length} sales in the last week, indicating strong recent performance.`,
        impact: 'positive',
        confidence: 80
      });
    }

    // Average order value
    const avgOrderValue = salesCount > 0 ? revenue / salesCount : 0;
    if (avgOrderValue > 1000) {
      insights.push({
        type: 'order_value',
        title: 'High-Value Transactions',
        description: `Your average order value of $${avgOrderValue.toFixed(2)} suggests premium product positioning.`,
        impact: 'positive',
        confidence: 87
      });
    }

    // Growth opportunity
    if (salesCount < 5) {
      insights.push({
        type: 'growth_opportunity',
        title: 'Expansion Opportunity',
        description: 'Consider expanding your sales efforts to increase transaction volume and market reach.',
        impact: 'neutral',
        confidence: 75
      });
    }

    // Ensure we have at least some insights
    if (insights.length === 0) {
      insights.push({
        type: 'general',
        title: 'Business Analysis Available',
        description: 'Start making sales to unlock detailed AI-powered business insights and recommendations.',
        impact: 'neutral',
        confidence: 100
      });
    }

    const insightsWithIds = insights.map((insight, index) => ({
      id: `${insight.type}-${index}`,
      category: insight.type,
      ...insight,
    }));

    return {
      insights: insightsWithIds.slice(0, 6), // Limit to 6 insights
      generatedAt: new Date().toISOString(),
      dataPoints: salesCount,
      totalRevenue: revenue
    };

  } catch (error) {
    console.error('Error generating AI insights:', error);
    return {
      insights: [{
        type: 'error',
        title: 'Analysis Unavailable',
        description: 'Unable to generate insights at this time. Please try again later.',
        impact: 'neutral',
        confidence: 0
      }],
      generatedAt: new Date().toISOString(),
      dataPoints: 0,
      totalRevenue: 0
    };
  }
};

// Get AI insights
export const getAIInsights = async (req: Request, res: Response) => {
  try {
    const insights = await generateAIInsights();
    res.json(insights);
  } catch (error) {
    console.error('Error fetching AI insights:', error);
    res.status(500).json({ error: 'Failed to generate AI insights' });
  }
};

export const askAIInsights = async (req: Request, res: Response) => {
  try {
    const { question, history } = req.body;

    if (!question || typeof question !== 'string' || !question.trim()) {
      return res.status(400).json({ error: 'Question is required' });
    }

    const normalizedQuestion = normalizeQuestion(question);
    const summary = await getSalesSummary();
    const { sales, products, clients, productMetrics, clientMetrics, categoryMetrics, revenue, units } = summary;
    const averageOrderValue = sales.length > 0 ? revenue / sales.length : 0;

    try {
      const openAIAnswer = await askOpenAI(question, summary, history);
      if (openAIAnswer) {
        return res.json(openAIAnswer);
      }
    } catch (openAIError) {
      console.error('OpenAI answer unavailable, using local fallback:', openAIError);
    }

    if (sales.length === 0) {
      return res.json({
        answer:
          'Je peux analyser tes produits, clients et ventes, mais il n’y a pas encore de vente enregistrée dans la base.',
        details: [
          { label: 'Produits', value: products.length.toString() },
          { label: 'Clients', value: clients.length.toString() },
        ],
        suggestions: ['Ajoute une vente', 'Quel produit ai-je en stock ?', 'Combien de clients ai-je ?'],
      });
    }

    const asksProduct = normalizedQuestion.includes('produit') || normalizedQuestion.includes('product');
    const asksClient = normalizedQuestion.includes('client');
    const asksCategory = normalizedQuestion.includes('categorie') || normalizedQuestion.includes('category');
    const asksRevenue =
      normalizedQuestion.includes('revenu') ||
      normalizedQuestion.includes('chiffre') ||
      normalizedQuestion.includes('ca') ||
      normalizedQuestion.includes('revenue');
    const asksQuantity =
      normalizedQuestion.includes('vendu') ||
      normalizedQuestion.includes('vente') ||
      normalizedQuestion.includes('quantite') ||
      normalizedQuestion.includes('unit');
    const asksAverage =
      normalizedQuestion.includes('moyen') ||
      normalizedQuestion.includes('average') ||
      normalizedQuestion.includes('panier');
    const asksTotal =
      normalizedQuestion.includes('total') ||
      normalizedQuestion.includes('combien') ||
      normalizedQuestion.includes('nombre');
    const asksStock = normalizedQuestion.includes('stock') || normalizedQuestion.includes('inventaire');
    const asksRecent = normalizedQuestion.includes('recent') || normalizedQuestion.includes('derniere');

    if (asksProduct && asksQuantity) {
      return res.json(buildRankingAnswer('Le produit le plus vendu', productMetrics, 'quantity'));
    }

    if (asksProduct && asksRevenue) {
      return res.json(buildRankingAnswer('Le produit qui génère le plus de revenu', productMetrics, 'revenue'));
    }

    if (asksClient) {
      return res.json(buildRankingAnswer('Le client le plus important', clientMetrics, 'revenue'));
    }

    if (asksCategory) {
      return res.json(buildRankingAnswer('La catégorie la plus performante', categoryMetrics, 'revenue'));
    }

    if (asksAverage) {
      return res.json({
        answer: `Le panier moyen est de ${formatCurrency(averageOrderValue)} par transaction.`,
        details: [
          { label: 'Chiffre d’affaires total', value: formatCurrency(revenue) },
          { label: 'Transactions', value: sales.length.toString() },
        ],
        suggestions: ['Quel produit rapporte le plus ?', 'Quel client rapporte le plus ?'],
      });
    }

    if (asksStock) {
      const lowStockProducts = [...products].sort((a, b) => a.stock - b.stock).slice(0, 5);
      return res.json({
        answer: `Tu as ${products.length} produits au catalogue. Les produits ci-dessous ont le stock le plus faible.`,
        details: lowStockProducts.map((product) => ({
          label: product.name,
          value: `${product.stock} unités en stock`,
        })),
        suggestions: ['Quel produit est le plus vendu ?', 'Quelle catégorie marche le mieux ?'],
      });
    }

    if (asksRecent) {
      const recentSales = sales.slice(0, 5);
      return res.json({
        answer: `Voici les ${recentSales.length} ventes les plus récentes.`,
        details: recentSales.map((sale) => ({
          label: `${sale.product.name} - ${sale.client.name}`,
          value: `${formatCurrency(sale.total)} le ${sale.date.toISOString().slice(0, 10)}`,
        })),
        suggestions: ['Quel produit est le plus vendu ?', 'Quel est le panier moyen ?'],
      });
    }

    if (asksRevenue || asksTotal) {
      return res.json({
        answer: `Ton activité totalise ${formatCurrency(revenue)} de chiffre d’affaires, ${sales.length} transactions et ${units} unités vendues.`,
        details: [
          { label: 'Produits', value: products.length.toString() },
          { label: 'Clients', value: clients.length.toString() },
          { label: 'Panier moyen', value: formatCurrency(averageOrderValue) },
        ],
        suggestions: ['Quel produit rapporte le plus ?', 'Quel client rapporte le plus ?'],
      });
    }

    const topProduct = sortByRevenue(productMetrics)[0];
    const topClient = sortByRevenue(clientMetrics)[0];

    res.json({
      answer:
        `Je peux répondre aux questions sur tes ventes, produits, clients, catégories, stock et chiffre d'affaires. ` +
        `Pour l’instant, ton meilleur produit par revenu est ${topProduct.name} (${formatCurrency(topProduct.revenue)}) et ton meilleur client est ${topClient.name} (${formatCurrency(topClient.revenue)}).`,
      details: [
        { label: 'Chiffre d’affaires', value: formatCurrency(revenue) },
        { label: 'Transactions', value: sales.length.toString() },
        { label: 'Unités vendues', value: units.toString() },
      ],
      suggestions: [
        'Quel produit est le plus vendu ?',
        'Quel client rapporte le plus ?',
        'Quel est le panier moyen ?',
        'Quels produits ont le moins de stock ?',
      ],
    });
  } catch (error) {
    console.error('Error answering AI question:', error);
    res.status(500).json({ error: 'Failed to answer question' });
  }
};
