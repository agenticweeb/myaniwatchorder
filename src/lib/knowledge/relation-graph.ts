/**
 * MyAniWatchOrder Relation Graph Builder - V6 (Soft Flagging Architecture)
 * 
 * CRITICAL FIX: Eliminates ALL hard rejection gates.
 * Validation now only FLAGS suspicious entries; AI decides inclusion.
 * Works for ALL anime types: studio-switchers, long-runners, generic-word franchises.
 */

import { RawRelationNode, RelationGraph, AllowedTitle, EntryFormat } from "@/types/intelligent";
import { redis } from "@/lib/redis";
import { retryDelayMs } from "@/lib/anilist-retry";
import { isBuildPhase, BUILD_MAX_RETRIES } from "@/lib/build-phase";
import {
  classifyRelationEdge,
  isAnimeFormat,
  isRecapRelation,
  parseEntryFormat,
  pickValidatedRoot,
} from "@/lib/relation-edges";


function sleep(ms: number) {
  return new Promise(r => setTimeout(r, ms));
}

const ENDPOINT = "https://graphql.anilist.co";

const MEDIA_Q = `query($id:Int){Media(id:$id,type:ANIME){id idMal title{romaji english native} format episodes duration status averageScore popularity description genres startDate{year} coverImage{large medium color} trailer{id site} nextAiringEpisode{episode} studios{edges{isMain node{name id}}} relations{edges{relationType node{id idMal title{romaji english native} format episodes duration status averageScore popularity startDate{year} coverImage{large medium color} description genres trailer{id site} nextAiringEpisode{episode} studios{edges{isMain node{name id}}}}}}}}`;

const SEARCH_Q = `query($search:String,$perPage:Int){Page(perPage:$perPage){media(search:$search,type:ANIME,sort:POPULARITY_DESC){id idMal title{romaji english native} format episodes duration status averageScore popularity startDate{year} coverImage{large medium color} description genres trailer{id site} nextAiringEpisode{episode} studios{edges{isMain node{name id}}}}}}`;

/**
 * Thrown when AniList itself is failing (outage, persistent 5xx/429,
 * network unreachable) — as opposed to a legitimate "not found" result.
 * Callers must NEVER convert this into "No anime found" messages.
 */
export class AniListUnavailableError extends Error {
  constructor(detail: string) {
    super(`AniList is unavailable right now (${detail}). Please try again in a few minutes.`);
    this.name = "AniListUnavailableError";
  }
}

async function fetchWithRetry(body: any, retries = 3) {
  // Build prerender: cap retries so a 429 storm cannot compound across
  // the BFS and blow the per-page static-generation budget.
  const buildPhase = isBuildPhase();
  if (buildPhase) retries = Math.min(retries, BUILD_MAX_RETRIES);
  let lastError = "unknown error";
  for (let a = 0; a <= retries; a++) {
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
        next: { revalidate: 3600 } as any
      });

      if (res.ok) {
        const j = await res.json();
        // GraphQL-level failure: HTTP 200 but an errors array with no data —
        // e.g. "The AniList API has been temporarily disabled due to severe
        // stability issues." Surface the REAL reason, never swallow it.
        if (j?.errors?.length && !j?.data) {
          throw new AniListUnavailableError(j?.errors[0]?.message || "GraphQL error");
        }
        // A null here is a legitimate "not found" (e.g. unknown media id)
        return j?.data ?? null;
      }

      // Retryable statuses: per-request backoff honoring Retry-After.
      // (The old global Redis cooldown self-poisoned retries and blocked
      // every franchise for one franchise's 429 — see anilist-retry.ts.)
      const { delayMs } = retryDelayMs({
        status: res.status,
        attempt: a,
        retries,
        retryAfterHeader: res.headers.get("retry-after"),
        buildPhase,
      });
      if (delayMs !== null) {
        console.warn(`AniList ${res.status} retry ${a + 1}/${retries} wait ${Math.round(delayMs)}ms`);
        lastError = res.status === 429 ? "rate limited (429)" : `server error (${res.status})`;
        await sleep(delayMs);
        continue;
      }
      if (res.status === 429 || res.status >= 500) {
        // Retries exhausted on a retryable status.
        lastError = res.status === 429 ? "rate limited (429)" : `server error (${res.status})`;
        break;
      }

      // Non-retryable HTTP failure (403 outage, 400, ...) — extract
      // AniList's own message when the body carries one.
      let detail = `HTTP ${res.status}`;
      try {
        const errBody = await res.json();
        const msg = errBody?.errors?.[0]?.message;
        if (msg) detail = msg;
      } catch { /* non-JSON body */ }
      throw new AniListUnavailableError(detail);
    } catch (e: any) {
      if (e instanceof AniListUnavailableError) throw e; // never retry a hard failure
      lastError = e?.name === "TimeoutError" ? "request timed out" : e?.message || "network error";
      if (a === retries) break;
      await sleep(350 * (a + 1));
    }
  }
  throw new AniListUnavailableError(
    lastError.includes('rate limited')
      ? `rate limited — this franchise's relation graph is very large. Please try again in a minute.`
      : `unreachable after retries — ${lastError}`
  );
}

