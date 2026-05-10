# CallsPsy Backend

NestJS 10 REST API + WebSocket server for the CallsPsy voice broadcasting platform.

## Stack

- **Framework:** NestJS 10 (TypeScript)
- **Database:** PostgreSQL 15 via Prisma ORM
- **Queue:** BullMQ (Redis-backed)
- **WebSocket:** Socket.IO via `@nestjs/websockets`
- **SIP/ESL:** `modesl` (FreeSWITCH Event Socket Library)
- **Auth:** Passport JWT (access + refresh tokens)
- **Docs:** Swagger (`@nestjs/swagger`)
- **Validation:** `class-validator` + `class-transformer`

## Quick Start

```bash
# Install dependencies
npm install

# Copy environment template
cp ../../.env.example ../../.env  # edit before running

# Generate Prisma client
npx prisma generate

# Run migrations
npx prisma migrate deploy

# Start in development mode (hot reload)
npm run start:dev

# Build for production
npm run build

# Start production build
npm start
```

The API runs on `http://localhost:3001`.
Swagger docs: `http://localhost:3001/api/docs`

## Module Overview

| Module | Routes | Purpose |
|--------|--------|---------|
| `auth` | `/api/auth/*` | Register, login, refresh, password reset, email |
| `sip-accounts` | `/api/sip-accounts/*` | SIP credential CRUD, registration test, pre-flight check |
| `campaigns` | `/api/campaigns/*` | Campaign CRUD, start/pause/stop/resume, call logs, CSV export |
| `contacts` | `/api/contacts/*` | Contact lists, CSV import, dedup, phone validation |
| `audio-files` | `/api/audio-files/*` | MP3/WAV upload, streaming, library management |
| `dialer` | `/api/dialer/*` | Call origination, AMD, voicemail drop |
| `live-monitor` | `/api/live-monitor/*` | Real-time active call stats |
| `webhooks` | `/api/webhooks/*` | Outbound HTTP callbacks with HMAC signing |
| `analytics` | `/api/analytics/*` | Campaign stats, answer rates, timeline data |
| `recordings` | `/api/recordings/*` | Call recording management |
| `billing` | `/api/billing/*` | Stripe subscriptions, plan enforcement |
| `users` | `/api/users/*` | Profile management |
| `system` | `/api/system/*` | ESL health, service status |

## SIP / FreeSWITCH

The backend communicates with FreeSWITCH via the Event Socket Layer (ESL):

- **`freeswitch-esl.service.ts`** — maintains a persistent TCP connection to FreeSWITCH port 8021, reconnects with exponential backoff on failure, emits events to NestJS EventEmitter
- **`gateway-manager.service.ts`** — writes SIP gateway XML files to `/var/callspsy/gateways/` and triggers `sofia profile callspsy_outbound rescan` to hot-reload gateways
- **`sip-test.service.ts`** — pre-flight credential test: writes a temp gateway, waits for REGED status, cleans up
- **`sip.service.ts`** — originates calls via `bgapi originate`, kills calls via `uuid_kill`

> **Important:** Import `modesl` with `require('modesl')` — it is a CommonJS module and does not work with ES module `import` syntax.

## Local Development Without FreeSWITCH

Run the mock ESL server from the repo root:

```bash
node ../../scripts/mock-esl-server.js
```

The mock speaks the full ESL protocol: auth handshake, gateway registration (returns REGED after 2s), `originate` commands (returns call events), and `sofia rescan`.

## Environment Variables

See root `.env.example`. Backend-specific variables:

| Variable | Description |
|----------|-------------|
| `FREESWITCH_HOST` | FreeSWITCH hostname/IP (`172.20.0.1` when running in Docker, pointing to host) |
| `FREESWITCH_ESL_PORT` | ESL port (default `8021`) |
| `FREESWITCH_ESL_PASSWORD` | ESL password (default `ClueCon` — change in production) |
| `FREESWITCH_GATEWAY_DIR` | Directory for gateway XML files (default `/var/callspsy/gateways`) |

## Scripts

```bash
npm run start:dev      # Watch mode development server
npm run start:debug    # Debug mode with inspector
npm run build          # Compile TypeScript → dist/
npm start              # Run compiled output (dist/src/main)
npm run lint           # ESLint
npm test               # Jest unit tests
npm run test:cov       # Test coverage report
npx prisma studio      # Visual DB browser
npx prisma migrate dev # Create a new migration (dev only)
```

## Docker

Multi-stage build: `deps` → `builder` → `production`

```bash
# Build production image
docker build --target production -t callspsy-backend:latest .

# Run with docker compose (recommended)
COMPOSE_PROJECT_NAME=callspsy docker compose up -d backend
```

The production image:
- Uses `node:20-alpine` with OpenSSL installed
- Runs as non-root user `nestjs`
- Copies Prisma client from builder stage (required — prod deps don't include `prisma generate`)
- Healthcheck: `wget -qO- http://127.0.0.1:3001/health`
