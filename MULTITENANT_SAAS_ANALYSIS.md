# Multi-Tenant SaaS Readiness Analysis
**Spray Foam RFE Application**  
**Date:** February 6, 2026  
**Status:** Pre-Production Assessment

---

## Executive Summary

Your application has a **solid foundation** for multi-tenant SaaS, with the database schema already designed for tenant isolation. However, significant work is needed in backend infrastructure, authentication/authorization, billing, security, and operational tooling.

**Current Maturity Level:** ~40% (Proof of Concept → Production Ready)

---

## Current Architecture Overview

### Frontend
- **Framework:** React 19.2 + TypeScript 5.8 + Vite 6
- **State Management:** Context API (CalculatorContext)
- **UI Framework:** Tailwind CSS, Lucide React icons
- **Output:** PDF generation (jspdf, jspdf-autotable)
- **PWA:** Manifest configured, Service Worker present
- **Strengths:** Modern stack, type-safe, performant bundler
- **Gaps:** No client-side analytics, no session management beyond localStorage

### Backend
- **Current:** Google Apps Script (GAS) + Google Sheets
- **Planned:** Node.js + Neon PostgreSQL
- **Architecture:** Hybrid API configuration (can switch providers)
- **Authentication:** Token-based (custom HMAC-SHA256)
- **Scaling:** GAS has 30s timeout limits, limited concurrency

### Database
- **Platform:** Neon PostgreSQL (schema defined, not yet deployed)
- **Schema Status:** ✅ Multi-tenant aware (company_id isolation)
- **Core Tables:** 
  - `companies` (tenants)
  - `customers`
  - `estimates`
  - `inventory`
  - `equipment`
  - `settings`
  - `material_logs`
  - `leads`
- **Strengths:** JSONB flexibility, RLS-ready (Row-Level Security not implemented)
- **Gaps:** No audit logging, no encryption at rest, no soft deletes

### Authentication & Authorization
- **Current:** Username/password (admin) + PIN (crew)
- **Token:** 7-day expiry, HMAC-SHA256 signed
- **Roles:** Admin, Crew (basic)
- **Weaknesses:**
  - No OAuth2/OIDC support
  - Crew PIN stored in plaintext in database
  - No session tracking
  - No rate limiting on login attempts
  - No account recovery mechanism

### Data Security
- **Encryption in Transit:** ✅ HTTPS (when deployed)
- **Encryption at Rest:** ❌ Not implemented
- **PII Handling:** ⚠️ Stored as JSONB without encryption
- **API Keys:** ⚠️ Google Script URL exposed in code

---

## Multi-Tenant Gaps & Recommendations

### 1. **CRITICAL: Tenant Isolation & Security** 🔴

#### Current Issues:
- ✅ Database has `company_id` foreign keys
- ❌ No Row-Level Security (RLS) policies
- ❌ No API endpoint validation of `company_id`
- ❌ No data leak prevention if JWT is compromised

#### Recommendations:
```sql
-- Enable RLS on all tables
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE estimates ENABLE ROW LEVEL SECURITY;
-- etc.

-- Create policy: Users can only access their tenant's data
CREATE POLICY "Enable read access for authenticated company" ON customers
AS PERMISSIVE FOR SELECT
USING (company_id = current_setting('app.current_company_id')::uuid);
```

#### Action Items:
- [ ] Implement Postgres RLS policies on all tables
- [ ] Add `company_id` validation in all API endpoints
- [ ] Add middleware to inject `app.current_company_id` from JWT
- [ ] Audit all queries for potential cross-tenant data leaks
- [ ] Add automated tests for tenant isolation

---

### 2. **Authentication & Authorization Overhaul** 🟠

#### Current Issues:
- ❌ No OAuth2/OIDC (limits integrations)
- ❌ No 2FA/MFA
- ❌ Crew PIN in plaintext
- ❌ No permission scopes
- ❌ No audit log of who accessed what

#### Recommendations:

**Short-term (MVP):**
```typescript
// types.ts - Add comprehensive auth types
export enum UserRole {
  OWNER = 'owner',
  ADMIN = 'admin',
  MANAGER = 'manager',
  CREW = 'crew'
}

export interface UserPermission {
  resource: 'estimates' | 'customers' | 'inventory' | 'equipment' | 'reports' | 'billing';
  actions: ('create' | 'read' | 'update' | 'delete')[];
}

export interface UserSession {
  userId: string;
  companyId: string;
  role: UserRole;
  permissions: UserPermission[];
  token: string;
  expiresAt: number;
}
```