async function fetchAniListMedia(id: number): Promise<any | null> {
  const cacheKey = `anilist:relation-media:v1:${id}`;
  try {
    const cached = await redis.get<any>(cacheKey);
    if (cached) return cached;
  } catch {
    /* Redis is an optimization; live AniList remains the source of truth. */
  }
  const data = await fetchWithRetry({ query: MEDIA_Q, variables: { id } });
  const media = data?.Media || null;
  if (media) {
    try {
      await redis.set(cacheKey, media, { ex: 86400 });
    } catch {
      /* Ignore cache write failures. */
    }
  }
  return media;
}

async function searchAniListForRoot(search: string, perPage = 10): Promise<any | null> {
  const data = await fetchWithRetry({ query: SEARCH_Q, variables: { search, perPage } });
  const results = (data?.Page?.media || []).filter((m: any) => isAnimeFormat(m.format));
  // Title validation: popularity order alone can attach the wrong franchise
  // (generic-word titles, remakes). Only a result whose title actually
  // matches the query may become the root; otherwise fail truthfully.
  return pickValidatedRoot(search, results);
}

function anilistToRaw(node: any, depth: number, relType?: string, src?: number): RawRelationNode {
  const title = node.title?.english || node.title?.romaji || node.title?.native || "Unknown";
  return {
    anilistId: node.id,
    malId: node.idMal || undefined,
    title,
    titleEnglish: node.title?.english || undefined,
    titleRomaji: node.title?.romaji || undefined,
    titleNative: node.title?.native || undefined,
    format: node.format || undefined,
    type: node.format || undefined,
    episodes: node.episodes ?? undefined,
    duration: node.duration ?? undefined,
    status: node.status || undefined,
    averageScore: node.averageScore ?? undefined,
    popularity: node.popularity || 0,
    coverImage: node.coverImage || undefined,
    genres: node.genres || [],
    description: node.description || undefined,
    trailer: node.trailer || null,
    relationType: relType || undefined,
    sourceId: src,
    depth,
    year: node.startDate?.year || undefined,
    nextAiringEpisode: node.nextAiringEpisode || null,
    studios: node.studios?.edges?.filter((e: any) => e.isMain).map((e: any) => e.node?.name).filter(Boolean) || [],
  } as any;
}


// Node budget for the BFS. Deep CHAINS (Gintama: 7-deep sequel line, ~25 nodes)
// need maxDepth 8 — but DENSE graphs (Detective Conan: 20+ movies, Magic Kaito,
// Lupin III crossover webs) explode combinatorially at that depth. Verified
// working envelope: ~40-node graphs generate cleanly. 70 caps the worst case
// inside it with margin, preventing the sequential fetch storm that trips
// AniList's rate limit (sustained 429s -> retries exhausted -> false
// "AniList unavailable" errors) and the Vercel function timeout.
const MAX_GRAPH_NODES = 70;

function computeLexicalScore(rootTitle: string, candidateTitle: string): number {
  const rootWords = rootTitle.toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 3);
  const candWords = candidateTitle.toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 3);
  const generic = new Set(['the', 'and', 'story', 'tale', 'saga', 'chronicle', 'legend', 'movie', 'special']);
  let score = 0;
  for (const rw of rootWords) {
    if (generic.has(rw)) continue;
    if (candWords.some(cw => cw.includes(rw) || rw.includes(cw))) {
      score += rw.length;
    }
  }
  return score;
}

