import { useState } from "react";
import { UserPlus, Trash2, ShieldCheck, Shield, User } from "lucide-react";
import { cn } from "../ui/utils";
import {
  getActiveGrants, grantRole, revokeGrant,
  getCurrentIdentifier, enterPreview, isPreviewMode,
} from "../../lib/permissions/permissionsStore";
import type { UserRole } from "../../lib/permissions/permissionsTypes";
import { ROLE_LABELS, ROLE_DESC, canManageAccess } from "../../lib/permissions/permissionsTypes";

const ROLE_ICONS: Record<UserRole, React.ElementType> = {
  owner: ShieldCheck, admin: Shield, lyrics_contributor: User,
};

export function ManageAccessPanel({ currentRole }: { currentRole: UserRole }) {
  const [grants, setGrants] = useState(getActiveGrants);
  const [identifier, setIdentifier] = useState("");
  const [role, setRole] = useState<UserRole>("admin");
  const [error, setError] = useState("");

  const refresh = () => setGrants(getActiveGrants());

  const invite = () => {
    if (!identifier.trim()) { setError("Enter an email or username."); return; }
    if (!canManageAccess(currentRole)) { setError("You do not have permission."); return; }
    grantRole(identifier.trim(), role);
    setIdentifier("");
    setError("");
    refresh();
  };

  const revoke = (id: string) => {
    revokeGrant(id);
    refresh();
  };

  const inputCls = "w-full rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 font-mono-meta text-[12px] text-offwhite placeholder:text-smoke/40 focus:outline-none focus:border-gold/40";

  return (
    <div className="space-y-5">
      <div>
        <h3 className="font-display text-xl text-offwhite mb-1">Manage Access</h3>
        <p className="text-sm text-smoke">
          Invite users and assign roles. Lyrics Contributors can only open the Lyrics
          Completion dialog on incomplete songs.
        </p>
      </div>

      {/* Role descriptions */}
      <div className="grid gap-3 md:grid-cols-3">
        {(["owner","admin","lyrics_contributor"] as UserRole[]).map((r) => {
          const Icon = ROLE_ICONS[r];
          return (
            <div key={r} className="rounded-lg border border-white/8 bg-black/20 p-3">
              <div className="flex items-center gap-2 mb-1">
                <Icon className="size-4 text-gold/70" />
                <span className="font-mono-meta text-[11px] text-parchment">{ROLE_LABELS[r]}</span>
              </div>
              <p className="font-mono-meta text-[10px] text-smoke/60">{ROLE_DESC[r]}</p>
            </div>
          );
        })}
      </div>

      {/* Invite form */}
      {canManageAccess(currentRole) && (
        <div className="rounded-xl border border-white/8 bg-card/60 p-4 space-y-3">
          <p className="font-mono-meta text-[11px] uppercase tracking-wider text-gold">Invite a user</p>
          <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
            <input
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") invite(); }}
              placeholder="email or username"
              className={inputCls}
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="rounded-md border border-white/10 bg-black/30 px-3 py-2 font-mono-meta text-[11px] text-smoke"
            >
              <option value="admin">Admin</option>
              <option value="lyrics_contributor">Lyrics Contributor</option>
            </select>
            <button
              onClick={invite}
              className="flex items-center gap-2 rounded-md border border-gold/30 bg-gold/10 px-4 py-2 font-mono-meta text-[11px] text-gold hover:bg-gold/20"
            >
              <UserPlus className="size-4" /> Invite
            </button>
          </div>
          {error && <p className="font-mono-meta text-[10px] text-[#e08585]">{error}</p>}
        </div>
      )}

      {/* Active grants */}
      {grants.length > 0 && (
        <div className="rounded-xl border border-white/8 overflow-hidden">
          <table className="w-full text-[12px]">
            <thead className="border-b border-white/8 bg-black/30">
              <tr>
                {["User", "Role", "Granted by", "Granted", ""].map((h) => (
                  <th key={h} className="px-4 py-2.5 text-left font-mono-meta text-[10px] uppercase tracking-wider text-smoke/60">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {grants.map((g) => {
                const Icon = ROLE_ICONS[g.role];
                return (
                  <tr key={g.id}>
                    <td className="px-4 py-2.5 text-offwhite">{g.identifier}</td>
                    <td className="px-4 py-2.5">
                      <span className="flex items-center gap-1.5 font-mono-meta text-[10px] text-parchment">
                        <Icon className="size-3.5 text-gold/60" /> {ROLE_LABELS[g.role]}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono-meta text-[11px] text-smoke">{g.grantedBy}</td>
                    <td className="px-4 py-2.5 font-mono-meta text-[11px] text-smoke">{g.grantedAt.slice(0,10)}</td>
                    <td className="px-4 py-2.5">
                      {canManageAccess(currentRole) && g.role !== "owner" && (
                        <button onClick={() => revoke(g.id)} className="text-smoke hover:text-[#e08585]">
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Identity switcher — dev tool for testing roles */}
      <details className="rounded-lg border border-white/8 p-3">
        <summary className="cursor-pointer font-mono-meta text-[10px] uppercase tracking-wider text-smoke/60 hover:text-smoke">
          Preview as role (dev) {isPreviewMode() && <span className="ml-1 text-gold">· active</span>}
        </summary>
        <p className="mt-2 mb-3 font-mono-meta text-[10px] text-smoke/60">
          Entering preview saves your real identity and restores it on exit via the banner at the top.
          This is the only way to switch roles — no silent switching.
        </p>
        <div className="flex flex-wrap gap-2">
          {(["owner","admin","lyrics_contributor"] as UserRole[]).map((r) => (
            <button
              key={r}
              onClick={() => { enterPreview(r); window.location.reload(); }}
              className={cn(
                "rounded border px-3 py-1.5 font-mono-meta text-[10px] transition-colors",
                currentRole === r && isPreviewMode()
                  ? "border-gold/50 bg-gold/15 text-gold"
                  : "border-white/12 text-smoke hover:border-gold/30 hover:text-parchment"
              )}
            >
              Preview as {ROLE_LABELS[r]}
            </button>
          ))}
        </div>
        <p className="mt-2 font-mono-meta text-[10px] text-smoke/40">Current: {getCurrentIdentifier()} ({currentRole})</p>
      </details>
    </div>
  );
}
