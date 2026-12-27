/**
 * Character popularity + Studio Wars data. Server reads committed JSON
 * written by scripts/snapshot-characters.mjs / snapshot-studios.mjs in
 * GitHub Actions (AniList 403s from the Muse VM). Until the first Actions
 * run lands, the seed JSON is an honest collecting state: generatedAt
 * null, zero items, never fabricated rows.
 */

export interface CharacterEntry {
  id: number;
  name: string;
  image: string;
  favourites: number;
  mediaTitle: string;
}

export interface StudioEntry {
  id: number;
  name: string;
  favourites: number;
  avgScore: number | null;
  sampledTitles: number;
  topTitle: string;
  topCover: string;
}

export interface PeopleChart<T> {
  generatedAt: string | null;
  source: string;
  items: T[];
}

/** Bar width % relative to the leader. Pure, unit-tested. */
export function barPercent(value: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0 || value <= 0) return 0;
  return Math.min(100, Math.round((value / max) * 1000) / 10);
}

async function readChart<T>(file: string): Promise<PeopleChart<T>> {
  try {
    const { readFile } = await import("node:fs/promises");
    const path = await import("node:path");
    const parsed = JSON.parse(
      await readFile(path.join(process.cwd(), "data", file), "utf8"),
    );
    return {
      generatedAt: typeof parsed.generatedAt === "string" ? parsed.generatedAt : null,
      source: typeof parsed.source === "string" ? parsed.source : "collecting",
      items: Array.isArray(parsed.items) ? parsed.items : [],
    };
  } catch {
    return { generatedAt: null, source: "collecting", items: [] };
  }
}

export function getCharacters(): Promise<PeopleChart<CharacterEntry>> {
  return readChart<CharacterEntry>("characters.json");
}

export function getStudios(): Promise<PeopleChart<StudioEntry>> {
  return readChart<StudioEntry>("studios.json");
}
