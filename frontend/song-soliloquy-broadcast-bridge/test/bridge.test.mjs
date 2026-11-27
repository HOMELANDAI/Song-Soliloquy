import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import WebSocket, { WebSocketServer } from "ws";
import { startBridge } from "../src/server.mjs";

const b64sha = (s) => createHash("sha256").update(s).digest("base64");

/** Minimal obs-websocket v5 server with authentication. */
function mockOBS(password) {
  const wss = new WebSocketServer({ port: 0, host: "127.0.0.1" });
  const state = { program: "Intro", scenes: ["Intro", "SS - Hottest Bar"], recording: false, requests: [] };
  wss.on("connection", (ws) => {
    const salt = "s4lt", challenge = "ch4llenge";
    ws.send(JSON.stringify({ op: 0, d: { obsWebSocketVersion: "5.5.0", rpcVersion: 1, authentication: { salt, challenge } } }));
    ws.on("message", (raw) => {
      const m = JSON.parse(String(raw));
      if (m.op === 1) {
        if (m.d.authentication !== b64sha(b64sha(password + salt) + challenge)) return ws.close(4009, "Authentication failed.");
        return ws.send(JSON.stringify({ op: 2, d: { negotiatedRpcVersion: 1 } }));
      }
      if (m.op !== 6) return;
      const { requestType: t, requestId, requestData } = m.d;
      state.requests.push(t);
      const ok = (responseData = {}) => ws.send(JSON.stringify({ op: 7, d: { requestType: t, requestId, requestStatus: { result: true, code: 100 }, responseData } }));
      const fail = (comment) => ws.send(JSON.stringify({ op: 7, d: { requestType: t, requestId, requestStatus: { result: false, code: 600, comment } } }));
      switch (t) {
        case "GetVersion": return ok({ obsVersion: "31.0.0", obsWebSocketVersion: "5.5.0", rpcVersion: 1, availableRequests: ["GetSceneList", "SetCurrentProgramScene", "GetStreamStatus", "StartStream", "StopStream", "GetRecordStatus", "StartRecord", "StopRecord", "GetCurrentProgramScene"] });
        case "GetSceneList": return ok({ currentProgramSceneName: state.program, scenes: state.scenes.map((n, i) => ({ sceneName: n, sceneIndex: state.scenes.length - 1 - i })) });
        case "GetCurrentProgramScene": return ok({ currentProgramSceneName: state.program });
        case "SetCurrentProgramScene":
          state.program = requestData.sceneName; ok();
          return ws.send(JSON.stringify({ op: 5, d: { eventType: "CurrentProgramSceneChanged", eventData: { sceneName: state.program } } }));
        case "GetStreamStatus": return ok({ outputActive: false, outputReconnecting: false, outputTimecode: "00:00:00.000", outputBytes: 0 });
        case "GetRecordStatus": return ok({ outputActive: state.recording, outputTimecode: "00:00:00.000" });
        case "StartRecord": state.recording = true; return ok();
        case "StopRecord": state.recording = false; return ok();
        default: return fail("unsupported in mock");
      }
    });
  });
  return new Promise((r) => wss.on("listening", () => r({ port: wss.address().port, state, close: () => new Promise((c) => wss.close(c)) })));
}

const until = async (fn, ms = 3000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 25)); } return false; };

