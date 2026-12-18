/**
 * API Route: Generate Watch Order V2 - Intelligent Grounding First
 * Replaces old hallucination route
 * 
 * Flow: Search already done in orchestrator -> Build Graph -> Classify -> Prompt -> Validate
 */

import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { generateIntelligentWatchOrder } from "@/lib/ai/orchestrator";
import { redis } from "@/lib/redis";
import { checkApiRateLimit, getClientIp } from "@/lib/security";
import { WatchOrderResultV2 } from "@/types/intelligent";
import { WatchOrderResult, WatchOrderEntry } from "@/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60; // allow up to 60s for graph building + AI

function convertV2ToLegacy(v2: WatchOrderResultV2): WatchOrderResult {
  // Convert nested V2 to flat old shape so old UI keeps working during migration
  const flatEntries = v2.allEntriesFlat;

  const legacyEntries: WatchOrderEntry[] = flatEntries.map((e, idx) => ({
    id: e.id,
    malId: e.malId,
    anilistId: e.anilistId,
    title: e.title,
    titleJapanese: e.titleJapanese,
    type: e.format as any,
    tier: e.tier,
    episodeCount: e.episodeCount,
    durationMinutes: e.durationMinutes,
    timeEstimate: e.timeEstimate,
    position: e.position,
    prerequisites: e.prerequisites || [],
    unlocks: e.unlocks || [],
    contentTags: e.contentTags as any,
    arcName: e.arcName,
    isFiller: e.isFiller,
    fillerClassification: (e.fillerType as any) || "none",
    fillerReason: e.fillerReason,
    whyWatch: e.whyWatch,
    skipWarning: e.skipWarning,
    watchIf: e.watchIf,
    imageUrl: e.imageUrl || (e.coverImage?.large as any) || (e.coverImage?.medium as any) || "",
    bannerUrl: e.bannerUrl || (e.coverImage?.large as any) || (e.coverImage?.medium as any) || "",
    malScore: e.malScore,
    anilistScore: e.anilistScore,
    popularity: e.popularity,
    synopsis: e.synopsis,
    genres: e.genres,
    aired: e.aired,
    status: e.status,
    watched: e.watched,
    progress: e.progress,
    trailerUrl: e.trailerUrl || null,
  }));

  // Convert V2 paths to old paths format (flatten groups)
  const legacyPaths = v2.paths.map((p) => ({
    name: p.name,
    description: p.description,
    entries: p.groups.flatMap((g) => g.entries.map((e) => e.title)),
    totalTime: p.totalTime,
    bestFor: p.bestFor,
  }));

  return {
    franchise: v2.franchise,
    franchiseId: v2.franchiseId,
    description: v2.summary,
    totalEntries: v2.totalEntries,
    totalEpisodes: v2.totalEpisodes,
    totalDuration: v2.totalDuration,
    entries: legacyEntries,
    paths: legacyPaths as any,
    generatedAt: v2.generatedAt,
    aiProvider: v2.aiProvider,
    confidence: v2.confidence,
  };
}

