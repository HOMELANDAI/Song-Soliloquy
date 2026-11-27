import { describe, expect, it, vi, afterEach } from "vitest";
import { OBSAdapter, obsAuthString } from "../broadcast/obsAdapter";
import { StreamlabsAdapter } from "../broadcast/streamlabsAdapter";
import { BroadcastController } from "../broadcast/controller";
import { RehearsalAdapter } from "../broadcast/rehearsalAdapter";
import { suggestMapping, validMapping, readSceneMap, writeSceneMap } from "../broadcast/sceneMap";
import type { SocketLike } from "../broadcast/types";
import { LiveSessionStore, acceptState } from "../live/presentation/session";
import { toBroadcast, hottestBar, customCard, DEFAULT_REVEAL } from "../live/presentation/payloads";
import { buildRundown } from "../live/presentation/rundown";
import type { OverlayPayload } from "../live/presentation/types";

// ── Mock OBS WebSocket v5 server behind a SocketLike ─────────────────────────
type OBSState = { password: string; program: string; scenes: string[]; recording: boolean; streaming: boolean; requests: string[]; available?: string[] };
function obsServer(state: OBSState) {
  const sockets: MockSocket[] = [];
  class MockSocket implements SocketLike {
    readyState = 0;
    onopen: SocketLike["onopen"] = null;
    onclose: SocketLike["onclose"] = null;
    onerror: SocketLike["onerror"] = null;
    onmessage: SocketLike["onmessage"] = null;
    constructor() {
      sockets.push(this);
      queueMicrotask(() => {
        this.readyState = 1;
        this.onopen?.({});
        this.push({ op: 0, d: { obsWebSocketVersion: "5.5.0", rpcVersion: 1, authentication: { salt: "salt", challenge: "chal" } } });
      });
    }
    push(m: unknown) { queueMicrotask(() => this.onmessage?.({ data: JSON.stringify(m) })); }
    drop(code = 1006) { this.readyState = 3; this.onclose?.({ code, reason: "" }); }
    close(code = 1000) { this.readyState = 3; queueMicrotask(() => this.onclose?.({ code, reason: "" })); }
    async send(raw: string) {
      const m = JSON.parse(raw);
      if (m.op === 1) {
        if (m.d.authentication !== (await obsAuthString(state.password, "salt", "chal"))) return this.close(4009);
        return this.push({ op: 2, d: { negotiatedRpcVersion: 1 } });
      }
      const { requestType: t, requestId, requestData } = m.d;
      state.requests.push(t);
      const ok = (responseData: unknown = {}) => this.push({ op: 7, d: { requestType: t, requestId, requestStatus: { result: true, code: 100 }, responseData } });
      const no = () => this.push({ op: 7, d: { requestType: t, requestId, requestStatus: { result: false, code: 204, comment: "no" } } });
      switch (t) {
        case "GetVersion": return ok({ obsVersion: "31.0.0", obsWebSocketVersion: "5.5.0", rpcVersion: 1, availableRequests: state.available ?? ["GetSceneList", "SetCurrentProgramScene", "GetStreamStatus", "StartStream", "StopStream", "GetRecordStatus", "StartRecord", "StopRecord", "GetStats"] });
        case "GetSceneList": return ok({ currentProgramSceneName: state.program, scenes: state.scenes.map((n, i) => ({ sceneName: n, sceneIndex: state.scenes.length - 1 - i })) });
        case "GetCurrentProgramScene": return ok({ currentProgramSceneName: state.program });
        case "SetCurrentProgramScene": state.program = requestData.sceneName; ok(); return this.push({ op: 5, d: { eventType: "CurrentProgramSceneChanged", eventData: { sceneName: state.program } } });
        case "GetStreamStatus": return ok({ outputActive: state.streaming, outputReconnecting: false, outputTimecode: "00:01:00.000", outputBytes: 1000 });
        case "GetRecordStatus": return ok({ outputActive: state.recording, outputTimecode: "00:00:05.000" });
        case "StartRecord": state.recording = true; ok(); return this.push({ op: 5, d: { eventType: "RecordStateChanged", eventData: { outputActive: true, outputState: "OBS_WEBSOCKET_OUTPUT_STARTED" } } });
        case "StopRecord": state.recording = false; return ok();
        case "StartStream": state.streaming = true; return ok();
        case "GetStats": return ok({ cpuUsage: 3.2, activeFps: 60, averageFrameRenderTime: 1.1, renderSkippedFrames: 0, renderTotalFrames: 100, outputSkippedFrames: 2, outputTotalFrames: 100 });
        default: return no();
      }
    }
  }
  return { factory: () => new MockSocket(), sockets };
}
const base = (): OBSState => ({ password: "pw", program: "Intro", scenes: ["Intro", "SS - Hottest Bar"], recording: false, streaming: false, requests: [] });
const cfg = { host: "127.0.0.1", port: 4455, secret: "pw", timeoutMs: 2000 };
const flush = () => new Promise((r) => setTimeout(r, 5));

