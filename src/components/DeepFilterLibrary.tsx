"use client";

/** Deep-filter endless library: the original Discovery Library
 *  filters, restored inside /discover. URL params are shareable
 *  (server parses them for the first paint, client keeps the URL
 *  in sync), cards load in endless batches via IntersectionObserver
 *  with a button fallback. */
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { WatchlistButton } from "@/components/WatchlistButton";
import { CoverImage } from "@/components/CoverImage";
import {
  filterLibrary, libraryFacets, libraryFilterParams, lengthLabel,
  type LibraryEntry, type LibraryFilters, type LibrarySort,
} from "@/lib/discover-library";

const PAGE = 24;
const FORMAT_LABELS: Record<string, string> = {
  TV: "TV series", TV_SHORT: "TV short", MOVIE: "Movie", ONA: "ONA (web)",
  OVA: "OVA", SPECIAL: "Special", MUSIC: "Music",
};
const SORT_LABELS: Record<LibrarySort, string> = {
  score: "Highest rated", popularity: "Most watched", favourites: "Most favourited",
  trending: "Trending", newest: "Newest first", title: "Title A–Z",
};

function LibraryCard({ entry }: { entry: LibraryEntry }) {
  const href = entry.guideSlug ? `/watch-order/${entry.guideSlug}` : `https://anilist.co/anime/${entry.anilistId}`;
  const external = !entry.guideSlug;
  const meta = [entry.seasonYear, entry.season ? entry.season[0] + entry.season.slice(1).toLowerCase() : null,
    FORMAT_LABELS[entry.format] ?? entry.format].filter(Boolean).join(" · ");
  return (
    <li className="card-surface">
      <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="block">
        <CoverImage src={entry.coverImage} title={entry.title} className="aspect-[3/4] w-full" />
      </a>
      <div className="p-3">
        <p className="text-xs font-black text-zinc-300">{entry.score ?? "—"}% · {meta}</p>
        <p className="font-mono text-xs font-bold text-zinc-400">{lengthLabel(entry)}{entry.status === "FINISHED" ? " · Finished" : entry.status === "RELEASING" ? " · Airing" : entry.status === "NOT_YET_RELEASED" ? " · Upcoming" : ""}</p>
        <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          className="mt-0.5 line-clamp-2 block text-sm font-bold leading-snug text-white">{entry.title}</a>
        <p className="mt-0.5 line-clamp-1 text-xs font-bold text-zinc-500">
          {entry.genres.slice(0, 3).join(" / ")}{entry.guideSlug ? " · Watch order →" : ""}
        </p>
        <div className="mt-2">
          <WatchlistButton slug={entry.guideSlug ?? entry.slug} anilistId={entry.anilistId} title={entry.title} coverImage={entry.coverImage ?? undefined} />
        </div>
      </div>
    </li>
  );
}

const selectClass = "min-h-[44px] w-full rounded-md border-2 border-white/20 bg-[#141318] px-3 text-sm font-bold text-white";

