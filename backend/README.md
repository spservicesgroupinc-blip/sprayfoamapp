# RFE Backend

Modern TypeScript-based backend for the RFE Spray Foam multi-tenant SaaS application.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Create `.env.local` from `.env.example`:
```bash
cp .env.example .env.local
```

3. Update `.env.local` with your Supabase credentials

4. Start development server:
```bash
npm run dev
```

## Development

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build TypeScript to JavaScript
- `npm run start` - Start production server
- `npm run test` - Run tests
- `npm run lint` - Run ESLint
- `npm run format` - Format code with Prettier

## API Endpoints

### Authentication
- `POST /api/auth/signup` - Create new company account
- `POST /api/auth/login` - Login with email and password
- `GET /api/auth/health` - Health check

### Customers
- `GET /api/customers` - List all customers
- `POST /api/customers` - Create new customer
- `PUT /api/customers/:id` - Update customer
- `DELETE /api/customers/:id` - Delete customer

### Estimates
- `GET /api/estimates` - List all estimates
- `POST /api/estimates` - Create new estimate
- `PUT /api/estimates/:id` - Update estimate
- `POST /api/estimates/:id/mark-paid` - Mark estimate as paid

## Architecture

- **Edge Functions (Supabase)**: Handle actual database operations and RLS
- **Node.js Wrapper**: Provides better DX, request logging, and validation
- **Middleware**: Authentication, error handling, CORS
- **Logger**: Structured logging with Winston

## Database

All data is stored in Supabase PostgreSQL with:
- Row-Level Security (RLS) for multi-tenant isolation
- Automatic audit logging
- Encrypted sensitive fields

## Security

- JWT token-based authentication
- Company-level data isolation via RLS
- Input validation on all endpoints
- Encrypted passwords using bcryptjs
- CORS configuration
- Structured error logging

## Deployment

Deploy to Vercel, Railway, or similar Node.js hosting:

```bash
# Build
npm run build

# Start
npm run start
```

## Environment Variables

`SUPABASE_URL` - Your Supabase project URL
`SUPABASE_ANON_KEY` - Supabase anonymous key
`SUPABASE_SERVICE_ROLE_KEY` - Supabase service role key (never expose)
`SUPABASE_API_BASE` - Base URL for Edge Functions
`FRONTEND_URL` - Frontend URL for CORS
`LOG_LEVEL` - Winston log level (debug, info, warn, error)
`NODE_ENV` - development, staging, or production
