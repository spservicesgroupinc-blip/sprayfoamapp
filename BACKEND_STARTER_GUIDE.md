# Backend Implementation Starter Guide
**Multi-Tenant SaaS - Node.js + Express + Neon**

---

## Project Setup

### 1. Initialize Node.js Project

```bash
mkdir rfe-backend
cd rfe-backend
npm init -y
```

### 2. Install Dependencies

```bash
npm install express typescript @types/express @types/node dotenv pg jsonwebtoken bcryptjs cors helmet zod winston
npm install -D @types/pg @types/jsonwebtoken @types/bcryptjs ts-node ts-loader webpack webpack-cli
```

### 3. TypeScript Configuration

Create `tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "lib": ["ES2020"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": ["src"],
  "exclude": ["node_modules", "dist"]
}
```

---

## Directory Structure

```
src/
├── index.ts                    # Entry point
├── config/
│   ├── database.ts            # Neon connection pool
│   ├── env.ts                 # Environment validation
│   └── constants.ts           # App constants
├── middleware/
│   ├── auth.ts                # JWT verification
│   ├── errorHandler.ts        # Global error handling
│   ├── rateLimit.ts           # Rate limiting
│   ├── validation.ts          # Request validation
│   └── logging.ts             # Request logging
├── routes/
│   ├── index.ts               # Router aggregator
│   ├── auth.ts                # Authentication endpoints
│   ├── companies.ts           # Company management
│   ├── customers.ts           # Customer CRUD
│   ├── estimates.ts           # Estimates/work orders
│   ├── inventory.ts           # Warehouse management
│   ├── equipment.ts           # Equipment tracking
│   ├── reports.ts             # Analytics
│   └── billing.ts             # Subscriptions & invoices
├── services/
│   ├── auth.ts                # JWT, password hashing
│   ├── email.ts               # Transactional emails
│   ├── encryption.ts          # Data encryption/decryption
│   ├── pdf.ts                 # PDF generation
│   ├── stripe.ts              # Payment processing
│   └── logger.ts              # Structured logging
├── db/
│   ├── client.ts              # Connection pool
│   ├── migrations/            # Database migrations
│   └── queries/               # SQL queries or ORM
├── types/
│   └── index.ts               # Shared TypeScript types
└── tests/
    ├── unit/
    ├── integration/
    └── e2e/
```

---

## Core Files Implementation

### 1. `.env.example`

```bash
# Database
DATABASE_URL=postgresql://user:password@ep-xyz.neon.tech/rfe_db

# JWT
JWT_SECRET=your-super-secret-key-min-32-chars
JWT_EXPIRY=7d

# Encryption
ENCRYPTION_KEY=64-character-hex-string-for-aes256

# Stripe
STRIPE_SECRET_KEY=sk_test_xxx
STRIPE_PUBLISHABLE_KEY=pk_test_xxx

# Email
SENDGRID_API_KEY=SG.xxx

# Node Environment
NODE_ENV=production
PORT=3000
```

---

### 2. `src/config/env.ts`

```typescript
import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRY: z.string().default('7d'),
  ENCRYPTION_KEY: z.string().length(64),
  STRIPE_SECRET_KEY: z.string(),
  SENDGRID_API_KEY: z.string(),
  NODE_ENV: z.enum(['development', 'staging', 'production']).default('development'),
  PORT: z.coerce.number().default(3000),
});

export const env = envSchema.parse(process.env);
```

---

### 3. `src/config/database.ts`

```typescript
import { Pool } from 'pg';
import { env } from './env';

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 20, // Connection pool size
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

pool.on('error', (error) => {
  console.error('Unexpected error on idle client', error);
});

export async function query(sql: string, values?: any[]) {
  const start = Date.now();
  try {
    const result = await pool.query(sql, values);
    const duration = Date.now() - start;
    if (duration > 1000) {
      console.warn(`Slow query detected (${duration}ms): ${sql}`);
    }
    return result;
  } catch (error) {
    console.error('Database error:', error);
    throw error;
  }
}

export async function getClient() {
  return await pool.connect();
}
```

---

### 4. `src/middleware/auth.ts`

```typescript
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
        companyId: string;
        role: string;
      };
    }
  }
}

export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.replace('Bearer ', '');

  if (!token) {
    return res.status(401).json({ error: 'Missing authorization token' });
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as any;
    
    // Validate company_id is set to prevent cross-tenant access
    if (!decoded.companyId) {
      return res.status(401).json({ error: 'Invalid token: missing company_id' });
    }

    req.user = {
      userId: decoded.userId,
      companyId: decoded.companyId,
      role: decoded.role,
    };

    // Set for Postgres RLS policies
    req.app.locals.currentCompanyId = decoded.companyId;

    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}
```

---

### 5. `src/services/auth.ts`

```typescript
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { env } from '../config/env';

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateToken(userId: string, companyId: string, role: string): string {
  return jwt.sign(
    { userId, companyId, role },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRY }
  );
}

export function generateRefreshToken(userId: string, companyId: string): string {
  return jwt.sign(
    { userId, companyId, type: 'refresh' },
    env.JWT_SECRET,
    { expiresIn: '30d' }
  );
}
```

---

### 6. `src/routes/auth.ts`

