import { useEffect, useState } from "react";
import { useBroadcast } from "../../lib/broadcast/useBroadcast";
import { BRIDGE_DEFAULT_PORT } from "../../lib/broadcast/bridgeAdapter";
import { STREAMLABS_DEFAULT_PORT } from "../../lib/broadcast/streamlabsAdapter";
import { SCENE_ROLES, readSceneMap, suggestMapping, validMapping, writeSceneMap, type SceneMapping, type SceneRole } from "../../lib/broadcast/sceneMap";
import type { ProviderId } from "../../lib/broadcast/types";
import { SafetyModal } from "../live/SafetyModal";

const PROVIDERS: { id: ProviderId; label: string; port: number; secret: string | null; note: string }[] = [
  { id: "obs", label: "OBS Studio (direct)", port: 4455, secret: "WebSocket password", note: "OBS → Tools → WebSocket Server Settings → Enable. obs-websocket 5.x (OBS 28+)." },
  { id: "streamlabs", label: "Streamlabs Desktop (direct)", port: STREAMLABS_DEFAULT_PORT, secret: "Remote Control token", note: "Streamlabs Desktop → Settings → Remote Control → click the QR code → show details → copy the token." },
  { id: "bridge", label: "Companion bridge (local)", port: BRIDGE_DEFAULT_PORT, secret: null, note: "Run song-soliloquy-broadcast-bridge on this computer; it holds the OBS/Streamlabs credentials. Enter the pairing code it prints." },
  { id: "rehearsal", label: "Local rehearsal (simulated)", port: 0, secret: null, note: "No broadcasting software. Scene switching and recording are simulated and labeled. Streaming is impossible." },
];

export const fmtErr = (e: unknown) => (e as Error)?.message ?? String(e);

function ConnPill() {
  const { state } = useBroadcast();
  const map: Record<string, [string, string]> = {
    idle: ["", "Not connected"], disconnected: ["", "Disconnected"], connecting: ["warn", "Connecting…"], reconnecting: ["warn", `Reconnecting${state.reconnect ? ` ${state.reconnect.attempt}/${state.reconnect.max}` : ""}`],
    connected: ["ok", state.provider === "rehearsal" ? "Rehearsal" : "Connected"], "auth-failed": ["bad", "Authentication failed"], error: ["bad", "Error"],
  };
  const [cls, text] = map[state.connection];
  return <span className={`ls-pill ${cls}`} role="status"><span className="ls-dot" />{text}</span>;
}

