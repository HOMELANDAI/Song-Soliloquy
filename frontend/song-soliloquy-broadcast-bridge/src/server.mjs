#!/usr/bin/env node
// Song Soliloquy broadcast bridge — local companion service.
// Binds to 127.0.0.1 by default. Browser clients must pair with the code printed
// at startup; OBS/Streamlabs credentials come from environment variables only.
import { randomBytes, timingSafeEqual } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import { OBSClient, ProviderError, StreamlabsClient } from "./providers.mjs";

const here = dirname(fileURLToPath(import.meta.url));

export function loadConfig(argv = process.argv.slice(2), env = process.env) {
  const flag = (n) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : undefined; };
  const file = flag("config") ?? env.BRIDGE_CONFIG ?? join(here, "..", "bridge.config.json");
  const fromFile = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const cfg = {
    bind: "127.0.0.1", port: 4466, provider: "obs",
    obs: { host: "127.0.0.1", port: 4455 }, streamlabs: { host: "127.0.0.1", port: 59650 },
    allowedOrigins: [], requestTimeoutMs: 6000, ...fromFile,
  };
  if (flag("port")) cfg.port = Number(flag("port"));
  if (flag("provider")) cfg.provider = flag("provider");
  if (flag("bind")) cfg.bind = flag("bind");
  cfg.secrets = { obsPassword: env.OBS_PASSWORD || "", streamlabsToken: env.STREAMLABS_TOKEN || "" };
  cfg.pairingCode = env.BRIDGE_PAIRING_CODE || flag("pairing-code") || makePairingCode();
  return cfg;
}

export function makePairingCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const b = randomBytes(8);
  const s = Array.from(b, (x) => alphabet[x % alphabet.length]).join("");
  return `${s.slice(0, 4)}-${s.slice(4)}`;
}