afterEach(() => vi.useRealTimers());

describe("OBS adapter (obs-websocket v5)", () => {
  it("authenticates for real and discovers version, capabilities and scenes", async () => {
    const s = base();
    const a = new OBSAdapter(obsServer(s).factory);
    await a.connect(cfg);
    expect(await a.getVersion()).toMatchObject({ providerVersion: "31.0.0", protocolVersion: "5.5.0", rpcVersion: 1 });
    expect((await a.getScenes()).map((x) => x.name)).toEqual(["Intro", "SS - Hottest Bar"]);
    const caps = await a.getCapabilities();
    expect(caps).toMatchObject({ scenes: true, streaming: true, recording: true, stats: true, studioMode: false, replayBuffer: false });
  });
  it("reports a wrong password as an authentication failure", async () => {
    const a = new OBSAdapter(obsServer(base()).factory);
    await expect(a.connect({ ...cfg, secret: "wrong" })).rejects.toMatchObject({ code: "auth" });
  });
  it("confirms scene changes and recording through acknowledgements and events", async () => {
    const s = base();
    const a = new OBSAdapter(obsServer(s).factory);
    await a.connect(cfg);
    const events: any[] = [];
    a.subscribe((e) => events.push(e));
    await a.setScene("SS - Hottest Bar");
    await flush();
    expect(events).toContainEqual({ type: "program-scene", scene: "SS - Hottest Bar" });
    expect((await a.getStatus()).programScene).toBe("SS - Hottest Bar");
    await a.startRecording();
    expect((await a.getStatus()).recording).toBe(true);
  });
});

describe("BroadcastController", () => {
  it("gates unsupported commands as unavailable and never marks live from a click", async () => {
    const s = base();
    const c = new BroadcastController({ socketFactory: obsServer(s).factory, pollMs: 60000 });
    await c.connect(cfg);
    expect(c.state.connection).toBe("connected");
    await expect(c.saveReplay()).rejects.toMatchObject({ code: "unavailable" });
    await expect(c.transition()).rejects.toMatchObject({ code: "unavailable" });
    expect(c.state.status.streaming).toBe(false);
    await c.disconnect();
  });
  it("rehearsal mode blocks streaming on a real provider", async () => {
    const s = base();
    const c = new BroadcastController({ socketFactory: obsServer(s).factory, pollMs: 60000 });
    await c.connect(cfg);
    c.setRehearsal(true);
    await expect(c.startStreaming()).rejects.toMatchObject({ code: "unavailable" });
    expect(s.requests).not.toContain("StartStream");
    await c.disconnect();
  });
  it("on unexpected close: state unknown, capped backoff reconnect, real state restored, commands never repeated", async () => {
    const s = base();
    s.recording = true;
    const srv = obsServer(s);
    const c = new BroadcastController({ socketFactory: srv.factory, pollMs: 60000 });
    await c.connect(cfg);
    expect(c.state.status.recording).toBe(true);
    const before = s.requests.filter((r) => r === "StartRecord" || r === "StartStream").length;
    srv.sockets.at(-1)!.drop();
    expect(c.state.connection).toBe("reconnecting");
    expect(c.state.status.recording).toBeNull(); // unknown, not "stopped"
    expect(c.state.reconnect).toMatchObject({ attempt: 1, max: 6 });
    await new Promise((r) => setTimeout(r, 1200)); // first backoff = 1s
    await flush();
    expect(c.state.connection).toBe("connected");
    expect(c.state.status.recording).toBe(true);
    expect(s.requests.filter((r) => r === "StartRecord" || r === "StartStream").length).toBe(before);
    await c.disconnect();
  });
  it("auth failure does not retry; provider change cleans up the previous connection", async () => {
    const s = base();
    const srv = obsServer(s);
    const c = new BroadcastController({ socketFactory: srv.factory, pollMs: 60000 });
    await c.connect({ ...cfg, secret: "nope" });
    expect(c.state.connection).toBe("auth-failed");
    expect(c.state.reconnect).toBeNull();
    await c.connect(cfg);
    const sock = srv.sockets.at(-1)!;
    c.selectProvider("rehearsal");
    await flush();
    expect(sock.readyState).toBe(3);
    expect(c.state.provider).toBe("rehearsal");
    expect(c.state.rehearsal).toBe(true);
  });
  it("never leaks secrets into diagnostics", async () => {
    const c = new BroadcastController({ socketFactory: obsServer(base()).factory, pollMs: 60000 });
    await c.connect({ ...cfg, secret: "wrong-secret-value" });
    c.log("error", "echo wrong-secret-value");
    expect(JSON.stringify(c.state.diagnostics)).not.toContain("wrong-secret-value");
  });
});

