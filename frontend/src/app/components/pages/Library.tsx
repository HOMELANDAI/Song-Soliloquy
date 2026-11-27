import { useId, useMemo, useState, type ReactNode } from "react";
import { Search, LayoutGrid, List, SlidersHorizontal, ChevronDown, Loader2, Database, Settings } from "lucide-react";
import { getCurrentRole } from "../../lib/permissions/permissionsStore";
import { canAccessAdmin } from "../../lib/permissions/permissionsTypes";
import { Link } from "react-router";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { cn } from "../ui/utils";
import { SectionHeading } from "../common/SectionHeading";
import { SongCard } from "../library/SongCard";
import { useAnalyses } from "../../store/AnalysisStore";
import { isInPublicLibrary } from "../../lib/songLifecycle";
import type { StoredSong } from "../../lib/songTypes";

type View = "grid" | "list";
type SortKey = "newest" | "oldest" | "artist" | "title";

export function Library() {
  const { analyses, loading, error } = useAnalyses();
  const isAdmin = canAccessAdmin(getCurrentRole());
  const [sortKey, setSortKey] = useState<SortKey>("newest");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View>("grid");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterPanelId = useId();
  const [activeFilters, setActiveFilters] = useState<Set<string>>(new Set());

  // Build filter pills from the corpus (moods + themes + producers).
  const filters = useMemo(() => {
    const themes = new Set<string>();
    const producers = new Set<string>();
    analyses.forEach((a) => {
      (a.metadata?.main_themes ?? []).forEach((t) => themes.add(t));
      if (a.metadata?.producer) producers.add(a.metadata.producer);
    });
    return [
      ...[...producers].map((p) => ({ group: "Producer", value: p })),
      ...[...themes].map((t) => ({ group: "Theme", value: t })),
    ];
  }, [analyses]);

  const toggleFilter = (value: string) =>
    setActiveFilters((prev) => {
      const next = new Set(prev);
      next.has(value) ? next.delete(value) : next.add(value);
      return next;
    });

  const publicAnalyses = useMemo(
    () => analyses.filter((a) => isInPublicLibrary(a as StoredSong)),
    [analyses]
  );

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...publicAnalyses].sort((a, b) => {
      const sa = a as StoredSong; const sb = b as StoredSong;
      if (sa.isPinned !== sb.isPinned) return sa.isPinned ? -1 : 1;
      switch (sortKey) {
        case "oldest": return (sa.createdAt ?? "").localeCompare(sb.createdAt ?? "");
        case "artist": return (sa.artist ?? "").localeCompare(sb.artist ?? "");
        case "title":  return (sa.title ?? "").localeCompare(sb.title ?? "");
        default:       return (sb.createdAt ?? "").localeCompare(sa.createdAt ?? "");
      }
    });
    return sorted.filter((a) => {
      const haystack = [
        a.metadata?.song,
        a.metadata?.artist,
        a.metadata?.producer,
        a.metadata?.project,
        ...(a.metadata?.main_themes ?? []),
        a.hottest_bar?.bar,
        ...(a.bar_analysis ?? []).map((b) => b.bar),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      const matchesQuery = !q || haystack.includes(q);
      const matchesFilters =
        activeFilters.size === 0 ||
        [...activeFilters].every(
          (f) => a.metadata?.producer === f || (a.metadata?.main_themes ?? []).includes(f)
        );
      return matchesQuery && matchesFilters;
    });
  }, [publicAnalyses, query, activeFilters, sortKey]);

  return (
    <div className="mx-auto max-w-[1400px] px-5 py-14">
      <SectionHeading
        eyebrow="The crate"
        title="Analysis Library"
        subtitle="Every song breakdown, organized by artist, theme, mood, producer, and lyrical pattern."
        right={
          <div className="hidden items-center gap-3 md:flex">
            <div className="flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono-meta text-[11px] text-emerald-400">
              <Database className="size-3" /> Supabase
            </div>
            {isAdmin && <Link
              to="/admin/library"
              className="flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.03] px-3 py-1 font-mono-meta text-[11px] text-smoke transition-colors hover:border-gold/30 hover:text-parchment"
            >
              <Settings className="size-3" /> Admin
            </Link>}
          </div>
        }
      />

      <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-smoke" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search songs, artists, producers, bars, themes, or references…"
            className="h-11 border-white/10 bg-white/[0.03] pl-10 text-offwhite placeholder:text-smoke/60"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          aria-expanded={filtersOpen}
          aria-controls={filterPanelId}
          onClick={() => setFiltersOpen((open) => !open)}
          className="h-11 gap-2 self-start lg:self-auto"
        >
          <SlidersHorizontal className="size-4" aria-hidden="true" />
          Filters{activeFilters.size > 0 ? ` (${activeFilters.size})` : ""}
          <ChevronDown className={cn("size-4 transition-transform", filtersOpen && "rotate-180")} aria-hidden="true" />
        </Button>
        <select
          aria-label="Sort analyses"
          value={sortKey}
          onChange={(e) => setSortKey(e.target.value as SortKey)}
          className="h-11 rounded-md border border-white/10 bg-black/30 px-3 font-mono-meta text-[11px] text-smoke"
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="artist">By artist</option>
          <option value="title">By title</option>
        </select>
        <div className="flex items-center gap-1 rounded-md border border-white/10 p-1">
          <ViewBtn active={view === "grid"} onClick={() => setView("grid")}>
            <LayoutGrid className="size-4" />
          </ViewBtn>
          <ViewBtn active={view === "list"} onClick={() => setView("list")}>
            <List className="size-4" />
          </ViewBtn>
        </div>
      </div>

      <div id={filterPanelId} role="region" aria-label="Library filters" hidden={!filtersOpen}>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {filters.map((f) => {
            const active = activeFilters.has(f.value);
            return (
              <button
                key={f.group + f.value}
                type="button"
                aria-pressed={active}
                aria-label={`${f.group}: ${f.value}`}
                onClick={() => toggleFilter(f.value)}
                className={cn(
                  "rounded-full border px-3 py-1 font-mono-meta text-[11px] transition-colors",
                  active
                    ? "border-gold bg-gold text-primary-foreground"
                    : "border-white/12 text-smoke hover:border-gold/40 hover:text-parchment"
                )}
              >
                {f.value}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2 font-mono-meta text-xs text-smoke">
        <p role="status">{results.length} {results.length === 1 ? "analysis" : "analyses"}</p>
        {[...activeFilters].map((filter) => (
          <button
            key={filter}
            type="button"
            aria-label={`Remove filter ${filter}`}
            className="rounded-full border border-gold/30 px-2 py-1 text-parchment hover:border-gold"
            onClick={() => toggleFilter(filter)}
          >
            {filter} <span aria-hidden="true">×</span>
          </button>
        ))}
        {activeFilters.size > 0 && (
          <button type="button" onClick={() => setActiveFilters(new Set())} className="text-gold hover:underline">
            Clear all
          </button>
        )}
      </div>

      {loading ? (
        <div className="mt-16 flex flex-col items-center gap-3 text-smoke">
          <Loader2 className="size-7 animate-spin text-gold" />
          <p className="font-mono-meta text-[11px] uppercase tracking-wider">Loading from Supabase…</p>
        </div>
      ) : error ? (
        <div className="mt-10 rounded-xl border border-blood/30 bg-blood/10 p-8 text-center">
          <Database className="mx-auto mb-2 size-6 text-smoke" />
          <p className="font-display text-lg text-offwhite">Showing cached data</p>
          <p className="mt-1 text-sm text-smoke">{error}</p>
        </div>
      ) : results.length === 0 ? (
        <div className="mt-10 rounded-xl border border-dashed border-white/10 p-16 text-center">
          <p className="font-display text-xl text-offwhite">No matches in the crate.</p>
          <p className="mt-2 text-sm text-smoke">Try a different search or clear your filters.</p>
        </div>
      ) : (
        <div
          className={cn(
            "mt-6 gap-5",
            view === "grid"
              ? "grid md:grid-cols-2 xl:grid-cols-3"
              : "flex flex-col"
          )}
        >
          {results.map((song, i) => (
            <SongCard key={song.id} song={song} seed={i * 3 + 2} />
          ))}
        </div>
      )}
    </div>
  );
}

function ViewBtn({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex size-8 items-center justify-center rounded transition-colors",
        active ? "bg-gold/15 text-gold" : "text-smoke hover:text-offwhite"
      )}
    >
      {children}
    </button>
  );
}
