import { useEffect, useMemo, useState } from "react";
import { useBroadcast } from "../../lib/broadcast/useBroadcast";
import {
  barAnalysis, breakScreen, contextCards, crossConnections, customCard, endingScreen, entendreCard, figurativeCard, foodForThought,
  hallSpotlight, hottestBar, keyBar, lowerThird, notebookQuestion, pictionStudy, songContext, startingSoon, titleCard, toBroadcast, viewerDiscussion,
} from "../../lib/live/presentation/payloads";
import { buildRundown } from "../../lib/live/presentation/rundown";
import type { LiveSessionStore, StudioSession } from "../../lib/live/presentation/session";
import type { OverlayPresence, TransportStatus } from "../../lib/live/presentation/transport";
import type { OverlayPayload, RevealLayer } from "../../lib/live/presentation/types";
import type { PoeticPictionStudy } from "../../lib/poetic-piction/types";
import type { HallRecord } from "../../lib/hall/types";
import { buildPoeticPictionSource } from "../../lib/poetic-piction/buildPoeticPictionSource";
import { CANVAS_PRESETS, OverlayCanvas, PresentationOverlay } from "../overlays/PresentationOverlay";
import { fmtErr } from "./BroadcastModules";

const songTitle = (s: any) => s?.metadata?.song || s?.title || s?.id;
const songArtist = (s: any) => s?.metadata?.artist || s?.artist || "";
export const songKey = (s: any) => s?.canonicalSlug || s?.id;

type Tab = { id: string; label: string; items: OverlayPayload[] };

export function materialTabs(song: any, studies: PoeticPictionStudy[], hall: HallRecord[]): Tab[] {
  if (!song) return [];
  const n = (a: unknown) => (Array.isArray(a) ? a.length : 0);
  const src = buildPoeticPictionSource(song);
  const pick = <T,>(count: number, f: (i: number) => T | null) => Array.from({ length: count }, (_, i) => f(i)).filter(Boolean) as T[];
  return [
    { id: "show", label: "Show cards", items: [startingSoon(song), titleCard(song), lowerThird(song), songContext(song), crossConnections(song), viewerDiscussion(song), foodForThought(song), breakScreen(), endingScreen(song)].filter(Boolean) as OverlayPayload[] },
    { id: "hottest", label: "Hottest Bar", items: [hottestBar(song)].filter(Boolean) as OverlayPayload[] },
    { id: "key", label: "Key Bars", items: pick(n(song.key_bars), (i) => keyBar(song, i)) },
    { id: "bars", label: "Bar analysis", items: pick(n(song.bar_analysis), (i) => barAnalysis(song, i)) },
    { id: "fig", label: "Figurative", items: pick(src.figurative.length, (i) => figurativeCard(song, i)) },
    { id: "ent", label: "Entendres", items: pick(src.entendres.length, (i) => entendreCard(song, i)) },
    { id: "nlm", label: "NotebookLM", items: pick(n(song.notebook_pack?.questions), (i) => notebookQuestion(song, i)) },
    { id: "cc", label: "Context Cards", items: contextCards(song) },
    { id: "pp", label: "Poetic Piction", items: studies.filter((s) => s.state !== "rejected").map((s) => pictionStudy(song, s)).filter(Boolean) as OverlayPayload[] },
    { id: "hall", label: "The Hall", items: hall.filter((r) => r.induction_status === "inducted").map(hallSpotlight) },
  ];
}

