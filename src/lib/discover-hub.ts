/**
 * Discover hub pure helpers: vibe chips + library shelf derivation.
 * One /discover door: vibe hero, mood lanes, library shelves,
 * start-cold, roulette. Shelves derive from snapshot entries and
 * rotate daily by date seed — never static furniture.
 */
import { dateKey, seededShuffle } from "./roulette.ts";

export interface VibeChip { label: string; prompt: string }
export const VIBE_CHIPS: VibeChip[] = [
  { label: "😭 cozy cry", prompt: "a cozy emotional drama that will make me cry, short" },
  { label: "🔥 hype tournament", prompt: "a hype tournament battle anime with rivalries" },
  { label: "🧠 brain-melting mystery", prompt: "a dark brain-melting mystery without harem or isekai" },
  { label: "🍵 zero-homework comfort", prompt: "a cozy slice of life comfort show, no homework" },
  { label: "🌀 weird world, big payoff", prompt: "a weird sci-fi world like Made in Abyss but shorter" },
  { label: "⚔️ tight thriller, no filler", prompt: "a tight highly rated thriller with no filler" },
];

export interface HubEntry {
  anilistId: number; title: string; score: number | null;
  popularity: number; trending: number; format: string; genres: string[];
}
export interface LibraryShelf<T> { id: string; heading: string; blurb: string; entries: T[] }

/** Daily-seeded shelves from the snapshot pool. Top slice by the
 *  shelf's own signal, then date-seeded order within the slice:
 *  quality stays, front door changes daily. No repeats across shelves. */
export function deriveLibraryShelves<T extends HubEntry>(
  pool: readonly T[], classics: readonly T[], now = new Date(), limit = 12, exclude: ReadonlySet<number> = new Set(), gatewayPool?: readonly T[],
): LibraryShelf<T>[] {
  const seen = new Set<number>(exclude);
  const take = (sorted: T[]) => {
    const out: T[] = [];
    for (const e of seededShuffle(sorted.slice(0, limit * 8), `shelf:${dateKey(now)}:${sorted[0]?.anilistId ?? 0}`)) {
      if (out.length >= limit) break;
      if (seen.has(e.anilistId)) continue;
      seen.add(e.anilistId); out.push(e);
    }
    return out;
  };
  const by = (fn: (e: T) => number) => [...pool].sort((a, b) => fn(b) - fn(a));
  const shelves: LibraryShelf<T>[] = [
    { id: "trending", heading: "📈 Trending now", blurb: "Hottest in the latest AniList snapshot.", entries: take(by((e) => e.trending)) },
    { id: "gateway", heading: "🚪 Gateway picks", blurb: "Popular, highly rated, easy first steps into anime.", entries: take([...(gatewayPool ?? pool)].sort((a, b) => ((b.score ?? 0) * Math.log10(b.popularity + 10)) - ((a.score ?? 0) * Math.log10(a.popularity + 10)))) },
    { id: "movie-night", heading: "🍿 Movie night", blurb: "One sitting, full story, no episode homework.", entries: take(by((e) => e.popularity).filter((e) => e.format === "MOVIE")) },
    { id: "classics", heading: "🏛️ Archive classics", blurb: "Archive years, still standing. Aged like wine.", entries: take([...classics].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))) },
  ];
  return shelves.filter((s) => s.entries.length > 0);
}
