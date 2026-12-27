/** Order Court: trials built only from ORDER_DEBATES data. Prosecution =
 *  the non-default camp(s) + what the default trades away; Defense = the
 *  guide default. Verdicts are local-only; no global tally exists. */
import { ORDER_DEBATES, type OrderDebate } from "./seo/order-debates.ts";
export const COURT_STORAGE_KEY = "myaniwatchorder-court-v1";
export interface Trial {
  slug: string; franchise: string; question: string; summary: string;
  defense: { campId: string; name: string; preserves: string; bestFor: string; order: string[] };
  prosecution: { campId: string; name: string; preserves: string; bestFor: string; order: string[]; charge: string }[];
  evidence: { point: string; detail: string }[];
  guideVerdict: string;
}
export function buildTrial(debate: OrderDebate): Trial {
  const [defenseCamp, ...rest] = debate.camps;
  return {
    slug: debate.slug, franchise: debate.franchise, question: debate.question,
    summary: debate.summary,
    defense: { campId: defenseCamp.id, name: defenseCamp.name, preserves: defenseCamp.preserves, bestFor: defenseCamp.bestFor, order: defenseCamp.order },
    prosecution: rest.map((c) => ({
      campId: c.id, name: c.name, preserves: c.preserves, bestFor: c.bestFor, order: c.order,
      charge: `The default trades this away: ${defenseCamp.tradeoff}`,
    })),
    // spoilerNote deliberately stripped: evidence stays spoiler-safe.
    evidence: debate.divergences.map(({ point, detail }) => ({ point, detail })),
    guideVerdict: debate.verdict,
  };
}
export function allTrials(): Trial[] { return ORDER_DEBATES.map(buildTrial); }
export type VerdictMap = Record<string, string>;
export function parseVerdicts(raw: string | null): VerdictMap {
  try {
    const data = JSON.parse(raw ?? "{}") as Record<string, unknown>;
    const out: VerdictMap = {};
    for (const t of allTrials()) {
      const v = data[t.slug];
      const valid = [t.defense.campId, ...t.prosecution.map((p) => p.campId)];
      if (typeof v === "string" && valid.includes(v)) out[t.slug] = v;
    }
    return out;
  } catch { return {}; }
}
export function verdictLabel(trial: Trial, campId: string): string | null {
  if (campId === trial.defense.campId) return trial.defense.name;
  return trial.prosecution.find((p) => p.campId === campId)?.name ?? null;
}
export function courtCardPath(slug: string, campId: string): string {
  return `/api/chart-card?view=court&slug=${encodeURIComponent(slug)}&camp=${encodeURIComponent(campId)}`;
}
/** Share URL encodes slug+camp; /court generateMetadata rebuilds the
 *  same verdict card as its OG image. */
export function courtSharePath(slug: string, campId: string): string {
  return `/court?slug=${encodeURIComponent(slug)}&camp=${encodeURIComponent(campId)}`;
}
