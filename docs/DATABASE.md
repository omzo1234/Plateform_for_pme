# Database Schema & Migration Guide

## Overview

This SaaS platform uses **Prisma ORM** with **SQLite** database for development and can be easily switched to **PostgreSQL** for production. The schema includes 5 main models with proper relationships.

## Database Models

### 1. User Model
```sql
- id: Integer (Primary Key, Auto-increment)
- email: String (Unique)
- name: String (Optional)
- password: String (Hashed)
- role: String (Default: 'user')
- companyId: Integer (Foreign Key to Company, Optional)
- createdAt: DateTime
- updatedAt: DateTime
```

**Relationships:**
- Belongs to Company (optional)
- Has many Sales

### 2. Company Model
```sql
- id: Integer (Primary Key, Auto-increment)
- name: String
- description: String (Optional)
- address: String (Optional)
- phone: String (Optional)
- email: String (Optional)
- website: String (Optional)
- createdAt: DateTime
- updatedAt: DateTime
```

**Relationships:**
- Has many Users
- Has many Clients
- Has many Products
- Has many Sales

### 3. Client Model
```sql
- id: Integer (Primary Key, Auto-increment)
- name: String
- email: String (Optional)
- phone: String (Optional)
- address: String (Optional)
- companyId: Integer (Foreign Key to Company)
- createdAt: DateTime
- updatedAt: DateTime
```

**Relationships:**
- Belongs to Company
- Has many Sales

### 4. Product Model
```sql
- id: Integer (Primary Key, Auto-increment)
- name: String
- description: String (Optional)
- price: Float
- sku: String (Unique, Optional)
- category: String (Optional)
- stock: Integer (Default: 0)
- companyId: Integer (Foreign Key to Company)
- createdAt: DateTime
- updatedAt: DateTime
```

**Relationships:**
- Belongs to Company
- Has many Sales

### 5. Sale Model
```sql
- id: Integer (Primary Key, Auto-increment)
- quantity: Integer
- unitPrice: Float
- total: Float
- date: DateTime (Default: now())
- notes: String (Optional)
- clientId: Integer (Foreign Key to Client)
- productId: Integer (Foreign Key to Product)
- userId: Integer (Foreign Key to User, Optional)
- companyId: Integer (Foreign Key to Company)
- createdAt: DateTime
- updatedAt: DateTime
```

**Relationships:**
- Belongs to Client
- Belongs to Product
- Belongs to User (optional - who made the sale)
- Belongs to Company

## Database Relationships Diagram

```
Company (1) ──── (many) User
    │
    ├── (many) Client
    │       │
    │       └── (many) Sale
    │               │
    │               └── (1) Product
    │
    └── (many) Product
            │
            └── (many) Sale
```

## Migration Commands

### Initial Setup
```bash
# Generate Prisma client
npm run prisma:generate

# Create and run initial migration
npm run prisma:migrate

# Seed the database with sample data
npm run prisma:seed
```

### Development Workflow
```bash
# After schema changes in prisma/schema.prisma
npx prisma migrate dev --name descriptive_name

# Generate client after migration
npx prisma generate
```

### Database Management
```bash
# View database in browser
npm run prisma:studio

# Reset database (WARNING: deletes all data)
npx prisma migrate reset

# Deploy migrations to production
npx prisma migrate deploy
```

## Switching Database Providers

