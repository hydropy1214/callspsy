# CallsPsy — Outbound Voice Broadcasting Platform

<div align="center">

<img src="https://img.shields.io/badge/CallsPsy-Voice%20Broadcasting-6366f1?style=for-the-badge" />

**Bring your own SIP trunk. Run outbound voice campaigns at any scale. Pay only for the parallel dialing power you need.**

[![Status](https://img.shields.io/badge/Status-Production%20Ready-22c55e?style=flat-square)](#)
[![Node](https://img.shields.io/badge/Node-20.x-339933?style=flat-square)](#)
[![NestJS](https://img.shields.io/badge/NestJS-10.x-ea2845?style=flat-square)](#)
[![Next.js](https://img.shields.io/badge/Next.js-14.x-000000?style=flat-square)](#)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?style=flat-square)](#)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square)](#)

</div>

---

## What is CallsPsy?

CallsPsy is a production-ready, self-hosted SaaS platform for running outbound voice campaigns. You connect your own SIP provider (Vonage, Twilio SIP, Plivo, Bandwidth, or any standard SIP trunk), upload your contact list and audio message, and CallsPsy handles the rest — dialing, AMD, voicemail drop, live monitoring, webhooks, and analytics.

**You pay your SIP provider for call minutes. CallsPsy charges only for the number of simultaneous calls you want running.**

---

## Table of Contents

- [Features](#features)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Ubuntu production setup](#ubuntu-production-setup)
- [Quick reference — setup.sh](#quick-reference--setupsh)
- [HTTPS (Let's Encrypt)](#https-lets-encrypt)
- [After install checklist](#after-install-checklist)
- [Local Development](#local-development)
- [Docker Services](#docker-services)
- [Environment Variables](#environment-variables)
- [Pricing Plans](#pricing-plans)
- [API Reference](#api-reference)
- [WebSocket Events](#websocket-events)
- [SIP Configuration](#sip-configuration)
- [Management Commands](#management-commands)
- [Troubleshooting](#troubleshooting)

---

## Features

| Feature | Description |
|---------|-------------|
| **Bring Your Own SIP** | Connect any SIP trunk — Vonage Edge, Twilio, Plivo, Bandwidth, custom PBX |
| **Parallel Dialing** | Run 2 to 250+ simultaneous calls; speed scales with your plan |
| **Answering Machine Detection** | Detect human vs voicemail, play different audio or drop a voicemail |
| **Voicemail Drop** | Queue a pre-recorded message when a machine answers |
| **Press-1 Campaigns** | IVR-style campaigns that route callers who press a digit |
| **Real-time Live Monitor** | Watch every active call, see AMD results and answer rates as they happen |
| **CSV Contact Import** | Upload any CSV — phones are validated, deduplicated, and formatted automatically |
| **Audio Management** | Upload MP3 or WAV, preview in-browser, manage your audio library |
| **Campaign Analytics** | Answer rate, human rate, AMD breakdown, avg duration, total talk time, MOS score |
| **Webhooks** | Fire HTTP callbacks to your CRM when calls answer, complete, or fail |
| **CSV Export** | Download full per-call results for any campaign |
| **Multi-user** | Admin and user roles per organization |
| **TLS/SRTP Support** | Encrypted SIP signaling and media — Vonage Edge and similar providers just work |
| **Billing System** | Stripe-powered subscription management with plan enforcement |

---

## Architecture

```
                    ┌─────────────────────────────────────┐
                    │           callspsy.com               │
                    │         Nginx (port 80/443)          │
                    └────────────┬──────────────┬──────────┘
                                 │              │
                    ┌────────────▼──┐  ┌────────▼──────────┐
                    │  Next.js 14   │  │   NestJS 10 API    │
                    │  :3000        │  │   :3001            │
                    │  (Frontend)   │  │   REST + WebSocket │
                    └───────────────┘  └────────┬──────────┘
                                                │
                         ┌──────────────────────┼─────────────────────┐
                         │                      │                     │
               ┌─────────▼────┐      ┌──────────▼──────┐   ┌─────────▼──────┐
               │  PostgreSQL  │      │     Redis        │   │  FreeSWITCH    │
               │  :5432       │      │     :6379        │   │  ESL :8021     │
               │  (Data)      │      │  (Queue/Cache)   │   │  SIP :5060/80  │
               └──────────────┘      └─────────────────┘   └────────────────┘
                                                                     │
                                                            ┌────────▼────────┐
                                                            │  Your SIP Trunk │
                                                            │  (Vonage, etc.) │
                                                            └─────────────────┘
```

**Key design decisions:**
- FreeSWITCH and Kamailio run with `network_mode: host` — required for SIP/RTP NAT traversal
- BullMQ (Redis-backed) handles campaign job queuing and retry logic
- The backend writes gateway XML files; FreeSWITCH hot-reloads them via ESL `sofia rescan`
- For local dev without FreeSWITCH, `scripts/mock-esl-server.js` simulates the full ESL protocol

---

## Project Structure

```
callspsy/
├── apps/
│   ├── backend/                       NestJS 10 REST API + WebSocket server
│   │   ├── src/
│   │   │   ├── main.ts                Bootstrap (CORS, Swagger, rate limit, validation)
│   │   │   ├── app.module.ts          Root module wiring
│   │   │   ├── health.controller.ts   GET /health
│   │   │   ├── filters/
│   │   │   │   └── global-exception.filter.ts
│   │   │   ├── gateways/
│   │   │   │   ├── websocket.gateway.ts   Socket.IO event gateway
│   │   │   │   └── websocket.module.ts
│   │   │   ├── guards/
│   │   │   │   └── user-throttler.guard.ts
│   │   │   ├── modules/
│   │   │   │   ├── analytics/         Campaign analytics & reporting
│   │   │   │   ├── audio-files/       Audio upload, storage, streaming
│   │   │   │   ├── auth/              JWT auth, refresh tokens, password reset, email
│   │   │   │   │   ├── dto/           login, register, forgot-password, reset-password
│   │   │   │   │   ├── guards/        JwtAuthGuard
│   │   │   │   │   └── strategies/    jwt, jwt-refresh, local
│   │   │   │   ├── billing/           Stripe subscriptions, plan enforcement
│   │   │   │   ├── campaigns/         Campaign CRUD, start/pause/stop, call logs
│   │   │   │   │   ├── dto/           create-campaign, update-campaign
│   │   │   │   │   └── campaign.processor.ts  BullMQ job processor
│   │   │   │   ├── contacts/          Contact lists, CSV import, dedup, validation
│   │   │   │   ├── dialer/            Call origination, AMD, voicemail drop logic
│   │   │   │   ├── live-monitor/      Real-time active call stats
│   │   │   │   ├── recordings/        Call recording management
│   │   │   │   ├── sip-accounts/      SIP credential management, registration test
│   │   │   │   │   └── dto/           create-sip-account, update-sip-account
│   │   │   │   ├── system/            System status, ping, ESL health
│   │   │   │   ├── users/             User profile, org management
│   │   │   │   └── webhooks/          Outbound webhook delivery, HMAC signing
│   │   │   │       └── dto/           webhook.dto
│   │   │   ├── prisma/
│   │   │   │   ├── prisma.module.ts
│   │   │   │   └── prisma.service.ts
│   │   │   └── services/
│   │   │       ├── crypto/            Password hashing, token generation
│   │   │       └── sip/
│   │   │           ├── freeswitch-esl.service.ts   ESL connection + event bus
│   │   │           ├── gateway-manager.service.ts  Gateway XML write + sofia rescan
│   │   │           ├── sip-test.service.ts         Pre-flight credential checker
│   │   │           ├── sip.service.ts              Call origination, uuid_kill
│   │   │           └── sip.module.ts
│   │   ├── prisma/
│   │   │   ├── schema.prisma          DB schema (17 models, 7 billing plans)
│   │   │   └── seed.ts                Dev seed data
│   │   ├── Dockerfile                 Multi-stage: deps → builder → production
│   │   ├── nest-cli.json
│   │   ├── tsconfig.json
│   │   └── package.json
│   │
│   └── frontend/                      Next.js 14 App Router UI
│       ├── src/
│       │   ├── app/
│       │   │   ├── page.tsx               Landing page (pricing, FAQ, features)
│       │   │   ├── layout.tsx             Root layout (fonts, metadata, providers)
│       │   │   ├── globals.css            Tailwind base + CSS variables
│       │   │   ├── providers.tsx          QueryClient, Toaster, ThemeProvider
│       │   │   ├── (auth)/                Auth route group (no sidebar)
│       │   │   │   ├── layout.tsx
│       │   │   │   ├── login/page.tsx
│       │   │   │   ├── signup/page.tsx     Plan-aware, Suspense-wrapped
│       │   │   │   └── forgot-password/page.tsx
│       │   │   ├── (dashboard)/           Dashboard route group (with sidebar)
│       │   │   │   ├── layout.tsx
│       │   │   │   ├── dashboard/page.tsx  Stats, live calls, recent events
│       │   │   │   ├── campaigns/
│       │   │   │   │   ├── page.tsx        Campaign list + create
│       │   │   │   │   └── [id]/page.tsx   Campaign detail + live monitor
│       │   │   │   ├── contacts/page.tsx   Contact lists + CSV import
│       │   │   │   ├── audio-files/page.tsx
│       │   │   │   ├── sip-accounts/page.tsx  SIP CRUD + test credentials
│       │   │   │   ├── live-monitor/page.tsx
│       │   │   │   ├── analytics/page.tsx
│       │   │   │   ├── reports/page.tsx
│       │   │   │   ├── recordings/page.tsx
│       │   │   │   ├── dialer/page.tsx
│       │   │   │   ├── billing/page.tsx    Plan info + cancel subscription
│       │   │   │   ├── settings/page.tsx
│       │   │   │   └── status/page.tsx     System health checks
│       │   │   ├── (legal)/               Footer legal pages
│       │   │   │   ├── layout.tsx
│       │   │   │   ├── privacy/page.tsx
│       │   │   │   ├── terms/page.tsx
│       │   │   │   └── gdpr/page.tsx
│       │   │   └── contact/page.tsx        Enterprise contact form
│       │   ├── components/
│       │   │   ├── layout/
│       │   │   │   ├── Sidebar.tsx         Collapsible navigation
│       │   │   │   └── TopBar.tsx          User menu, notifications
│       │   │   ├── dashboard/
│       │   │   │   ├── StatsCard.tsx
│       │   │   │   ├── CallsChart.tsx
│       │   │   │   ├── LiveCallsWidget.tsx
│       │   │   │   ├── RecentEvents.tsx
│       │   │   │   └── RtpQualityWidget.tsx
│       │   │   ├── campaigns/
│       │   │   │   └── CreateCampaignModal.tsx
│       │   │   ├── sip-accounts/
│       │   │   │   └── AddSipAccountModal.tsx
│       │   │   ├── ErrorBoundary.tsx
│       │   │   └── OfflineBanner.tsx
│       │   ├── hooks/
│       │   │   └── useLiveStats.ts        WebSocket stats hook
│       │   ├── lib/
│       │   │   ├── api.ts                 Axios instance + interceptors
│       │   │   └── utils.ts               cn(), formatters
│       │   └── store/
│       │       └── auth.store.ts          Zustand auth state
│       ├── public/
│       │   └── favicon.svg
│       ├── Dockerfile                     Multi-stage: deps → builder → production
│       ├── next.config.js                 Standalone output, API rewrites
│       ├── tailwind.config.ts
│       └── package.json
│
├── packages/
│   └── shared/                        Shared TypeScript types
│       ├── src/
│       │   └── types.ts               Common interfaces (Campaign, Contact, SipAccount…)
│       └── package.json
│
├── infra/
│   ├── freeswitch/                    FreeSWITCH SIP media server
│   │   ├── Dockerfile
│   │   ├── docker-entrypoint.sh
│   │   ├── conf/
│   │   │   ├── autoload_configs/
│   │   │   │   ├── sofia.conf.xml     SIP profile (TLS, SRTP, NAT)
│   │   │   │   ├── event_socket.conf.xml
│   │   │   │   ├── modules.conf.xml
│   │   │   │   ├── lua.conf.xml
│   │   │   │   ├── acl.conf.xml
│   │   │   │   └── switch.conf.xml
│   │   │   ├── dialplan/
│   │   │   │   └── callspsy_outbound.xml
│   │   │   └── sip_profiles/
│   │   │       └── gateways/
│   │   │           └── vonage-edge.xml
│   │   └── scripts/
│   │       ├── amd.lua               Answering machine detection
│   │       ├── call_complete.lua     Post-call webhook + DB update
│   │       └── startup.lua
│   ├── kamailio/                      Kamailio SIP proxy
│   │   ├── Dockerfile
│   │   ├── docker-entrypoint.sh
│   │   ├── kamailio.cfg
│   │   └── dispatcher.list
│   ├── nginx/                         Reverse proxy + SSL
│   │   ├── nginx.conf
│   │   └── conf.d/
│   │       └── callspsy.conf
│   ├── coturn/                        STUN/TURN server
│   │   └── turnserver.conf
│   └── rtpengine/                     RTP media relay
│
├── scripts/
│   ├── mock-esl-server.js             Local dev FreeSWITCH ESL simulator
│   ├── ssl-bootstrap-selfsigned.sh    TLS placeholder on Docker nginx_ssl volume
│   ├── ssl-certbot-webroot.sh         Let's Encrypt (webroot) + PEM copy for nginx
│   ├── get-ssl-cert.sh                Interactive wrapper → ssl-certbot-webroot.sh
│   ├── check-sip.sh                   SIP connectivity diagnostic
│   ├── test-calls.sh                  Bulk call test script
│   ├── health-check.sh                Service health checker
│   └── postgres-init.sql              DB init SQL (extensions, roles)
│
├── docs/
│   └── aws-deployment.md             AWS EC2 deployment guide
│
├── docker-compose.yml                Production stack (10 services)
├── docker-compose.dev.yml            Dev overrides (hot reload, bind mounts)
├── Makefile                          Convenience targets (up, down, logs, migrate…)
├── ecosystem.config.js               PM2 config (alternative to Docker)
├── setup.sh                          One-click deploy script
├── .env.example                      Environment variable template
├── package.json                      npm workspaces root
├── AGENTS.md                         AI agent instructions
└── README.md                         ← You are here
```

---

## Ubuntu production setup

These steps assume a **fresh Ubuntu Server 22.04 LTS** (or **20.04**) with `sudo` access. Other Debian-based distros usually work if Docker installs cleanly.

### 1. Server requirements

| Resource | Minimum | Recommended (voice + campaigns) |
|----------|---------|----------------------------------|
| RAM | 4 GB | 8 GB+ |
| Disk | 25 GB free | 40 GB+ SSD |
| CPU | 2 vCPU | 4+ vCPU |
| Network | Static public IPv4 | Same + DNS to your domain |

### 2. Open ports

**Always:** TCP **22** (SSH), **80** (HTTP — redirects + Let's Encrypt), **443** (HTTPS).

**For outbound SIP/RTP:** allow **outbound** UDP/TCP as needed; **inbound** SIP/media depends on your topology — see [SIP Configuration](#sip-configuration) and `docs/aws-deployment.md`.

On Ubuntu with **UFW**, `setup.sh` configures this when **not** using `--skip-firewall`. On **AWS / GCP / Azure**, configure **security groups / firewall rules** yourself and run:

```bash
sudo ./setup.sh --domain yourdomain.com --skip-firewall
```

### 3. Prepare the server

```bash
sudo apt-get update
sudo apt-get install -y git curl ca-certificates
```

Clone **your** repository (replace with your GitHub URL):

```bash
git clone https://github.com/YOUR_USERNAME/YOUR_REPO.git
cd YOUR_REPO
```

### 4. Run the installer

**Recommended:** pass your public site domain so `.env` gets correct `APP_URL`, `FRONTEND_URL`, and `NEXT_PUBLIC_*` URLs:

```bash
sudo ./setup.sh --domain callspsy.com
```

**AWS / cloud with security groups** (skip local UFW):

```bash
sudo ./setup.sh --domain callspsy.com --skip-firewall
```

**Already have Docker** and only want to skip Docker install:

```bash
sudo ./setup.sh --domain callspsy.com --skip-deps
```

**Bare IP only** (no HTTPS domain in `.env` yet):

```bash
sudo ./setup.sh
```

The script will:

1. Install **Docker Engine** + **Compose plugin** (unless `--skip-deps`)
2. Optionally configure **UFW** (unless AWS detected or `--skip-firewall`)
3. Detect **public IP**, generate secrets, write **`.env`**
4. Pull/build images, start **PostgreSQL**, **Redis**, telephony stack, **backend**, **frontend**, **nginx**
5. Run **`prisma migrate deploy`** and seed **demo@callspsy.com** / **demo123456**
6. Run **`scripts/ssl-bootstrap-selfsigned.sh`** so **nginx** has TLS files on the **`nginx_ssl`** volume (browser warning until real certs — next section)

Full logs are appended to **`setup.log`** in the repo root.

---

## Quick reference — setup.sh

| Flag | Meaning |
|------|---------|
| `--domain example.com` | Sets HTTPS URLs in `.env` for `example.com` |
| `--ip x.x.x.x` | Force public IP (if auto-detect is wrong) |
| `--skip-firewall` | Do not change UFW; use cloud SG rules |
| `--skip-deps` | Assume Docker is already installed |
| `--force` | Re-run aggressive reinstall paths (see script) |
| `--dev` | Skip FreeSWITCH/Kamailio/RTPengine/Coturn; use for **web-only** testing on the server |
| `-h` / `--help` | Usage |

---

## HTTPS (Let's Encrypt)

Nginx reads **`fullchain.pem`** and **`privkey.pem`** from the **`nginx_ssl` Docker volume** (not from files under `./infra/nginx/ssl` on the host).

1. Point DNS **A** records **callspsy.com** and **www.callspsy.com** to this server (or your apex + **CNAME** for `www`).
2. Ensure port **80** is reachable from the internet (Certbot **webroot** challenge).
3. Optional: set `SSL_EMAIL=you@company.com` in `.env`.
4. Run:

```bash
bash scripts/ssl-certbot-webroot.sh
# or: bash scripts/get-ssl-cert.sh --email you@company.com
# or: make ssl-certbot
```

Staging / dry-run CA:

```bash
CERTBOT_STAGING=1 bash scripts/ssl-certbot-webroot.sh
```

Replace bootstrap certs anytime after issuance; reload is handled at the end of the script.

---

## After install checklist

- [ ] Open **`https://your-domain`** (or `http://YOUR_IP` if no domain yet).
- [ ] Sign in with seeded demo user or register a new account.
- [ ] **Dashboard → System Status** — PostgreSQL, Redis, ESL/FreeSWITCH healthy for campaigns.
- [ ] Add a **SIP account** and confirm registration shows **REGISTERED** where applicable.
- [ ] Change **demo** password; configure **SMTP** (`MAIL_*` in `.env`) for password reset email.
- [ ] Configure **Stripe** keys if you use billing (`STRIPE_*` in `.env`).
- [ ] **Git:** push changes with a [Personal Access Token](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens) or SSH — HTTPS push needs credentials.

---

## Local Development

Use this workflow on your laptop or CI — **not** the path used by `./setup.sh` on a production VPS (see **[Ubuntu production setup](#ubuntu-production-setup)**).

### 1. Install Dependencies

```bash
# Install all workspace packages from repo root
npm install

# Or individually:
cd apps/backend && npm install
cd apps/frontend && npm install
```

### 2. Set Up Environment

```bash
cp .env.example .env
# Edit .env — at minimum set:
#   JWT_SECRET, JWT_REFRESH_SECRET (32+ random chars each)
#   DB_PASSWORD, REDIS_PASSWORD
```

### 3. Start Infrastructure

```bash
# Start PostgreSQL and Redis in Docker
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d postgres redis
```

### 4. Run Database Migrations

```bash
cd apps/backend
npx prisma migrate deploy
# Optional: seed with demo data
npx prisma db seed
```

### 5. Start the Mock ESL Server

The mock ESL server simulates FreeSWITCH locally — required for SIP account tests and campaign runs without a real FreeSWITCH instance.

```bash
node scripts/mock-esl-server.js
# Listens on 0.0.0.0:8021, password: ClueCon
```

### 6. Start the Applications

```bash
# Terminal 1 — Backend
cd apps/backend && npm run start:dev    # http://localhost:3001
#                                        Swagger: http://localhost:3001/api/docs

# Terminal 2 — Frontend
cd apps/frontend && npm run dev         # http://localhost:3000
```

---

## Docker Services

All services are defined in `docker-compose.yml`. The full production stack:

| Container | Image | Port | Purpose |
|-----------|-------|------|---------|
| `callspsy_backend` | `callspsy-backend` (local build) | `3001` | NestJS REST API + WebSocket |
| `callspsy_frontend` | `callspsy-frontend` (local build) | `3000` | Next.js production server |
| `callspsy_postgres` | `postgres:16-alpine` | `5432` (localhost only) | Primary database |
| `callspsy_redis` | `redis:7-alpine` | `6379` (localhost only) | Job queue + cache |
| `callspsy_nginx` | `nginx:1.25-alpine` | `80`, `443` | Reverse proxy + TLS termination |
| `callspsy_certbot` | `certbot/certbot` | — | SSL certificate renewal |
| `callspsy_freeswitch` | `callspsy-freeswitch` (local build) | host | SIP media server (network_mode: host) |
| `callspsy_kamailio` | `callspsy-kamailio` (local build) | host | SIP proxy (network_mode: host) |
| `callspsy_rtpengine` | `callspsy-rtpengine` (local build) | host | RTP media relay |
| `callspsy_coturn` | `coturn/coturn` | `3478` | STUN/TURN (WebRTC NAT traversal) |

> **Compose network:** `docker-compose.yml` pins static IPs on **`callspsy_net`** (`172.20.0.0/24`). If Docker reports **“Pool overlaps”**, change `ipam.config` to a free `/24` (for example `172.21.0.0/24`, gateway `172.21.0.1`) and update every **`172.20.0.*`** address in that file (including **`DATABASE_URL`** / **`REDIS_HOST`** overrides on the **backend** service) so they stay on the new subnet.

> **Note:** FreeSWITCH, Kamailio, and RTPengine use `network_mode: host`. This is a hard requirement — SIP signaling and RTP media will break behind a Docker bridge network due to NAT.

### Networking

All bridge-mode containers share the `callspsy_net` network (`172.20.0.0/24`):

| Container | Static IP |
|-----------|-----------|
| `callspsy_postgres` | `172.20.0.10` |
| `callspsy_redis` | `172.20.0.11` |
| `callspsy_backend` | `172.20.0.20` |
| `callspsy_frontend` | `172.20.0.21` |
| `callspsy_nginx` | `172.20.0.22` |

---

## Environment Variables

Copy `.env.example` to `.env` before starting. The `setup.sh` script auto-generates secure values.

### Required

| Variable | Description | Example |
|----------|-------------|---------|
| `JWT_SECRET` | Access token secret (32+ chars) | `openssl rand -base64 48` |
| `JWT_REFRESH_SECRET` | Refresh token secret (different from above) | `openssl rand -base64 48` |
| `DB_PASSWORD` | PostgreSQL password | `str0ng_pass_here` |
| `DATABASE_URL` | Full Postgres connection string | `postgresql://callspsy:pass@postgres:5432/callspsy_db` |
| `REDIS_PASSWORD` | Redis password | `str0ng_redis_pass` |
| `FREESWITCH_ESL_PASSWORD` | FreeSWITCH ESL password | `ClueCon` (change in production) |

### Application

| Variable | Default | Description |
|----------|---------|-------------|
| `NODE_ENV` | `production` | `production` or `development` |
| `APP_PORT` | `3001` | Backend port |
| `APP_URL` | `https://callspsy.com` | Public backend URL |
| `FRONTEND_URL` | `https://callspsy.com` | CORS allowed origin |
| `DOMAIN` | `callspsy.com` | Your domain |
| `PUBLIC_IP` | — | Server public IP (auto-detected by setup.sh) |

### Email (optional — for password reset)

| Variable | Description |
|----------|-------------|
| `MAIL_HOST` | SMTP server hostname |
| `MAIL_PORT` | SMTP port (587 for TLS) |
| `MAIL_USER` | SMTP username |
| `MAIL_PASS` | SMTP password |
| `MAIL_FROM` | Sender address (e.g. `noreply@callspsy.com`) |

### Stripe (optional — for billing)

| Variable | Description |
|----------|-------------|
| `STRIPE_SECRET_KEY` | Stripe secret key (`sk_live_...`) |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |
| `STRIPE_PRICE_STARTER` | Stripe Price ID for Starter plan |
| `STRIPE_PRICE_GROWTH` | Stripe Price ID for Growth plan |
| `STRIPE_PRICE_SCALE` | Stripe Price ID for Scale plan |
| `STRIPE_PRICE_PRO` | Stripe Price ID for Pro plan |

### Frontend

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_API_URL` | Backend URL accessible from the browser |
| `NEXT_PUBLIC_WS_URL` | WebSocket URL (same as API URL in most deployments) |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe publishable key (`pk_live_...`) |

---

## Pricing Plans

CallsPsy is built around **parallel call capacity** and optional Stripe billing. Marketing copy on the landing page may summarize tiers; **authoritative limits** for enforcement live in the backend (`PLAN_DETAILS` in `apps/backend/src/modules/billing/billing.service.ts`). Adjust there if your commercial packaging changes.

| Plan | Price | Parallel Calls | SIP Accounts |
|------|-------|---------------|--------------|
| Free | $0/mo | 2 | 1 |
| Starter | $49/mo | 10 | 2 |
| Growth | $99/mo | 30 | 5 |
| Scale | $165/mo | 60 | 10 |
| Pro | $249/mo | 100 | Unlimited |
| Enterprise | Custom | 250+ | Unlimited |

**Add-ons** (monthly):
- Extra 25 parallel calls: $49
- Extra 50 parallel calls: $89
- Extra 100 parallel calls: $149
- White label dashboard: $199
- Custom domain: $49
- Call recording: $49
- Advanced compliance tools: $99
- Dedicated server: custom pricing

---

## API Reference

Interactive docs available at: `http://YOUR_SERVER:3001/api/docs`

### Authentication

```bash
POST /api/auth/register    # { firstName, lastName, email, password, organizationName }
POST /api/auth/login       # { email, password } → { accessToken, refreshToken, user }
POST /api/auth/refresh     # { refreshToken } → { accessToken, refreshToken }
POST /api/auth/logout
GET  /api/auth/me          # Current user profile
POST /api/auth/forgot-password   # { email }
POST /api/auth/reset-password    # { token, newPassword }
```

### SIP Accounts

```bash
GET    /api/sip-accounts
POST   /api/sip-accounts          # Create + write gateway XML
GET    /api/sip-accounts/:id
PATCH  /api/sip-accounts/:id
DELETE /api/sip-accounts/:id
POST   /api/sip-accounts/:id/test              # Test saved account registration
POST   /api/sip-accounts/test-credentials      # Pre-flight test (no save required)
```

### Campaigns

```bash
GET    /api/campaigns             # List (paginated)
POST   /api/campaigns             # Create
GET    /api/campaigns/:id
PATCH  /api/campaigns/:id
DELETE /api/campaigns/:id
POST   /api/campaigns/:id/start
POST   /api/campaigns/:id/pause
POST   /api/campaigns/:id/resume
POST   /api/campaigns/:id/stop
GET    /api/campaigns/:id/call-logs    # Per-call results (paginated)
GET    /api/campaigns/:id/export       # CSV download of all call results
```

### Contacts

```bash
GET    /api/contacts/lists
POST   /api/contacts/lists
GET    /api/contacts/lists/:id
DELETE /api/contacts/lists/:id
POST   /api/contacts/lists/:id/import    # Multipart CSV upload
GET    /api/contacts/lists/:id/contacts  # Paginated contacts
DELETE /api/contacts/:id
```

### Audio Files

```bash
GET    /api/audio-files
POST   /api/audio-files/upload           # Multipart file upload (MP3/WAV)
GET    /api/audio-files/:id
DELETE /api/audio-files/:id
GET    /api/audio-files/:id/stream       # Streaming playback
```

### Webhooks

```bash
GET    /api/webhooks
POST   /api/webhooks
GET    /api/webhooks/:id
PUT    /api/webhooks/:id
DELETE /api/webhooks/:id
POST   /api/webhooks/:id/test            # Send a test payload
PATCH  /api/webhooks/:id/rotate-secret  # Rotate HMAC signing secret
GET    /api/webhooks/events              # List of supported event types
```

### Billing

```bash
GET    /api/billing/plans                # All available plans + features
GET    /api/billing/subscription         # Current subscription
POST   /api/billing/checkout             # Create Stripe checkout session
POST   /api/billing/cancel               # Cancel at period end
POST   /api/billing/webhook              # Stripe webhook handler
```

### Analytics & Reports

```bash
GET    /api/analytics/overview           # Aggregate stats across all campaigns
GET    /api/analytics/campaigns/:id      # Per-campaign detailed analytics
GET    /api/analytics/timeline           # Calls over time (hourly/daily)
```

### System

```bash
GET    /health                           # { status, database, timestamp }
GET    /api/system/ping                  # ESL connectivity check
GET    /api/system/status                # All service health (DB, Redis, ESL)
```

---

## WebSocket Events

Connect using Socket.IO with a JWT bearer token:

```javascript
import { io } from 'socket.io-client'

const socket = io('https://callspsy.com', {
  auth: { token: accessToken }
})

// Subscribe to a campaign's live events
socket.emit('join:campaign', { campaignId: 'uuid' })

// Real-time call events
socket.on('call:answer',    data => { /* uuid, contactId, callerId */ })
socket.on('call:hangup',    data => { /* uuid, duration, amdResult, disposition */ })
socket.on('call:amd',       data => { /* uuid, result: 'HUMAN' | 'MACHINE' */ })
socket.on('call:progress',  data => { /* uuid, state */ })

// Campaign events
socket.on('campaign:progress',  data => { /* dialedCount, total, activeCalls, answerRate */ })
socket.on('campaign:completed', data => { /* final stats summary */ })
socket.on('campaign:paused',    data => { /* pausedAt */ })
socket.on('campaign:error',     data => { /* message */ })
```

---

## SIP Configuration

### Connecting Vonage Edge (TLS)

| Field | Value |
|-------|-------|
| SIP Server | `edge3-tlssbc2va.prod.vonedge.com` |
| Port | `5061` |
| Transport | `TLS` |
| Username | Your Vonage SIP username |
| Password | Your Vonage SIP password |

The frontend auto-detects Vonage Edge hostnames and pre-selects TLS + port 5061.

### General SIP Settings

| Field | Recommended |
|-------|-------------|
| Transport | `TLS` (encrypted) or `UDP` |
| Port | `5061` (TLS) or `5060` (UDP) |
| Max Concurrent Calls | Match your SIP provider's channel limit |
| Calls Per Second | Start at 1–2; increase if your provider allows |

### Firewall Requirements

For SIP/RTP to work in production, the following ports must be open:

| Port(s) | Protocol | Direction | Purpose |
|---------|----------|-----------|---------|
| 80, 443 | TCP | Inbound | HTTP/HTTPS |
| 5060 | UDP/TCP | Outbound | SIP signaling |
| 5061 | TCP | Outbound | SIP-TLS signaling |
| 10000–20000 | UDP | Both | RTP media |
| 3478 | UDP/TCP | Inbound | STUN/TURN |

---

## Management Commands

Using the included `Makefile`:

```bash
make up              # Start all services (docker compose up -d)
make down            # Stop all services
make restart         # Restart all services
make logs            # Tail all container logs
make logs-backend    # Tail backend logs only
make logs-frontend   # Tail frontend logs only
make shell-backend   # Open a shell in the backend container
make migrate         # Run pending Prisma migrations
make migrate-reset   # Drop and re-create the database (DESTRUCTIVE)
make backup          # Dump the database to a .sql file
make restore         # Restore from a .sql dump
make status          # Show container health overview
make ssl-certbot     # Get/renew SSL certificate via Let's Encrypt
make clean           # Remove stopped containers and dangling images
```

Direct Docker Compose commands:

```bash
# View container health
docker compose ps

# Tail specific container
docker compose logs -f backend

# Run a migration manually
docker exec callspsy_backend npx prisma migrate deploy

# Open a DB shell
docker exec -it callspsy_postgres psql -U callspsy -d callspsy_db

# Rebuild and restart a specific service
docker compose up -d --build backend
```

---

## Troubleshooting

### Docker error: “Pool overlaps with other one on this address space”

Another Docker network is already using **`172.20.0.0/24`**. Edit `docker-compose.yml` → `networks.callspsy_net.ipam.config` to an unused subnet (keep gateway as `.1`), then update every **`172.20.0.x`** reference in that file (database/redis/backend static IPs and the **`DATABASE_URL` / `REDIS_HOST` overrides** in the `backend` service environment) so they stay consistent.

### Backend stuck — Redis “NOAUTH” or DB connection refused

Ensure **`.env`** inside the repo matches running containers: **`REDIS_PASSWORD`** must match the Redis container **`--requirepass`**, and **`DATABASE_URL`** in **`backend.environment`** must point at the Postgres service IP/port your compose file defines.

### SIP Account Stays "Unregistered"
- Verify credentials in your SIP provider portal — wrong password is the most common cause
- Check that your server IP is whitelisted/allowed by your SIP provider
- For Vonage Edge: ensure you are using TLS transport on port 5061
- Run `scripts/check-sip.sh` to test connectivity from the server

### Calls Fail Immediately
- The SIP account must show **REGISTERED** before starting a campaign
- Check firewall: outbound UDP 5060/5061 and 10000–20000 must be open
- Check the System Status page — all services should be green
- FreeSWITCH logs: `docker compose logs freeswitch`

### Frontend "Cannot Connect to Backend"
- Verify `NEXT_PUBLIC_API_URL` is set correctly in `.env`
- Ensure the backend container is healthy: `docker compose ps`
- Check CORS: `FRONTEND_URL` in `.env` must match the browser's origin exactly

### "ESL Disconnected" Errors
- In production: FreeSWITCH container must be running — `docker compose logs freeswitch`
- In local dev: Run `node scripts/mock-esl-server.js` before starting the backend
- Check `FREESWITCH_ESL_PASSWORD` matches `event_socket.conf.xml`

### Database Migration Errors
```bash
cd apps/backend
npx prisma migrate status           # Check pending migrations
npx prisma migrate deploy           # Apply all pending migrations
```

### No Audio on Connected Calls
- RTP ports 10000–20000 (UDP) must be open both inbound and outbound
- Check RTPengine is running: `docker compose logs rtpengine`
- Ensure the server's `PUBLIC_IP` in `.env` is correct

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | Next.js 14 (App Router), TypeScript, Tailwind CSS, Zustand, TanStack Query, Socket.IO client |
| **Backend** | NestJS 10, TypeScript, BullMQ, Passport JWT, Socket.IO, Swagger |
| **Database** | PostgreSQL 16 (Prisma ORM) |
| **Cache / Queue** | Redis 7 (BullMQ) |
| **SIP Server** | FreeSWITCH (ESL via `modesl`) |
| **SIP Proxy** | Kamailio |
| **RTP Relay** | RTPengine |
| **STUN/TURN** | Coturn |
| **Proxy** | Nginx 1.25 |
| **Containers** | Docker + Docker Compose |
| **Billing** | Stripe |
| **Phone Validation** | libphonenumber-js |

---

## License

MIT © 2026 CallsPsy