describe("Streamlabs Desktop adapter (Remote Control API)", () => {
  function slServer(token: string) {
    const calls: string[] = [];
    let streaming = "offline";
    class S implements SocketLike {
      readyState = 0; onopen: SocketLike["onopen"] = null; onclose: SocketLike["onclose"] = null; onerror: SocketLike["onerror"] = null; onmessage: SocketLike["onmessage"] = null;
      url: string;
      constructor(url: string) { this.url = url; queueMicrotask(() => { this.readyState = 1; this.onopen?.({}); }); }
      close() { this.readyState = 3; }
      send(raw: string) {
        const m = JSON.parse(raw.trim());
        calls.push(`${m.params.resource}.${m.method}`);
        const reply = (result: unknown) => queueMicrotask(() => this.onmessage?.({ data: JSON.stringify({ jsonrpc: "2.0", id: m.id, result }) + "\n" }));
        const err = (message: string) => queueMicrotask(() => this.onmessage?.({ data: JSON.stringify({ jsonrpc: "2.0", id: m.id, error: { code: -32602, message } }) }));
        if (m.method === "auth") return m.params.args[0] === token ? reply(true) : err("Invalid token");
        if (m.method === "getScenes") return reply([{ id: "scene_1", name: "Intro", nodes: [] }, { id: "scene_2", name: "SS - The Hall", nodes: [] }]);
        if (m.method === "activeSceneId") return reply("scene_2");
        if (m.method === "getModel") return reply({ streamingStatus: streaming, recordingStatus: "offline", replayBufferStatus: "offline" });
        if (m.method === "toggleStreaming") { streaming = streaming === "offline" ? "live" : "offline"; return reply(null); }
        return reply({ _type: "SUBSCRIPTION", resourceId: `${m.params.resource}.${m.method}` });
      }
    }
    let lastUrl = "";
    return { factory: (url: string) => { lastUrl = url; return new S(url); }, calls, url: () => lastUrl };
  }
  it("uses the SockJS websocket endpoint + JSON-RPC auth and reports only supported capabilities", async () => {
    const srv = slServer("tok");
    const a = new StreamlabsAdapter(srv.factory);
    await a.connect({ host: "127.0.0.1", port: 59650, secret: "tok" });
    expect(srv.url()).toBe("ws://127.0.0.1:59650/api/websocket");
    expect(srv.calls[0]).toBe("TcpServerService.auth");
    expect(await a.getCapabilities()).toMatchObject({ scenes: true, streaming: true, stats: false, studioMode: false, audioMute: false });
    expect((await a.getStatus()).programScene).toBe("SS - The Hall");
    expect(srv.calls.some((c) => /GetSceneList|StartStream/.test(c))).toBe(false); // never OBS v5 commands
  });
  it("rejects a wrong token and refuses to toggle from an unexpected state", async () => {
    await expect(new StreamlabsAdapter(slServer("tok").factory).connect({ host: "h", port: 1, secret: "bad" })).rejects.toMatchObject({ code: "auth" });
    const a = new StreamlabsAdapter(slServer("tok").factory);
    await a.connect({ host: "h", port: 1, secret: "tok" });
    await expect(a.stopStreaming()).rejects.toThrow(/not live/);
  });
});

describe("Rehearsal provider", () => {
  it("simulates scenes and recording but can never stream", async () => {
    const r = new RehearsalAdapter();
    await r.connect();
    expect((await r.getCapabilities()).streaming).toBe(false);
    await expect(r.startStreaming()).rejects.toMatchObject({ code: "unavailable" });
  });
});

describe("Scene mapping", () => {
  it("suggests only exact existing names, drops vanished scenes, and persists per provider", () => {
    const m = suggestMapping(["SS - Hottest Bar", "Camera"], {});
    expect(m).toEqual({ "hottest-bar": "SS - Hottest Bar" });
    expect(validMapping({ "hottest-bar": "Gone", "the-hall": "Camera" }, ["Camera"])).toEqual({ "the-hall": "Camera" });
    const mem = new Map<string, string>();
    const kv = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    writeSceneMap("obs", { "the-hall": "Camera" }, kv);
    writeSceneMap("streamlabs", { "the-hall": "Other" }, kv);
    expect(readSceneMap("obs", kv)).toEqual({ "the-hall": "Camera" });
  });
});

