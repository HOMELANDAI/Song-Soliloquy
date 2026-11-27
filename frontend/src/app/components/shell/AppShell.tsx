import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router";
import { Upload, LibraryBig, Radio, Vote, Settings2, Microscope, Images, Landmark } from "lucide-react";
import { BackgroundTexture } from "../atmosphere/BackgroundTexture";
import { Logo } from "./Logo";
import { LiveButton } from "./LiveButton";
import { ThemeToggle } from "../theme/ThemeToggle";
import { ChatDrawer } from "../ui/ChatDrawer";
import { RolePreviewBanner } from "../ui/RolePreviewBanner";
import { cn } from "../ui/utils";
import { getCurrentRole } from "../../lib/permissions/permissionsStore";
import { canAccessAdmin } from "../../lib/permissions/permissionsTypes";
import { DEMO_PRIMARY_ID } from "../../data/demoAnalyses";
import { ENABLE_LIVE_STUDIO } from "../../lib/obs/obsFeatureFlags";
import { getOpenBallot } from "../../lib/botd/botdStore";

const HAI_EMAIL = "{{HOMELAND_AI_CONTACT_EMAIL}}";

const NAV_BASE = [
  { to: "/upload",  label: "Upload",  icon: Upload },
  { to: "/analyze", label: "Analyze", icon: Microscope },
  { to: "/library", label: "Library", icon: LibraryBig },
  { to: "/poetic-piction", label: "Poetic Piction", icon: Images },
  { to: "/the-hall", label: "The Hall", icon: Landmark },
];
const NAV = ENABLE_LIVE_STUDIO
  ? [...NAV_BASE, { to: "/live-studio", label: "Live Studio", icon: Radio }]
  : NAV_BASE;