export function SongMaterialModule({ songs, song, studies, hall, store, session }: { songs: any[]; song: any; studies: PoeticPictionStudy[]; hall: HallRecord[]; store: LiveSessionStore; session: StudioSession }) {
  const tabs = useMemo(() => materialTabs(song, studies, hall), [song, studies, hall]);
  const [tab, setTab] = useState("show");
  const current = tabs.find((t) => t.id === tab) ?? tabs[0];
  return (
    <section className="ls-card" aria-labelledby="ls-song">
      <h2 id="ls-song">Song presentation</h2>
      <label className="ls-field" style={{ marginBottom: 10 }}>Active song
        <select className="ls-in" value={session.songId ?? ""} onChange={(e) => store.setRundown(e.target.value || null, [])}>
          <option value="">— choose a song —</option>
          {songs.map((s) => <option key={songKey(s)} value={songKey(s)}>{songTitle(s)} — {songArtist(s)}{typeof s.hottest_bar?.score === "number" ? ` · ${s.hottest_bar.score}` : ""}</option>)}
        </select>
      </label>
      {!song ? (
        <p className="ls-note">Choose a song from the Library to prepare its material.</p>
      ) : (
        <>
          <dl className="ls-kv" style={{ marginBottom: 10 }}>
            <dt>Artist</dt><dd>{songArtist(song)}</dd>
            <dt>Song</dt><dd>{songTitle(song)}</dd>
            <dt>Heat Score</dt><dd>{typeof song.hottest_bar?.score === "number" ? song.hottest_bar.score : "—"}</dd>
          </dl>
          <div className="ls-tabs" role="tablist" aria-label="Material">
            {tabs.map((t) => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} className={`ls-btn sm${tab === t.id ? " primary" : ""}`} disabled={!t.items.length} onClick={() => setTab(t.id)}>
                {t.label} {t.items.length ? `(${t.items.length})` : ""}
              </button>
            ))}
          </div>
          <div className="ls-list" role="tabpanel">
            {current?.items.length ? current.items.map((p) => (
              <button key={p.id} className={`ls-item${session.preview?.id === p.id ? " sel" : ""}${session.program?.id === p.id ? " prog" : ""}`} onClick={() => store.setPreview(p)} title="Send to Preview">
                <span className="grow">{p.label}{p.lines?.[0] ? <span className="ls-note"> · “{p.lines[0]}”</span> : null}</span>
                <span className="ls-k" style={{ fontSize: 9 }}>Preview</span>
              </button>
            )) : <p className="ls-note">No {current?.label.toLowerCase()} in this song's analysis.</p>}
          </div>
          {tab === "pp" && !studies.length && <p className="ls-note">No saved Poetic Piction studies for this song. Create one in the Poetic Piction workspace.</p>}
        </>
      )}
    </section>
  );
}

const LAYER_LABEL: Record<RevealLayer, string> = {
  source: "Show source lyric", sound: "Reveal Sound", meaning: "Reveal Meaning", connections: "Reveal Connections", imagery: "Reveal imagery",
  second: "Reveal second meaning", third: "Reveal third meaning", answer: "Reveal Guess the Bar answer",
};

function Monitor({ title, kind, payload, canvas, children }: { title: string; kind: "preview" | "program"; payload: OverlayPayload | null; canvas: { w: number; h: number }; children?: React.ReactNode }) {
  return (
    <div className={`ls-monitor ${kind}`}>
      <header><span>{title}</span><span>{payload?.label ?? "empty"}</span></header>
      <div className="ls-screen" style={{ aspectRatio: `${canvas.w} / ${canvas.h}` }}>{children ?? <ScaledRender payload={payload} canvas={canvas} />}</div>
    </div>
  );
}

/** Local render of a payload exactly as the Browser Source would (sanitized). */
function ScaledRender({ payload, canvas }: { payload: OverlayPayload | null; canvas: { w: number; h: number } }) {
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.2);
  useEffect(() => {
    if (!box) return;
    const ro = new ResizeObserver(() => setScale(box.clientWidth / canvas.w));
    ro.observe(box);
    return () => ro.disconnect();
  }, [box, canvas.w]);
  return (
    <div ref={setBox} style={{ position: "absolute", inset: 0 }}>
      <div style={{ width: canvas.w, height: canvas.h, transform: `scale(${scale})`, transformOrigin: "top left", position: "relative" }}>
        <PresentationOverlay payload={toBroadcast(payload)} w={canvas.w} h={canvas.h} />
      </div>
    </div>
  );
}
void OverlayCanvas;

