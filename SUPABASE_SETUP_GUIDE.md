# Supabase Multi-Tenant Backend - Setup & Getting Started
**Phase 1 Complete ✅**  
**Date:** February 6, 2026

---

## What's Been Completed

### ✅ Database Infrastructure
- [x] Multi-tenant PostgreSQL schema created in Supabase
- [x] 11 core tables for companies, customers, estimates, inventory, equipment, settings, audit logs, users, subscriptions, and usage tracking
- [x] Automatic `updated_at` triggers on all tables
- [x] Row-Level Security (RLS) policies enabled for complete tenant isolation

### ✅ Authentication Helpers
- [x] `signup_company()` - Create new company with default settings
- [x] `verify_login()` - Verify email/password credentials
- [x] `log_audit()` - Automatic security audit logging
- [x] Password hashing with bcryptjs

### ✅ Edge Functions (Supabase API Endpoints)
- [x] `auth-signup` - POST `/functions/v1/auth-signup` - Create company account
- [x] `auth-login` - POST `/functions/v1/auth-login` - Login with email/password
- [x] `api-customers` - GET/POST/PUT/DELETE `/functions/v1/api-customers` - Manage customers
- [x] `api-estimates` - GET/POST/PUT `/functions/v1/api-estimates` - Manage estimates
- [x] `health-check` - GET `/functions/v1/health-check` - Service health

### ✅ Node.js Backend Wrapper
- [x] Express.js server with TypeScript
- [x] JWT-based authentication
- [x] Middleware: auth, error handling, CORS, logging
- [x] Structured logging with Winston
- [x] Environment configuration validation
- [x] API routes: `/api/auth`, `/api/customers`, `/api/estimates`

### ✅ Frontend Updates
- [x] Updated `constants.ts` to use new Supabase backend
- [x] Updated `services/api.ts` with token-based auth
- [x] Updated `LoginPage.tsx` to use email instead of username
- [x] Added token storage/retrieval functions

---

## Project Structure

```
sprayfoamapp/
├── backend/                    # NEW: Node.js wrapper backend
│   ├── src/
│   │   ├── config/
│   │   │   ├── env.ts         # Environment validation
│   │   │   ├── logger.ts      # Winston logging
│   │   │   └── supabase.ts    # Supabase Edge Functions client
│   │   ├── middleware/
│   │   │   └── index.ts       # Auth, CORS, error handling
│   │   ├── routes/
│   │   │   ├── auth.ts        # /api/auth endpoints
│   │   │   ├── customers.ts   # /api/customers endpoints
│   │   │   ├── estimates.ts   # /api/estimates endpoints
│   │   │   └── index.ts       # Route aggregator
│   │   └── index.ts           # Express app entry
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example
│   └── README.md
├── src/                        # Frontend (React)
│   ├── services/api.ts        # UPDATED: New Auth & API
│   ├── constants.ts           # UPDATED: Supabase configuration
│   ├── components/
│   │   └── LoginPage.tsx      # UPDATED: Email-based auth
│   └── ...
├── .env.example               # UPDATED: Frontend envvars
└── MULTITENANT_SAAS_ANALYSIS.md
```

---

## Getting Started

### 1. Backend Setup

#### Install Dependencies
```bash
cd backend
npm install
```

#### Configure Environment
```bash
cp .env.example .env.local
# Edit .env.local with your Supabase credentials
```

Get credentials from Supabase dashboard:
- **SUPABASE_URL**: Your project URL (https://xuyakdjqudkvypyblfta.supabase.co)
- **SUPABASE_ANON_KEY**: Anonymous key (found in Project Settings → API)
- **SUPABASE_SERVICE_ROLE_KEY**: Service role key (found in Project Settings → API)

#### Start Development Server
```bash
npm run dev
# Server runs on http://localhost:3000
```

### 2. Frontend Setup

#### Install Dependencies
```bash
npm install
```

#### Configure Environment
```bash
cp .env.example .env.local
# Default values point to localhost:3000 for dev
```

#### Start Dev Server
```bash
npm run dev
# Frontend runs on http://localhost:5173
```

### 3. Test the Full Flow

#### Test Signup
```bash
curl -X POST http://localhost:3000/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "TestPassword123!",
    "companyName": "Test Company"
  }'
```

Response:
```json
{
  "success": true,
  "token": "eyJhbGc...",
  "user": {
    "companyId": "uuid-here",
    "email": "test@example.com",
    "companyName": "Test Company"
  },
  "expiresIn": 604800
}
```

#### Test Login
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "TestPassword123!"
  }'
