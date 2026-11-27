// ── OBS Live Studio Feature Flags ────────────────────────────────────────────
// All Live Studio features are disabled by default.
// Set these in .env.local to enable for development.

/** Master switch — gates the /live-studio route and all OBS UI. */
export const ENABLE_LIVE_STUDIO =
  import.meta.env.VITE_ENABLE_LIVE_STUDIO === "true";

/** Allow direct browser → OBS WebSocket connection (obs-websocket 5.x). */
export const OBS_ENABLE_DIRECT_WEBSOCKET =
  import.meta.env.VITE_OBS_ENABLE_DIRECT_WEBSOCKET === "true";

/**
 * Future: Twitch/YouTube integration.
 * Song Soliloquy never stores stream keys — OBS handles RTMP output.
 */
export const ENABLE_TWITCH_INTEGRATION =
  import.meta.env.VITE_ENABLE_TWITCH_INTEGRATION === "true";

export const ENABLE_YOUTUBE_LIVE_INTEGRATION =
  import.meta.env.VITE_ENABLE_YOUTUBE_LIVE_INTEGRATION === "true";

/** Overlay routes are always available regardless of flags (they're read-only). */
export const OVERLAY_ROUTES_ENABLED = true;
