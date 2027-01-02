import express, { type Express } from "express";
import type { NotificationService } from "../core/NotificationService.js";
import type { MockChannel } from "../channels/MockChannel.js";
import { createNotificationSchema, mockModeSchema } from "./schemas.js";

const DASHBOARD_HTML = `<!DOCTYPE html>
<html>
<head>
<title>RelayGuard — Live Delivery Engine</title>
<style>
  :root {
    --bg: #070914;
    --panel: rgba(15, 23, 42, 0.72);
    --border: rgba(148, 163, 184, 0.22);
    --cyan: #22d3ee;
    --violet: #a855f7;
    --pink: #ec4899;
    --green: #10b981;
    --amber: #f59e0b;
    --red: #f43f5e;
    --text: #f8fafc;
    --muted: #94a3b8;
  }

  * { box-sizing: border-box; }

  body {
    margin: 0;
    min-height: 100vh;
    font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
    background: var(--bg);
    color: var(--text);
    overflow-x: hidden;
    position: relative;
  }

  /* Animated Colorful Aurora Background */
  .aurora {
    position: fixed;
    inset: 0;
    z-index: -2;
    overflow: hidden;
    pointer-events: none;
  }
  .orb {
    position: absolute;
    border-radius: 50%;
    filter: blur(90px);
    opacity: 0.42;
    animation: drift 14s ease-in-out infinite alternate;
  }
  .orb.o1 { width: 420px; height: 420px; background: #7c3aed; top: -120px; left: -90px; }
  .orb.o2 { width: 380px; height: 380px; background: #06b6d4; top: 15%; right: -100px; animation-delay: -4s; }
  .orb.o3 { width: 360px; height: 360px; background: #ec4899; bottom: -120px; left: 32%; animation-delay: -8s; }

  @keyframes drift {
    0% { transform: translate(0px, 0px) scale(1); }
    50% { transform: translate(45px, -30px) scale(1.12); }
    100% { transform: translate(-30px, 35px) scale(0.95); }
  }

  .grid-overlay {
    position: fixed;
    inset: 0;
    z-index: -1;
    pointer-events: none;
    background-image:
      linear-gradient(rgba(255, 255, 255, 0.03) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255, 255, 255, 0.03) 1px, transparent 1px);
    background-size: 36px 36px;
  }

  .wrap {
    max-width: 1040px;
    margin: 0 auto;
    padding: 28px 20px 56px;
  }

  /* Header */
  .hero {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 16px;
    margin-bottom: 22px;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .logo-badge {
    width: 48px;
    height: 48px;
    border-radius: 14px;
    background: linear-gradient(135deg, var(--cyan), var(--violet), var(--pink));
    display: grid;
    place-items: center;
    font-weight: 900;
    font-size: 20px;
    color: #fff;
    box-shadow: 0 0 28px rgba(168, 85, 247, 0.55);
    animation: huePulse 6s linear infinite;
  }
  @keyframes huePulse {
    0%, 100% { box-shadow: 0 0 24px rgba(34, 211, 238, 0.55); }
    50% { box-shadow: 0 0 32px rgba(236, 72, 153, 0.65); }
  }
  h1 {
    margin: 0;
    font-size: 30px;
    letter-spacing: -0.5px;
    background: linear-gradient(90deg, #38bdf8, #c084fc, #f472b6);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }
  .sub {
    margin: 3px 0 0;
    color: var(--muted);
    font-size: 14px;
  }
  .live-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 14px;
    border-radius: 999px;
    background: rgba(16, 185, 129, 0.14);
    border: 1px solid rgba(16, 185, 129, 0.45);
    color: #6ee7b7;
    font-size: 13px;
    font-weight: 700;
  }
  .live-dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--green);
    box-shadow: 0 0 10px var(--green);
    animation: ping 1.4s ease-in-out infinite;
  }
  @keyframes ping {
    0%, 100% { transform: scale(1); opacity: 1; }
    50% { transform: scale(1.45); opacity: 0.45; }
  }

  /* KPI Strip */
  .stats {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 12px;
    margin-bottom: 18px;
  }
  .stat {
    background: var(--panel);
    backdrop-filter: blur(14px);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 14px 16px;
    position: relative;
    overflow: hidden;
  }
  .stat::before {
    content: "";
    position: absolute;
    inset: 0 0 auto 0;
    height: 3px;
    background: var(--accent, var(--cyan));
  }
  .stat-label { font-size: 12px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.7px; }
  .stat-val { font-size: 26px; font-weight: 800; margin-top: 4px; color: #fff; }

  /* Glass Cards */
  .card {
    background: var(--panel);
    backdrop-filter: blur(16px);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 18px 20px;
    margin-bottom: 18px;
    box-shadow: 0 14px 40px rgba(0, 0, 0, 0.35);
  }
  .card-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    margin-bottom: 14px;
    flex-wrap: wrap;
  }
  .card h2 {
    margin: 0;
    font-size: 16px;
    letter-spacing: 0.2px;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  /* Animated Architecture Pipeline */
  .pipeline-box {
    width: 100%;
    border-radius: 12px;
    background: rgba(2, 6, 23, 0.65);
    border: 1px solid rgba(56, 189, 248, 0.22);
    padding: 10px 6px;
    overflow: hidden;
  }
  .pipeline-svg {
    width: 100%;
    height: auto;
    display: block;
  }
  .pipe {
    fill: none;
    stroke: rgba(148, 163, 184, 0.25);
    stroke-width: 3;
    stroke-linecap: round;
  }
  .pipe-flow {
    fill: none;
    stroke-width: 2.5;
    stroke-dasharray: 6 10;
    animation: flowDash 1.4s linear infinite;
    opacity: 0.7;
  }
  .pipe-flow.retry { stroke: var(--amber); animation-direction: reverse; }
  .pipe-flow.replay { stroke: var(--violet); }
  .pipe-flow.main { stroke: var(--cyan); }
  .pipe-flow.dlq { stroke: var(--red); }

  @keyframes flowDash {
    to { stroke-dashoffset: -32; }
  }

  .node-rect {
    fill: rgba(15, 23, 42, 0.92);
    stroke-width: 2;
    transition: transform 0.2s ease, filter 0.2s ease;
  }
  .node-title { fill: #f8fafc; font-size: 12px; font-weight: 700; text-anchor: middle; }
  .node-sub { fill: #94a3b8; font-size: 10px; text-anchor: middle; }

  .flash-ok { filter: drop-shadow(0 0 14px #10b981); }
  .flash-cyan { filter: drop-shadow(0 0 14px #22d3ee); }
  .flash-amber { filter: drop-shadow(0 0 14px #f59e0b); }
  .flash-red { filter: drop-shadow(0 0 16px #f43f5e); }
  .flash-violet { filter: drop-shadow(0 0 16px #a855f7); }

  /* Controls */
  .controls-grid {
    display: grid;
    grid-template-columns: 1.5fr 1fr;
    gap: 18px;
  }
  @media (max-width: 820px) {
    .controls-grid { grid-template-columns: 1fr; }
  }
  .row {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
    align-items: center;
    margin-bottom: 12px;
  }
  input, select {
    padding: 10px 13px;
    border-radius: 10px;
    border: 1px solid rgba(148, 163, 184, 0.3);
    background: rgba(2, 6, 23, 0.8);
    color: #fff;
    font-size: 14px;
    outline: none;
    transition: border-color 0.2s, box-shadow 0.2s;
  }
  input:focus, select:focus {
    border-color: var(--cyan);
    box-shadow: 0 0 0 3px rgba(34, 211, 238, 0.2);
  }

  button {
    padding: 10px 16px;
    border-radius: 10px;
    border: none;
    color: #fff;
    font-weight: 700;
    font-size: 14px;
    cursor: pointer;
    transition: transform 0.14s ease, box-shadow 0.2s ease, opacity 0.2s;
  }
  button:active { transform: scale(0.96); }
  .btn-primary {
    background: linear-gradient(135deg, #06b6d4, #6366f1, #a855f7);
    box-shadow: 0 6px 22px rgba(99, 102, 241, 0.45);
  }
  .btn-primary:hover { box-shadow: 0 8px 28px rgba(34, 211, 238, 0.6); }
  .btn-burst {
    background: linear-gradient(135deg, #f97316, #ec4899);
    box-shadow: 0 6px 20px rgba(236, 72, 153, 0.4);
  }
  .btn-burst:hover { box-shadow: 0 8px 26px rgba(249, 115, 22, 0.6); }
  .btn-ghost {
    background: rgba(51, 65, 85, 0.75);
    border: 1px solid rgba(148, 163, 184, 0.25);
  }
  .btn-ghost:hover { background: rgba(71, 85, 105, 0.9); }
  .btn-replay {
    padding: 6px 12px;
    font-size: 12px;
    background: linear-gradient(135deg, #8b5cf6, #06b6d4);
    box-shadow: 0 4px 14px rgba(139, 92, 246, 0.4);
  }

  /* Token Bucket Visual Meter */
  .bucket-wrap {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 14px;
    border-radius: 12px;
    background: rgba(2, 6, 23, 0.65);
    border: 1px solid rgba(168, 85, 247, 0.28);
    margin-bottom: 12px;
  }
  .bucket-cells {
    display: flex;
    gap: 6px;
    flex: 1;
  }
  .token-cell {
    height: 14px;
    flex: 1;
    border-radius: 6px;
    background: rgba(51, 65, 85, 0.5);
    transition: all 0.25s ease;
  }
  .token-cell.filled {
    background: linear-gradient(90deg, var(--cyan), var(--violet));
    box-shadow: 0 0 12px rgba(34, 211, 238, 0.55);
  }

  /* Response Console */
  pre {
    margin: 0;
    background: rgba(2, 6, 23, 0.9);
    border: 1px solid rgba(148, 163, 184, 0.2);
    border-radius: 12px;
    padding: 14px;
    font-size: 12.5px;
    line-height: 1.5;
    color: #bae6fd;
    max-height: 220px;
    overflow: auto;
  }

  /* Lists */
  .bottom-grid {
    display: grid;
    grid-template-columns: 1.25fr 1fr;
    gap: 18px;
  }
  @media (max-width: 820px) {
    .bottom-grid { grid-template-columns: 1fr; }
  }
  .job-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    padding: 11px 13px;
    border-radius: 12px;
    background: rgba(2, 6, 23, 0.62);
    border: 1px solid rgba(148, 163, 184, 0.16);
    margin-bottom: 9px;
    animation: slideIn 0.25s ease;
  }
  @keyframes slideIn {
    from { opacity: 0; transform: translateY(-6px); }
    to { opacity: 1; transform: translateY(0); }
  }
  .job-meta { font-size: 12px; color: var(--muted); margin-top: 3px; }
  .badge {
    display: inline-block;
    padding: 3px 10px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.4px;
  }
  .DELIVERED { background: rgba(16, 185, 129, 0.2); color: #34d399; border: 1px solid #10b981; }
  .DEAD_LETTER { background: rgba(244, 63, 94, 0.2); color: #fb7185; border: 1px solid #f43f5e; }
  .RETRYING { background: rgba(245, 158, 11, 0.2); color: #fbbf24; border: 1px solid #f59e0b; animation: pulseBadge 1s infinite; }
  .QUEUED, .PROCESSING { background: rgba(34, 211, 238, 0.2); color: #67e8f9; border: 1px solid #22d3ee; }

  @keyframes pulseBadge {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.55; }
  }

  .empty {
    color: var(--muted);
    font-size: 13px;
    padding: 16px 0;
    text-align: center;
  }
  .toast {
    position: fixed;
    right: 20px;
    bottom: 20px;
    padding: 12px 18px;
    border-radius: 12px;
    font-weight: 700;
    font-size: 13px;
    color: #fff;
    background: linear-gradient(135deg, #2563eb, #9333ea);
    box-shadow: 0 12px 30px rgba(0, 0, 0, 0.45);
    opacity: 0;
    transform: translateY(14px);
    transition: all 0.25s ease;
    pointer-events: none;
    z-index: 20;
  }
  .toast.show { opacity: 1; transform: translateY(0); }
</style>
</head>
<body>
  <div class="aurora">
    <div class="orb o1"></div>
    <div class="orb o2"></div>
    <div class="orb o3"></div>
  </div>
  <div class="grid-overlay"></div>

  <div class="wrap">
    <div class="hero">
      <div class="brand">
        <div class="logo-badge">RG</div>
        <div>
          <h1>RelayGuard</h1>
          <p class="sub">Asynchronous Notification &amp; Rate-Limited Delivery Engine</p>
        </div>
      </div>
      <div class="live-pill">
        <span class="live-dot"></span>
        Worker Active &bull; Strict TypeScript
      </div>
    </div>

    <div class="stats">
      <div class="stat" style="--accent: #22d3ee;">
        <div class="stat-label">Accepted (202)</div>
        <div class="stat-val" id="statAccepted">0</div>
      </div>
      <div class="stat" style="--accent: #10b981;">
        <div class="stat-label">Delivered</div>
        <div class="stat-val" id="statDelivered">0</div>
      </div>
      <div class="stat" style="--accent: #f59e0b;">
        <div class="stat-label">Duplicates Caught</div>
        <div class="stat-val" id="statDuplicate">0</div>
      </div>
      <div class="stat" style="--accent: #ec4899;">
        <div class="stat-label">Rate Limited (429)</div>
        <div class="stat-val" id="statLimited">0</div>
      </div>
      <div class="stat" style="--accent: #f43f5e;">
        <div class="stat-label">In DLQ</div>
        <div class="stat-val" id="statDlq">0</div>
      </div>
    </div>

    <!-- Live Animated Pipeline Graphic -->
    <div class="card">
      <div class="card-head">
        <h2>Live Delivery Pipeline Visualizer</h2>
        <span style="font-size:12px; color:#94a3b8;">Watch packets flow through Idempotency, Rate Limit, Backoff Retries &amp; DLQ</span>
      </div>
      <div class="pipeline-box">
        <svg class="pipeline-svg" viewBox="0 0 920 235" id="pipelineSvg">
          <defs>
            <linearGradient id="gCyan" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#22d3ee" />
              <stop offset="100%" stop-color="#3b82f6" />
            </linearGradient>
            <linearGradient id="gViolet" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#a855f7" />
              <stop offset="100%" stop-color="#ec4899" />
            </linearGradient>
            <linearGradient id="gGreen" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#10b981" />
              <stop offset="100%" stop-color="#22d3ee" />
            </linearGradient>
            <linearGradient id="gRed" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#f43f5e" />
              <stop offset="100%" stop-color="#f97316" />
            </linearGradient>
          </defs>

          <!-- Base Pipes -->
          <path id="p-api-guard" class="pipe" d="M 150 96 L 210 96" />
          <path class="pipe-flow main" d="M 150 96 L 210 96" />

          <path id="p-guard-queue" class="pipe" d="M 340 96 L 400 96" />
          <path class="pipe-flow main" d="M 340 96 L 400 96" />

          <path id="p-queue-worker" class="pipe" d="M 520 96 L 580 96" />
          <path class="pipe-flow main" d="M 520 96 L 580 96" />

          <path id="p-worker-provider" class="pipe" d="M 710 86 C 745 86, 745 64, 775 64" />
          <path class="pipe-flow main" d="M 710 86 C 745 86, 745 64, 775 64" />

          <path id="p-worker-dlq" class="pipe" d="M 710 108 C 745 108, 745 178, 775 178" />
          <path class="pipe-flow dlq" d="M 710 108 C 745 108, 745 178, 775 178" />

          <path id="p-worker-retry" class="pipe" d="M 645 62 C 645 14, 460 14, 460 62" />
          <path class="pipe-flow retry" d="M 645 62 C 645 14, 460 14, 460 62" />
          <text x="552" y="24" fill="#fbbf24" font-size="10" font-weight="700" text-anchor="middle">EXPONENTIAL BACKOFF RETRY</text>

          <path id="p-dlq-queue" class="pipe" d="M 775 194 C 630 230, 460 228, 460 132" />
          <path class="pipe-flow replay" d="M 775 194 C 630 230, 460 228, 460 132" />
          <text x="615" y="223" fill="#c084fc" font-size="10" font-weight="700" text-anchor="middle">MANUAL DLQ REPLAY</text>

          <!-- Nodes -->
          <g id="node-api">
            <rect class="node-rect" x="28" y="62" width="122" height="68" rx="14" stroke="url(#gCyan)" />
            <text class="node-title" x="89" y="92">Ingress API</text>
            <text class="node-sub" x="89" y="110">POST /v1 (Zod)</text>
          </g>

          <g id="node-guard">
            <rect class="node-rect" x="210" y="62" width="130" height="68" rx="14" stroke="url(#gViolet)" />
            <text class="node-title" x="275" y="92">Guard Layer</text>
            <text class="node-sub" x="275" y="110">Idempotency + Bucket</text>
          </g>

          <g id="node-queue">
            <rect class="node-rect" x="400" y="62" width="120" height="68" rx="14" stroke="url(#gCyan)" />
            <text class="node-title" x="460" y="92">Delayed Queue</text>
            <text class="node-sub" x="460" y="110">Async Buffer</text>
          </g>

          <g id="node-worker">
            <rect class="node-rect" x="580" y="62" width="130" height="68" rx="14" stroke="url(#gViolet)" />
            <text class="node-title" x="645" y="92">Delivery Worker</text>
            <text class="node-sub" x="645" y="110">State Machine</text>
          </g>

          <g id="node-provider">
            <rect class="node-rect" x="775" y="32" width="126" height="64" rx="14" stroke="url(#gGreen)" />
            <text class="node-title" x="838" y="60">Provider</text>
            <text class="node-sub" x="838" y="78" id="svgProviderMode">200 OK Healthy</text>
          </g>

          <g id="node-dlq">
            <rect class="node-rect" x="775" y="146" width="126" height="64" rx="14" stroke="url(#gRed)" />
            <text class="node-title" x="838" y="174">Dead-Letter Q</text>
            <text class="node-sub" x="838" y="192">Isolated Failures</text>
          </g>

          <!-- Packet Layer -->
          <g id="packetLayer"></g>
        </svg>
      </div>
    </div>

    <!-- Controls + Response -->
    <div class="controls-grid">
      <div class="card">
        <div class="card-head">
          <h2>1. Dispatch Notification</h2>
        </div>
        <div class="row">
          <input id="userId" value="user-42" placeholder="User ID" style="width:125px;" />
          <input id="idemKey" value="order-1001" placeholder="Idempotency-Key" style="flex:1; min-width:140px;" />
          <button class="btn-ghost" onclick="newKey()">New Key</button>
        </div>
        <div class="row">
          <button class="btn-primary" onclick="sendNotification()">Send Notification</button>
          <button class="btn-burst" onclick="burstTest()">Burst x6 (Trigger 429)</button>
        </div>
        <div class="row" style="margin-bottom:14px;">
          <label style="font-size:13px; color:#cbd5e1; font-weight:600;">Provider Mode:</label>
          <select id="mockMode" onchange="setMockMode()" style="flex:1;">
            <option value="SUCCESS">200 OK — Healthy Delivery</option>
            <option value="TRANSIENT_500">503 Outage — Exponential Retries -> DLQ</option>
            <option value="PERMANENT_400">400 Bad Request — Immediate DLQ</option>
          </select>
        </div>
        <div class="bucket-wrap">
          <span style="font-size:12px; color:#cbd5e1; font-weight:700; white-space:nowrap;">Token Bucket (5/min)</span>
          <div class="bucket-cells" id="bucketCells">
            <div class="token-cell filled"></div>
            <div class="token-cell filled"></div>
            <div class="token-cell filled"></div>
            <div class="token-cell filled"></div>
            <div class="token-cell filled"></div>
          </div>
          <span id="bucketLabel" style="font-size:12px; color:#67e8f9; font-weight:700;">5/5</span>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <h2>Latest HTTP Response</h2>
          <span id="httpBadge" class="badge QUEUED">READY</span>
        </div>
        <pre id="responseBox">Click "Send Notification" or "Burst x6" to watch RelayGuard animate in real time...</pre>
      </div>
    </div>

    <!-- Tracked Jobs + DLQ -->
    <div class="bottom-grid">
      <div class="card">
        <div class="card-head">
          <h2>2. Tracked Jobs</h2>
          <button class="btn-ghost" style="padding:6px 12px; font-size:12px;" onclick="refreshAll()">Refresh</button>
        </div>
        <div id="jobsList"><div class="empty">No jobs dispatched yet.</div></div>
      </div>

      <div class="card">
        <div class="card-head">
          <h2>3. Dead-Letter Queue (DLQ)</h2>
        </div>
        <div id="dlqList"><div class="empty">Zero dead letters. Everything healthy.</div></div>
      </div>
    </div>
  </div>

  <div class="toast" id="toast"></div>

<script>
  const trackedIds = [];
  const lastJobState = {};
  const counts = { accepted: 0, duplicate: 0, limited: 0 };

  function showToast(msg, bg) {
    const t = document.getElementById("toast");
    t.textContent = msg;
    t.style.background = bg || "linear-gradient(135deg, #06b6d4, #6366f1)";
    t.classList.add("show");
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(function() { t.classList.remove("show"); }, 2200);
  }

  function flashNode(nodeId, cls) {
    const el = document.getElementById(nodeId);
    if (!el) return;
    el.classList.add(cls);
    setTimeout(function() { el.classList.remove(cls); }, 450);
  }

  function animatePacket(pathId, color, durationMs, onDone) {
    const path = document.getElementById(pathId);
    const layer = document.getElementById("packetLayer");
    if (!path || !layer) { if (onDone) onDone(); return; }

    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    circle.setAttribute("r", "6");
    circle.setAttribute("fill", color);
    circle.setAttribute("style", "filter: drop-shadow(0 0 8px " + color + ");");
    layer.appendChild(circle);

    const len = path.getTotalLength();
    const start = performance.now();

    function step(now) {
      const p = Math.min(1, (now - start) / durationMs);
      const pt = path.getPointAtLength(p * len);
      circle.setAttribute("cx", String(pt.x));
      circle.setAttribute("cy", String(pt.y));
      if (p < 1) {
        requestAnimationFrame(step);
      } else {
        circle.remove();
        if (onDone) onDone();
      }
    }
    requestAnimationFrame(step);
  }

  function updateBucketUI(remaining) {
    const cells = document.querySelectorAll("#bucketCells .token-cell");
    for (let i = 0; i < cells.length; i++) {
      if (i < remaining) cells[i].classList.add("filled");
      else cells[i].classList.remove("filled");
    }
    document.getElementById("bucketLabel").textContent = remaining + "/5";
  }

  function newKey() {
    document.getElementById("idemKey").value = "evt-" + Math.floor(10000 + Math.random() * 89999);
  }

  async function setMockMode() {
    const mode = document.getElementById("mockMode").value;
    await fetch("/v1/dev/mock-mode", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: mode })
    });
    const labels = {
      SUCCESS: "200 OK Healthy",
      TRANSIENT_500: "503 Outage Mode",
      PERMANENT_400: "400 Bad Payload"
    };
    document.getElementById("svgProviderMode").textContent = labels[mode] || mode;
    flashNode("node-provider", mode === "SUCCESS" ? "flash-ok" : "flash-red");
    showToast("Provider switched to " + labels[mode]);
  }

  async function sendNotification(overrideKey) {
    const userId = document.getElementById("userId").value;
    const idemKey = overrideKey || document.getElementById("idemKey").value;

    flashNode("node-api", "flash-cyan");

    const res = await fetch("/v1/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": idemKey },
      body: JSON.stringify({
        userId: userId,
        channel: "MOCK",
        recipient: "demo-endpoint",
        payload: { message: "Order confirmed", sentAt: new Date().toISOString() }
      })
    });
    const data = await res.json();

    const badge = document.getElementById("httpBadge");
    badge.textContent = "HTTP " + res.status;
    badge.className = "badge " + (res.status === 202 ? "QUEUED" : res.status === 200 ? "RETRYING" : "DEAD_LETTER");
    document.getElementById("responseBox").textContent = JSON.stringify(data, null, 2);

    const remHeader = res.headers.get("X-RateLimit-Remaining");
    if (remHeader !== null) updateBucketUI(Number(remHeader));

    if (res.status === 429) {
      counts.limited += 1;
      document.getElementById("statLimited").textContent = String(counts.limited);
      updateBucketUI(0);
      animatePacket("p-api-guard", "#ec4899", 280, function() {
        flashNode("node-guard", "flash-red");
      });
      showToast("429 Rate Limited! Retry in " + Math.ceil((data.retryAfterMs || 1000) / 1000) + "s", "linear-gradient(135deg, #f43f5e, #ec4899)");
      return;
    }

    if (res.status === 200 && data.duplicate) {
      counts.duplicate += 1;
      document.getElementById("statDuplicate").textContent = String(counts.duplicate);
      animatePacket("p-api-guard", "#f59e0b", 280, function() {
        flashNode("node-guard", "flash-amber");
      });
      showToast("Idempotency Guard blocked duplicate key!", "linear-gradient(135deg, #d97706, #f59e0b)");
      return;
    }

    if (res.status === 202 && data.job) {
      counts.accepted += 1;
      document.getElementById("statAccepted").textContent = String(counts.accepted);
      if (trackedIds.indexOf(data.job.id) === -1) {
        trackedIds.unshift(data.job.id);
      }
      lastJobState[data.job.id] = { status: "QUEUED", attempts: 0 };

      animatePacket("p-api-guard", "#22d3ee", 220, function() {
        flashNode("node-guard", "flash-violet");
        animatePacket("p-guard-queue", "#a855f7", 240, function() {
          flashNode("node-queue", "flash-cyan");
          animatePacket("p-queue-worker", "#22d3ee", 240, function() {
            flashNode("node-worker", "flash-violet");
          });
        });
      });
      setTimeout(refreshAll, 450);
    }
  }

  async function burstTest() {
    showToast("Launching 6 rapid requests...", "linear-gradient(135deg, #f97316, #ec4899)");
    for (let i = 0; i < 6; i++) {
      const k = "burst-" + Math.floor(10000 + Math.random() * 89999);
      document.getElementById("idemKey").value = k;
      await sendNotification(k);
      await new Promise(function(r) { setTimeout(r, 140); });
    }
  }

  async function replayJob(id) {
    const res = await fetch("/v1/dlq/" + id + "/replay", { method: "POST" });
    if (res.ok) {
      flashNode("node-dlq", "flash-violet");
      animatePacket("p-dlq-queue", "#c084fc", 520, function() {
        flashNode("node-queue", "flash-cyan");
        animatePacket("p-queue-worker", "#22d3ee", 250, function() {
          flashNode("node-worker", "flash-violet");
        });
      });
      showToast("Replaying job from Dead-Letter Queue!", "linear-gradient(135deg, #8b5cf6, #06b6d4)");
      setTimeout(refreshAll, 480);
    }
  }

  async function refreshAll() {
    const jobsHtml = [];
    let deliveredCount = 0;

    for (let idx = 0; idx < Math.min(trackedIds.length, 10); idx++) {
      const id = trackedIds[idx];
      const res = await fetch("/v1/notifications/" + id);
      if (!res.ok) continue;
      const j = await res.json();
      if (j.status === "DELIVERED") deliveredCount += 1;

      const prev = lastJobState[id];
      if (!prev || prev.status !== j.status || prev.attempts !== j.attempts) {
        if (j.status === "DELIVERED") {
          animatePacket("p-worker-provider", "#10b981", 320, function() {
            flashNode("node-provider", "flash-ok");
          });
        } else if (j.status === "RETRYING") {
          animatePacket("p-worker-retry", "#f59e0b", 420, function() {
            flashNode("node-queue", "flash-amber");
          });
        } else if (j.status === "DEAD_LETTER") {
          animatePacket("p-worker-dlq", "#f43f5e", 360, function() {
            flashNode("node-dlq", "flash-red");
          });
        }
        lastJobState[id] = { status: j.status, attempts: j.attempts };
      }

      jobsHtml.push(
        "<div class='job-item'>" +
          "<div>" +
            "<span class='badge " + j.status + "'>" + j.status + "</span> " +
            "<strong>" + j.idempotencyKey + "</strong>" +
            "<div class='job-meta'>Attempts: " + j.attempts + "/" + j.maxAttempts + (j.lastError ? " &bull; " + j.lastError : "") + "</div>" +
          "</div>" +
          "<span style='font-size:11px; color:#64748b;'>" + j.userId + "</span>" +
        "</div>"
      );
    }

    document.getElementById("statDelivered").textContent = String(deliveredCount);
    document.getElementById("jobsList").innerHTML = jobsHtml.length
      ? jobsHtml.join("")
      : "<div class='empty'>No jobs dispatched yet.</div>";

    const dlqRes = await fetch("/v1/dlq");
    const dlq = await dlqRes.json();
    document.getElementById("statDlq").textContent = String(dlq.count || 0);
    document.getElementById("dlqList").innerHTML = dlq.items.length
      ? dlq.items.map(function(j) {
          return (
            "<div class='job-item'>" +
              "<div>" +
                "<span class='badge DEAD_LETTER'>DLQ</span> <strong>" + j.idempotencyKey + "</strong>" +
                "<div class='job-meta'>" + (j.lastError || "Exhausted retries") + "</div>" +
              "</div>" +
              "<button class='btn-replay' data-id='" + j.id + "' onclick='replayJob(this.dataset.id)'>Replay</button>" +
            "</div>"
          );
        }).join("")
      : "<div class='empty'>Zero dead letters. Everything healthy.</div>";
  }

  setInterval(refreshAll, 1200);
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