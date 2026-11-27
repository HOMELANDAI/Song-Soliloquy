import { useEffect, useMemo, useState } from "react";
import { BroadcastControllerProvider, useBroadcast } from "../../lib/broadcast/useBroadcast";
import { ENABLE_LIVE_STUDIO } from "../../lib/obs/obsFeatureFlags";
import { getCurrentRole } from "../../lib/permissions/permissionsStore";
import { canAccessAdmin } from "../../lib/permissions/permissionsTypes";
import { useAnalyses } from "../../store/AnalysisStore";
import { useHall } from "../../lib/hall/useHall";
import { studyStore } from "../../lib/poetic-piction/studyStore";
import type { PoeticPictionStudy } from "../../lib/poetic-piction/types";
import type { OverlayPayload } from "../../lib/live/presentation/types";
import { RightsReminder } from "../live/RightsReminder";
import {
  ConnectionModule, PerformanceModule, ProgramPreviewModule, SceneMappingModule, StreamlabsWorkflowsCard, TransportModule, mappedSceneFor,
} from "../live-studio/BroadcastModules";
import {
  BrowserSourceModule, PresentationControlModule, ReadinessModule, RehearsalModule, RundownModule, SongMaterialModule, songKey,
} from "../live-studio/PresentationModules";
import { useLiveSession } from "../live-studio/useLiveSession";
import "../live-studio/liveStudio.css";

function Gate({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="ls" style={{ display: "grid", placeItems: "center" }}>
      <div style={{ textAlign: "center", maxWidth: 440 }}>
        <div className="ls-k" style={{ marginBottom: 10 }}>{title}</div>
        <p className="ls-note">{children}</p>
      </div>
    </div>
  );
}

function ControlRoom({ initialSong }: { initialSong?: string }) {
  const { controller, state } = useBroadcast();
  const { store, session, overlays, transport, assets } = useLiveSession();
  const { analyses } = useAnalyses();
  const { records } = useHall();
  const songs = useMemo(() => analyses.filter((s: any) => !s.deletedAt && s.status !== "deleted"), [analyses]);
  const song = useMemo(() => songs.find((s) => songKey(s) === session.songId) ?? null, [songs, session.songId]);
  const [studies, setStudies] = useState<PoeticPictionStudy[]>([]);
  const [autoSwitch, setAutoSwitch] = useState(false);

  useEffect(() => {
    if (initialSong && session.songId !== initialSong) store.setRundown(initialSong, []);
    // Only on first mount for the per-song route.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSong]);

  useEffect(() => {
    let cancelled = false;
    if (!song) return setStudies([]);
    void studyStore.list(songKey(song)).then((list) => !cancelled && setStudies(list)).catch(() => setStudies([]));
    return () => {
      cancelled = true;
    };
  }, [song]);

  const hall = useMemo(() => (song ? records.filter((r) => r.canonical_song_slug === songKey(song) || r.source_analysis_id === song.id) : []), [records, song]);

  // Optional: switch to the creator's mapped scene when an item goes live.
  const onTake = (p: OverlayPayload) => {
    if (!autoSwitch || state.connection !== "connected") return;
    const scene = mappedSceneFor(state.provider, state.version?.provider, p.role, state.scenes.map((s) => s.name));
    const target = state.scenes.find((s) => s.name === scene);
    if (target && target.name !== state.status.programScene) void controller.setScene(target.id).catch(() => {});
  };

  const live = state.connection === "connected" && state.status.streaming === true;
  return (
    <div className="ls">
      <div className="ls-head">
        <div>
          <h1 className="ls-title">Live Studio</h1>
          <div className="ls-k">Song Soliloquy · Broadcast control room</div>
        </div>
        <div className="ls-row">
          {state.rehearsal && <span className="ls-pill rehearsal">Rehearsal</span>}
          {live ? <span className="ls-pill live"><span className="ls-dot" />Live on {state.version?.provider ?? "provider"}</span> : <span className="ls-pill">{state.connection === "connected" ? (state.status.streaming === null ? "Stream state unknown" : "Not streaming") : state.connection === "reconnecting" ? "Connection lost — stream state unknown" : "No provider connected"}</span>}
        </div>
      </div>
      {state.rehearsal && <div className="ls-banner rehearsal" role="status">REHEARSAL — Start Stream is blocked. Anything simulated is labeled “simulated”.</div>}
      {state.connection === "reconnecting" && <div className="ls-banner info" role="status">Connection lost — broadcast state is unknown (the stream may still be running). Reconnecting…</div>}
      <div style={{ marginBottom: 16 }}><RightsReminder /></div>
      <div className="ls-grid">
        <div className="ls-col">
          <ConnectionModule />
          <ProgramPreviewModule />
          <TransportModule />
          <PerformanceModule />
          <StreamlabsWorkflowsCard />
        </div>
        <div className="ls-col">
          <PresentationControlModule store={store} session={session} overlays={overlays} transport={transport} assets={assets} onTake={onTake} />
          <SongMaterialModule songs={songs} song={song} studies={studies} hall={hall} store={store} session={session} />
          <RundownModule song={song} studies={studies} hall={hall} store={store} session={session} onTake={onTake} />
        </div>
        <div className="ls-col">
          <ReadinessModule session={session} store={store} overlays={overlays} song={song} assets={assets} />
          <RehearsalModule session={session} store={store} />
          <BrowserSourceModule store={store} session={session} song={song} />
          <SceneMappingModule autoSwitch={autoSwitch} setAutoSwitch={setAutoSwitch} />
        </div>
      </div>
    </div>
  );
}

/** /live-studio — creator-only broadcast control room. */
export function LiveStudioPage({ initialSong }: { initialSong?: string } = {}) {
  if (!ENABLE_LIVE_STUDIO) return <Gate title="Live Studio · Disabled">Set VITE_ENABLE_LIVE_STUDIO=true in .env, then restart the dev server.</Gate>;
  if (!canAccessAdmin(getCurrentRole())) return <Gate title="Live Studio · Restricted">Live Studio is available to the creator and administrators only.</Gate>;
  return (
    <BroadcastControllerProvider>
      <ControlRoom initialSong={initialSong} />
    </BroadcastControllerProvider>
  );
}
