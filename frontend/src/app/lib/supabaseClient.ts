// ─────────────────────────────────────────────────────────────────────────────
// Singleton Supabase client for the Song Soliloquy application.
//
// This is the ONE initialized client for the app, pointed at project
// ncuipeetddbisyyqionm. It only ever holds a PUBLIC key (publishable or legacy
// anon) — never a service-role, secret, or OpenAI key. Publishable/anon keys
// are designed to ship in frontend code.
//
// Key selection (spec: use the CURRENT ACTIVE public key):
//   1. PREFERRED — the current active DEFAULT PUBLISHABLE key
//      (Supabase > Settings > API Keys > Publishable keys), e.g. "sb_publishable_…".
//   2. FALLBACK — the legacy anon JWT injected by the platform (info.tsx).
//
// If the project has migrated to the new API-key system and disabled legacy JWT
// keys, the gateway will reject the legacy anon key with HTTP 401 on functions
// that use gateway JWT verification (e.g. song-soliloquy-analyze). In that case
// PUBLISHABLE_KEY below MUST be set to the current active publishable key.
// ─────────────────────────────────────────────────────────────────────────────

import { createClient } from "@supabase/supabase-js";
import { projectId, publicAnonKey } from "../../../utils/supabase/info";

// Paste the project's CURRENT ACTIVE default publishable key here
// ("sb_publishable_…"). Leave empty to fall back to the legacy anon key.
const PUBLISHABLE_KEY = "sb_publishable_paQKG6AhJ4Fho5TnXtVFUg_z4Vu9QkP";

const PUBLIC_KEY = PUBLISHABLE_KEY || publicAnonKey;

export const supabase = createClient(
  `https://${projectId}.supabase.co`,
  PUBLIC_KEY
);

// Which key kind is in use — surfaced by the engine diagnostic (never the value).
export const activeKeyKind: "publishable" | "legacy-anon" = PUBLISHABLE_KEY
  ? "publishable"
  : "legacy-anon";
