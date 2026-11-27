import { createBrowserRouter, Navigate } from "react-router";
import { AppShell } from "./components/shell/AppShell";
import { SongDetail } from "./components/pages/SongDetail";
import { RouteErrorPage } from "./components/errors/RouteErrorPage";
// OBS Live Studio — statically imported (feature-flagged at render time, not route time)
import { LiveStudioPage } from "./components/pages/LiveStudioPage";
import { AdminLibraryPage } from "./components/pages/AdminLibraryPage";
import { ParserTestBench } from "./components/admin/ParserTestBench";
import { LivePage } from "./components/pages/LivePage";
import { ObsNowPlaying, ObsLyricsTicker, ObsHottestBar, ObsBarTicker } from "./components/pages/OBSOverlays";
import { VotePage } from "./components/pages/VotePage";
import { ObsVoteOverlay, ObsBarOfTheDayOverlay } from "./components/pages/BotdOverlays";
// Overlay pages — standalone (no AppShell), always available as Browser Source URLs
import { OverlaySessionPage } from "./components/pages/OverlaySessionPage";
import { OverlaySongPage } from "./components/pages/OverlaySongPage";
// Poetic Piction creator workspace — static import (no dynamic-import chain on the Song Detail path)
import { PoeticPictionPage } from "./components/pages/PoeticPictionPage";

function Loading() {
  return (
    <div className="flex h-screen w-full items-center justify-center bg-[#050505]">
      <div className="flex flex-col items-center gap-3">
        <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden>
          <g stroke="#c9a44c" strokeWidth="1.6" strokeLinecap="round" opacity="0.9">
            <line x1="4"  y1="16" x2="4"  y2="16" />
            <line x1="8"  y1="11" x2="8"  y2="21" />
            <line x1="12" y1="7"  x2="12" y2="25" />
            <line x1="20" y1="9"  x2="20" y2="23" />
            <line x1="24" y1="13" x2="24" y2="19" />
            <line x1="28" y1="15" x2="28" y2="17" />
          </g>
        </svg>
        <span style={{ fontFamily: "monospace", fontSize: 11, letterSpacing: "0.2em", color: "#9a9a9a", textTransform: "uppercase" }}>
          Loading…
        </span>
      </div>
    </div>
  );
}

