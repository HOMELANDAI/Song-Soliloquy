import { useEffect } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { getCurrentRole } from "../../lib/permissions/permissionsStore";
import { canAccessAdmin } from "../../lib/permissions/permissionsTypes";
import "./hall.css";

export const HALL_TITLE = "The Hall of Bars — Song Soliloquy";

const SECTIONS = [
  { to: "/the-hall", label: "Grand Hall", end: true },
  { to: "/the-hall/collection", label: "Legendary Lyrics" },
  { to: "/the-hall/legends", label: "Lyrical Legends" },
  { to: "/the-hall/echelon", label: "The Lyrical Echelon" },
  { to: "/the-hall/legacy", label: "The Lyricism Legacy" },
  { to: "/the-hall/poetic-piction", label: "Poetic Piction" },
];

/** The Hall of Bars shell: museum navigation, page title and the institutional footer. */
export function HallLayout() {
  const { pathname } = useLocation();
  const isAdmin = canAccessAdmin(getCurrentRole());

  useEffect(() => {
    const previous = document.title;
    document.title = HALL_TITLE;
    return () => {
      document.title = previous;
    };
  }, []);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="hall">
      <nav className="hall-subnav" aria-label="The Hall of Bars">
        <ul>
          {SECTIONS.map((s) => (
            <li key={s.to}>
              <NavLink to={s.to} end={s.end} className={({ isActive }) => (isActive || (s.to === "/the-hall/collection" && /\/the-hall\/(chambers|exhibits)/.test(pathname)) ? "active" : "")}>
                {s.label}
              </NavLink>
            </li>
          ))}
          {isAdmin && (
            <li>
              <NavLink to="/admin/hall" className="hall-ledger-link">
                Curator's Ledger
              </NavLink>
            </li>
          )}
        </ul>
      </nav>
      <Outlet />
      <HallFooter />
    </div>
  );
}

export function HallFooter() {
  return (
    <footer className="hall-footer">
      <blockquote>
        “Song Soliloquy exists to understand the writing. Poetic Piction exists to visualize the writing. The Hall of Bars exists to honor the writing.”
      </blockquote>
      <div className="name">THE HALL OF BARS</div>
      <div className="hall-inscription" style={{ marginTop: 12 }}>
        LEGENDARY LYRICS. LYRICAL LEGENDS.
      </div>
      <div style={{ marginTop: 12, fontFamily: "var(--h-lyric)", fontStyle: "italic", fontSize: 19, color: "var(--h-rose)" }}>
        Where exceptional lyricism becomes immortal.
      </div>
    </footer>
  );
}