export function ConnectionModule() {
  const { controller, state } = useBroadcast();
  const info = PROVIDERS.find((p) => p.id === state.provider)!;
  const [host, setHost] = useState("127.0.0.1");
  const [port, setPort] = useState(String(info.port));
  const [secret, setSecret] = useState(""); // memory only — never persisted
  const [pairing, setPairing] = useState("");
  const [test, setTest] = useState<string | null>(null);
  const busy = state.connection === "connecting" || state.connection === "reconnecting";
  const connected = state.connection === "connected";

  // Changing provider clears any typed credential (never carried between providers).
  useEffect(() => {
    setPort(String(info.port));
    setSecret("");
    setPairing("");
    setTest(null);
  }, [state.provider, info.port]);
  const cfg = () => ({ host: host.trim(), port: Number(port) || info.port, secret: secret || undefined, pairingCode: pairing.trim() || undefined });

  return (
    <section className="ls-card" aria-labelledby="ls-conn">
      <h2 id="ls-conn">Broadcast connection <ConnPill /></h2>
      <div style={{ display: "grid", gap: 10 }}>
        <label className="ls-field">Provider / connection method
          <select className="ls-in" value={state.provider} disabled={busy} onChange={(e) => controller.selectProvider(e.target.value as ProviderId)}>
            {PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </label>
        {state.provider !== "rehearsal" && !connected && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 90px", gap: 8 }}>
            <label className="ls-field">Host<input className="ls-in" value={host} onChange={(e) => setHost(e.target.value)} /></label>
            <label className="ls-field">Port<input className="ls-in" inputMode="numeric" value={port} onChange={(e) => setPort(e.target.value)} /></label>
            {info.secret && (
              <label className="ls-field" style={{ gridColumn: "1 / -1" }}>{info.secret}
                <input className="ls-in" type="password" autoComplete="off" value={secret} onChange={(e) => setSecret(e.target.value)} placeholder={state.provider === "obs" ? "Leave empty if authentication is off" : "Required"} />
              </label>
            )}
            {state.provider === "bridge" && (
              <label className="ls-field" style={{ gridColumn: "1 / -1" }}>Pairing code<input className="ls-in" autoComplete="off" value={pairing} onChange={(e) => setPairing(e.target.value)} placeholder="Printed by the bridge" /></label>
            )}
          </div>
        )}
        <div className="ls-row">
          {!connected ? (
            <button className="ls-btn primary" disabled={busy} onClick={() => void controller.connect(cfg())}>{busy ? "Connecting…" : state.provider === "rehearsal" ? "Start rehearsal provider" : "Connect"}</button>
          ) : (
            <button className="ls-btn" onClick={() => void controller.disconnect()}>Disconnect</button>
          )}
          {state.provider !== "rehearsal" && !connected && (
            <button className="ls-btn" disabled={busy} onClick={async () => { setTest("Testing…"); const r = await controller.test(cfg()); setTest(`${r.ok ? "✓" : "✕"} ${r.message}`); }}>Test connection</button>
          )}
          {(state.connection === "error" || state.connection === "reconnecting") && <button className="ls-btn" onClick={() => controller.retry()}>Retry now</button>}
        </div>
        {test && <div className="ls-note" role="status">{test}</div>}
        {state.error && <div className="ls-err" role="alert">{state.error}</div>}
        <dl className="ls-kv">
          <dt>Software</dt><dd>{state.version ? `${state.version.provider}${state.version.providerVersion ? ` ${state.version.providerVersion}` : ""}` : "—"}</dd>
          <dt>Protocol</dt><dd>{state.version?.protocolVersion ?? "—"}{state.version?.rpcVersion ? ` · rpc ${state.version.rpcVersion}` : ""}</dd>
          <dt>Latency</dt><dd>{state.latencyMs !== null && connected ? `${state.latencyMs} ms (status round-trip)` : "—"}</dd>
          <dt>Last contact</dt><dd>{state.lastContactAt ? new Date(state.lastContactAt).toLocaleTimeString() : "—"}</dd>
        </dl>
        <p className="ls-note" style={{ margin: 0 }}>{info.note} Credentials are kept in memory for this tab only.</p>
        <details className="ls-details">
          <summary>Troubleshooting &amp; diagnostics</summary>
          <ul className="ls-note" style={{ paddingLeft: 16, margin: "8px 0" }}>
            <li>The hosted site connects to <code>ws://127.0.0.1</code> directly only where the browser allows it (Chrome and Edge treat localhost as trusted; Safari blocks it). If Connect reports “blocked” or “unreachable”, use the companion bridge.</li>
            <li>Wrong password/token shows “Authentication failed” — nothing retries automatically.</li>
            <li>If the connection drops, broadcast state becomes <em>unknown</em> (not “stopped”) until it reconnects.</li>
          </ul>
          <div className="ls-list" style={{ maxHeight: 180 }}>
            {state.diagnostics.length === 0 && <div className="ls-note">No events yet.</div>}
            {state.diagnostics.map((d, i) => (
              <div key={i} className="ls-note" style={{ color: d.level === "error" ? "#ffb3b3" : d.level === "warn" ? "#f3dc8a" : undefined }}>
                {new Date(d.at).toLocaleTimeString()} · {d.message}
              </div>
            ))}
          </div>
        </details>
      </div>
    </section>
  );
}