export const router = createBrowserRouter([
  {
    path: "/",
    Component: AppShell,
    HydrateFallback: Loading,
    // Catches errors in the shell and all child routes that don't have
    // their own errorElement.
    errorElement: <RouteErrorPage />,
    children: [
      {
        index: true,
        lazy: () => import("./components/pages/Home").then((m) => ({ Component: m.Home })),
      },
      {
        path: "upload",
        lazy: () => import("./components/pages/Upload").then((m) => ({ Component: m.UploadPage })),
      },
      {
        path: "analyze",
        lazy: () => import("./components/pages/AnalyzeLyricsPage").then((m) => ({ Component: m.AnalyzeLyricsPage })),
      },
      {
        path: "library",
        lazy: () => import("./components/pages/Library").then((m) => ({ Component: m.Library })),
      },
      {
        path: "poetic-piction",
        lazy: () => import("./components/pages/PoeticPictionGalleryPage").then((m) => ({ Component: m.PoeticPictionGalleryPage })),
      },
      {
        // The Hall of Bars — museum experience (additive)
        path: "the-hall",
        lazy: () => import("./components/hall/HallLayout").then((m) => ({ Component: m.HallLayout })),
        errorElement: <RouteErrorPage />,
        children: [
          { index: true, lazy: () => import("./components/hall/HallGrandHall").then((m) => ({ Component: m.HallGrandHall })) },
          { path: "collection", lazy: () => import("./components/hall/HallCollection").then((m) => ({ Component: m.HallCollection })) },
          { path: "chambers/:chamber", lazy: () => import("./components/hall/HallChamber").then((m) => ({ Component: m.HallChamber })) },
          { path: "exhibits/:exhibitId", lazy: () => import("./components/hall/HallExhibit").then((m) => ({ Component: m.HallExhibit })) },
          { path: "legends", lazy: () => import("./components/hall/HallLegends").then((m) => ({ Component: m.HallLegends })) },
          { path: "legends/:artist", lazy: () => import("./components/hall/HallLegends").then((m) => ({ Component: m.HallLegends })) },
          { path: "echelon", lazy: () => import("./components/hall/HallEchelon").then((m) => ({ Component: m.HallEchelon })) },
          { path: "legacy", lazy: () => import("./components/hall/HallLegacy").then((m) => ({ Component: m.HallLegacy })) },
          { path: "poetic-piction", lazy: () => import("./components/hall/HallPiction").then((m) => ({ Component: m.HallPiction })) },
        ],
      },
      {
        // Curator's Ledger — restricted Hall administration
        path: "admin/hall",
        lazy: () => import("./components/hall/CuratorLedger").then((m) => ({ Component: m.CuratorLedger })),
        errorElement: <RouteErrorPage />,
      },
      {
        // Legacy gallery URL
        path: "poetic-pictures",
        element: <Navigate to="/poetic-piction" replace />,
      },
      {
        // Static import — no lazy(), no dynamic import().
        // /src/app/components/pages/SongDetail.tsx is bundled with the app
        // shell and will never trigger a "failed to fetch" module error.
        path: "song/:id",
        Component: SongDetail,
        errorElement: <RouteErrorPage />,
      },
      {
        // Poetic Piction — downstream visual-interpretation workspace
        path: "song/:id/poetic-piction",
        Component: PoeticPictionPage,
        errorElement: <RouteErrorPage />,
      },
      {
        path: "song/:id/connections",
        lazy: () =>
          import("./components/pages/ConnectionWeb").then((m) => ({
            Component: m.ConnectionWeb,
          })),
        errorElement: <RouteErrorPage />,
      },
      {
        path: "vote",
        Component: VotePage,
        errorElement: <RouteErrorPage />,
      },
      {
        path: "live",
        Component: LivePage,
        errorElement: <RouteErrorPage />,
      },
      {
        // Admin Library governance
        path: "admin/library",
        Component: AdminLibraryPage,
        errorElement: <RouteErrorPage />,
      },
      {
        path: "admin/parser-test",
        Component: ParserTestBench,
        errorElement: <RouteErrorPage />,
      },
      {
        // Live Studio — inside AppShell (has nav), feature-flagged at render time
        path: "live-studio",
        Component: LiveStudioPage,
        errorElement: <RouteErrorPage />,
      },
      {
        // Per-song Live overlay companion — lazy so OBS code loads on demand
        path: "song/:id/live",
        lazy: () =>
          import("./components/pages/SongLivePage").then((m) => ({
            Component: m.SongLivePage,
          })),
        errorElement: <RouteErrorPage />,
      },
    ],
  },
  // ── Overlay routes — standalone, no AppShell ─────────────────────────────
  { path: "/overlay/live",                 Component: OverlaySessionPage },
  { path: "/overlay/live/:sessionId",      Component: OverlaySessionPage },
  { path: "/overlay/song/:slug",           Component: OverlaySongPage },
  { path: "/overlay/song/:slug/:variant",  Component: OverlaySongPage },
  // ── OBS overlay pages ─────────────────────────────────────────────────────
  { path: "/obs/vote",              Component: ObsVoteOverlay },
  { path: "/obs/bar-of-the-day",   Component: ObsBarOfTheDayOverlay },
  { path: "/obs/now-playing",      Component: ObsNowPlaying },
  { path: "/obs/lyrics",           Component: ObsLyricsTicker },
  { path: "/obs/hottest-bar",      Component: ObsHottestBar },
  { path: "/obs/bar-ticker",       Component: ObsBarTicker },
]);