```typescript
import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { query } from '../config/database';
import { hashPassword, verifyPassword, generateToken } from '../services/auth';
import { v4 as uuid } from 'uuid';

const router = Router();

const signupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  companyName: z.string().min(2),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

// Signup
router.post('/signup', async (req: Request, res: Response) => {
  try {
    const data = signupSchema.parse(req.body);
    const companyId = uuid();
    const userId = uuid();

    // Check if email exists
    const existing = await query('SELECT id FROM companies WHERE email = $1', [data.email]);
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    const passwordHash = await hashPassword(data.password);

    // Create company and user
    const result = await query(
      `INSERT INTO companies (id, email, company_name, password_hash, created_at)
       VALUES ($1, $2, $3, $4, NOW())
       RETURNING id, email`,
      [companyId, data.email, data.companyName, passwordHash]
    );

    const token = generateToken(userId, companyId, 'owner');

    return res.status(201).json({
      token,
      user: {
        companyId,
        email: data.email,
        companyName: data.companyName,
      },
    });
  } catch (error) {
    return res.status(400).json({ error: 'Invalid request' });
  }
});

// Login
router.post('/login', async (req: Request, res: Response) => {
  try {
    const data = loginSchema.parse(req.body);

    const result = await query(
      'SELECT id, password_hash FROM companies WHERE email = $1',
      [data.email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const company = result.rows[0];
    const isValid = await verifyPassword(data.password, company.password_hash);

    if (!isValid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = generateToken(uuid(), company.id, 'owner');

    return res.json({
      token,
      user: { companyId: company.id, email: data.email },
    });
  } catch (error) {
    return res.status(400).json({ error: 'Invalid request' });
  }
});

export default router;
```

---

### 7. `src/index.ts`

```typescript
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import authRoutes from './routes/auth';
import { authMiddleware } from './middleware/auth';
import { env } from './config/env';

const app = express();

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());

// Public routes (no auth required)
app.use('/api/auth', authRoutes);

// Protected routes (auth required)
app.use('/api/companies', authMiddleware);
app.use('/api/customers', authMiddleware);
app.use('/api/estimates', authMiddleware);
// ... more routes

// Error handling
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error(err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error',
  });
});

app.listen(env.PORT, () => {
  console.log(`🚀 Server running on port ${env.PORT}`);
});
```

---

### 8. Database Migrations (Flyway style)

Create `src/db/migrations/001_initial_schema.sql`:
```sql
-- Run the schema from MULTITENANT_SAAS_ANALYSIS.md
-- Plus the new tables for subscriptions, invoices, audit logs
```

---

## Frontend API Integration

### Update `src/constants.ts`

```typescript
export const API_CONFIG = {
    PROVIDER: 'NEON' as 'GAS' | 'NEON',
    NEON_URL: process.env.REACT_APP_API_URL || 'http://localhost:3000/api',
};
```

### Update `src/services/api.ts`

```typescript
import { NEON_URL } from '../constants';

interface ApiResponse {
  status: 'success' | 'error';
  data?: any;
  error?: string;
}

export async function apiRequest(
  endpoint: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET',
  body?: any,
): Promise<ApiResponse> {
  const token = localStorage.getItem('auth_token');

  try {
    const response = await fetch(`${NEON_URL}${endpoint}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token && { 'Authorization': `Bearer ${token}` }),
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      if (response.status === 401) {
        localStorage.removeItem('auth_token');
        window.location.href = '/login';
      }
      const error = await response.json();
      return { status: 'error', error: error.error };
    }

    const data = await response.json();
    return { status: 'success', data };
  } catch (error: any) {
    return { status: 'error', error: error.message };
  }
}

export const loginUser = async (email: string, password: string) => {
  const result = await apiRequest('/auth/login', 'POST', { email, password });
  if (result.status === 'success') {
    localStorage.setItem('auth_token', result.data.token);
    return result.data.user;
  }
  return null;
};
```

---

## GitHub Actions CI/CD

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to Production

on:
  push:
    branches: [main]

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '20'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run tests
        run: npm test
      
      - name: Build
        run: npm run build
      
      - name: Deploy to Vercel
        run: |
          npm install -g vercel
          vercel --prod --token ${{ secrets.VERCEL_TOKEN }}
```

---

## Package.json Scripts

```json
{
  "scripts": {
    "dev": "ts-node src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js",
    "test": "jest",
    "test:watch": "jest --watch",
    "lint": "eslint src",
    "format": "prettier --write src"
  }
}
```

---

## Testing Example

Create `src/__tests__/auth.test.ts`:

```typescript
import request from 'supertest';
import app from '../index';

describe('Authentication', () => {
  it('should signup a new company', async () => {
    const response = await request(app)
      .post('/api/auth/signup')
      .send({
        email: 'test@example.com',
        password: 'SecurePassword123!',
        companyName: 'Test Company',
      });

    expect(response.status).toBe(201);
    expect(response.body).toHaveProperty('token');
    expect(response.body.user.companyName).toBe('Test Company');
  });

  it('should not allow duplicate email signup', async () => {
    // First signup
    await request(app)
      .post('/api/auth/signup')
      .send({
        email: 'duplicate@example.com',
        password: 'SecurePassword123!',
        companyName: 'Company 1',
      });

    // Duplicate signup
    const response = await request(app)
      .post('/api/auth/signup')
      .send({
        email: 'duplicate@example.com',
        password: 'DifferentPassword123!',
        companyName: 'Company 2',
      });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/already registered/i);
  });
});
```

---

## Deployment Checklist

- [ ] Create Neon PostgreSQL project
- [ ] Run migrations
- [ ] Set environment variables in Vercel
- [ ] Configure GitHub Actions secrets
- [ ] Test login/signup flow
- [ ] Verify JWT tokens work
- [ ] Check database connections
- [ ] Set up logging and monitoring
- [ ] Enable HTTPS
- [ ] Configure CORS for frontend domain
- [ ] Set up database backups
- [ ] Create runbook for troubleshooting

---

**Next: Implement Phase 1 features using this guide, then iterate on Phases 2-7.**