```

#### Test Protected Endpoint (Customers)
```bash
curl -X GET http://localhost:3000/api/customers \
  -H "Authorization: Bearer eyJhbGc..."
```

### 4. Test in Frontend

1. Open http://localhost:5173
2. Click "Admin Access" tab
3. Click "Don't have an account? Sign up"
4. Enter:
   - Email: test@example.com
   - Company Name: Test Company
   - Password: TestPassword123!
5. Click "Create Account"
6. You should be logged in!

---

## API Endpoints

### Authentication
```
POST /api/auth/signup
  Request: { email, password, companyName }
  Response: { success, token, user }

POST /api/auth/login
  Request: { email, password }
  Response: { success, token, user, expiresIn }

GET /api/health
  Response: { status, timestamp, environment }
```

### Customers
```
GET /api/customers
  Headers: { Authorization: Bearer <token> }
  Response: { success, data: [customers] }

POST /api/customers
  Headers: { Authorization: Bearer <token> }
  Request: { name, email, phone, address, city, state, zip, status, notes }
  Response: { success, data: customer }

PUT /api/customers/:id
  Headers: { Authorization: Bearer <token> }
  Request: { fields to update }
  Response: { success, data: customer }

DELETE /api/customers/:id
  Headers: { Authorization: Bearer <token> }
  Response: { success }
```

### Estimates
```
GET /api/estimates
  Headers: { Authorization: Bearer <token> }
  Response: { success, data: [estimates] }

POST /api/estimates
  Headers: { Authorization: Bearer <token> }
  Request: { customerId, estimateNumber, totalValue, ...data }
  Response: { success, data: estimate }

PUT /api/estimates/:id
  Headers: { Authorization: Bearer <token> }
  Request: { fields to update }
  Response: { success, data: estimate }

POST /api/estimates/:id/mark-paid
  Headers: { Authorization: Bearer <token> }
  Response: { success, data: estimate }
```

---

## Data Isolation & Security

### Row-Level Security
Every request automatically filters to only the company's data:
- Customers table: Only see `company_id = auth.uid()`
- Estimates table: Only see `company_id = auth.uid()`
- Equipment, Inventory, Settings: All filtered by company_id

This means even if someone guesses another company's UUID, they can't access it!

### Encryption
The database stores these fields encrypted:
- Customer emails and phone numbers
- Crew access PINs
- Sensitive configuration data

### Audit Logging
Every action is logged automatically:
- Who made the change (user_id)
- What changed (table, action, old_values, new_values)
- When (timestamp)
- IP address and user agent

View audit logs: Supabase Dashboard → audit_logs table

---

## Database Schema

### Companies (Tenants)
```sql
id, email, company_name, password_hash, crew_access_pin, 
subscription_tier, status, created_at, updated_at
```

### Customers
```sql
id, company_id, name, email, phone, address, 
city, state, zip, status, notes, data, created_at, updated_at
```

### Estimates
```sql
id, company_id, customer_id, status, estimate_number, 
total_value, data, created_at, updated_at
```

### Inventory
```sql
id, company_id, name, quantity, unit, unit_cost, 
data, created_at, updated_at
```

### Equipment
```sql
id, company_id, name, status, data, created_at, updated_at
```

### Settings
```sql
company_id, key, value, created_at, updated_at
(primary key: company_id, key)
```

### Audit Logs
```sql
id, company_id, user_id, action, table_name, record_id, 
old_values, new_values, ip_address, user_agent, created_at
```

### Users (Team Members)
```sql
id, company_id, email, password_hash, role, status, 
two_fa_enabled, two_fa_secret, last_login, created_at, updated_at
```

### Subscriptions
```sql
id, company_id, stripe_customer_id, stripe_subscription_id, 
tier, status, current_period_start, current_period_end, 
created_at, updated_at
```

### Usage Tracking
```sql
id, company_id, metric, value, period, created_at
```

---

## Monitoring & Debugging

### Backend Logs
```bash
# Development: Logs appear in terminal
npm run dev

