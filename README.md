# RelayGuard

[![CI](https://github.com/raghuraman751/relayguard/actions/workflows/ci.yml/badge.svg)](https://github.com/raghuraman751/relayguard/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-Render-10b981?style=flat)](https://relayguard.onrender.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6?style=flat)](https://www.typescriptlang.org/)

An asynchronous notification and rate-limited delivery engine built in strict TypeScript, featuring idempotency enforcement, pluggable rate-limiting strategies, exponential backoff retries with jitter, a replayable Dead-Letter Queue (DLQ), and a real-time animated pipeline dashboard.

**Live Interactive Demo:** https://relayguard.onrender.com  
*(Note: Hosted on Render's free tier—the first request after 15 minutes of inactivity takes ~45 seconds to spin up.)*

---

## Try It Live (30-Second Walkthrough)

1. **Standard Delivery:** Click **Send Notification** to watch a packet flow through `Ingress API -> Guard Layer -> Delayed Queue -> Delivery Worker -> Provider (200 OK)`.
2. **Idempotency Guard:** Click **Send Notification** again with the same `Idempotency-Key` to see duplicate suppression return `HTTP 200` without re-enqueueing.
3. **Token Bucket Rate Limiting:** Click **Burst x6 (Trigger 429)** to drain the 5-token quota and trigger `HTTP 429` with a `Retry-After` header.
4. **Retries, DLQ & Replay:** Switch **Provider Mode** to **503 Outage**, click **New Key → Send Notification**, watch exponential retries loop before landing in the **Dead-Letter Queue**, switch back to **200 OK**, and hit **Replay**.

---

## Architecture & Engineering Highlights

```text
Client ──► Ingress API (Express + Zod)
               │
               ▼
         Guard Layer (Idempotency Check + Token Bucket / Sliding Window)
               │
               ▼
         Delayed Queue ◄──── Exponential Backoff Retry Loop (503/Transient)
               │
               ▼
         Delivery Worker (Explicit Finite State Machine)
          ├──► Provider Channel (Webhook / Mock via ChannelFactory) ──► DELIVERED
          └──► Dead-Letter Queue (400/Permanent or Exhausted) ──► Manual Replay
          ## Local Setup

```bash
git clone [https://github.com/raghuraman751/relayguard.git](https://github.com/raghuraman751/relayguard.git)
cd relayguard
npm ci
npm run dev
```

Open `http://localhost:3000`.

### Verification Scripts

```bash
npm run typecheck   # Strict TypeScript compiler checks
npm test            # Run Vitest unit & pipeline test suite
npm run build       # Compile production JavaScript to dist/
```