export async function POST(req: NextRequest) {
  const startTime = Date.now();

  try {
    const ip = getClientIp(req);
    const allowed = await checkApiRateLimit(`watch_order:${ip}`, 15, 60);
    if (!allowed) {
      return NextResponse.json(
        { success: false, error: "Too many requests. Please wait a minute and try again." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const { animeName, preferences, scope, id, malId, anilistId } = body as {
      animeName: unknown;
      preferences?: Record<string, unknown>;
      scope?: "season" | "franchise";
      id?: number;
      malId?: number;
      anilistId?: number;
    };

    if (typeof animeName !== "string" || !animeName.trim() || animeName.trim().length > 160) {
      return NextResponse.json(
        { success: false, error: "Anime name is required and must be under 160 characters" },
        { status: 400 }
      );
    }

    const finalScope = scope === "season" ? "season" : "franchise";

    const defaultPrefs = {
      timeBudget: "regular",
      mood: ["all"],
      skipPreference: "smart-skip" as const,
      includeMovies: true,
      includeOVAs: true,
      includeSpecials: true,
      includeRecaps: false,
      preferredPath: "optimal" as const,
      language: "english" as const,
    };

    const skipOptions = ["smart-skip", "watch-everything", "canon-only", "skip-all-filler"] as const;
    const pathOptions = ["release", "chronological", "optimal", "manga"] as const;
    const languageOptions = ["english", "japanese", "both"] as const;

    const safePrefs = preferences && typeof preferences === "object" ? {
      timeBudget: typeof preferences.timeBudget === "string" ? preferences.timeBudget.slice(0, 32) : defaultPrefs.timeBudget,
      mood: Array.isArray(preferences.mood) ? preferences.mood.filter((m): m is string => typeof m === "string").slice(0, 5) : defaultPrefs.mood,
      skipPreference: skipOptions.includes(preferences.skipPreference as typeof skipOptions[number]) ? preferences.skipPreference as typeof skipOptions[number] : defaultPrefs.skipPreference,
      includeMovies: typeof preferences.includeMovies === "boolean" ? preferences.includeMovies : defaultPrefs.includeMovies,
      includeOVAs: typeof preferences.includeOVAs === "boolean" ? preferences.includeOVAs : defaultPrefs.includeOVAs,
      includeSpecials: typeof preferences.includeSpecials === "boolean" ? preferences.includeSpecials : defaultPrefs.includeSpecials,
      includeRecaps: typeof preferences.includeRecaps === "boolean" ? preferences.includeRecaps : defaultPrefs.includeRecaps,
      preferredPath: pathOptions.includes(preferences.preferredPath as typeof pathOptions[number]) ? preferences.preferredPath as typeof pathOptions[number] : defaultPrefs.preferredPath,
      language: languageOptions.includes(preferences.language as typeof languageOptions[number]) ? preferences.language as typeof languageOptions[number] : defaultPrefs.language,
    } : defaultPrefs;

    const finalPrefs = { ...defaultPrefs, ...safePrefs };
    const hashInput = JSON.stringify({
      q: animeName.trim().toLowerCase(),
      scope: finalScope,
      prefs: finalPrefs,
      id: typeof id === "number" ? id : null,
      anilistId: typeof anilistId === "number" ? anilistId : null,
      malId: typeof malId === "number" ? malId : null,
    });
    const cacheKey = `v2_order_${crypto.createHash("sha256").update(hashInput).digest("hex").slice(0, 32)}`;
    try {
      const cached = await redis.get<any>(cacheKey);
      if (cached) {
        return NextResponse.json({
          success: true,
          data: cached.data,
          dataV2: cached.dataV2,
          cached: true,
          provider: cached.provider,
          latency: Date.now() - startTime,
          debug: cached.debug,
        });
      }
    } catch {
      /* Redis outage must not block generation */
    }

    // Resolve IDs: if id is provided from search UI, try to determine if it's anilist or mal
    let resolvedAnilistId = anilistId;
    const resolvedMalId = malId;
    if (id && !resolvedAnilistId && !resolvedMalId) {
      // Heuristic: anilist ids are usually > 10000 for recent, but we try both
      // The orchestrator will search and resolve anyway, so we pass as anilistId first
      resolvedAnilistId = id;
    }

    const orchestratorResult = await generateIntelligentWatchOrder({
      animeName: animeName.trim(),
      anilistId: resolvedAnilistId,
      malId: resolvedMalId,
      scope: finalScope,
      preferences: finalPrefs,
    });

    const v2Result = orchestratorResult.result;
    const legacyResult = convertV2ToLegacy(v2Result);

    const responsePayload = {
      success: true,
      data: legacyResult, // old UI keeps working
      dataV2: v2Result, // new UI will use this
      provider: orchestratorResult.provider,
      latency: orchestratorResult.latency,
      cached: false,
      debug: orchestratorResult.debug,
    };

    // Cache for 7 days in Redis
    try {
      await redis.set(cacheKey, responsePayload, { ex: 7 * 24 * 60 * 60 });
    } catch {
      /* non-fatal */
    }

    return NextResponse.json(responsePayload);
  } catch (error) {
    console.error("V2 Watch order generation failed:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Unable to generate watch order right now. Please try again.",
        latency: Date.now() - startTime,
      },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  return NextResponse.json({
    success: true,
    message: "MyAniWatchOrder V2 Intelligent Watch Order API",
    version: "2.0-grounding-first",
    features: [
      "Relation graph grounding from AniList + Jikan",
      "Shape classification (mega_franchise, long_runner, canon_movie_sandwich, route_branching, remake_divergence)",
      "5 specialized prompts",
      "Hallucination validation - only allowed IDs",
      "Nested Paths > Groups > Entries structure",
    ],
    usage: "POST with { animeName, preferences, scope: 'franchise'|'season', id? }",
  });
}
