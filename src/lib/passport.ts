/** Anime Passport logic. Pure, node-tested. Inputs are the existing local
 *  store shapes (progressMap + watchlist, key myaniwatchorder-progress-v2)
 *  plus filler-shame rows passed in by the server page so arc maps never
 *  enter the client bundle. No invented stats: hours = eps x 24m, stated. */
export interface PassportProgress {
  franchiseId: string; title?: string; imageUrl?: string;
  totalWatched: number; totalEpisodes: number; lastUpdated?: string; startedAt?: string;
}
export interface PassportWatchItem {
  slug: string; title: string; coverImage?: string;
  status: "plan_to_watch" | "watching" | "completed" | "dropped"; deleted?: boolean;
}
export interface FillerRowLite { franchiseName: string; fillerEps: number; fillerPct: number; hoursSaved: number; verified: boolean }
export type StampKind = "completed" | "in-progress" | "visa-pending" | "dropped";
export interface Stamp {
  id: string; title: string; coverImage: string | null; kind: StampKind;
  watched: number; total: number; pct: number | null; slug: string | null;
}
export interface RareStamp { id: string; label: string; detail: string; earned: boolean }
export interface Passport {
  stamps: Stamp[]; hoursTraveled: number; episodesWatched: number;
  completed: number; started: number;
  /** Filler sitting in completed shame-table franchises: hours you could
   *  refuse, not a claim you skipped it. Null when no match. */
  fillerRefusableHours: number | null; fillerRefusableEps: number;
  rare: RareStamp[];
}
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export function buildPassport(
  progress: PassportProgress[],
  watchlist: PassportWatchItem[],
  fillerRows: FillerRowLite[] = [],
): Passport {
  const stamps: Stamp[] = [];
  const seenTitles = new Set<string>();
  let episodesWatched = 0;
  for (const p of progress) {
    const watched = Math.max(0, Math.floor(p.totalWatched || 0));
    const total = Math.max(0, Math.floor(p.totalEpisodes || 0));
    if (watched === 0 && total === 0) continue;
    episodesWatched += watched;
    const title = p.title || p.franchiseId;
    seenTitles.add(norm(title));
    const pct = total > 0 ? Math.min(100, Math.round((watched / total) * 100)) : null;
    stamps.push({
      id: `progress:${p.franchiseId}`, title, coverImage: p.imageUrl ?? null,
      kind: pct === 100 ? "completed" : "in-progress",
      watched, total, pct, slug: null,
    });
  }
  for (const w of watchlist) {
    if (w.deleted || seenTitles.has(norm(w.title))) continue;
    stamps.push({
      id: `watchlist:${w.slug}`, title: w.title, coverImage: w.coverImage ?? null,
      kind: w.status === "completed" ? "completed" : w.status === "dropped" ? "dropped"
        : w.status === "watching" ? "in-progress" : "visa-pending",
      watched: 0, total: 0, pct: w.status === "completed" ? 100 : null, slug: w.slug,
    });
  }
  const order: Record<StampKind, number> = { completed: 0, "in-progress": 1, "visa-pending": 2, dropped: 3 };
  stamps.sort((a, b) => order[a.kind] - order[b.kind] || b.watched - a.watched || a.title.localeCompare(b.title));
  const completedStamps = stamps.filter((s) => s.kind === "completed");
  const fillerByName = new Map(fillerRows.map((r) => [norm(r.franchiseName), r]));
  let fillerRefusableEps = 0; let fillerHours = 0; let fillerMatched = false;
  for (const s of completedStamps) {
    const row = fillerByName.get(norm(s.title));
    if (row) { fillerMatched = true; fillerRefusableEps += row.fillerEps; fillerHours += row.hoursSaved; }
  }
  const hoursTraveled = Math.round(((episodesWatched * 24) / 60) * 10) / 10;
  const rare: RareStamp[] = [
    { id: "century", label: "Century Stamp", detail: "100+ episodes watched", earned: episodesWatched >= 100 },
    { id: "marathon", label: "Marathon Stamp", detail: "500+ episodes watched", earned: episodesWatched >= 500 },
    { id: "globetrotter", label: "Globetrotter", detail: "5+ franchises stamped", earned: stamps.length >= 5 },
    { id: "completionist", label: "Completionist", detail: "3+ franchises completed", earned: completedStamps.length >= 3 },
    { id: "filler-dodger", label: "Filler Dodger", detail: "Completed a Filler Hall of Shame franchise", earned: fillerMatched },
    { id: "long-haul", label: "Long Haul", detail: "Completed a 200+ episode franchise", earned: completedStamps.some((s) => s.total >= 200) },
  ];
  return {
    stamps, hoursTraveled, episodesWatched,
    completed: completedStamps.length,
    started: stamps.filter((s) => s.kind !== "visa-pending").length,
    fillerRefusableHours: fillerMatched ? Math.round(fillerHours * 10) / 10 : null,
    fillerRefusableEps, rare,
  };
}
/** Share-card params from local data only; server clamps again. */
export function passportCardPath(p: Passport): string {
  const rare = p.rare.filter((r) => r.earned).length;
  return `/api/chart-card?view=passport&stamps=${p.stamps.length}&completed=${p.completed}&hours=${p.hoursTraveled}&rare=${rare}`;
}
export function clampCardInt(raw: string | null, max: number): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.min(max, Math.floor(n)) : 0;
}
/** Hours keep 1 decimal (92.8h must not render as 92h on the card). */
export function clampCardHours(raw: string | null): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.min(100000, Math.round(n * 10) / 10) : 0;
}
/** Share URL encodes the same stats the card renders, so generateMetadata
 *  on /passport can rebuild the identical OG image from searchParams. */
export function passportSharePath(p: Passport): string {
  const rare = p.rare.filter((r) => r.earned).length;
  return `/passport?stamps=${p.stamps.length}&completed=${p.completed}&hours=${p.hoursTraveled}&rare=${rare}`;
}
