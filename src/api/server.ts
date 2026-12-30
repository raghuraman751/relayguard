import express, { type Express } from "express";
import type { NotificationService } from "../core/NotificationService.js";
import type { MockChannel } from "../channels/MockChannel.js";
import { createNotificationSchema, mockModeSchema } from "./schemas.js";

const DASHBOARD_HTML = `<!DOCTYPE html>
<html>
<head>
<title>RelayGuard Live Demo</title>
<style>
  body { font-family: system-ui, sans-serif; max-width: 780px; margin: 32px auto; padding: 0 16px; background: #0f172a; color: #e2e8f0; }
  h1 { margin-bottom: 4px; }
  .sub { color: #94a3b8; margin-top: 0; }
  .card { background: #1e293b; padding: 16px; border-radius: 10px; margin: 16px 0; border: 1px solid #334155; }
  .row { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
  input, select, button { padding: 8px 12px; border-radius: 6px; border: 1px solid #475569; background: #0f172a; color: #f8fafc; font-size: 14px; }
  button { background: #2563eb; border: none; cursor: pointer; font-weight: 600; }
  button:hover { background: #1d4ed8; }
  button.warn { background: #d97706; }
  button.secondary { background: #475569; }
  pre { background: #020617; padding: 12px; border-radius: 8px; overflow-x: auto; font-size: 13px; }
  .badge { padding: 2px 8px; border-radius: 99px; font-size: 12px; font-weight: 700; }
  .DELIVERED { background: #166534; }
  .DEAD_LETTER { background: #991b1b; }
  .RETRYING, .QUEUED, .PROCESSING { background: #854d0e; }
</style>
</head>
<body>
  <h1>RelayGuard</h1>
  <p class="sub">Async Notification & Rate-Limited Delivery Engine</p>

  <div class="card">
    <h3>1. Send Notification</h3>
    <div class="row">
      <input id="userId" value="user-42" placeholder="User ID" />
      <input id="idemKey" value="order-1001" placeholder="Idempotency-Key" />
      <button class="secondary" onclick="newKey()">New Key</button>
      <button onclick="sendNotification()">Send Notification</button>
    </div>
    <div class="row">
      <label>Mock Provider Mode:</label>
      <select id="mockMode" onchange="setMockMode()">
        <option value="SUCCESS">200 OK (Healthy)</option>
        <option value="TRANSIENT_500">503 Outage (Retries -> DLQ)</option>
        <option value="PERMANENT_400">400 Bad Request (Immediate DLQ)</option>
      </select>
    </div>
    <pre id="responseBox">Click "Send Notification" to test...</pre>
  </div>

  <div class="card">
    <h3>2. Tracked Jobs <button class="secondary" onclick="refreshAll()">Refresh</button></h3>
    <div id="jobsList">No jobs sent yet.</div>
  </div>

  <div class="card">
    <h3>3. Dead-Letter Queue (DLQ)</h3>
    <div id="dlqList">Empty.</div>
  </div>

<script>
  const trackedIds = [];
  function newKey() {
    document.getElementById("idemKey").value = "evt-" + Math.floor(Math.random() * 100000);
  }
  async function setMockMode() {
    const mode = document.getElementById("mockMode").value;
    await fetch("/v1/dev/mock-mode", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode })
    });
  }
  async function sendNotification() {
    const userId = document.getElementById("userId").value;
    const idemKey = document.getElementById("idemKey").value;
    const res = await fetch("/v1/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": idemKey },
      body: JSON.stringify({
        userId,
        channel: "MOCK",
        recipient: "demo-endpoint",
        payload: { message: "Order confirmed", sentAt: new Date().toISOString() }
      })
    });
    const data = await res.json();
    document.getElementById("responseBox").textContent = "HTTP " + res.status + "\\n" + JSON.stringify(data, null, 2);
    if (data.job && !trackedIds.includes(data.job.id)) {
      trackedIds.unshift(data.job.id);
    }
    setTimeout(refreshAll, 450);
  }
  async function replayJob(id) {
    await fetch("/v1/dlq/" + id + "/replay", { method: "POST" });
    setTimeout(refreshAll, 450);
  }
  async function refreshAll() {
    const jobsHtml = [];
    for (const id of trackedIds.slice(0, 8)) {
      const res = await fetch("/v1/notifications/" + id);
      if (res.ok) {
        const j = await res.json();
        jobsHtml.push("<p><span class='badge " + j.status + "'>" + j.status + "</span> <b>" + j.idempotencyKey + "</b> (attempts: " + j.attempts + "/" + j.maxAttempts + ") " + (j.lastError ? "- " + j.lastError : "") + "</p>");
      }
    }
    document.getElementById("jobsList").innerHTML = jobsHtml.join("") || "No jobs sent yet.";

    const dlqRes = await fetch("/v1/dlq");
    const dlq = await dlqRes.json();
    document.getElementById("dlqList").innerHTML = dlq.items.length
      ? dlq.items.map(j => "<p><b>" + j.idempotencyKey + "</b> (" + (j.lastError || "") + ") <button class='warn' onclick=\\"replayJob('" + j.id + "')\\">Replay</button></p>").join("")
      : "Empty.";
  }
  setInterval(refreshAll, 1500);
</script>
</body>
</html>`;