export function PresentationControlModule({ store, session, overlays, transport, assets, onTake }: {
  store: LiveSessionStore; session: StudioSession; overlays: OverlayPresence[]; transport: TransportStatus;
  assets: { pending: boolean; failed: string[]; total: number }; onTake: (p: OverlayPayload) => void;
}) {
  const [target, setTarget] = useState<"preview" | "program">("preview");
  const [err, setErr] = useState<string | null>(null);
  const act = (fn: () => void) => {
    try {
      fn();
      setErr(null);
    } catch (e) {
      setErr(fmtErr(e));
    }
  };
  const tp = session[target];
  const live = overlays.filter((o) => !o.preview);
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return (
    <section className="ls-card" aria-labelledby="ls-pp">
      <h2 id="ls-pp">Preview / Program
        <span className="ls-row">
          <span className={`ls-pill ${transport === "connected" ? "ok" : transport === "connecting" ? "warn" : "bad"}`} title="Overlay transport (Supabase Realtime)"><span className="ls-dot" />Realtime {transport}</span>
          <span className={`ls-pill ${live.length ? "ok" : ""}`}><span className="ls-dot" />{live.length} Browser Source{live.length === 1 ? "" : "s"}</span>
        </span>
      </h2>
      <div className="ls-monitors">
        <Monitor title="Preview" kind="preview" payload={session.preview} canvas={session.canvas} />
        <Monitor title={`Program · rev ${session.revision}${session.frozen ? " · FROZEN" : ""}`} kind="program" payload={session.program} canvas={session.canvas}>
          <iframe title="Program output (Browser Source view)" src={`${origin}/overlay/live/${session.sessionId}?preview=1&w=${session.canvas.w}&h=${session.canvas.h}`} />
        </Monitor>
      </div>
      <p className="ls-note" style={{ margin: "6px 0 10px" }}>Program shows the real Browser Source page for this session. Editing Preview never changes Program until you take it live.</p>
      <div className="ls-row" style={{ marginBottom: 10 }}>
        <button className="ls-btn live" disabled={!session.preview || session.frozen || assets.pending} onClick={() => act(() => { store.takeLive(); onTake(session.preview!); })}>{assets.pending ? "Loading assets…" : "Take Live ▶"}</button>
        <button className="ls-btn" disabled={!session.program || session.frozen} onClick={() => act(() => store.clearProgram())}>Clear Program</button>
        <button className="ls-btn" disabled={session.cursor <= 0} onClick={() => act(() => store.previous())}>◀ Previous</button>
        <button className="ls-btn" disabled={session.cursor >= session.rundown.length - 1} onClick={() => act(() => store.next())}>Next ▶</button>
        <button className={`ls-btn${session.frozen ? " on" : ""}`} onClick={() => store.setFrozen(!session.frozen)}>{session.frozen ? "Unfreeze" : "Freeze / hold"}</button>
        <button className="ls-btn" disabled={!session.history.length || session.frozen} onClick={() => act(() => store.restoreLast())}>Restore last</button>
        <button className="ls-btn" disabled={session.frozen} onClick={() => act(() => store.airNow(breakScreen()))}>Break screen</button>
        <button className="ls-btn" disabled={session.frozen} onClick={() => act(() => store.airNow(endingScreen()))}>End show</button>
      </div>
      {assets.failed.length > 0 && <div className="ls-err" role="alert">{assets.failed.length} of {assets.total} visual asset(s) failed to load.</div>}
      <div className="ls-row" style={{ marginBottom: 6, justifyContent: "space-between" }}>
        <span className="ls-k">Reveal controls</span>
        <span className="ls-row" role="group" aria-label="Reveal target">
          <button className={`ls-btn sm${target === "preview" ? " primary" : ""}`} onClick={() => setTarget("preview")}>Preview</button>
          <button className={`ls-btn sm${target === "program" ? " live" : ""}`} onClick={() => setTarget("program")}>Program (on air)</button>
        </span>
      </div>
      {!tp ? <p className="ls-note">Nothing in {target}.</p> : (
        <>
          <div className="ls-row">
            {(Object.keys(LAYER_LABEL) as RevealLayer[]).filter((l) => l === "source" || tp.available.includes(l)).map((l) => (
              <button key={l} className={`ls-btn sm${tp.reveal[l] ? " on" : ""}`} aria-pressed={tp.reveal[l]} disabled={target === "program" && session.frozen} onClick={() => act(() => store.setReveal(target, l, !tp.reveal[l]))}>
                {tp.reveal[l] ? "✓ " : ""}{LAYER_LABEL[l]}
              </button>
            ))}
            <button className="ls-btn sm" disabled={target === "program" && session.frozen} onClick={() => act(() => store.resetReveal(target))}>Hide annotations / reset</button>
          </div>
          {tp.guessAnswerLine !== undefined && (
            <p className="ls-note">Guess the Bar answer (operator only): “{tp.lines?.[tp.guessAnswerLine]}” — {tp.reveal.answer ? "revealed on screen" : "hidden from the Browser Source"}.</p>
          )}
          {tp.available.length <= 1 && <p className="ls-note">This card has no analytical layers to reveal.</p>}
        </>
      )}
      {err && <div className="ls-err" role="alert" style={{ marginTop: 8 }}>{err}</div>}
    </section>
  );
}