### For PostgreSQL (Production)
1. Update `prisma/schema.prisma`:
   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```

2. Update `.env`:
   ```
   DATABASE_URL="postgresql://user:password@localhost:5432/saas_platform"
   ```

3. Change price fields back to Decimal:
   ```prisma
   price       Decimal  @db.Decimal(10, 2)
   unitPrice   Decimal  @db.Decimal(10, 2)
   total       Decimal  @db.Decimal(10, 2)
   ```

4. Run migration:
   ```bash
   npx prisma migrate dev --name switch_to_postgres
   ```

### For MySQL
1. Update `prisma/schema.prisma`:
   ```prisma
   datasource db {
     provider = "mysql"
     url      = env("DATABASE_URL")
   }
   ```

2. Update `.env`:
   ```
   DATABASE_URL="mysql://user:password@localhost:3306/saas_platform"
   ```

## Seed Data

The seed script creates:
- **2 Companies**: TechCorp Solutions, Global Enterprises
- **3 Users**: 1 admin + 2 sales users across companies
- **3 Clients**: Various companies as clients
- **4 Products**: Software licenses, cloud storage, consulting, enterprise solutions
- **4 Sales**: Sample transactions with relationships

### Sample Data Structure
```
TechCorp Solutions (Company)
├── Users: John Doe (admin), Jane Smith (sales)
├── Clients: Acme Corporation, StartupXYZ
├── Products: Premium Software, Cloud Storage, Consulting
└── Sales: Various transactions

Global Enterprises (Company)
├── Users: Bob Wilson (admin)
├── Clients: Enterprise Inc
├── Products: Enterprise Solution
└── Sales: Enterprise sale
```

## API Endpoints

### Companies
- `GET /companies` - List all companies
- `GET /companies/:id` - Get company details
- `POST /companies` - Create company
- `PUT /companies/:id` - Update company
- `DELETE /companies/:id` - Delete company

### Clients
- `GET /clients` - List all clients (filter by ?companyId=)
- `GET /clients/:id` - Get client details
- `POST /clients` - Create client
- `PUT /clients/:id` - Update client
- `DELETE /clients/:id` - Delete client

### Products
- `GET /products` - List all products (filter by ?companyId=)
- `GET /products/:id` - Get product details
- `POST /products` - Create product
- `PUT /products/:id` - Update product
- `DELETE /products/:id` - Delete product

### Sales
- `GET /sales` - List all sales (filter by ?companyId= or ?clientId= or ?userId=)
- `GET /sales/stats` - Get sales statistics
- `GET /sales/:id` - Get sale details
- `POST /sales` - Create sale
- `PUT /sales/:id` - Update sale
- `DELETE /sales/:id` - Delete sale

## Environment Variables

### Development (.env)
```env
DATABASE_URL="file:./dev.db"
JWT_SECRET="your_secret_key"
PORT=5000
NODE_ENV=development
```

### Production (.env)
```env
DATABASE_URL="postgresql://user:password@host:5432/dbname"
JWT_SECRET="your_production_secret_key"
PORT=5000
NODE_ENV=production
```

## Database Backup & Recovery

### SQLite Backup
```bash
# Copy the database file
cp dev.db dev.db.backup

# Or use sqlite3 command
sqlite3 dev.db ".backup backup.db"
```

### PostgreSQL Backup
```bash
# Create backup
pg_dump saas_platform > backup.sql

# Restore backup
psql saas_platform < backup.sql
```

## Performance Considerations

1. **Indexes**: Prisma automatically creates indexes for foreign keys and unique fields
2. **Query Optimization**: Use `select` and `include` to fetch only needed data
3. **Pagination**: Implement cursor-based pagination for large datasets
4. **Caching**: Consider Redis for frequently accessed data
5. **Connection Pooling**: Configure connection limits for production databases

## Troubleshooting

### Migration Issues
```bash
# Reset and clean migrations
npx prisma migrate reset --force

# Reapply all migrations
npx prisma migrate deploy
```

### Connection Issues
```bash
# Test database connection
npx prisma db push --preview-feature

# Check database URL
echo $DATABASE_URL
```

### Schema Validation Errors
```bash
# Validate schema
npx prisma validate

# Format schema
npx prisma format
```

## Next Steps

1. **Add More Models**: Extend schema as needed (invoices, payments, etc.)
2. **Add Constraints**: Add database-level constraints and validations
3. **Implement Soft Deletes**: Add `deletedAt` fields for soft deletion
4. **Add Audit Logs**: Track changes to important records
5. **Database Views**: Create computed views for complex queries
6. **Database Triggers**: Implement business logic at database level

---

**Database setup complete!** 🎉

Run `npm run prisma:studio` to explore your data visually.