**Long-term (Post-MVP):**
- [ ] Integrate Auth0 or Supabase Auth
- [ ] Implement RBAC with permission matrix
- [ ] Add 2FA via TOTP (Authenticator apps)
- [ ] Implement OAuth2 for integrations
- [ ] Add audit logs for all auth events

---

### 3. **Billing & Subscription Management** 🔴

#### Current Issues:
- ❌ No subscription model
- ❌ No pricing tiers
- ❌ No payment processing
- ❌ No usage metering/limits

#### Recommendations:

**Database Schema Additions:**
```sql
-- Subscription tiers
CREATE TABLE subscription_tiers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL, -- 'Starter', 'Pro', 'Enterprise'
    price_monthly NUMERIC(10, 2),
    price_annual NUMERIC(10, 2),
    max_estimates INT,
    max_customers INT,
    max_users INT,
    max_crew_members INT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Company subscriptions
CREATE TABLE company_subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id UUID UNIQUE REFERENCES companies(id) ON DELETE CASCADE,
    tier_id UUID REFERENCES subscription_tiers(id),
    status TEXT DEFAULT 'active', -- 'active', 'past_due', 'cancelled'
    current_period_start DATE,
    current_period_end DATE,
    stripe_subscription_id TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Usage tracking
CREATE TABLE usage_tracking (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    metric TEXT, -- 'estimates_created', 'storage_bytes', 'api_calls'
    value INT,
    period DATE,
    UNIQUE(company_id, metric, period)
);

-- Invoices
CREATE TABLE invoices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    subscription_id UUID REFERENCES company_subscriptions(id),
    amount NUMERIC(10, 2),
    status TEXT DEFAULT 'draft', -- 'draft', 'sent', 'paid', 'overdue'
    stripe_invoice_id TEXT,
    due_date DATE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

**Integration:**
- [ ] Add Stripe or Paddle payment processor
- [ ] Implement usage metering service
- [ ] Create pricing page
- [ ] Add trial period logic (14-30 days)
- [ ] Implement dunning/payment retry logic

---

### 4. **Backend API Design & Security** 🟠

#### Current Issues:
- ❌ No API documentation (OpenAPI/Swagger)
- ❌ No rate limiting
- ❌ No API versioning
- ❌ No request validation middleware
- ❌ No CORS configuration
- ⚠️ All logic in Google Apps Script (hard to test, slow, limited)

#### Recommendations:

**Backend Architecture:**
```
Node.js/Express with TypeScript
├── middleware/
│   ├── auth.ts (JWT validation, company_id verification)
│   ├── rateLimit.ts (rate limiting per company/IP)
│   ├── errorHandler.ts (standardized error responses)
│   ├── logging.ts (structured logging)
│   └── validation.ts (input schema validation with Zod)
├── routes/
│   ├── auth.ts (login, signup, 2FA)
│   ├── companies.ts (company CRUD)
│   ├── customers.ts (CRUD with RLS)
│   ├── estimates.ts (work orders, invoicing)
│   ├── inventory.ts (warehouse management)
│   ├── equipment.ts (asset tracking)
│   ├── reports.ts (analytics, P&L)
│   └── billing.ts (subscription, invoices)
├── services/
│   ├── auth.ts (JWT, hashing, 2FA)
│   ├── encryption.ts (data encryption)
│   ├── email.ts (transactional emails)
│   ├── stripe.ts (payment processing)
│   └── pdf.ts (PDF generation)
├── db/
│   ├── client.ts (Neon connection pool)
│   ├── migrations/ (Flyway or db-migrate)
│   └── queries/ (generated types with Kysely or Prisma)
└── types/ (shared with frontend)
```

**Package Recommendations:**
```json
{
  "dependencies": {
    "express": "^4.18.2",
    "typescript": "^5.8",
    "zod": "^3.22",
    "jsonwebtoken": "^9.1",
    "bcryptjs": "^2.4.3",
    "pg": "^8.11",
    "kysely": "^0.26", // Type-safe SQL builder
    "stripe": "^13.10",
    "nodemailer": "^6.9",
    "winston": "^3.11", // Structured logging
    "express-rate-limit": "^7.1",
    "helmet": "^7.1",
    "cors": "^2.8.5"
  }
}
```

---

### 5. **Data Privacy & Compliance** 🟠

#### Current Issues:
- ❌ No GDPR compliance (right to deletion, data portability)
- ❌ No data encryption at rest
- ❌ No PII handling (SOC2, etc.)
- ❌ No terms of service or privacy policy
- ❌ No data retention policies

#### Recommendations:
- [ ] Implement field-level encryption for PII:
  ```typescript
  // services/encryption.ts
  import crypto from 'crypto';
  
  const KEY = process.env.ENCRYPTION_KEY; // 32-byte hex
  const IV_LENGTH = 16;
  
  export function encryptPII(text: string): string {
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(KEY, 'hex'), iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return `${iv.toString('hex')}:${encrypted}`;
  }
  
  export function decryptPII(text: string): string {
    const [iv, encrypted] = text.split(':');
    const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(KEY, 'hex'), Buffer.from(iv, 'hex'));
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  }
  ```
- [ ] Create GDPR request handler for account deletion
- [ ] Implement audit logging of all data access
- [ ] Add soft deletes instead of hard deletes
- [ ] Create privacy policy and terms of service
- [ ] Set up automated data retention/purging jobs

---

### 6. **Monitoring, Logging & Observability** 🟠

#### Current Issues:
- ❌ No centralized logging
- ❌ No error tracking (Sentry, etc.)
- ❌ No performance monitoring
- ❌ No uptime monitoring
- ❌ No analytics/metrics

#### Recommendations:
```typescript
// services/logger.ts
import winston from 'winston';