export function StreamlabsWorkflowsCard() {
  return (
    <section className="ls-card" aria-labelledby="ls-sl">
      <h2 id="ls-sl">Streamlabs workflows</h2>
      <div className="ls-note" style={{ display: "grid", gap: 8 }}>
        <div><strong style={{ color: "var(--text)" }}>A · Streamlabs Desktop control</strong> — choose “Streamlabs Desktop” above (Remote Control API, port 59650). Scenes, stream, recording and replay. No performance stats or Studio Mode control are exposed by that API.</div>
        <div><strong style={{ color: "var(--text)" }}>B · Streamlabs widgets</strong> — Alert Box, Chat Box, Event List, Goals and other widgets are Streamlabs-hosted Browser Sources. Copy each widget URL from your Streamlabs dashboard and add it as a Browser Source in OBS or Streamlabs Desktop, alongside the Song Soliloquy overlay. Song Soliloquy never needs your Streamlabs or platform credentials for this.</div>
        <div><strong style={{ color: "var(--text)" }}>C · OBS + Streamlabs services</strong> — keep OBS Studio as encoder and controller (choose “OBS Studio” above) and add Streamlabs widgets as Browser Sources. Multistreaming and plugin workflows depend on your installed software and account; Song Soliloquy does not control them.</div>
      </div>
    </section>
  );
}

export function ProgramPreviewModule() {
  const { controller, state } = useBroadcast();
  const [err, setErr] = useState<string | null>(null);
  const c = state.capabilities;
  const s = state.status;
  const act = (fn: () => Promise<void>) => fn().then(() => setErr(null)).catch((e) => setErr(fmtErr(e)));
  const connected = state.connection === "connected";
  return (
    <section className="ls-card" aria-labelledby="ls-scenes">
      <h2 id="ls-scenes">Program &amp; Preview scenes
        {state.provider === "rehearsal" && connected && <span className="ls-pill rehearsal">Simulated</span>}
      </h2>
      {!connected ? (
        <p className="ls-note">Connect a provider to discover its real scenes.</p>
      ) : (
        <>
          <dl className="ls-kv" style={{ marginBottom: 10 }}>
            <dt>Program</dt><dd style={{ color: "#ffc4c4" }}>{s.programScene ?? "unknown"}</dd>
            <dt>Preview</dt><dd>{c.previewScene ? (s.studioMode ? s.previewScene ?? "—" : "Studio Mode off") : "Not supported by provider"}</dd>
            <dt>Studio Mode</dt><dd>{c.studioMode ? (s.studioMode === null ? "unknown" : s.studioMode ? "On" : "Off") : "Not supported"}</dd>
          </dl>
          {c.transition && s.studioMode && (
            <button className="ls-btn primary" style={{ marginBottom: 10 }} disabled={!!state.pending["Transition"]} onClick={() => act(() => controller.transition())}>Transition Preview → Program</button>
          )}
          <div className="ls-list" role="list" aria-label="Scenes">
            {state.scenes.length === 0 && <div className="ls-note">No scenes reported.</div>}
            {state.scenes.map((sc) => {
              const isProgram = sc.name === s.programScene;
              return (
                <div key={sc.id} role="listitem" className={`ls-item${isProgram ? " prog" : ""}${sc.name === s.previewScene ? " sel" : ""}`}>
                  <span className="grow">{isProgram ? "● " : ""}{sc.name}</span>
                  {c.previewScene && s.studioMode && <button className="ls-btn sm" onClick={() => act(() => controller.setPreviewScene(sc.id))}>Preview</button>}
                  <button className="ls-btn sm" disabled={isProgram || !c.setScene || !!state.pending["Change scene"]} onClick={() => act(() => controller.setScene(sc.id))}>{s.studioMode ? "To program" : "Switch"}</button>
                </div>
              );
            })}
          </div>
          <p className="ls-note" style={{ margin: "8px 0 0" }}>The active scene shown is the one the provider reports after it acknowledges the change. No video feed is simulated.</p>
        </>
      )}
      {err && <div className="ls-err" role="alert" style={{ marginTop: 8 }}>{err}</div>}
    </section>
  );
}