function flagSuspiciousEntries(root: RawRelationNode, nodes: Map<number, RawRelationNode>): Map<number, string[]> {
  const flags = new Map<number, string[]>();
  const rootTitle = root.titleEnglish || root.titleRomaji || root.title || "";
  const rootStudios = new Set((root as any).studios || []);

  for (const [id, node] of nodes) {
    if (node.depth === 0) continue;
    const nodeFlags: string[] = [];
    const relType = (node.relationType || "").toUpperCase();
    if (isRecapRelation(relType)) nodeFlags.push(`recap-compilation:${relType.toLowerCase()}`);

    // FIX: Flag studio mismatch for ALL entries and include the actual studio names
    const nodeStudios = (node as any).studios || [];
    if (rootStudios.size > 0 && nodeStudios.length > 0) {
      const hasOverlap = nodeStudios.some((s: string) => rootStudios.has(s));
      if (!hasOverlap) {
        const rootStudio = Array.from(rootStudios).find(Boolean) || 'Unknown';
        const nodeStudio = nodeStudios.find(Boolean) || 'Unknown';
        nodeFlags.push(`different-studio:${rootStudio}:${nodeStudio}`);
      }
    }

    if (relType !== 'SEQUEL' && relType !== 'PREQUEL') {
      const score = computeLexicalScore(rootTitle, node.title || "");
      if (score === 0) nodeFlags.push('no-title-overlap');
    }

    if (nodeFlags.length > 0) flags.set(id, nodeFlags);
  }
  return flags;
}

export interface BuildGraphParams { 
  title: string; 
  anilistId?: number; 
  malId?: number; 
  scope: "season" | "franchise"; 
  maxDepth?: number; 
}