export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.json(),
  defaultMeta: { service: 'rfe-app' },
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' })
  ]
});

// Middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.info({
      method: req.method,
      path: req.path,
      status: res.statusCode,
      duration,
      companyId: req.user?.companyId
    });
  });
  next();
});
```

- [ ] Set up Sentry for error tracking
- [ ] Add structured JSON logging (Winston/Pino)
- [ ] Integrate Datadog or New Relic for APM
- [ ] Set up Uptime Robot for monitoring
- [ ] Create Grafana dashboards
- [ ] Add PagerDuty for alerting

---

### 7. **Testing & Quality Assurance** 🟠

#### Current Issues:
- ❌ No automated tests
- ❌ No CI/CD pipeline
- ❌ No code linting configuration
- ❌ No pre-commit hooks

#### Recommendations:
```json
{
  "devDependencies": {
    "vitest": "^1.0",
    "jest": "^29.7",
    "@testing-library/react": "^14.1",
    "supertest": "^6.3",
    "eslint": "^8.54",
    "prettier": "^3.1",
    "husky": "^8.0",
    "lint-staged": "^15.1"
  }
}
```

**Test Structure:**
```
tests/
├── unit/ (services, utils)
├── integration/ (API endpoints)
├── e2e/ (full workflows)
└── tenant-isolation.test.ts (critical security tests)
```

- [ ] Set up GitHub Actions CI/CD
- [ ] Implement automated testing for:
  - [ ] Tenant isolation (no data leaks)
  - [ ] Authentication/authorization
  - [ ] API contracts
  - [ ] Database migrations
- [ ] Add pre-commit hooks (lint, format, tests)

---

### 8. **Infrastructure & Deployment** 🟠

#### Current Issues:
- ❌ No Docker support
- ❌ No infrastructure-as-code
- ❌ No staging environment
- ❌ Single point of failure (Neon, if used without replicas)

#### Recommendations:

**Docker Setup:**
```dockerfile
# Dockerfile
FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY dist ./dist

EXPOSE 3000
CMD ["node", "dist/index.js"]
```

**Deployment Architecture:**
```
├── Development (local)
├── Staging (Vercel/Railway/Render)
└── Production (Vercel/Railway/Render)
    └── Replicas for failover