export function TransportModule() {
  const { controller, state } = useBroadcast();
  const [confirm, setConfirm] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const c = state.capabilities;
  const s = state.status;
  const connected = state.connection === "connected";
  const act = (fn: () => Promise<void>) => fn().then(() => setErr(null)).catch((e) => setErr(fmtErr(e)));
  const tri = (v: boolean | null, on: string, off: string) => (v === null ? "unknown" : v ? on : off);
  return (
    <section className="ls-card" aria-labelledby="ls-transport">
      <h2 id="ls-transport">Broadcast transport
        {s.streaming ? <span className="ls-pill live"><span className="ls-dot" />LIVE</span> : <span className="ls-pill">{connected ? tri(s.streaming, "Live", "Offline") : "Offline / unknown"}</span>}
      </h2>
      <dl className="ls-kv" style={{ marginBottom: 12 }}>
        <dt>Stream</dt><dd>{tri(s.streaming, s.streamReconnecting ? "Live (reconnecting)" : "Live", "Offline")}{s.streamTimecode && s.streaming ? ` · ${s.streamTimecode.split(".")[0]}` : ""}</dd>
        <dt>Recording</dt><dd>{tri(s.recording, "Recording", "Stopped")}{s.recordTimecode && s.recording ? ` · ${s.recordTimecode.split(".")[0]}` : ""}{state.provider === "rehearsal" && s.recording ? " (simulated)" : ""}</dd>
        <dt>Replay buffer</dt><dd>{c.replayBuffer ? tri(s.replayBuffer, "Running", "Off") : "Not supported"}</dd>
      </dl>
      <div className="ls-row">
        {!s.streaming ? (
          <button className="ls-btn live" disabled={!connected || !c.streaming || state.rehearsal || !!state.pending["Start stream"] || s.streaming === null} onClick={() => setConfirm(true)}
            title={state.rehearsal ? "Rehearsal mode blocks streaming" : !c.streaming ? "Not supported by this provider" : undefined}>Start Stream</button>
        ) : (
          <button className="ls-btn" disabled={!!state.pending["Stop stream"]} onClick={() => act(() => controller.stopStreaming())}>Stop Stream</button>
        )}
        {!s.recording ? (
          <button className="ls-btn" disabled={!connected || !c.recording || !!state.pending["Start recording"]} onClick={() => act(() => controller.startRecording())}>Start Recording</button>
        ) : (
          <button className="ls-btn" disabled={!!state.pending["Stop recording"]} onClick={() => act(() => controller.stopRecording())}>Stop Recording</button>
        )}
        <button className="ls-btn" disabled={!connected || !c.replayBuffer || !s.replayBuffer} onClick={() => act(() => controller.saveReplay())} title={!c.replayBuffer ? "Not supported" : !s.replayBuffer ? "Replay buffer is not running" : undefined}>Save Replay</button>
      </div>
      {Object.keys(state.pending).length > 0 && <p className="ls-note" role="status">Waiting for provider: {Object.keys(state.pending).join(", ")}…</p>}
      {state.rehearsal && <p className="ls-note">Rehearsal mode: Start Stream is disabled.</p>}
      {err && <div className="ls-err" role="alert" style={{ marginTop: 8 }}>{err}</div>}
      <SafetyModal open={confirm} onCancel={() => setConfirm(false)} onConfirm={() => { setConfirm(false); act(() => controller.startStreaming()); }} />
    </section>
  );
}

