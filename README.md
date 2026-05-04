# SaaS Platform - Full Stack

A modern full-stack SaaS application built with Next.js, Express.js, SQLite/PostgreSQL, and Prisma ORM.

## Tech Stack

- **Frontend:** Next.js 14, React 18, TypeScript, TailwindCSS, Axios
- **Backend:** Express.js, TypeScript, Prisma ORM
- **Database:** SQLite (dev) / PostgreSQL (prod)

## Database Schema

The application includes 5 main models with full relationships:

- **User** - Platform users (belongs to Company)
- **Company** - Organizations using the platform
- **Client** - Customers of companies
- **Product** - Items/services sold by companies
- **Sale** - Transactions between clients and products

See [DATABASE.md](docs/DATABASE.md) for complete schema documentation.

## Project Structure

```
saas-platform/
├── frontend/          # Next.js application
├── backend/           # Express.js API with Prisma
│   ├── prisma/
│   │   ├── schema.prisma    # Database schema
│   │   └── seed.ts          # Sample data
│   └── src/
│       ├── controllers/     # Business logic (CRUD + analytics)
│       ├── routes/          # API endpoints (companies, users, clients, products, sales, analytics)
│       └── models/          # (Prisma generated)
├── shared/            # Shared types & utilities
└── docs/              # Documentation
```

## Prerequisites

- Node.js 18+ and npm
- Git
- PostgreSQL 14+ (optional - SQLite used for development)

## Installation & Setup

### 1. Install Dependencies

```bash
# Install all dependencies (frontend, backend, shared)
npm install
```

### 2. Database Setup

The project uses **SQLite** for development (no server required) and can be switched to **PostgreSQL** for production.

#### Development (SQLite)
```bash
cd backend

# Create .env file
cp .env.example .env

# The .env.example already has SQLite configured:
# DATABASE_URL="file:./dev.db"
```

#### Production (PostgreSQL)
Update `backend/.env`:
```env
DATABASE_URL="postgresql://user:password@localhost:5432/saas_platform"
```

### 3. Database Migration & Seeding

```bash
cd backend

# Generate Prisma client
npm run prisma:generate

# Create and run database migration
npm run prisma:migrate

# Seed with sample data
npm run prisma:seed
```

### 4. Start Development Servers

```bash
# Start both frontend and backend
npm run dev

# Or start individually:
npm run dev:frontend  # Terminal 1
npm run dev:backend   # Terminal 2
```

### 5. Access the Application

- **Frontend:** http://localhost:3000
- **Backend API:** http://localhost:5000
- **Database Studio:** `npm run prisma:studio` (opens browser)

## Environment Variables

### Backend (.env)

```env
# Development (SQLite - no server required)
DATABASE_URL="file:./dev.db"

# Production (PostgreSQL)
# DATABASE_URL="postgresql://user:password@localhost:5432/saas_platform"

PORT=5000
NODE_ENV=development
```

### Frontend (.env.local)

```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

## API Endpoints

The backend provides RESTful API endpoints for all database models:

### Companies
- `GET /api/companies` - Get all companies
- `POST /api/companies` - Create company
- `GET /api/companies/:id` - Get company by ID
- `PUT /api/companies/:id` - Update company
- `DELETE /api/companies/:id` - Delete company

### Users
- `GET /api/users` - Get all users
- `POST /api/users` - Create user
- `GET /api/users/:id` - Get user by ID
- `PUT /api/users/:id` - Update user
- `DELETE /api/users/:id` - Delete user

### Clients
- `GET /api/clients` - Get all clients
- `POST /api/clients` - Create client
- `GET /api/clients/:id` - Get client by ID
- `PUT /api/clients/:id` - Update client
- `DELETE /api/clients/:id` - Delete client

### Products
- `GET /api/products` - Get all products
- `POST /api/products` - Create product
- `GET /api/products/:id` - Get product by ID
- `PUT /api/products/:id` - Update product
- `DELETE /api/products/:id` - Delete product

### Sales
- `GET /api/sales` - Get all sales
- `POST /api/sales` - Create sale
- `GET /api/sales/:id` - Get sale by ID
- `PUT /api/sales/:id` - Update sale
- `DELETE /api/sales/:id` - Delete sale

### Analytics
- `GET /api/analytics/revenue` - Get revenue analytics (by period: day/month/year)
- `GET /api/analytics/growth` - Get growth rate analytics
- `GET /api/analytics/top-products` - Get top performing products
- `GET /api/analytics/dashboard` - Get comprehensive analytics dashboard

### Health Check
- `GET /api/health` - API health status

## Development Commands

**Frontend:**
```bash
npm run dev      # Start dev server
npm run build    # Production build
npm run start    # Start production server
```

**Backend:**
```bash
npm run dev              # Start dev server
npm run build            # Compile TypeScript
npm run start            # Start compiled server
npm run prisma:generate  # Generate Prisma client
npm run prisma:migrate   # Run database migrations
npm run prisma:seed      # Seed database with sample data
npm run prisma:studio    # Open Prisma Studio
```

## Next Steps

1. Update `.env` with your database credentials (SQLite for dev, PostgreSQL for prod)
2. Run migrations: `npm run prisma:migrate`
3. Seed the database: `npm run prisma:seed`
4. Start both servers and begin development
5. Use Prisma Studio to explore your data: `npm run prisma:studio`

## License

MIT