const safeEqual = (a, b) => { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

const METHODS = new Set(["getStatus", "getScenes", "setScene", "setPreviewScene", "triggerTransition", "startStreaming", "stopStreaming", "startRecording", "stopRecording", "saveReplay", "createScene", "getStats", "getInputs", "setInputMute"]);

export function startBridge(cfg, { log = console.log } = {}) {
  const diagnostics = [];
  const note = (level, message) => { const e = { at: new Date().toISOString(), level, message }; diagnostics.unshift(e); diagnostics.length = Math.min(diagnostics.length, 100); log(`[bridge] ${level}: ${message}`); };
  const sessions = new Map(); // sessionId -> state
  const sseClients = new Map(); // sessionId -> Set<res>
  const paired = new Set();
  const failures = new Map(); // ip -> { count, until }
  let client = null;
  let reconnectTimer = null;
  let attempt = 0;
  const startedAt = Date.now();

  // Tell paired studios how many Browser Sources follow a session and which revision they were sent.
  const announceClients = (id) => broadcast({ type: "event", event: { type: "session-clients", sessionId: id, count: sseClients.get(id)?.size ?? 0, revision: sessions.get(id)?.revision ?? -1 } });
  const broadcast = (msg) => { const s = JSON.stringify(msg); for (const ws of paired) if (ws.readyState === 1) ws.send(s); };

  function makeClient() {
    const common = { requestTimeoutMs: cfg.requestTimeoutMs };
    return cfg.provider === "streamlabs"
      ? new StreamlabsClient({ ...cfg.streamlabs, token: cfg.secrets.streamlabsToken, ...common })
      : new OBSClient({ ...cfg.obs, password: cfg.secrets.obsPassword, ...common });
  }

  async function connectProvider() {
    clearTimeout(reconnectTimer);
    const c = makeClient();
    client = c;
    c.on("event", (e) => {
      if (e.type === "closed" && !e.expected) {
        note("warn", `${c.label} connection lost; state unknown. Reconnecting.`);
        broadcast({ type: "event", event: { type: "capabilities", capabilities: c.getCapabilities() } });
        broadcast({ type: "event", event: e });
        scheduleReconnect();
      } else broadcast({ type: "event", event: e });
    });
    try {
      await c.connect();
      attempt = 0;
      note("info", `Connected to ${c.version?.provider ?? c.label} ${c.version?.providerVersion ?? ""}`.trim());
      broadcast({ type: "event", event: { type: "capabilities", capabilities: c.getCapabilities() } });
      broadcast({ type: "event", event: { type: "scenes-changed" } });
    } catch (e) {
      note(e.code === "auth" ? "error" : "warn", e.message);
      if (e.code !== "auth") scheduleReconnect();
    }
  }
  function scheduleReconnect() {
    attempt += 1;
    const delay = Math.min(30000, 1000 * 2 ** Math.min(attempt - 1, 5));
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(connectProvider, delay);
  }

  function cors(req, res) {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "content-type");
    // Chrome Private Network Access: allow hosted pages to read localhost session state.
    if (req.headers["access-control-request-private-network"]) res.setHeader("Access-Control-Allow-Private-Network", "true");
  }
  const json = (res, code, body) => { res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(body)); };

  const server = createServer((req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    cors(req, res);
    if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
    if (req.method !== "GET") return json(res, 405, { error: "read-only HTTP; use the paired control socket" });
    if (url.pathname === "/health") return json(res, 200, { ok: true, provider: cfg.provider, providerConnected: !!client?.connected, version: client?.version ?? null, uptimeSeconds: Math.round((Date.now() - startedAt) / 1000), pairedClients: paired.size });
    if (url.pathname === "/capabilities") return json(res, 200, client ? client.getCapabilities() : {});
    if (url.pathname === "/diagnostics") return json(res, 200, { diagnostics });
    const m = url.pathname.match(/^\/session\/([A-Za-z0-9_-]{8,80})(\/events)?$/);
    if (m) {
      const id = m[1];
      if (!m[2]) return json(res, 200, sessions.get(id) ?? null);
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive" });
      if (sessions.has(id)) res.write(`data: ${JSON.stringify(sessions.get(id))}\n\n`);
      if (!sseClients.has(id)) sseClients.set(id, new Set());
      sseClients.get(id).add(res);
      announceClients(id);
      const ping = setInterval(() => res.write(": ping\n\n"), 15000);
      req.on("close", () => { clearInterval(ping); sseClients.get(id)?.delete(res); announceClients(id); });
      return;
    }
    if (url.pathname === "/" || url.pathname === "/index.html") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      return res.end(readFileSync(join(here, "..", "public", "index.html")));
    }
    json(res, 404, { error: "not found" });
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: 512 * 1024 });
  server.on("upgrade", (req, socket, head) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const origin = req.headers.origin ?? "";
    const allowed = !origin || LOCAL_ORIGIN.test(origin) || cfg.allowedOrigins.includes(origin);
    if (url.pathname !== "/control" || !allowed) {
      note("warn", `Refused control socket from origin "${origin || "none"}"`);
      socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
      return socket.destroy();
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
  });

  wss.on("connection", (ws, req) => {
    const ip = req.socket.remoteAddress ?? "?";
    let isPaired = false;
    const pairTimer = setTimeout(() => !isPaired && ws.close(4401, "pairing required"), 10000);
    ws.on("message", async (raw) => {
      let msg; try { msg = JSON.parse(String(raw)); } catch { return; }
      if (!isPaired) {
        const f = failures.get(ip);
        if (f && f.until > Date.now()) return ws.close(4429, "too many attempts");
        if (msg.type === "pair" && safeEqual(msg.code ?? "", cfg.pairingCode)) {
          isPaired = true; clearTimeout(pairTimer); failures.delete(ip); paired.add(ws);
          note("info", `Client paired (${origin(req)})`);
          return ws.send(JSON.stringify({ type: "paired", token: randomBytes(16).toString("hex"), capabilities: client?.getCapabilities() ?? {}, version: client?.version ?? { provider: cfg.provider === "streamlabs" ? "Streamlabs Desktop" : "OBS Studio" } }));
        }
        const count = (f?.count ?? 0) + 1;
        failures.set(ip, { count, until: count >= 5 ? Date.now() + 60000 : 0 });
        note("warn", "Pairing rejected");
        return ws.close(4401, "invalid pairing code");
      }
      if (msg.type === "session" && msg.state?.sessionId) {
        const cur = sessions.get(msg.state.sessionId);
        if (cur && cur.revision >= msg.state.revision) return; // monotonic
        sessions.set(msg.state.sessionId, msg.state);
        for (const res of sseClients.get(msg.state.sessionId) ?? []) res.write(`data: ${JSON.stringify(msg.state)}\n\n`);
        announceClients(msg.state.sessionId);
        return;
      }
      if (msg.type === "call") {
        const reply = (body) => ws.readyState === 1 && ws.send(JSON.stringify({ type: "response", id: msg.id, ...body }));
        if (!METHODS.has(msg.method)) return reply({ ok: false, code: "unavailable", message: `Unknown method ${msg.method}` });
        if (!client?.connected) return reply({ ok: false, code: "not-connected", message: `${cfg.provider} is not connected to the bridge` });
        if (typeof client[msg.method] !== "function") return reply({ ok: false, code: "unavailable", message: `${client.label} does not support ${msg.method}` });
        try {
          const result = await client[msg.method](...(Array.isArray(msg.args) ? msg.args : []));
          reply({ ok: true, result: result ?? null });
        } catch (e) {
          if (/start|stop/i.test(msg.method)) note("error", `${msg.method} failed: ${e.message}`);
          reply({ ok: false, code: e instanceof ProviderError ? e.code : "provider", message: e.message });
        }
      }
    });
    ws.on("close", () => { clearTimeout(pairTimer); paired.delete(ws); });
  });
  const origin = (req) => req.headers.origin ?? "no origin";

  return new Promise((resolve) => {
    server.listen(cfg.port, cfg.bind, () => {
      const addr = server.address();
      note("info", `Listening on http://${cfg.bind}:${addr.port} (provider: ${cfg.provider})`);
      void connectProvider();
      resolve({
        port: addr.port,
        pairingCode: cfg.pairingCode,
        async close() { clearTimeout(reconnectTimer); client?.close(); for (const ws of wss.clients) ws.terminate(); for (const set of sseClients.values()) for (const r of set) r.end(); await new Promise((r) => server.close(r)); },
      });
    });
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const cfg = loadConfig();
  if (cfg.bind !== "127.0.0.1" && cfg.bind !== "localhost" && !process.argv.includes("--i-understand-lan-exposure")) {
    console.error("Refusing to bind beyond localhost without --i-understand-lan-exposure.");
    process.exit(1);
  }
  const b = await startBridge(cfg);
  console.log(`\n  Song Soliloquy broadcast bridge\n  Control page:  http://127.0.0.1:${b.port}/\n  Pairing code:  ${b.pairingCode}\n  Live Studio → Provider: Companion bridge → port ${b.port} → paste the pairing code.\n`);
  const stop = async () => { await b.close(); process.exit(0); };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}
