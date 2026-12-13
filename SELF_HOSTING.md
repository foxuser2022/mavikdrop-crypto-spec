# Self-Hosting Guide — Mavik Drop Stack

Mavik Drop's production stack runs as a four-service Docker Compose deployment (`redis`, `signaling`, `web`, and `coturn`) for private peer-to-peer transfers, encrypted relay fallback, and optional Offline Dead-Drop storage.

> **Hosted Service:** [https://mavikdrop.com/](https://mavikdrop.com/)

---

## Architecture Components

| Service | Purpose | Ports / Volumes |
| :--- | :--- | :--- |
| **`redis`** (`redis:7-alpine`) | Ephemeral room registry, short-code lookup TTLs, and optional user store | Internal `6379`, volume `redis_data:/data` |
| **`signaling`** (Node.js 22+) | WebSocket signaling, TURN credential minting, Dead-Drop ciphertext chunk storage, and Ed25519 receipt issuance/verification | `4000` (HTTP + WS) |
| **`web`** (Nginx + static SSR/SPA) | Serves pre-rendered pages (`/`, `/verify`, `/security`, etc.) and SPA transfer console | `8080:80` |
| **`coturn`** (`coturn/coturn:4.6-alpine`) | Dedicated STUN/TURN media & DataChannel relay using shared `HMAC-SHA1` auth secret | `3478`, `5349` (TLS), UDP `49152-65535` (`network_mode: host`) |

---

## Required Environment Variables

| Variable | Description |
| :--- | :--- |
| `APP_DOMAIN` | Public domain serving the web UI & reverse-proxied API/WS (e.g., `drop.example.com`) |
| `TURN_DOMAIN` | Public hostname pointing to the Coturn host |
| `TURN_AUTH_SECRET` | Shared secret between `signaling` (`TurnService`) and `coturn` (`--static-auth-secret`) |
| `JWT_SECRET` | Secret used to sign account session JWTs |
| `MONGODB_URI` | Optional MongoDB connection string for persistent accounts (falls back to Redis / file store if omitted) |

---

## Quick Start (Docker Compose)

From the root of the full application repository containing `docker-compose.yml`:

```bash
docker compose up -d --build
```

Verify the signaling and TURN health endpoint:

```bash
curl -fsS http://localhost:4000/api/health
```

Expected fields include `"status": "ok"`, `"storage": "redis"`, and `"turnEnabled": true` once `TURN_URLS` and `TURN_AUTH_SECRET` are configured.

---

## Reverse Proxy Requirements (Nginx / Caddy / Cloudflare)

1. Proxy `/ws` with WebSocket upgrade headers (`Upgrade`, `Connection`) to `signaling:4000`.
2. Proxy `/api/` to `signaling:4000`.
3. Route all remaining paths to `web:80`.
4. Ensure HTTPS/WSS termination is enabled — WebRTC and Web Crypto (`crypto.subtle`) require a **secure context** (`https://` or `localhost`).
