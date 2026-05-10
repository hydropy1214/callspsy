# CallsPsy Frontend

Next.js 14 App Router dashboard and landing page for the CallsPsy voice broadcasting platform.

## Stack

- **Framework:** Next.js 14 (App Router, TypeScript)
- **Styling:** Tailwind CSS + CSS variables (dark theme)
- **State:** Zustand (auth), TanStack Query v5 (server state)
- **Forms:** React Hook Form + Zod validation
- **Real-time:** Socket.IO client
- **HTTP:** Axios with automatic JWT refresh interceptors
- **Toast:** Sonner
- **Icons:** Lucide React

## Quick Start

```bash
# Install dependencies
npm install

# Copy env (or set at project root level)
echo "NEXT_PUBLIC_API_URL=http://localhost:3001" > .env.local
echo "NEXT_PUBLIC_WS_URL=http://localhost:3001" >> .env.local

# Development server
npm run dev         # http://localhost:3000

# Production build
npm run build
npm start

# Lint
npm run lint
```

## Route Structure

```
/                          Public landing page (pricing, FAQ, features)
/login                     Sign in
/signup?plan=<id>          Register — plan param shows selected plan
/forgot-password           Password reset request
/contact                   Enterprise contact form
/privacy                   Privacy policy
/terms                     Terms of service
/gdpr                      GDPR compliance

/dashboard                 Overview (stats, live calls, recent events)
/campaigns                 Campaign list + create
/campaigns/:id             Campaign detail, live monitor, call logs
/contacts                  Contact lists, import CSV
/audio-files               Audio library, upload
/sip-accounts              SIP credentials, test connection
/live-monitor              Real-time active calls across all campaigns
/analytics                 Aggregate analytics + charts
/reports                   Downloadable campaign reports
/recordings                Call recording management
/dialer                    Manual dialer
/billing                   Subscription management + cancel
/settings                  Account and notification settings
/status                    System health check page
```

## Key Components

| Component | Location | Purpose |
|-----------|----------|---------|
| `Sidebar` | `components/layout/Sidebar.tsx` | Collapsible navigation with active state |
| `TopBar` | `components/layout/TopBar.tsx` | User menu, search, notifications |
| `StatsCard` | `components/dashboard/StatsCard.tsx` | Metric card with trend indicator |
| `CallsChart` | `components/dashboard/CallsChart.tsx` | Answer rate line/bar chart |
| `LiveCallsWidget` | `components/dashboard/LiveCallsWidget.tsx` | Real-time active call counter |
| `CreateCampaignModal` | `components/campaigns/CreateCampaignModal.tsx` | Campaign creation form |
| `AddSipAccountModal` | `components/sip-accounts/AddSipAccountModal.tsx` | SIP account form with auto-detect |
| `ErrorBoundary` | `components/ErrorBoundary.tsx` | Global error catch + retry UI |
| `OfflineBanner` | `components/OfflineBanner.tsx` | Network offline notification |

## Hooks & Utilities

| File | Purpose |
|------|---------|
| `hooks/useLiveStats.ts` | WebSocket connection, subscribes to campaign events |
| `lib/api.ts` | Axios instance — auto-attaches Bearer token, refreshes on 401 |
| `lib/utils.ts` | `cn()` class merger, phone formatter, duration formatter |
| `store/auth.store.ts` | Zustand store — auth state, login/logout, token persistence |

## API Proxy

All `/api/*` requests in the browser are proxied to the backend via `next.config.js` rewrites:

```javascript
// next.config.js
async rewrites() {
  return [{
    source: '/api/:path*',
    destination: `${process.env.NEXT_PUBLIC_API_URL}/api/:path*`,
  }]
}
```

This means `fetch('/api/auth/login')` in the browser is rewritten to `http://localhost:3001/api/auth/login` — no CORS issues.

## Environment Variables

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_API_URL` | Backend base URL (e.g. `https://callspsy.com` or `http://localhost:3001`) |
| `NEXT_PUBLIC_WS_URL` | WebSocket URL (same as API URL in most cases) |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe publishable key (optional — for billing UI) |

## Docker

Multi-stage build: `deps` → `builder` → `production`

```bash
# Build production image
docker build --target production -t callspsy-frontend:latest .
```

The production image:
- Uses Next.js `output: 'standalone'` — minimal image with only required files
- Runs as non-root user `nextjs`
- Serves on `0.0.0.0:3000` (`HOSTNAME=0.0.0.0` required for Docker)
- Healthcheck: `node -e "require('http').get('http://127.0.0.1:3000', ...)"`

> **Note:** `useSearchParams()` hooks must be wrapped in `<Suspense>` boundaries — required by Next.js 14 for static generation. See `app/(auth)/signup/page.tsx` for the pattern.