export function AppShell() {
  const voteOpen = !!getOpenBallot();
  // Role-aware: Lyrics Contributors see no admin-only nav items
  const currentRole = getCurrentRole();
  const isAdmin = canAccessAdmin(currentRole);

  return (
    <div className="relative min-h-screen text-offwhite">
      <BackgroundTexture />

      {/* Dev preview banner — appears above everything, always visible */}
      <RolePreviewBanner />

      <header className="sticky top-0 z-40 border-b border-white/5 bg-black/40 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-5">
          <Link to="/" aria-label="Song Soliloquy home">
            <Logo />
          </Link>

          <nav className="flex items-center gap-1 flex-wrap justify-end">
            {NAV.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                aria-label={label}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors",
                    label === "Live Studio"
                      ? isActive
                        ? "text-[#e05050]"
                        : "text-smoke hover:text-[#e05050]"
                      : isActive
                        ? "text-gold"
                        : "text-smoke hover:text-offwhite"
                  )
                }
              >
                <Icon className={cn("size-4", label === "Live Studio" && "opacity-90")} />
                <span className="hidden sm:inline">{label}</span>
              </NavLink>
            ))}
            {/* Vote tab — only shown while a ballot is open */}
            {voteOpen && (
              <NavLink to="/vote" className={({ isActive }) =>
                cn("flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors",
                  isActive ? "text-gold" : "text-smoke hover:text-gold animate-pulse")
              }>
                <Vote className="size-4" />
                <span className="hidden sm:inline">Vote</span>
              </NavLink>
            )}
            <ThemeToggle className="mx-1 hidden md:flex" />
            <LiveButton />
          </nav>
        </div>
      </header>

      <main className="relative z-10">
        <Outlet />
      </main>

      {/* Global chat drawer — hidden when no channel configured */}
      <ChatDrawer />

      <footer className="relative z-10 mt-24 border-t border-white/5 bg-black/40 backdrop-blur-xl">
        <div className="mx-auto grid max-w-[1400px] gap-8 px-5 py-12 md:grid-cols-[2fr_1fr_1fr]">
          <div>
            <Logo variant="badge" className="h-32" />
            <p className="mt-4 max-w-sm text-sm text-smoke leading-relaxed">
              Song Soliloquy is a place for people who take lyrics seriously. It turns structured
              rap breakdowns into interactive reading experiences — annotated lines, bar-by-bar
              analysis, cultural references, and creator-ready exports. Built for listeners who
              hear bars as evidence. Every word is a case worth making.
            </p>
          </div>
          <FooterCol
            title="Explore"
            links={[
              { label: "Upload", to: "/upload" },
              { label: "Library", to: "/library" },
              { label: "Demo Analysis", to: `/song/${DEMO_PRIMARY_ID}` },
            ]}
          />
          <div>
            <h4 className="font-mono-meta text-[11px] uppercase tracking-[0.2em] text-gold">More</h4>
            <ul className="mt-4 space-y-2">
              <li>
                <Link to={`/song/${DEMO_PRIMARY_ID}/connections`} className="text-sm text-smoke transition-colors hover:text-offwhite">
                  Connection Web
                </Link>
              </li>
              <li>
                <AboutDialog />
              </li>
              <li>
                <a
                  href={`mailto:${HAI_EMAIL}`}
                  className="text-sm text-smoke transition-colors hover:text-offwhite"
                >
                  Contact
                </a>
                <span className="ml-2 font-mono-meta text-[10px] text-smoke/50 select-all">{HAI_EMAIL}</span>
              </li>
              {isAdmin && (
                <li>
                  <Link
                    to="/admin/library"
                    className="flex items-center gap-1.5 text-sm text-gold/70 transition-colors hover:text-gold"
                  >
                    <Settings2 className="size-3.5" /> Admin
                  </Link>
                </li>
              )}
            </ul>
          </div>
        </div>
        <div className="border-t border-white/5">
          <div className="mx-auto flex max-w-[1400px] flex-col items-center justify-between gap-2 px-5 py-5 text-xs text-smoke sm:flex-row">
            <span className="font-mono-meta">© 2026 Song Soliloquy — Where bars become evidence.</span>
            <span className="font-mono-meta">Demo lyrics are original placeholder writing.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FooterCol({
  title,
  links,
}: {
  title: string;
  links: { label: string; to: string }[];
}) {
  return (
    <div>
      <h4 className="font-mono-meta text-[11px] uppercase tracking-[0.2em] text-gold">{title}</h4>
      <ul className="mt-4 space-y-2">
        {links.map((l) => (
          <li key={l.label}>
            <Link to={l.to} className="text-sm text-smoke transition-colors hover:text-offwhite">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function AboutDialog() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="text-sm text-smoke transition-colors hover:text-offwhite text-left"
      >
        About
      </button>
      {open && (
        <div
          className="fixed inset-0 flex items-center justify-center p-4"
          style={{ background: "rgba(0,0,0,0.78)", backdropFilter: "blur(8px)", zIndex: 2100 }}
          onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
        >
          <div
            className="w-full sm:max-w-lg rounded-xl border border-gold/20 bg-card p-7 shadow-2xl overflow-y-auto"
            style={{ position: "relative", maxHeight: "90vh", zIndex: 2200 }}
          >
            <Logo variant="badge" className="h-24" />
            <p className="mt-5 text-sm text-smoke leading-relaxed">
              Song Soliloquy is a publishing system for people who believe rap lyrics deserve
              the same close reading as poetry or literature.
            </p>
            <p className="mt-3 text-sm text-smoke leading-relaxed">
              You bring the breakdown file — the analysis you have already written, whether it
              is a structured export, a plain-text draft, or a detailed markdown document. Song
              Soliloquy reads it, parses every section, and transforms it into an interactive
              reader: annotated lyrics, bar-by-bar breakdowns, cultural reference maps,
              a Connection Web, and ready-made exports for NotebookLM, YouTube, and creator
              workflows.
            </p>
            <p className="mt-3 text-sm text-smoke leading-relaxed">
              The underlying belief is simple: a great bar carries meaning the way a great line
              of verse carries meaning — layered, deliberate, and worth sitting with. Song
              Soliloquy gives that meaning a place to live.
            </p>
            <p className="mt-3 text-sm text-smoke leading-relaxed">
              Built by Homeland AI for listeners, writers, reactors, and hip-hop historians
              who want the record to show what they heard.
            </p>
            <button
              onClick={() => setOpen(false)}
              className="mt-6 rounded-lg border border-white/15 bg-white/5 px-5 py-2 font-mono-meta text-[11px] text-smoke hover:bg-white/10 hover:text-offwhite transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
