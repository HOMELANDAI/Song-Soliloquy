import type { UserGrant, CurrentIdentity, UserRole } from "./permissionsTypes";

const IDENTITY_KEY     = "ss.permissions.identity";
const GRANTS_KEY       = "ss.permissions.grants";
const REAL_IDENTITY_KEY = "ss.permissions.realIdentity";
const PREVIEW_KEY      = "ss.permissions.previewActive";

// ── Current identity ──────────────────────────────────────────────────────────

export function getCurrentIdentity(): CurrentIdentity | null {
  try {
    const raw = localStorage.getItem(IDENTITY_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function setCurrentIdentity(identity: CurrentIdentity): void {
  try { localStorage.setItem(IDENTITY_KEY, JSON.stringify(identity)); } catch {}
}

/**
 * Get the current role, seeding "owner" for the very first visit.
 * In a real app this would come from Supabase Auth.
 */
export function getCurrentRole(): UserRole {
  const id = getCurrentIdentity();
  if (id) return id.role;
  const owner: CurrentIdentity = { identifier: "owner@local", role: "owner" };
  setCurrentIdentity(owner);
  return "owner";
}

export function getCurrentIdentifier(): string {
  return getCurrentIdentity()?.identifier ?? "owner@local";
}

// ── Preview mode ──────────────────────────────────────────────────────────────
// The ONLY way to switch identity for role-testing. Saves the real identity
// so it can be restored cleanly by exitPreview().

export function isPreviewMode(): boolean {
  try { return localStorage.getItem(PREVIEW_KEY) === "true"; } catch { return false; }
}

export function enterPreview(role: UserRole): void {
  const current = getCurrentIdentity();
  try {
    if (current) localStorage.setItem(REAL_IDENTITY_KEY, JSON.stringify(current));
    localStorage.setItem(PREVIEW_KEY, "true");
  } catch {}
  setCurrentIdentity({ identifier: `${role}@preview`, role });
}

export function exitPreview(): void {
  try {
    const raw = localStorage.getItem(REAL_IDENTITY_KEY);
    if (raw) {
      setCurrentIdentity(JSON.parse(raw));
      localStorage.removeItem(REAL_IDENTITY_KEY);
    } else {
      setCurrentIdentity({ identifier: "owner@local", role: "owner" });
    }
    localStorage.removeItem(PREVIEW_KEY);
  } catch {}
}

// ── Grants ────────────────────────────────────────────────────────────────────

function readGrants(): UserGrant[] {
  try { return JSON.parse(localStorage.getItem(GRANTS_KEY) || "[]"); } catch { return []; }
}
function writeGrants(g: UserGrant[]): void {
  try { localStorage.setItem(GRANTS_KEY, JSON.stringify(g)); } catch {}
}

export function getActiveGrants(): UserGrant[] {
  return readGrants().filter((g) => !g.revokedAt);
}

export function grantRole(identifier: string, role: UserRole): UserGrant {
  const grants = readGrants();
  const now = new Date().toISOString();
  const updated = grants.map((g) =>
    g.identifier === identifier && !g.revokedAt ? { ...g, revokedAt: now } : g
  );
  const newGrant: UserGrant = {
    id: `grant-${Date.now().toString(36)}`,
    identifier, role,
    grantedBy: getCurrentIdentifier(),
    grantedAt: now,
  };
  updated.push(newGrant);
  writeGrants(updated);
  return newGrant;
}

export function revokeGrant(grantId: string): void {
  const grants = readGrants();
  writeGrants(
    grants.map((g) => g.id === grantId ? { ...g, revokedAt: new Date().toISOString() } : g)
  );
}