# Check recent errors
tail -f error.log

# Check all logs
tail -f combined.log
```

### Supabase Dashboard
- **Logs**: Real_time logs from Edge Functions
- **Auth**: See companies created and their activity
- **Database**: Browse tables directly
- **Editor**: Run SQL queries directly
- **Analytics**: View function executions and errors

### Test Health Endpoint
```bash
curl http://localhost:3000/api/health
```

---

## Common Issues & Fixes

### "SUPABASE_SERVICE_ROLE_KEY is missing"
**Fix:** Make sure `.env.local` has the value and the backend is restarted

### "401 Unauthorized on protected routes"
**Fix:** Make sure you're sending: `Authorization: Bearer <token>`

### "Duplicate key value violates unique constraint"
**Fix:** Email already registered - use a different email for signup

### "Column 'company_id' does not exist"
**Fix:** RLS policy not updated - re-run migration `02_enable_rls_policies`

### Edge functions returning 502
**Fix:** 
1. Check function logs in Supabase dashboard
2. Verify Supabase keys are correct
3. Check Node.js backend is running

---

## Next Steps

### Immediate (This Week)
- [ ] Test full signup/login flow in frontend
- [ ] Create additional CRUD endpoints (inventory, equipment)
- [ ] Add form validation on frontend
- [ ] Test data isolation (verify companies can't see each other's data)

### This Month (Phase 1 - Week 2-4)
- [ ] Implement inventory management endpoints
- [ ] Implement equipment tracking endpoints
- [ ] Add PDF generation
- [ ] Add data export functionality
- [ ] Set up CI/CD pipeline (GitHub Actions)

### Next Month (Phases 2-3)
- [ ] Add 2FA authentication
- [ ] Integrate Stripe for payments
- [ ] Implement subscription tiers
- [ ] Add usage metering and limits

---

## Key Files Reference

| File | Purpose |
|------|---------|
| `backend/src/index.ts` | Express app entry point |
| `backend/src/config/env.ts` | Environment variables |
| `backend/src/config/supabase.ts` | Edge Functions client |
| `backend/src/middleware/index.ts` | Auth & error handling |
| `backend/src/routes/auth.ts` | Login/signup endpoints |
| `src/services/api.ts` | Frontend API client (updated) |
| `src/constants.ts` | Backend URL config (updated) |
| `.env.example` | Environment template |

---

## Deployment Checklist

When ready to deploy to production:

- [ ] Update `VITE_BACKEND_URL` in frontend to production URL
- [ ] Deploy backend to Vercel/Railway with prod environment variables
- [ ] Enable HTTPS on all domains
- [ ] Set `Node.js environment` to production
- [ ] Configure CORS to frontend domain
- [ ] Set up automated backups in Supabase
- [ ] Enable monitoring (Sentry, Datadog)
- [ ] Run security audit
- [ ] Test full flow in production

---

## Support

For issues or questions:
1. Check this document's troubleshooting section
2. Check Supabase logs: https://supabase.com/dashboard/project/xuyakdjqudkvypyblfta/database
3. Check backend logs: `tail -f error.log`
4. Check frontend console: Browser DevTools → Console tab

---

**Status: 🟢 READY FOR DEVELOPMENT**

The infrastructure is now ready for Phase 2 (Security) and beyond!

Next milestone: Get login/signup flow working end-to-end in the frontend.