```

- [ ] Containerize backend with Docker
- [ ] Set up Vercel or Railway for deployment
- [ ] Configure PostgreSQL backups (automated daily)
- [ ] Set up CDN for static assets
- [ ] Implement database connection pooling
- [ ] Configure environment variables securely (no secrets in code)

---

### 9. **API Documentation** 🟠

#### Current Issues:
- ❌ No API documentation
- ❌ No Swagger/OpenAPI spec
- ❌ No SDK generation

#### Recommendations:
```typescript
// Use OpenAPI 3.0 with Swagger UI
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './config/swagger';

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
```

- [ ] Generate OpenAPI spec from code
- [ ] Host interactive Swagger UI
- [ ] Document all endpoints with examples
- [ ] Create SDK generator for frontend
- [ ] Add API versioning strategy

---

### 10. **Onboarding & User Experience** 🟡

#### Current Issues:
- ❌ No signup flow optimization
- ❌ No email verification
- ❌ No guided onboarding
- ❌ No password reset
- ❌ No account settings UI

#### Recommendations:
```typescript
// Add to LoginPage.tsx
- [ ] Email verification on signup
- [ ] Guided onboarding tour (Shepherd.js or Pendo)
- [ ] Password reset via email link
- [ ] SSO option (Google, Microsoft)
- [ ] Profile settings page
- [ ] Team management interface (for multi-user accounts)
```

---

## Implementation Roadmap

### **Phase 1: Core Backend** (Weeks 1-4)
**Goal:** Migrate from GAS to production-grade Node.js backend

- [ ] Set up Node.js/Express project with TypeScript
- [ ] Deploy Neon PostgreSQL database
- [ ] Implement JWT authentication with proper token refresh
- [ ] Create core API endpoints (auth, customers, estimates, inventory)
- [ ] Set up structured logging
- [ ] Deploy to Vercel/Railway with environment configuration
- [ ] Create GitHub Actions CI/CD pipeline

**Deliverables:** Functional backend with GAS feature parity

---

### **Phase 2: Security & Tenant Isolation** (Weeks 5-6)
**Goal:** Ensure multi-tenant safety and data isolation

- [ ] Implement Postgres RLS policies
- [ ] Add company_id validation middleware
- [ ] Encrypt PII fields (customer names, emails, phone)
- [ ] Implement audit logging
- [ ] Add automated tenant isolation tests
- [ ] Set up Sentry for error tracking
- [ ] Complete security documentation

**Deliverables:** Secure multi-tenant infrastructure

---

### **Phase 3: Billing & Subscriptions** (Weeks 7-9)
**Goal:** Monetization-ready with subscription management

- [ ] Integrate Stripe API
- [ ] Create subscription tier system
- [ ] Build pricing page
- [ ] Implement usage metering
- [ ] Create billing dashboard
- [ ] Add invoice generation and email
- [ ] Set up dunning/payment retry logic

**Deliverables:** Full subscription and billing system

---

### **Phase 4: Advanced Authentication** (Weeks 10-11)
**Goal:** Enterprise-grade auth and access control

- [ ] Implement 2FA (TOTP)
- [ ] Add OAuth2 for integrations
- [ ] Create RBAC permission system
- [ ] Build team/user management UI
- [ ] Add SSO integration (Auth0)
- [ ] Implement account recovery flows

**Deliverables:** Enterprise authentication system

---

### **Phase 5: Compliance & Privacy** (Weeks 12-13)
**Goal:** GDPR/SOC2 compliant data handling

- [ ] Implement right-to-deletion (GDPR)
- [ ] Create data export functionality
- [ ] Set up automated backups with versioning
- [ ] Implement data retention policies
- [ ] Create privacy policy and ToS
- [ ] Set up compliance audit logging
- [ ] Pass security audit

**Deliverables:** Compliance documentation and implementation

---

### **Phase 6: Monitoring & Operations** (Weeks 14-15)
**Goal:** Operational readiness and observability

- [ ] Set up Datadog/New Relic APM
- [ ] Create Grafana dashboards
- [ ] Implement alerting rules
- [ ] Set up uptime monitoring
- [ ] Create runbooks for common issues
- [ ] Implement automated scaling policies
- [ ] Create disaster recovery plan

**Deliverables:** Production monitoring and operational playbooks

---

### **Phase 7: Optimization & Scale** (Weeks 16+)
**Goal:** Performance and horizontal scaling

- [ ] Optimize database queries with indexes
- [ ] Implement Redis caching layer
- [ ] Add API rate limiting per company
- [ ] Optimize PDF generation (async workers)
- [ ] Implement database read replicas
- [ ] Set up CDN for static assets
- [ ] Load testing and capacity planning

**Deliverables:** Scalable, high-performance SaaS

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    Frontend (React + Vite)                  │
│  (Components, State Management, PWA, PDF Export)            │
└────────────────────────┬────────────────────────────────────┘
                         │ HTTPS
        ┌────────────────┴────────────────┐
        │                                 │
┌───────▼────────────────────────────┐   │
│   API Gateway / Load Balancer      │   │
│  (Rate Limiting, CORS, Auth)       │   │
└────────┬─────────────────────┬─────┘   │
         │                     │         │
    ┌────▼────────┐    ┌──────▼────────┐
    │ Node.js API │    │  Node.js API  │ (Auto-scaling)
    │ (Instance 1)│    │ (Instance 2)  │
    └────┬────────┘    └──────┬────────┘
         │                    │
         └────────────┬───────┘
                      │ SSL
        ┌─────────────▼──────────────┐
        │   Neon PostgreSQL + RLS    │
        │  (Connection Pooling)      │
        │  - Companies (Tenants)     │
        │  - Customers               │
        │  - Estimates               │
        │  - Inventory               │
        │  - Equipment               │
        │  - Audit Logs              │
        └─────────────┬──────────────┘
                      │
        ┌─────────────┴──────────────┐
        │                            │
    ┌───▼────────────┐     ┌─────────▼────┐
    │  Redis Cache   │     │  S3/Cloud    │
    │  (Session)     │     │  (Backups)   │
    └────────────────┘     └──────────────┘
```