export async function buildRelationGraph(params: BuildGraphParams) {
  const warnings: string[] = [];
  const maxDepth = params.maxDepth ?? (params.scope === "franchise" ? 6 : 0);
  
  let root: RawRelationNode | null = null;
  let rootMedia: any | null = null;
  
  if (params.anilistId) {
    const media = await fetchAniListMedia(params.anilistId);
    if (media && isAnimeFormat(media.format)) {
      rootMedia = media;
      root = anilistToRaw(media, 0);
    }
  }
  
  if (!root) {
    const bestMatch = await searchAniListForRoot(params.title, 10);
    if (!bestMatch) {
      throw new Error(
        `No anime found for "${params.title}" (search results did not validate against the requested title)`
      );
    }
    const media = await fetchAniListMedia(bestMatch.id);
    if (media && isAnimeFormat(media.format)) {
      rootMedia = media;
      root = anilistToRaw(media, 0);
    }
  }
  
  if (!root) throw new Error(`Failed to fetch root node for "${params.title}"`);

  const nodes = new Map<number, RawRelationNode>();
  const edges: Array<{ from: number; to: number; type: string }> = [];
  const visited = new Set<number>();
  const queue: Array<{ id: number; depth: number }> = [{ id: root.anilistId, depth: 0 }];
  
  nodes.set(root.anilistId, root);
  
  // Bounded-concurrency BFS: fetch each frontier level in parallel batches
  // (max 5 in flight, each fetch has an 8s timeout) but process edges in
  // deterministic frontier order, so results do not depend on network timing.
  const BFS_CONCURRENCY = 5;
  let depthTruncated = 0;
  let budgetTruncated = false;

  while (queue.length > 0) {
    // Collect the next frontier: deduped, unvisited, within depth budget.
    const frontier: Array<{ id: number; depth: number }> = [];
    const seenInFrontier = new Set<number>();
    while (queue.length > 0 && frontier.length < BFS_CONCURRENCY) {
      const item = queue.shift()!;
      if (visited.has(item.id) || seenInFrontier.has(item.id)) continue;
      if (item.depth >= maxDepth) {
        // Included as a node, never expanded: its sequels may be missing.
        // Flagged explicitly below instead of silently truncating.
        if (item.depth > 0) depthTruncated += 1;
        continue;
      }
      seenInFrontier.add(item.id);
      frontier.push(item);
    }
    if (frontier.length === 0) continue;

    // Node budget: stop expanding once the graph is large enough. The root's
    // core franchise (sequel chains + direct relations) always fits well
    // inside this budget; only distant crossover webs get cut.
    if (visited.size + frontier.length > MAX_GRAPH_NODES) {
      budgetTruncated = true;
      break;
    }
    for (const item of frontier) visited.add(item.id);

    const fetched = await Promise.allSettled(
      frontier.map(async (item) => {
        // The root was already fetched during resolution. Reusing that
        // response saves one expensive request and avoids immediately
        // rate-limiting a large franchise before traversal even starts.
        const media =
          item.id === root.anilistId && rootMedia
            ? rootMedia
            : await fetchAniListMedia(item.id);
        return { item, media };
      }),
    );

    let frontierFailed = false;
    for (const outcome of fetched) {
      if (outcome.status === "rejected") {
        const error = outcome.reason;
        if (error instanceof AniListUnavailableError && nodes.size >= 3) {
          warnings.push(
            "AniList rate-limited graph expansion. Stopped at the verified relation frontier; partial graph — no unverified titles were added.",
          );
          frontierFailed = true;
          continue;
        }
        throw error;
      }
      const { item, media } = outcome.value;
      const { id: currentId, depth } = item;
      if (!media) {
        warnings.push(`Failed to fetch relations for ID ${currentId}`);
        continue;
      }
      if (!nodes.has(media.id)) {
        nodes.set(media.id, anilistToRaw(media, depth));
      }
      for (const edge of media.relations?.edges || []) {
        const relationType = (edge.relationType || "unknown").toUpperCase();
        const relatedNode = edge.node;
        if (!relatedNode?.id) continue;
        if (!isAnimeFormat(relatedNode.format)) {
          warnings.push(`Skipped non-anime ${relatedNode.format}: ${relatedNode.title?.romaji}`);
          continue;
        }
        const classified = classifyRelationEdge(relationType);
        if (classified.action === "exclude-warn") {
          // Nothing drops silently: crossover and unrecognized relation
          // types are pruned with a named warning. SUMMARY / COMPILATION /
          // CONTAINS are included above and flagged recap-style instead.
          warnings.push(
            `Crossover pruned: ${relatedNode.title?.romaji} (${relationType})`,
          );
          continue;
        }
        edges.push({ from: currentId, to: relatedNode.id, type: relationType });
        if (!nodes.has(relatedNode.id)) {
          nodes.set(
            relatedNode.id,
            anilistToRaw(relatedNode, depth + 1, relationType, currentId),
          );
        }
        if (!visited.has(relatedNode.id)) {
          queue.push({ id: relatedNode.id, depth: depth + 1 });
        }
      }
    }
    if (frontierFailed) break;
  }

  if (budgetTruncated) {
    warnings.push(
      `Graph capped at ${MAX_GRAPH_NODES} nodes (node budget) — partial graph, distant crossover relations skipped`,
    );
  }
  if (depthTruncated > 0) {
    warnings.push(
      `Depth limit ${maxDepth} reached for ${depthTruncated} entr${depthTruncated === 1 ? "y" : "ies"} — partial graph, deeper sequels may be missing`,
    );
  }

  const flags = flagSuspiciousEntries(root, nodes);
  const flaggedCount = flags.size;
  if (flaggedCount > 0) {
    warnings.push(`${flaggedCount} entries flagged for AI review (studio/title mismatch)`);
  }
  
  const allowed = Array.from(nodes.values())
    .filter(n => isAnimeFormat(n.format as any))
    .map(node => {
      const nodeFlags = flags.get(node.anilistId) || [];
      const aliases = [
        node.titleEnglish || "", 
        node.titleRomaji || "", 
        node.titleNative || "", 
        node.title || ""
      ].filter(Boolean) as string[];
      
      return {
        id: `ani_${node.anilistId}`,
        anilistId: node.anilistId,
        malId: node.malId,
        title: node.title,
        normalizedTitle: node.title.toLowerCase().replace(/[^a-z0-9]/g, ""),
        aliases: Array.from(new Set(aliases)),
        format: parseEntryFormat(node.format, node.type) as EntryFormat,
        episodes: node.episodes,
        duration: node.duration,
        year: (node as any).year,
        popularity: node.popularity || 0,
        relationType: node.relationType,
        isMainEntry: node.depth === 0,
        status: (node as any).status,
        nextAiringEpisode: (node as any).nextAiringEpisode,
        flags: nodeFlags,
      };
    });
  
  allowed.sort((a, b) => {
    const na = nodes.get(a.anilistId);
    const nb = nodes.get(b.anilistId);
    const d = (na?.depth || 0) - (nb?.depth || 0);
    if (d !== 0) return d;
    return (b.popularity || 0) - (a.popularity || 0);
  });
  
  const graph = { 
    root: root!, 
    nodes, 
    edges, 
    totalDiscovered: nodes.size, 
    maxDepth 
  };
  
  return { graph, allowedTitles: allowed, root: root!, warnings };
}

export function findAllowedTitleById(a: any[], id: string | number) {
  const s = String(id);
  return a.find(x => x.id === s || String(x.anilistId) === s || (x.malId && String(x.malId) === s));
}

export function findAllowedTitleByFuzzy(a: any[], q: string) {
  const n = q.toLowerCase().replace(/[^a-z0-9]/g, "");
  return a.find(x => x.normalizedTitle === n || x.aliases.some((al: string) => al.toLowerCase().replace(/[^a-z0-9]/g, "") === n));
}
