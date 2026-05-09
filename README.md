# CallsPsy — Voice Broadcasting Platform

<div align="center">

<img src="https://img.shields.io/badge/CallsPsy-Voice%20Broadcasting-6366f1?style=for-the-badge" />

**Launch outbound voice campaigns at scale. Connect your own SIP trunk, dial thousands of contacts, and track every call in real time.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-callspsy.com-6366f1?style=flat-square)](https://callspsy.com)
[![Status](https://img.shields.io/badge/Status-Production%20Ready-22c55e?style=flat-square)](#)

</div>

---

## What is CallsPsy?

CallsPsy is a cloud-based outbound voice broadcasting SaaS. You bring your SIP credentials, upload contacts and an audio message, and CallsPsy handles everything else — dialing, answering machine detection, real-time monitoring, and analytics.

### Key Features

| Feature | Description |
|---------|-------------|
| **Voice Campaigns** | Dial thousands of contacts automatically with configurable concurrency and call rate |
| **Answering Machine Detection** | Automatically detect human vs voicemail — play audio to humans, drop a voicemail, or hang up |
| **Real-time Dashboard** | Watch every call as it happens with live counters, AMD results, and answer rates |
| **CSV Contact Import** | Upload any CSV — phone numbers are validated, deduplicated, and opt-out checked automatically |
| **Audio Management** | Upload MP3 or WAV files, preview in-browser, manage your library |
| **Campaign Analytics** | Answer rate, human rate, AMD breakdown, avg duration, total talk time, call quality (MOS) |
| **SIP Account Management** | Connect any SIP trunk provider — TLS/SRTP encryption supported |
| **Webhooks** | Fire HTTP callbacks to your CRM or backend when calls answer or complete |
| **CSV Export** | Download full call results for any campaign |
| **Multi-user** | Role-based access — admin and user roles |

---

## Quick Start

### Prerequisites

- Ubuntu 20.04 / 22.04 (or any modern Linux)
- 4 GB RAM minimum (8 GB recommended)
- A SIP trunk account (any SIP provider)

### One-Command Deploy

```bash
git clone https://github.com/callspsy/callspsy.git
cd callspsy
sudo ./setup.sh
```

That's it. The setup script installs Docker, generates secure secrets, runs database migrations, and starts all services. Takes about 5–10 minutes on first run.

**With a custom domain:**
```bash
sudo ./setup.sh --domain app.callspsy.com
```

Access the dashboard at `http://YOUR_IP:3000` after setup completes.

---

## Running Locally (Development)

```bash
# Install dependencies
cd apps/backend && npm install
cd ../frontend && npm install

# Start infrastructure (database + cache)
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d postgres redis

# Run backend
cd apps/backend && npm run start:dev   # http://localhost:3001

# Run frontend
cd apps/frontend && npm run dev         # http://localhost:3000
```

Copy `.env.example` to `.env` and fill in at minimum `JWT_SECRET`, `JWT_REFRESH_SECRET`, `DB_PASSWORD`, `REDIS_PASSWORD`, and `DATABASE_URL`.

---

## Connecting Your SIP Account

1. Go to **SIP Accounts** in the dashboard
2. Click **Add SIP Account**
3. Enter your SIP server, username, and password
4. Click Save — CallsPsy will register and show the status (takes 5–10 seconds)
5. Click **Test Connection** to verify before running campaigns

CallsPsy supports all standard SIP trunk providers. TLS transport and SRTP encryption are supported automatically.

---

## Running a Campaign

1. **Upload Contacts** — Contacts → New List → import a CSV with a `phone` column
2. **Upload Audio** — Audio Files → drag and drop an MP3 or WAV (max 50 MB)
3. **Create Campaign** — Campaigns → New Campaign → select SIP account, contact list, audio file
4. **Configure** — set concurrency (simultaneous calls), call rate (per second), and AMD action
5. **Start** — click the ▶ button and watch the live monitor

---

## Project Structure

```
callspsy/
├── apps/
│   ├── backend/     NestJS 10 API + WebSocket server
│   └── frontend/    Next.js 14 dashboard
├── packages/
│   └── shared/      Shared TypeScript types
├── infra/           Server configuration (nginx, SSL)
├── scripts/         Utility scripts
├── docker-compose.yml
└── setup.sh         One-click deploy
```

---

## API Reference

Full interactive API documentation: `http://YOUR_IP:3001/api/docs`

### Authentication
```bash
POST /api/auth/login     # { email, password } → { accessToken, refreshToken, user }
POST /api/auth/register  # { email, password, firstName, lastName }
POST /api/auth/refresh   # { refreshToken } → { accessToken, refreshToken }
```

### Core Endpoints
```bash
# SIP Accounts
POST   /api/sip-accounts
GET    /api/sip-accounts
POST   /api/sip-accounts/:id/test
POST   /api/sip-accounts/test-credentials

# Campaigns
POST   /api/campaigns
POST   /api/campaigns/:id/start
POST   /api/campaigns/:id/pause
POST   /api/campaigns/:id/stop
GET    /api/campaigns/:id/call-logs
GET    /api/campaigns/:id/export       # CSV download

# Contacts
POST   /api/contacts/lists
POST   /api/contacts/lists/:id/import  # CSV upload
GET    /api/contacts/lists/:id/contacts

# Audio Files
POST   /api/audio-files/upload
GET    /api/audio-files/:id/stream

# Webhooks
POST   /api/webhooks
GET    /api/webhooks/events            # Supported event types
```

### WebSocket Events
```javascript
// Connect
const socket = io('http://localhost:3001', { auth: { token: accessToken } })

// Subscribe to campaign updates
socket.emit('join:campaign', { campaignId })

// Listen for events
socket.on('call:hangup',        data => { /* status, duration, amdResult */ })
socket.on('campaign:progress',  data => { /* dialedCount, total, activeCalls */ })
socket.on('campaign:completed', data => { /* final stats */ })
```

---

## Environment Variables

Copy `.env.example` to `.env`. Required variables:

| Variable | Description |
|----------|-------------|
| `JWT_SECRET` | Secret for access tokens (32+ chars) |
| `JWT_REFRESH_SECRET` | Secret for refresh tokens (different from above) |
| `DB_PASSWORD` | PostgreSQL password |
| `DATABASE_URL` | Full PostgreSQL connection string |
| `REDIS_PASSWORD` | Redis password |

Optional:

| Variable | Description |
|----------|-------------|
| `DOMAIN` | Your domain (e.g. `app.callspsy.com`) |
| `MAIL_HOST` / `MAIL_USER` / `MAIL_PASS` | SMTP for email verification |
| `STRIPE_SECRET_KEY` | Enable billing/subscriptions |
| `PUBLIC_IP` | Server's public IP (auto-detected by setup.sh) |

---

## Management Commands

```bash
make up          # Start all services
make down        # Stop all services
make logs        # Tail all logs
make logs-backend
make migrate     # Run database migrations
make backup      # Export database
make status      # Service health overview
make ssl-certbot # Get SSL certificate (requires domain)
```

---

## Troubleshooting

**SIP account stays "Unregistered"**
- Double-check credentials — wrong password is the most common cause
- Make sure your server's IP is whitelisted in your SIP provider portal
- Verify the SIP server hostname resolves correctly

**Calls fail immediately**
- Verify the SIP account is Registered before starting a campaign
- Check the System Status page — all services must be green
- Make sure firewall allows outbound calls

**Audio doesn't play**
- The audio file must be in READY status
- MP3 and WAV are supported; WAV 8kHz mono is most compatible

**No audio on connected call**
- This is usually a network/firewall issue — ensure UDP ports 10000–20000 are open for RTP

---

## License

MIT © 2026 CallsPsy
