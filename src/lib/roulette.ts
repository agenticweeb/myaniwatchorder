/**
 * Filler Roulette: seeded picks from the real arc maps.
 * Pool = every mapped skippable filler block (buildArcShame, no limit)
 * plus Conan's scattered filler as one franchise-level entry, because
 * Conan filler is single episodes, not arcs — we say so, never invent
 * an arc name for it. Hours = eps at 24 min/ep, same math as the Hall.
 * No global counters: hours-saved lives on the visitor's device only.
 */
import { buildArcShame, buildFillerShameTable } from "./charts/filler-shame.ts";

/** mulberry32: tiny deterministic PRNG. Same seed, same sequence. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a hash of a string seed ("2026-12-27", "roulette:2026-12-27"). */
export function hashSeed(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** UTC date key, so the daily pick rolls at the same moment worldwide. */
export function dateKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function seededPick<T>(items: readonly T[], seedText: string): T {
  if (items.length === 0) throw new Error("seededPick: empty pool");
  const rng = mulberry32(hashSeed(seedText));
  return items[Math.floor(rng() * items.length)];
}

/** Deterministic shuffle (Fisher-Yates on a seeded RNG). Input untouched. */
export function seededShuffle<T>(items: readonly T[], seedText: string): T[] {
  const out = [...items];
  const rng = mulberry32(hashSeed(seedText));
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export interface RouletteArc {
  franchiseName: string;
  arcName: string;
  eps: number;
  hours: number;
  pctOfSeries: number;
  verified: boolean;
  fillerListSlug: string | null;
  /** True for franchise-level entries (Conan scattered filler). */
  scattered: boolean;
}

let poolCache: RouletteArc[] | null = null;

export function roulettePool(): RouletteArc[] {
  if (poolCache) return poolCache;
  const arcs: RouletteArc[] = buildArcShame(undefined, Number.MAX_SAFE_INTEGER)
    .filter((a) => a.eps >= 2)
    .map((a) => ({ ...a, scattered: false }));
  // Franchises whose filler is scattered singles have no arc block.
  const covered = new Set(arcs.map((a) => a.franchiseName));
  for (const row of buildFillerShameTable().ranked) {
    if (covered.has(row.franchiseName)) continue;
    arcs.push({
      franchiseName: row.franchiseName,
      arcName: "scattered anime-original episodes (no single arc — that is the curse)",
      eps: row.fillerEps,
      hours: row.hoursSaved,
      pctOfSeries: row.fillerPct,
      verified: row.verified,
      fillerListSlug: row.fillerListSlug,
      scattered: true,
    });
  }
  poolCache = arcs;
  return arcs;
}

/** Today's cursed arc. Same for every visitor, rolls at UTC midnight. */
export function dailyCursedArc(now = new Date()): RouletteArc {
  return seededPick(roulettePool(), `filler-roulette:${dateKey(now)}`);
}

export function spinArc(rng: () => number, pool: RouletteArc[] = roulettePool()): RouletteArc {
  return pool[Math.floor(rng() * pool.length)];
}

export function rouletteShareText(arc: RouletteArc, choice: "endure" | "skip", totalSavedHours: number): string {
  const verdict = choice === "skip"
    ? `I skipped it and banked ${arc.hours}h.`
    : `I chose to ENDURE all ${arc.eps} episodes. Pray for me.`;
  return `🎰 Filler Roulette cursed me with ${arc.franchiseName} — ${arc.arcName} (${arc.eps} eps, ${arc.hours}h). ${verdict} Hours saved on my device so far: ${totalSavedHours.toFixed(1)}h. Spin yours: https://aniwatchorder.cc/charts/filler-hall-of-shame`;
}

export const ROULETTE_STORAGE_KEY = "myaniwatchorder-roulette-hours-v1";