export function createServer(
  service: NotificationService,
  mockChannel: MockChannel
): Express {
  const app = express();
  app.use(express.json());

  app.get("/", (_req, res) => {
    res.type("html").send(DASHBOARD_HTML);
  });

  app.get("/health", (_req, res) => {
    res.status(200).json({ status: "ok", mockMode: mockChannel.getMode() });
  });

  app.post("/v1/notifications", async (req, res) => {
    const idempotencyKey = req.header("Idempotency-Key");
    if (!idempotencyKey || idempotencyKey.trim().length === 0) {
      res.status(400).json({ error: "Missing required Idempotency-Key header" });
      return;
    }

    const parsed = createNotificationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid request payload",
        details: parsed.error.issues,
      });
      return;
    }

    const result = await service.submit(parsed.data, idempotencyKey.trim());

    if (result.outcome === "DUPLICATE") {
      res.status(200).json({ duplicate: true, job: result.job });
      return;
    }

    if (result.outcome === "RATE_LIMITED") {
      const retryAfterSec = Math.ceil(result.retryAfterMs / 1000);
      res.setHeader("Retry-After", String(retryAfterSec));
      res.status(429).json({
        error: "Rate limit exceeded",
        retryAfterMs: result.retryAfterMs,
      });
      return;
    }

    res.setHeader("X-RateLimit-Remaining", String(result.remainingQuota));
    res.status(202).json({ duplicate: false, job: result.job });
  });

  app.get("/v1/notifications/:id", async (req, res) => {
    const id = String(req.params.id ?? "");
    const job = await service.getById(id);
    if (!job) {
      res.status(404).json({ error: "Notification job not found" });
      return;
    }
    res.status(200).json(job);
  });

  app.get("/v1/dlq", async (_req, res) => {
    const items = await service.listDeadLetters();
    res.status(200).json({ count: items.length, items });
  });

  app.post("/v1/dlq/:id/replay", async (req, res) => {
    const id = String(req.params.id ?? "");
    const replayed = await service.replayDeadLetter(id);
    if (!replayed) {
      res.status(404).json({ error: "Dead-letter job not found" });
      return;
    }
    res.status(202).json({ replayed: true, job: replayed });
  });

  app.post("/v1/dev/mock-mode", (req, res) => {
    const parsed = mockModeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid mock mode" });
      return;
    }
    mockChannel.setMode(parsed.data.mode);
    res.status(200).json({ mode: mockChannel.getMode() });
  });

  return app;
}