export function PerformanceModule() {
  const { controller, state } = useBroadcast();
  const st = state.stats;
  const na = <span className="na">unavailable</span>;
  const pct = (a: number | null | undefined, b: number | null | undefined) => (a != null && b ? `${a} / ${b} (${((a / b) * 100).toFixed(2)}%)` : null);
  const rows: [string, string | null][] = [
    ["CPU", st?.cpuUsage != null ? `${st.cpuUsage.toFixed(1)}%` : null],
    ["Active FPS", st?.activeFps != null ? st.activeFps.toFixed(2) : null],
    ["Frame render time", st?.averageFrameRenderTime != null ? `${st.averageFrameRenderTime.toFixed(2)} ms` : null],
    ["Render lag (skipped)", pct(st?.renderSkippedFrames, st?.renderTotalFrames)],
    ["Encoding lag (skipped)", pct(st?.outputSkippedFrames, st?.outputTotalFrames)],
    ["Output bitrate", state.bitrateKbps != null ? `${state.bitrateKbps.toLocaleString()} kbps (measured)` : null],
    ["Reconnection", state.status.streamReconnecting === null ? null : state.status.streamReconnecting ? "Output reconnecting" : "Stable"],
  ];
  return (
    <section className="ls-card" aria-labelledby="ls-perf">
      <h2 id="ls-perf">Performance</h2>
      {rows.map(([k, v]) => <div key={k} className="ls-metric"><span>{k}</span><span>{v ?? na}</span></div>)}
      <p className="ls-note" style={{ margin: "8px 0 0" }}>Dropped frames = skipped output frames reported by the provider. Unavailable metrics are not exposed by {state.version?.provider ?? "this provider"}.</p>
      {state.capabilities.inputs && state.inputs.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <div className="ls-k" style={{ marginBottom: 6 }}>Audio inputs</div>
          <div className="ls-list" style={{ maxHeight: 180 }}>
            {state.inputs.map((i) => (
              <div key={i.name} className="ls-item">
                <span className="grow">{i.name}<span className="ls-note"> {i.volumeDb != null ? `${i.volumeDb.toFixed(1)} dB` : ""}</span></span>
                <button className={`ls-btn sm${i.muted ? " live" : ""}`} disabled={!state.capabilities.audioMute || i.muted === null} onClick={() => void controller.setInputMute(i.name, !i.muted).catch(() => {})}>{i.muted === null ? "?" : i.muted ? "Muted" : "Live mic"}</button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function SceneMappingModule({ autoSwitch, setAutoSwitch }: { autoSwitch: boolean; setAutoSwitch: (v: boolean) => void }) {
  const { controller, state } = useBroadcast();
  const names = state.scenes.map((s) => s.name);
  const key = state.provider === "bridge" ? `bridge:${state.version?.provider ?? ""}` : state.provider;
  const [mapping, setMapping] = useState<SceneMapping>(() => readSceneMap(key));
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => setMapping(readSceneMap(key)), [key]);
  const save = (m: SceneMapping) => {
    setMapping(m);
    writeSceneMap(key, m);
  };
  const valid = validMapping(mapping, names);
  const mapped = SCENE_ROLES.filter((r) => valid[r.id]).length;
  return (
    <section className="ls-card" aria-labelledby="ls-map">
      <h2 id="ls-map">Scene mapping <span className="ls-pill">{mapped}/{SCENE_ROLES.length}</span></h2>
      {!names.length ? (
        <p className="ls-note">Connect to discover your existing scenes, then map them to show roles. Nothing is created or renamed automatically.</p>
      ) : (
        <>
          <div className="ls-row" style={{ marginBottom: 10 }}>
            <button className="ls-btn sm" onClick={() => save(suggestMapping(names, mapping))}>Match scenes named “SS - …”</button>
            <label className="ls-row ls-note"><input type="checkbox" checked={autoSwitch} onChange={(e) => setAutoSwitch(e.target.checked)} /> Switch to the mapped scene on Take Live</label>
          </div>
          <div className="ls-list" style={{ maxHeight: 340 }}>
            {SCENE_ROLES.map((r) => {
              const exists = names.includes(r.defaultName);
              return (
                <div key={r.id} className="ls-item" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1.1fr)", gap: 6 }}>
                  <span style={{ fontSize: 11, fontFamily: "var(--mono)" }}>{r.defaultName}</span>
                  <div className="ls-row" style={{ flexWrap: "nowrap" }}>
                    <select className="ls-in" aria-label={`Scene for ${r.defaultName}`} value={valid[r.id] ?? ""} onChange={(e) => save({ ...mapping, [r.id]: e.target.value || undefined })}>
                      <option value="">— not mapped —</option>
                      {names.map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                    {!exists && state.capabilities.createScene && (
                      <button className="ls-btn sm" title={`Create a new scene named “${r.defaultName}”`} onClick={() => {
                        if (!window.confirm(`Create a new, empty scene named “${r.defaultName}” in ${state.version?.provider ?? "your broadcasting app"}?`)) return;
                        controller.createScene(r.defaultName).then(() => save({ ...mapping, [r.id]: r.defaultName })).catch((e) => setErr(fmtErr(e)));
                      }}>Create</button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
      {err && <div className="ls-err" role="alert" style={{ marginTop: 8 }}>{err}</div>}
    </section>
  );
}

export const mappedSceneFor = (provider: string, versionProvider: string | undefined, role: SceneRole | undefined, sceneNames: string[]) => {
  if (!role) return undefined;
  const key = provider === "bridge" ? `bridge:${versionProvider ?? ""}` : provider;
  return validMapping(readSceneMap(key), sceneNames)[role];
};
