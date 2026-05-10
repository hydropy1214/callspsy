# Scripts

Utility scripts for development, testing, and server management.

| Script | Purpose |
|--------|---------|
| `mock-esl-server.js` | **Local dev** — simulates FreeSWITCH ESL on port 8021. Supports full auth handshake, gateway registration (REGED after 2s), `originate` commands, and `sofia rescan`. Run with `node mock-esl-server.js` before starting the backend in dev mode. |
| `check-sip.sh` | Diagnoses SIP connectivity from the server — checks DNS resolution, TCP port reachability, and TLS handshake for a given SIP host. |
| `test-calls.sh` | Sends test calls via the API to validate end-to-end call flow. |
| `health-check.sh` | Checks health of all Docker containers and API endpoints. Useful for monitoring cron jobs. |
| `get-ssl-cert.sh` | Let's Encrypt via webroot (interactive DNS check); wraps `ssl-certbot-webroot.sh`. |
| `ssl-bootstrap-selfsigned.sh` | Writes a **temporary self-signed** cert into the `nginx_ssl` Docker volume so nginx can start before real certs exist. |
| `ssl-certbot-webroot.sh` | Non-interactive Certbot (`docker compose run`) + copies PEMs for nginx. |
| `postgres-init.sql` | Initial PostgreSQL setup — creates the `callspsy` role, sets permissions, and enables required extensions (`uuid-ossp`, `pg_trgm`). |

## Mock ESL Server

The mock ESL server is required for local development without a real FreeSWITCH instance.

```bash
# Default password: ClueCon (matches FREESWITCH_ESL_PASSWORD in .env)
node scripts/mock-esl-server.js

# Custom password (if .env has a different value):
ESL_PASSWORD=your_password node scripts/mock-esl-server.js

# Custom gateway directory:
FREESWITCH_GATEWAY_DIR=/path/to/gateways node scripts/mock-esl-server.js
```

The mock server:
- Binds on `0.0.0.0:8021` — accessible from both localhost and Docker containers
- Watches the gateway directory for new XML files (auto-registers them)
- Returns `REGED` status after 2 seconds (simulates SIP registration)
- Handles `originate` commands and emits `CHANNEL_ANSWER` + `CHANNEL_HANGUP_COMPLETE` events
- Supports `sofia profile rescan` — re-scans the gateway directory on demand