function pairClient(port, code) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/control`, { headers: { origin: "http://localhost:3000" } });
    let seq = 0; const pending = new Map(); const events = [];
    ws.on("open", () => ws.send(JSON.stringify({ type: "pair", code })));
    ws.on("close", (c) => reject(Object.assign(new Error("closed"), { code: c })));
    ws.on("message", (raw) => {
      const m = JSON.parse(String(raw));
      if (m.type === "paired") resolve({ ws, events, call: (method, ...args) => new Promise((res, rej) => { const id = `t${++seq}`; pending.set(id, { res, rej }); ws.send(JSON.stringify({ type: "call", id, method, args })); }) });
      else if (m.type === "response") { const p = pending.get(m.id); m.ok ? p.res(m.result) : p.rej(Object.assign(new Error(m.message), { code: m.code })); }
      else if (m.type === "event") events.push(m.event);
    });
  });
}

test("bridge pairs, proxies OBS v5 requests, confirms scene changes, and serves session state", async () => {
  const obs = await mockOBS("secret-pw");
  const bridge = await startBridge({ bind: "127.0.0.1", port: 0, provider: "obs", obs: { host: "127.0.0.1", port: obs.port }, streamlabs: {}, allowedOrigins: [], requestTimeoutMs: 2000, secrets: { obsPassword: "secret-pw" }, pairingCode: "TEST-CODE" }, { log: () => {} });
  try {
    assert.ok(await until(async () => (await (await fetch(`http://127.0.0.1:${bridge.port}/health`)).json()).providerConnected));
    const health = await (await fetch(`http://127.0.0.1:${bridge.port}/health`)).json();
    assert.equal(health.version.providerVersion, "31.0.0");

    await assert.rejects(pairClient(bridge.port, "WRONG"), (e) => e.code === 4401);

    const c = await pairClient(bridge.port, "TEST-CODE");
    assert.deepEqual((await c.call("getScenes")).map((s) => s.name), ["Intro", "SS - Hottest Bar"]);
    await c.call("setScene", "SS - Hottest Bar");
    assert.ok(await until(() => c.events.some((e) => e.type === "program-scene" && e.scene === "SS - Hottest Bar")));
    assert.equal((await c.call("getStatus")).programScene, "SS - Hottest Bar");
    await c.call("startRecording");
    assert.equal((await c.call("getStatus")).recording, true);
    await assert.rejects(c.call("deleteEverything"), (e) => e.code === "unavailable");
    assert.ok(!obs.state.requests.includes("StartStream"), "streaming is never started by tests");

    // Session state is monotonic and pushed to SSE subscribers.
    const sid = "abcdef0123456789";
    c.ws.send(JSON.stringify({ type: "session", state: { sessionId: sid, revision: 5, program: { id: "x" } } }));
    c.ws.send(JSON.stringify({ type: "session", state: { sessionId: sid, revision: 3, program: { id: "stale" } } }));
    assert.ok(await until(async () => (await (await fetch(`http://127.0.0.1:${bridge.port}/session/${sid}`)).json())?.revision === 5));
    assert.equal((await (await fetch(`http://127.0.0.1:${bridge.port}/session/${sid}`)).json()).program.id, "x");
    c.ws.close();
  } finally {
    await bridge.close();
    await obs.close();
  }
});

test("wrong OBS password is reported as an authentication failure", async () => {
  const obs = await mockOBS("right");
  const logs = [];
  const bridge = await startBridge({ bind: "127.0.0.1", port: 0, provider: "obs", obs: { host: "127.0.0.1", port: obs.port }, streamlabs: {}, allowedOrigins: [], requestTimeoutMs: 2000, secrets: { obsPassword: "wrong" }, pairingCode: "X" }, { log: (l) => logs.push(l) });
  try {
    assert.ok(await until(() => logs.some((l) => /authentication failed/i.test(l))));
    assert.equal((await (await fetch(`http://127.0.0.1:${bridge.port}/health`)).json()).providerConnected, false);
  } finally {
    await bridge.close();
    await obs.close();
  }
});

test("control socket refuses foreign origins", async () => {
  const bridge = await startBridge({ bind: "127.0.0.1", port: 0, provider: "obs", obs: { host: "127.0.0.1", port: 1 }, streamlabs: {}, allowedOrigins: [], requestTimeoutMs: 500, secrets: {}, pairingCode: "X" }, { log: () => {} });
  try {
    const res = await new Promise((r) => { const ws = new WebSocket(`ws://127.0.0.1:${bridge.port}/control`, { headers: { origin: "https://evil.example" } }); ws.on("error", (e) => r(String(e.message))); ws.on("open", () => r("opened")); });
    assert.match(res, /403/);
  } finally {
    await bridge.close();
  }
});
