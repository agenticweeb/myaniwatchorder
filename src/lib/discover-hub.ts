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
  popularity: number; trending: number; format: string; genres: string[]; divergence?: number;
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
    { id: "gems", heading: "💎 Hidden / underrated gems", blurb: "Loved hard by the few who found them. Be early, brag later.", entries: take([...pool].filter((e) => (e.score ?? 0) >= 75).sort((a, b) => ((b.divergence ?? (b.score ?? 0) - Math.log10(b.popularity + 10) * 8)) - ((a.divergence ?? (a.score ?? 0) - Math.log10(a.popularity + 10) * 8)))) },
    { id: "gateway", heading: "🚪 Gateway picks", blurb: "Popular, highly rated, easy first steps into anime.", entries: take([...(gatewayPool ?? pool)].sort((a, b) => ((b.score ?? 0) * Math.log10(b.popularity + 10)) - ((a.score ?? 0) * Math.log10(a.popularity + 10)))) },
    { id: "movie-night", heading: "🍿 Movie night", blurb: "One sitting, full story, no episode homework.", entries: take(by((e) => e.popularity).filter((e) => e.format === "MOVIE")) },
    { id: "classics", heading: "🏛️ Archive classics", blurb: "Archive years, still standing. Aged like wine.", entries: take([...classics].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))) },
  ];
  return shelves.filter((s) => s.entries.length > 0);
}

/** Per-lane accent classes. Amber is reserved for primary CTA + logo;
 *  lanes carry their own colour identity instead of golden panels. */
export const LANE_ACCENTS: Record<string, { chip: string; heading: string; border: string }> = {
  cry: { chip: "border-sky-400 bg-sky-400 text-black", heading: "text-sky-300", border: "border-sky-400/50" },
  hype: { chip: "border-red-400 bg-red-400 text-black", heading: "text-red-300", border: "border-red-400/50" },
  brain: { chip: "border-violet-400 bg-violet-400 text-black", heading: "text-violet-300", border: "border-violet-400/50" },
  cozy: { chip: "border-emerald-400 bg-emerald-400 text-black", heading: "text-emerald-300", border: "border-emerald-400/50" },
  weird: { chip: "border-pink-400 bg-pink-400 text-black", heading: "text-pink-300", border: "border-pink-400/50" },
  season: { chip: "border-cyan-400 bg-cyan-400 text-black", heading: "text-cyan-300", border: "border-cyan-400/50" },
  airing: { chip: "border-lime-400 bg-lime-400 text-black", heading: "text-lime-300", border: "border-lime-400/50" },
  trending: { chip: "border-orange-400 bg-orange-400 text-black", heading: "text-orange-300", border: "border-orange-400/50" },
  gems: { chip: "border-teal-300 bg-teal-300 text-black", heading: "text-teal-200", border: "border-teal-300/50" },
  gateway: { chip: "border-indigo-400 bg-indigo-400 text-black", heading: "text-indigo-300", border: "border-indigo-400/50" },
  "movie-night": { chip: "border-fuchsia-400 bg-fuchsia-400 text-black", heading: "text-fuchsia-300", border: "border-fuchsia-400/50" },
  classics: { chip: "border-stone-300 bg-stone-300 text-black", heading: "text-stone-200", border: "border-stone-300/50" },
  "start-cold": { chip: "border-cyan-300 bg-cyan-300 text-black", heading: "text-cyan-200", border: "border-cyan-300/50" },
  roulette: { chip: "border-rose-400 bg-rose-400 text-black", heading: "text-rose-300", border: "border-rose-400/50" },
};
