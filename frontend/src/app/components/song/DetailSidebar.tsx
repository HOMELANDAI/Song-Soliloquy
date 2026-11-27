import { cn } from "../ui/utils";

export interface NavItem {
  id: string;
  label: string;
}

export function DetailSidebar({
  items,
  active,
  onExport,
}: {
  items: NavItem[];
  active: string;
  onExport: () => void;
}) {
  return (
    <nav className="sticky top-24 hidden max-h-[calc(100vh-8rem)] overflow-y-auto lg:block">
      <p className="mb-3 font-mono-meta text-[10px] uppercase tracking-[0.2em] text-smoke">
        On this page
      </p>
      <ul className="space-y-0.5">
        {items.map((it) => (
          <li key={it.id}>
            <a
              href={`#${it.id}`}
              className={cn(
                "flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors",
                active === it.id
                  ? "bg-gold/10 text-gold"
                  : "text-smoke hover:text-offwhite"
              )}
            >
              <span
                className={cn(
                  "h-3 w-0.5 rounded-full transition-colors",
                  active === it.id ? "bg-gold" : "bg-transparent"
                )}
              />
              {it.label}
            </a>
          </li>
        ))}
        <li>
          <button
            onClick={onExport}
            className="mt-2 flex w-full items-center gap-2 rounded-md border border-gold/25 px-3 py-1.5 text-sm text-parchment transition-colors hover:bg-gold/10"
          >
            Export
          </button>
        </li>
      </ul>
    </nav>
  );
}