export function RundownModule({ song, studies, hall, store, session, onTake }: { song: any; studies: PoeticPictionStudy[]; hall: HallRecord[]; store: LiveSessionStore; session: StudioSession; onTake: (p: OverlayPayload) => void }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [err, setErr] = useState<string | null>(null);
  return (
    <section className="ls-card" aria-labelledby="ls-rd">
      <h2 id="ls-rd">Production rundown <span className="ls-pill">{session.rundown.filter((r) => r.done).length}/{session.rundown.length} done</span></h2>
      <div className="ls-row" style={{ marginBottom: 10 }}>
        <button className="ls-btn primary" disabled={!song} onClick={() => store.setRundown(songKey(song), buildRundown(song, { studies, hall }))}>Build from analysis</button>
        <button className="ls-btn" disabled={!session.rundown.length} onClick={() => window.confirm("Clear the rundown?") && store.setRundown(session.songId, [])}>Clear</button>
      </div>
      {!session.rundown.length && <p className="ls-note">Build the recommended sequence from the song's analysis (unavailable steps are skipped), or add items manually.</p>}
      <ol className="ls-list" style={{ listStyle: "none", padding: 0, margin: 0, maxHeight: 420 }}>
        {session.rundown.map((item, i) => (
          <li key={item.id} className={`ls-item${session.cursor === i ? " sel" : ""}${session.program?.id === item.payload.id ? " prog" : ""}${item.done ? " done" : ""}`}>
            <span className="ls-note" style={{ width: 20 }}>{String(i + 1).padStart(2, "0")}</span>
            <button className="grow" style={{ all: "unset", cursor: "pointer", flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 12 }} onClick={() => store.jump(i)} title="Jump: send to Preview">
              {item.done ? "✓ " : ""}{item.label}
            </button>
            <button className="ls-btn sm live" disabled={session.frozen} title="Take this item live" onClick={() => { try { store.takeItemLive(i); onTake(item.payload); setErr(null); } catch (e) { setErr(fmtErr(e)); } }}>Live</button>
            <button className="ls-btn sm" aria-label="Move up" disabled={i === 0} onClick={() => store.move(item.id, -1)}>↑</button>
            <button className="ls-btn sm" aria-label="Move down" disabled={i === session.rundown.length - 1} onClick={() => store.move(item.id, 1)}>↓</button>
            <button className="ls-btn sm" aria-label={item.done ? "Mark not done" : "Mark completed"} onClick={() => store.toggleDone(item.id)}>{item.done ? "↺" : "✓"}</button>
            <button className="ls-btn sm" aria-label="Remove" onClick={() => store.removeItem(item.id)}>✕</button>
          </li>
        ))}
      </ol>
      <details className="ls-details" style={{ marginTop: 10 }}>
        <summary>Add a manual item</summary>
        <div style={{ display: "grid", gap: 6, marginTop: 8 }}>
          <input className="ls-in" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Manual item title" />
          <input className="ls-in" placeholder="Text (optional)" value={body} onChange={(e) => setBody(e.target.value)} aria-label="Manual item text" />
          <button className="ls-btn" disabled={!title.trim()} onClick={() => { const p = customCard(title.trim(), body.trim() || undefined); store.addItem({ id: `rd-${p.id}`, label: p.label, payload: p, done: false, manual: true }); setTitle(""); setBody(""); }}>Add to rundown</button>
        </div>
      </details>
      {err && <div className="ls-err" role="alert" style={{ marginTop: 8 }}>{err}</div>}
    </section>
  );
}

export function BrowserSourceModule({ store, session, song }: { store: LiveSessionStore; session: StudioSession; song: any }) {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const [copied, setCopied] = useState<string | null>(null);
  const [cw, setCw] = useState(String(session.canvas.w));
  const [ch, setCh] = useState(String(session.canvas.h));
  const size = `w=${session.canvas.w}&h=${session.canvas.h}`;
  const rows = [
    { label: "Live session (Program)", url: `${origin}/overlay/live/${session.sessionId}?${size}` },
    { label: "Live session via companion bridge", url: `${origin}/overlay/live/${session.sessionId}?${size}&bridge=http://127.0.0.1:4466` },
    ...(song ? ["", "hottest-bar", "key-bars", "poetic-piction", "lower-third"].map((v) => ({ label: `Song · ${v || "title card"}`, url: `${origin}/overlay/song/${songKey(song)}${v ? `/${v}` : ""}?${size}` })) : []),
  ];
  const copy = (u: string) => navigator.clipboard?.writeText(u).then(() => { setCopied(u); setTimeout(() => setCopied(null), 1500); }).catch(() => setCopied(null));
  return (
    <section className="ls-card" aria-labelledby="ls-bs">
      <h2 id="ls-bs">Browser Sources</h2>
      <div className="ls-row" style={{ marginBottom: 8 }}>
        {CANVAS_PRESETS.map((p) => <button key={p.id} className={`ls-btn sm${session.canvas.w === p.w && session.canvas.h === p.h ? " primary" : ""}`} onClick={() => { store.setCanvas(p.w, p.h); setCw(String(p.w)); setCh(String(p.h)); }}>{p.label}</button>)}
      </div>
      <div className="ls-row" style={{ marginBottom: 10, flexWrap: "nowrap" }}>
        <input className="ls-in" aria-label="Custom width" value={cw} onChange={(e) => setCw(e.target.value)} style={{ width: 80 }} />
        <span className="ls-note">×</span>
        <input className="ls-in" aria-label="Custom height" value={ch} onChange={(e) => setCh(e.target.value)} style={{ width: 80 }} />
        <button className="ls-btn sm" onClick={() => { const w = Number(cw), h = Number(ch); if (w >= 100 && h >= 100 && w <= 8000 && h <= 8000) store.setCanvas(Math.round(w), Math.round(h)); }}>Apply</button>
      </div>
      <div style={{ display: "grid", gap: 8 }}>
        {rows.map((r) => (
          <div key={r.url}>
            <div className="ls-row" style={{ justifyContent: "space-between" }}>
              <span className="ls-note">{r.label}</span>
              <button className="ls-btn sm" onClick={() => copy(r.url)}>{copied === r.url ? "Copied" : "Copy URL"}</button>
            </div>
            <code className="ls-url">{r.url}</code>
          </div>
        ))}
      </div>
      <p className="ls-note">In OBS or Streamlabs: add a Browser Source, paste the URL, set width/height to the canvas above, and keep “Shutdown source when not visible” off. The page background is transparent. Session id: <code>{session.sessionId.slice(0, 8)}…</code></p>
      <button className="ls-btn sm" onClick={() => window.confirm("Start a new session? Existing Browser Source URLs will stop updating.") && store.rotateSession()}>New session id</button>
    </section>
  );
}

type Check = { id: string; label: string; auto: boolean; ok: boolean | null; detail?: string };

export function ReadinessModule({ session, store, overlays, song, assets }: { session: StudioSession; store: LiveSessionStore; overlays: OverlayPresence[]; song: any; assets: { pending: boolean; failed: string[] } }) {
  const { state } = useBroadcast();
  const [endpoint, setEndpoint] = useState<boolean | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch(`/overlay/live/${session.sessionId}`, { cache: "no-store" }).then((r) => !cancelled && setEndpoint(r.ok)).catch(() => !cancelled && setEndpoint(false));
    return () => {
      cancelled = true;
    };
  }, [session.sessionId]);
  const real = state.connection === "connected" && state.provider !== "rehearsal";
  const external = overlays.filter((o) => !o.preview);
  const roles = [...new Set(session.rundown.map((r) => r.payload.role).filter(Boolean))] as string[];
  const { mappedCount } = useMemo(() => {
    try {
      const key = state.provider === "bridge" ? `bridge:${state.version?.provider ?? ""}` : state.provider;
      const all = JSON.parse(localStorage.getItem("song-soliloquy.broadcastSceneMap.v1") ?? "{}")[key] ?? {};
      const names = state.scenes.map((s) => s.name);
      return { mappedCount: roles.filter((r) => names.includes(all[r])).length };
    } catch {
      return { mappedCount: 0 };
    }
  }, [state.provider, state.version, state.scenes, roles.join()]);
  const v = state.version?.protocolVersion ?? "";
  const versionOk = !real ? null : state.provider === "obs" ? Number(v.split(".")[0]) >= 5 : true;
  const auto: Check[] = [
    { id: "provider", label: "Broadcast provider connected", auto: true, ok: real, detail: state.provider === "rehearsal" ? "Rehearsal provider is simulated" : undefined },
    { id: "auth", label: "Authentication successful", auto: true, ok: real ? true : state.connection === "auth-failed" ? false : null },
    { id: "version", label: "Provider version compatible", auto: true, ok: versionOk, detail: v || undefined },
    { id: "scenes", label: "Scene list received", auto: true, ok: real ? state.scenes.length > 0 : null },
    { id: "mapping", label: "Scene mapping completed", auto: true, ok: roles.length ? mappedCount === roles.length : null, detail: roles.length ? `${mappedCount}/${roles.length} rundown roles mapped` : "Build a rundown first" },
    { id: "endpoint", label: "Overlay endpoint reachable", auto: true, ok: endpoint },
    { id: "loaded", label: "Browser Source loaded", auto: true, ok: external.length > 0, detail: external.length ? `${external.length} connected` : "No Browser Source has joined this session" },
    { id: "received", label: "Overlay state received", auto: true, ok: external.length ? external.some((o) => o.ack === session.revision) : null, detail: `revision ${session.revision}` },
    { id: "song", label: "Active song available", auto: true, ok: !!song },
    { id: "assets", label: "Required visual assets loaded", auto: true, ok: assets.pending ? null : assets.failed.length === 0 },
  ];
  const manual: Check[] = [
    ["mic", "Microphone checked"], ["audio", "Audio routing checked"], ["recdest", "Recording destination checked"], ["streamdest", "Streaming destination configured"],
    ["testrec", "Test recording completed"], ["testrev", "Test recording reviewed"],
  ].map(([id, label]) => ({ id, label, auto: false, ok: !!session.checks[id] }));
  const ready = [...auto, ...manual].every((c) => c.ok === true);
  return (
    <section className="ls-card" aria-labelledby="ls-ready">
      <h2 id="ls-ready">Broadcast readiness <span className={`ls-pill ${ready ? "ok" : "warn"}`}><span className="ls-dot" />{ready ? "Ready" : "Not ready"}</span></h2>
      <div className="ls-k" style={{ marginBottom: 6 }}>Verified automatically</div>
      <div style={{ display: "grid", gap: 6, marginBottom: 12 }}>
        {auto.map((c) => (
          <div key={c.id} className={`ls-check ${c.ok === true ? "ok" : c.ok === false ? "fail" : ""}`}>
            <span className="mark">{c.ok === true ? "✓" : c.ok === false ? "✕" : ""}</span>
            <span>{c.label}{c.detail && <small>{c.detail}</small>}</span>
          </div>
        ))}
      </div>
      <div className="ls-k" style={{ marginBottom: 6 }}>Confirmed by you</div>
      <div style={{ display: "grid", gap: 6 }}>
        {manual.map((c) => (
          <label key={c.id} className={`ls-check ${c.ok ? "ok" : ""}`} style={{ cursor: "pointer" }}>
            <input type="checkbox" checked={!!c.ok} onChange={(e) => store.setCheck(c.id, e.target.checked)} style={{ marginTop: 2 }} />
            <span>{c.label}</span>
          </label>
        ))}
      </div>
      <p className="ls-note" style={{ marginTop: 10 }}>Connecting to OBS alone does not make the show ready.</p>
    </section>
  );
}