---

## Security Checklist

- [ ] All API endpoints validate `Authorization` header
- [ ] All queries filter by `company_id`
- [ ] Postgres RLS policies enabled on all tables
- [ ] Sensitive data encrypted at rest (PII, API keys)
- [ ] HTTPS enforced (HSTS header)
- [ ] CORS restricted to known domains
- [ ] Rate limiting on public endpoints (login, signup)
- [ ] SQL injection prevention (parameterized queries)
- [ ] XSS prevention (Content Security Policy header)
- [ ] CSRF protection on state-changing endpoints
- [ ] No secrets in code or logs
- [ ] Password hashing with bcrypt/argon2
- [ ] API key rotation mechanism
- [ ] Audit logging of all data access
- [ ] Penetration testing completed
- [ ] Dependencies scanned for vulnerabilities (OWASP, Snyk)

---

## Cost Estimation (Annual)

| Component | Tier | Cost | Notes |
|-----------|------|------|-------|
| Neon PostgreSQL | Standard | $500-2k | Backups, replicas |
| Node.js Hosting | Vercel/Railway | $500-5k | Auto-scaling |
| Stripe Payment Processing | Variable | 2.9% + 0.30 | Per transaction |
| Sentry Error Tracking | Team | $300/mo | $3.6k/year |
| Datadog Monitoring | Standard | $200/mo | $2.4k/year |
| SendGrid Email | Transactional | $100-500 | Volume-based |
| S3 Backups & CDN | Pay-as-you-go | $100-500 | Storage & bandwidth |
| GitHub Actions | Free | $0 | 3000 min/month included |
| **Total (estimated)** | | **$10-15k/year** | For 100-500 companies |

---

## Next Steps

1. **This Week:** Review this document, prioritize Phase 1 tasks
2. **Week 1:** Set up Node.js project, initialize Neon database
3. **Week 2:** Implement authentication, basic CRUD endpoints
4. **Week 3:** Migrate core features, set up CI/CD
5. **Week 4:** Load testing, security audit, production deployment

---

## Questions & Decisions Needed

1. **Hosting:** Vercel, Railway, Render, or DigitalOcean?
2. **Payment Processor:** Stripe or Paddle?
3. **Target Launch:** Q1 2026 or Q2 2026?
4. **Initial Pricing:** Freemium model or paid-only?
5. **Team Size:** How many team members can a company invite?
6. **Data Retention:** How long to keep historical data?

---

**This document will be updated as decisions are made and phases complete.**