// ── Presentation ─────────────────────────────────────────────────────────────
const song = {
  id: "s1", canonicalSlug: "artist-song", metadata: { artist: "Artist", song: "Song", producer: "P", project: "Proj", release_date: "2020", main_themes: ["t"], overall_mood: "m" },
  lyrics: [{ section: "Verse", lines: [{ id: "a", text: "First line of the verse" }, { id: "b", text: "Second line lands the punch" }] }],
  hottest_bar: { bar: "Second line lands the punch", score: 97, why_it_wins: "Because." },
  key_bars: [{ bar: "First line of the verse", why_important: "Sets it up", theme: "t" }],
  bar_analysis: [], figurative_language: [{ type: "Metaphor", phrase: "lands the punch", line: "Second line lands the punch", meaning: "m" }],
  entendres: [], notebook_pack: { questions: [] }, connections: [], raw_notes: {},
};
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

describe("Preview / Program", () => {
  it("Take Live copies Preview; editing Preview never changes Program; revisions are monotonic", () => {
    const s = new LiveSessionStore(mem());
    const published: number[] = [];
    s.onProgram((p) => published.push(p.revision));
    s.setPreview(hottestBar(song));
    s.takeLive();
    s.setReveal("preview", "meaning", true);
    expect(s.state.program!.reveal.meaning).toBe(false);
    expect(s.state.preview!.reveal.meaning).toBe(true);
    s.setReveal("program", "meaning", true);
    expect(published).toEqual([1, 2]);
    expect(s.publicState().preview).toBeNull(); // Browser Sources only receive Program
  });
  it("freeze blocks changes; restore brings back the previous Program; clear empties it", () => {
    const s = new LiveSessionStore(mem());
    s.setPreview(customCard("A"));
    s.takeLive();
    s.setPreview(customCard("B"));
    s.takeLive();
    s.setFrozen(true);
    expect(() => s.clearProgram()).toThrow(/frozen/i);
    s.setFrozen(false);
    s.restoreLast();
    expect(s.state.program!.title).toBe("A");
    s.clearProgram();
    expect(s.state.program).toBeNull();
  });
  it("receivers ignore stale and foreign states", () => {
    const cur = { sessionId: "x", revision: 5, preview: null, program: null, updatedAt: "" };
    expect(acceptState(cur, { ...cur, revision: 4 }, "x")).toBe(cur);
    expect(acceptState(cur, { ...cur, revision: 9, sessionId: "y" }, "x")).toBe(cur);
    expect(acceptState(cur, { ...cur, revision: 6 }, "x")!.revision).toBe(6);
  });
  it("Guess the Bar answer and unrevealed layers are stripped from the broadcast payload", () => {
    const p: OverlayPayload = { id: "g", kind: "piction", label: "Guess", lines: ["Setup line", "The answer line"], guessAnswerLine: 1, annotations: [{ line: 1, start: 4, end: 10, layer: "meaning", color: "#fff" }], meanings: [{ layer: 1, text: "m1" }, { layer: 2, text: "m2" }], reveal: { ...DEFAULT_REVEAL }, available: ["source", "answer", "meaning", "second"] };
    const hidden = toBroadcast(p)!;
    expect(JSON.stringify(hidden)).not.toContain("The answer line");
    expect(hidden.meanings).toEqual([]);
    const shown = toBroadcast({ ...p, reveal: { ...p.reveal, answer: true, meaning: true } })!;
    expect(shown.lines![1]).toBe("The answer line");
    expect(shown.meanings).toEqual([{ layer: 1, text: "m1" }]);
  });
  it("hottest-bar payload keeps exact source lyrics and the stored score", () => {
    const p = hottestBar(song)!;
    expect(p.lines).toEqual(["Second line lands the punch"]);
    expect(p.score).toBe(97);
    expect(p.annotations![0]).toMatchObject({ start: 12, end: 27, layer: "meaning" });
  });
});

describe("Rundown", () => {
  it("follows the recommended order and skips steps without analysis material", () => {
    const labels = buildRundown(song).map((r) => r.payload.kind);
    expect(labels).toEqual(["starting-soon", "title", "context", "key-bar", "hottest-bar", "ending"]);
    expect(labels).not.toContain("question");
  });
  it("includes a Hall spotlight only for inducted records, with the stored score", () => {
    const rec: any = { exhibit_id: "hob-x", induction_status: "inducted", approved_score: 98, lyric_excerpt: "Second line lands the punch", artist: "Artist", song: "Song", curator_rationale: "Earned." };
    const withHall = buildRundown(song, { hall: [rec] });
    expect(withHall.find((r) => r.payload.kind === "hall")!.payload.score).toBe(98);
    expect(buildRundown(song, { hall: [{ ...rec, induction_status: "eligible" }] }).some((r) => r.payload.kind === "hall")).toBe(false);
  });
});
