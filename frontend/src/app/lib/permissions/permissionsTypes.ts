export type UserRole = "owner" | "admin" | "lyrics_contributor";

export interface UserGrant {
  id: string;
  identifier: string;   // email or username
  role: UserRole;
  grantedBy: string;
  grantedAt: string;
  revokedAt?: string;
}

export interface CurrentIdentity {
  identifier: string;
  role: UserRole;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  owner:             "Owner",
  admin:             "Admin",
  lyrics_contributor:"Lyrics Contributor",
};

export const ROLE_DESC: Record<UserRole, string> = {
  owner:             "Full access. Can grant and revoke all roles.",
  admin:             "Full admin panel. Cannot revoke Owner.",
  lyrics_contributor:"Can only open the Lyrics Completion dialog on incomplete songs.",
};

/** True if role can access the full admin panel. */
export function canAccessAdmin(role: UserRole): boolean {
  return role === "owner" || role === "admin";
}

/** True if role can complete lyrics. */
export function canCompleteLyrics(role: UserRole): boolean {
  return role === "owner" || role === "admin" || role === "lyrics_contributor";
}

/** True if role can manage other users. */
export function canManageAccess(role: UserRole): boolean {
  return role === "owner" || role === "admin";
}