export function DeepFilterLibrary({ entries, initial }: { entries: LibraryEntry[]; initial: LibraryFilters }) {
  const [filters, setFilters] = useState<LibraryFilters>(initial);
  const [visible, setVisible] = useState(PAGE);
  const sentinel = useRef<HTMLDivElement>(null);
  const facets = useMemo(() => libraryFacets(entries), [entries]);
  const results = useMemo(() => filterLibrary(entries, filters), [entries, filters]);

  // Keep the URL shareable without a navigation (no scroll jump).
  useEffect(() => {
    const qs = libraryFilterParams(filters);
    const url = `${window.location.pathname}${qs ? `?${qs}` : ""}#deep-library`;
    window.history.replaceState(null, "", url);
  }, [filters]);

  useEffect(() => { setVisible(PAGE); }, [filters]);
  // Arriving from search (?q=): land on results/empty state, not page top.
  useEffect(() => { if (!initial.q) return; const t=setTimeout(()=>{const el=document.getElementById("deep-library"); if(el) window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.scrollY - 72));},350); return ()=>clearTimeout(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Endless: auto-load the next batch as the sentinel nears.
  useEffect(() => {
    const el = sentinel.current;
    if (!el || visible >= results.length) return;
    const io = new IntersectionObserver(
      (hits) => { if (hits.some((h) => h.isIntersecting)) setVisible((v) => v + PAGE); },
      { rootMargin: "600px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible, results.length]);

  const set = (patch: Partial<LibraryFilters>) => setFilters((f) => ({ ...f, ...patch }));
  const active = libraryFilterParams(filters) !== "";

  return (
    <div>
      <form aria-label="Filter the anime library" onSubmit={(e) => e.preventDefault()}
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <label className="col-span-2 text-xs font-black uppercase tracking-wide text-zinc-400 sm:col-span-3 lg:col-span-1">
          Search title
          <input type="search" value={filters.q} onChange={(e) => set({ q: e.target.value })}
            placeholder="e.g. Frieren" className={`${selectClass} mt-1 normal-case tracking-normal`} />
        </label>
        <label className="text-xs font-black uppercase tracking-wide text-zinc-400">
          Type
          <select value={filters.format} onChange={(e) => set({ format: e.target.value })} className={`${selectClass} mt-1`}>
            <option value="">Any type</option>
            {facets.formats.map((f) => <option key={f} value={f}>{FORMAT_LABELS[f] ?? f}</option>)}
          </select>
        </label>
        <label className="text-xs font-black uppercase tracking-wide text-zinc-400">
          Genre
          <select value={filters.genre} onChange={(e) => set({ genre: e.target.value })} className={`${selectClass} mt-1`}>
            <option value="">Any genre</option>
            {facets.genres.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </label>
        <label className="text-xs font-black uppercase tracking-wide text-zinc-400">
          Min rating
          <select value={filters.minScore} onChange={(e) => set({ minScore: Number(e.target.value) })} className={`${selectClass} mt-1`}>
            <option value={0}>Any rating</option>
            {[70, 75, 80, 85, 90].map((s) => <option key={s} value={s}>{s}%+</option>)}
          </select>
        </label>
        <label className="text-xs font-black uppercase tracking-wide text-zinc-400">
          Year
          <select value={filters.year ?? ""} onChange={(e) => set({ year: e.target.value ? Number(e.target.value) : null })} className={`${selectClass} mt-1`}>
            <option value="">Any year</option>
            {facets.years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
        <label className="text-xs font-black uppercase tracking-wide text-zinc-400">
          Season
          <select value={filters.season} onChange={(e) => set({ season: e.target.value })} className={`${selectClass} mt-1`}>
            <option value="">Any season</option>
            {["WINTER", "SPRING", "SUMMER", "FALL"].map((s) => (
              <option key={s} value={s}>{s[0] + s.slice(1).toLowerCase()}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-black uppercase tracking-wide text-zinc-400">
          Status
          <select value={filters.status} onChange={(e) => set({ status: e.target.value })} className={`${selectClass} mt-1`}>
            <option value="">Any status</option><option value="FINISHED">Finished</option>
            <option value="RELEASING">Airing now</option><option value="NOT_YET_RELEASED">Upcoming</option>
          </select>
        </label>
        <label className="text-xs font-black uppercase tracking-wide text-zinc-400">
          Length
          <select value={filters.length} onChange={(e) => set({ length: e.target.value })} className={`${selectClass} mt-1`}>
            <option value="">Any length</option><option value="short">Short · ≤13 ep</option>
            <option value="cour">One cour+ · 14–26 ep</option><option value="long">Long · 27+ ep</option>
          </select>
        </label>
        <label className="text-xs font-black uppercase tracking-wide text-zinc-400">
          Sort by
          <select value={filters.sort} onChange={(e) => set({ sort: e.target.value as LibrarySort })} className={`${selectClass} mt-1`}>
            {(Object.keys(SORT_LABELS) as LibrarySort[]).map((s) => <option key={s} value={s}>{SORT_LABELS[s]}</option>)}
          </select>
        </label>
        <div className="flex items-end">
          <button type="button" disabled={!active}
            onClick={() => setFilters({ q: "", format: "", genre: "", minScore: 0, year: null, season: "", status: "", length: "", sort: "score" })}
            className="min-h-[44px] rounded-md border-2 border-white/20 px-4 text-sm font-black text-zinc-200 disabled:opacity-40">
            Clear filters
          </button>
        </div>
      </form>

      <p aria-live="polite" className="mt-4 font-mono text-sm font-bold text-[#f2ead9]">
        {results.length.toLocaleString()} {results.length === 1 ? "title matches" : "titles match"}
        {active ? " your filters" : ` — snapshot + archive pool, ${entries.length.toLocaleString()} titles (not all of AniList)`}
        {results.length > visible ? ` · showing ${visible}` : ""}
      </p>

      {results.length === 0 ? (
        <p className="mt-6 text-sm text-zinc-400">
          Nothing matches that combo. Loosen the rating or year — or ask the{" "}
          <Link href="#vibe" className="font-bold text-white underline underline-offset-4">vibe search</Link> up top.
        </p>
      ) : (
        <ol className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {results.slice(0, visible).map((e) => <LibraryCard key={e.anilistId} entry={e} />)}
        </ol>
      )}

      {visible < results.length && (
        <div ref={sentinel} className="mt-8 text-center">
          <button type="button" onClick={() => setVisible((v) => v + PAGE)}
            className="btn-outline min-h-[44px]">
            Load more ({(results.length - visible).toLocaleString()} left)
          </button>
        </div>
      )}
    </div>
  );
}