export function RehearsalModule({ session, store }: { session: StudioSession; store: LiveSessionStore }) {
  const { controller, state } = useBroadcast();
  const steps = [
    ["r-scenes", "Switch through mapped scenes"], ["r-overlay", "Take each rundown item live and check the Browser Source"], ["r-reveals", "Run every Poetic Piction reveal"],
    ["r-audio", "Review microphone and audio levels"], ["r-record", "Make a test recording"], ["r-playback", "Play back the test recording and check overlay, audio and sync"],
  ];
  return (
    <section className="ls-card" aria-labelledby="ls-reh">
      <h2 id="ls-reh">Rehearsal {state.rehearsal && <span className="ls-pill rehearsal">Rehearsal on</span>}</h2>
      <label className="ls-row" style={{ marginBottom: 10, fontSize: 12 }}>
        <input type="checkbox" checked={state.rehearsal} disabled={state.provider === "rehearsal"} onChange={(e) => controller.setRehearsal(e.target.checked)} />
        Rehearsal mode — blocks Start Stream on every provider (scenes, overlays, reveals and test recordings still work)
      </label>
      <div style={{ display: "grid", gap: 6 }}>
        {steps.map(([id, label]) => (
          <label key={id} className={`ls-check ${session.checks[id] ? "ok" : ""}`} style={{ cursor: "pointer" }}>
            <input type="checkbox" checked={!!session.checks[id]} onChange={(e) => store.setCheck(id, e.target.checked)} style={{ marginTop: 2 }} />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </section>
  );
}
