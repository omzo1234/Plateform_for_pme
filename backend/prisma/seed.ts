import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

  // Create companies
  const company1 = await prisma.company.create({
    data: {
      name: 'TechCorp Solutions',
      description: 'Leading technology solutions provider',
      address: '123 Tech Street, Silicon Valley, CA 94043',
      phone: '+1-555-0123',
      email: 'contact@techcorp.com',
      website: 'https://techcorp.com'
    }
  });

  const company2 = await prisma.company.create({
    data: {
      name: 'Global Enterprises',
      description: 'International business solutions',
      address: '456 Business Ave, New York, NY 10001',
      phone: '+1-555-0456',
      email: 'info@globalent.com',
      website: 'https://globalent.com'
    }
  });

  console.log('✅ Companies created');

  // Create users
  const hashedPassword1 = await bcrypt.hash('password123', 10);
  const hashedPassword2 = await bcrypt.hash('password123', 10);
  const hashedPassword3 = await bcrypt.hash('password123', 10);

  const user1 = await prisma.user.create({
    data: {
      email: 'john.doe@techcorp.com',
      name: 'John Doe',
      password: hashedPassword1,
      role: 'admin',
      companyId: company1.id
    }
  });

  const user2 = await prisma.user.create({
    data: {
      email: 'jane.smith@techcorp.com',
      name: 'Jane Smith',
      password: hashedPassword2,
      role: 'sales',
      companyId: company1.id
    }
  });

  const user3 = await prisma.user.create({
    data: {
      email: 'bob.wilson@globalent.com',
      name: 'Bob Wilson',
      password: hashedPassword3,
      role: 'admin',
      companyId: company2.id
    }
  });

  console.log('✅ Users created');

  // Create clients
  const client1 = await prisma.client.create({
    data: {
      name: 'Acme Corporation',
      email: 'procurement@acme.com',
      phone: '+1-555-0789',
      address: '789 Industrial Blvd, Chicago, IL 60601',
      companyId: company1.id
    }
  });

  const client2 = await prisma.client.create({
    data: {
      name: 'StartupXYZ',
      email: 'hello@startupxyz.com',
      phone: '+1-555-0321',
      address: '321 Innovation Dr, Austin, TX 78701',
      companyId: company1.id
    }
  });

  const client3 = await prisma.client.create({
    data: {
      name: 'Enterprise Inc',
      email: 'purchasing@enterprise.com',
      phone: '+1-555-0654',
      address: '654 Corporate Pkwy, Seattle, WA 98101',
      companyId: company2.id
    }
  });

  console.log('✅ Clients created');

  // Create products
  const product1 = await prisma.product.create({
    data: {
      name: 'Premium Software License',
      description: 'Annual license for our premium software suite',
      price: 999.99,
      sku: 'SW-PREM-001',
      category: 'Software',
      stock: 100,
      companyId: company1.id
    }
  });

  const product2 = await prisma.product.create({
    data: {
      name: 'Cloud Storage Basic',
      description: '100GB cloud storage solution',
      price: 49.99,
      sku: 'CS-BASIC-001',
      category: 'Cloud Services',
      stock: 500,
      companyId: company1.id
    }
  });

  const product3 = await prisma.product.create({
    data: {
      name: 'Consulting Services',
      description: 'Professional consulting services per hour',
      price: 150.00,
      sku: 'CONSULT-001',
      category: 'Services',
      stock: 1000,
      companyId: company1.id
    }
  });

  const product4 = await prisma.product.create({
    data: {
      name: 'Enterprise Solution',
      description: 'Complete enterprise software package',
      price: 4999.99,
      sku: 'ENT-SOL-001',
      category: 'Software',
      stock: 25,
      companyId: company2.id
    }
  });

  console.log('✅ Products created');

  // Create sales
  const sale1 = await prisma.sale.create({
    data: {
      quantity: 1,
      unitPrice: 999.99,
      total: 999.99,
      date: new Date('2024-01-15'),
      notes: 'First sale to Acme Corporation',
      clientId: client1.id,
      productId: product1.id,
      userId: user2.id,
      companyId: company1.id
    }
  });

  const sale2 = await prisma.sale.create({
    data: {
      quantity: 5,
      unitPrice: 49.99,
      total: 249.95,
      date: new Date('2024-01-20'),
      notes: 'Bulk purchase for StartupXYZ team',
      clientId: client2.id,
      productId: product2.id,
      userId: user2.id,
      companyId: company1.id
    }
  });

  const sale3 = await prisma.sale.create({
    data: {
      quantity: 20,
      unitPrice: 150.00,
      total: 3000.00,
      date: new Date('2024-02-01'),
      notes: 'Consulting project for Acme',
      clientId: client1.id,
      productId: product3.id,
      userId: user2.id,
      companyId: company1.id
    }
  });

  const sale4 = await prisma.sale.create({
    data: {
      quantity: 1,
      unitPrice: 4999.99,
      total: 4999.99,
      date: new Date('2024-02-10'),
      notes: 'Enterprise solution for Enterprise Inc',
      clientId: client3.id,
      productId: product4.id,
      userId: user3.id,
      companyId: company2.id
    }
  });

  console.log('✅ Sales created');

  console.log('🎉 Database seeding completed successfully!');
  console.log('\n📊 Summary:');
  console.log(`   Companies: 2`);
  console.log(`   Users: 3`);
  console.log(`   Clients: 3`);
  console.log(`   Products: 4`);
  console.log(`   Sales: 4`);
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });