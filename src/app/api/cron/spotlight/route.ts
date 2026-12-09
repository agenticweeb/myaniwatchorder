import { NextResponse } from "next/server";
import { redis } from "@/lib/redis";
import { queryAniList } from "@/lib/anilist-client";
import { callAIWithFallback } from "@/lib/ai-providers";
import { SEO_FRANCHISES } from "@/lib/seo/franchises";

export const runtime = "nodejs";

const RECENT_KEY = "spotlight:recent";
const LANE_KEY = "spotlight:last_lane";
const LOOKBACK = 60;

type DiscoveryLane = "trending" | "airing" | "hidden_gem" | "curated";

const LANES: DiscoveryLane[] = ["trending", "airing", "hidden_gem", "curated"];

const LANE_LABEL: Record<DiscoveryLane, string> = {
  trending: "🔥 Trending Right Now",
  airing: "📺 Currently Airing Standout",
  hidden_gem: "💎 High-Rated Gem",
  curated: "🧭 Watch-Order Essential",
};

const VOICE_ANGLES = [
  "Text a friend who's burned out on generic seasonal shows and needs a real hook.",
  "Give a blunt, zero-fluff pitch focusing on the tone, animation, or premise that separates it from everything else.",
  "Frame it around why people sleep on it or hesitate to start, and why episode 1 immediately pays off.",
  "Describe the exact mood/vibe of watching it at 1am without sounding like a synopsis.",
  "Highlight the creative team/studio craft or character dynamic that makes it stick in your head.",
];

const MEDIA_FIELDS = `
  id
  title { english romaji }
  coverImage { large }
  bannerImage
  averageScore
  episodes
  duration
  format
  status
  season
  seasonYear
  genres
  description(asHtml: false)
  nextAiringEpisode { airingAt episode timeUntilAiring }
  studios(isMain: true) { nodes { name } }
`;

const DYNAMIC_PAGE_QUERY = `
  query($page: Int, $sort: [MediaSort], $status: MediaStatus, $minScore: Int, $maxPop: Int) {
    Page(page: $page, perPage: 20) {
      media(
        type: ANIME
        sort: $sort
        status: $status
        averageScore_greater: $minScore
        popularity_lesser: $maxPop
        isAdult: false
        format_in: [TV, MOVIE, ONA]
      ) {
        ${MEDIA_FIELDS}
      }
    }
  }
`;

const MEDIA_DETAILS_QUERY = `
  query($id: Int) {
    Media(id: $id, type: ANIME) {
      ${MEDIA_FIELDS}
    }
  }
`;

function cleanDescription(raw?: string | null): string {
  if (!raw) return "";
  return raw
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 280);
}

async function pickNextLane(): Promise<DiscoveryLane> {
  const last = await redis.get<string>(LANE_KEY).catch(() => null);
  const idx = last ? LANES.indexOf(last as DiscoveryLane) : -1;
  const next = LANES[(idx + 1) % LANES.length];
  await redis.set(LANE_KEY, next).catch(() => {});
  return next;
}

async function fetchCandidatesForLane(lane: DiscoveryLane): Promise<any[]> {
  if (lane === "trending") {
    const page = Math.floor(Math.random() * 3) + 1;
    const data = await queryAniList(DYNAMIC_PAGE_QUERY, {
      page,
      sort: ["TRENDING_DESC"],
      minScore: 70,
    });
    return data?.Page?.media || [];
  }

  if (lane === "airing") {
    const page = Math.floor(Math.random() * 2) + 1;
    const data = await queryAniList(DYNAMIC_PAGE_QUERY, {
      page,
      sort: ["POPULARITY_DESC"],
      status: "RELEASING",
      minScore: 72,
    });
    return data?.Page?.media || [];
  }

  if (lane === "hidden_gem") {
    const page = Math.floor(Math.random() * 14) + 2; // pages 2..15 so it digs past top-20 staples
    const data = await queryAniList(DYNAMIC_PAGE_QUERY, {
      page,
      sort: ["SCORE_DESC"],
      minScore: 80,
      maxPop: 180000,
    });
    return data?.Page?.media || [];
  }

  // Curated lane: pick from all 37 SEO_FRANCHISES with verified AniList IDs
  const withIds = SEO_FRANCHISES.filter((f) => typeof f.anilistId === "number" && f.anilistId > 0);
  const shuffled = [...withIds].sort(() => Math.random() - 0.5).slice(0, 6);
  const results = await Promise.all(
    shuffled.map(async (f) => {
      try {
        const d = await queryAniList(MEDIA_DETAILS_QUERY, { id: f.anilistId });
        return d?.Media ? { ...d.Media, _seoSlug: f.slug, _franchiseName: f.name } : null;
      } catch {
        return null;
      }
    })
  );
  return results.filter(Boolean);
}

async function pickDynamicSpotlight(): Promise<{ media: any; lane: DiscoveryLane }> {
  const recent = await redis.lrange(RECENT_KEY, 0, LOOKBACK - 1).catch(() => [] as string[]);
  const recentSet = new Set(recent.map(String));

  const primaryLane = await pickNextLane();
  const tryOrder: DiscoveryLane[] = [
    primaryLane,
    ...LANES.filter((l) => l !== primaryLane),
  ];

  for (const lane of tryOrder) {
    try {
      const candidates = await fetchCandidatesForLane(lane);
      const fresh = candidates.filter((m) => m?.id && !recentSet.has(String(m.id)));
      const pool = fresh.length > 0 ? fresh : candidates;
      if (pool.length > 0) {
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        await redis.lpush(RECENT_KEY, String(chosen.id)).catch(() => {});
        await redis.ltrim(RECENT_KEY, 0, LOOKBACK - 1).catch(() => {});
        return { media: chosen, lane };
      }
    } catch {
      // try next lane
    }
  }

  throw new Error("All dynamic AniList spotlight lanes returned empty.");
}

async function writeFanBlurb(media: any, lane: DiscoveryLane): Promise<string> {
  const title = media?.title?.english || media?.title?.romaji || "This series";
  const genres = (media?.genres || []).slice(0, 3).join(", ");
  const synopsis = cleanDescription(media?.description);
  const studio = media?.studios?.nodes?.[0]?.name || "";
  const voice = VOICE_ANGLES[Math.floor(Math.random() * VOICE_ANGLES.length)];

  const fallback = synopsis
    ? `${synopsis.slice(0, 210)}${synopsis.length > 210 ? "..." : ""}`
    : `${title} (${genres || "Anime"}) — worth adding to your queue if you want something distinct.`;

  const prompt = `You are an anime fan posting a daily recommendation in a Discord server.
Angle: ${voice}
Lane context: ${LANE_LABEL[lane]}.

Rules:
- Zero spoilers past episode 1.
- Never use corporate/clickbait phrases ("check it out", "don't miss out", "click below", "drop everything").
- Do NOT state specific episode numbers, filler counts, or arc boundaries.
- Do NOT repeat the title verbatim at the start — jump straight into the hook.
- 2–3 sentences maximum, casual lowercase/natural Discord tone.

Anime: ${title}
Genres: ${genres || "Unknown"}
Studio: ${studio || "Unknown"}
Year: ${media?.seasonYear || "Unknown"}
Premise: ${synopsis || "N/A"}`;

  try {
    const res = await callAIWithFallback(prompt, 1);
    return res.content?.trim()?.slice(0, 500) || fallback;
  } catch {
    return fallback;
  }
}

function formatAiringStatus(media: any): string {
  const status = (media?.status || "").toUpperCase();
  if (status === "RELEASING") {
    const next = media?.nextAiringEpisode;
    if (next?.timeUntilAiring) {
      const hours = Math.floor(next.timeUntilAiring / 3600);
      const days = Math.floor(hours / 24);
      const timeStr = days > 0 ? `${days} day${days > 1 ? "s" : ""}` : `${hours}h`;
      return `🔴 AIRING — Ep ${next.episode} in ${timeStr}`;
    }
    return "🔴 AIRING NOW";
  }
  if (status === "FINISHED") return "✅ COMPLETE — binge-ready";
  if (status === "NOT_YET_RELEASED") return "⏳ UPCOMING";
  return "📺 " + (media?.status || "Unknown");
}

function formatScore(media: any): string {
  const score = media?.averageScore;
  if (score) return `${(score / 10).toFixed(1)}/10`;
  return "Unrated";
}

async function postToDiscord(payload: unknown): Promise<boolean> {
  const webhook = process.env.DISCORD_POST_WEBHOOK!;
  const res = await fetch(webhook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.ok;
}

export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  const expected = `Bearer ${process.env.CRON_SECRET}`;
  if (auth !== expected) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { media, lane } = await pickDynamicSpotlight();
    const title = media._franchiseName || media?.title?.english || media?.title?.romaji || "Anime Spotlight";
    const blurb = await writeFanBlurb(media, lane);

    const seoMatch =
      media._seoSlug
        ? { slug: media._seoSlug }
        : SEO_FRANCHISES.find((f) => f.anilistId === media.id);

    const targetUrl = seoMatch
      ? `https://aniwatchorder.cc/watch-order/${seoMatch.slug}`
      : `https://aniwatchorder.cc/?id=${media.id}`;

    const cover = media?.coverImage?.large || "";
    const banner = media?.bannerImage || "";
    const genres = (media?.genres || []).slice(0, 4);
    const episodes = media?.episodes || "?";
    const format = media?.format || "TV";
    const studio = media?.studios?.nodes?.[0]?.name || "";
    const season = media?.season ? `${media.season} ${media.seasonYear || ""}` : "";
    const duration = media?.duration || 24;
    const score = formatScore(media);
    const airingStatus = formatAiringStatus(media);

    const embed: any = {
      title: `${LANE_LABEL[lane]}: ${title}`,
      description: blurb,
      color: 0x6366f1,
      url: targetUrl,
      ...(banner ? { image: { url: banner } } : cover ? { thumbnail: { url: cover } } : {}),
      fields: [
        {
          name: "📊 Quick Stats",
          value: [
            `⭐ ${score}`,
            `📺 ${format} · ${episodes} eps · ~${duration}min/ep`,
            airingStatus,
          ].join("\n"),
          inline: true,
        },
        {
          name: "🏷️ Details",
          value: [
            genres.length > 0 ? genres.join(" · ") : "",
            studio ? `Studio: ${studio}` : "",
            season ? season : "",
          ].filter(Boolean).join("\n") || "—",
          inline: true,
        },
        {
          name: "🔗 Get the Full Watch Order",
          value: `👉 [Open ${title} Watch Order](${targetUrl}) — spoiler-safe timeline, filler skips & pace calculator`,
        },
      ],
      footer: { text: `Dynamic Spotlight (${lane}) • MyAniWatchOrder • aniwatchorder.cc` },
      timestamp: new Date().toISOString(),
    };

    const ok = await postToDiscord({ embeds: [embed] });

    if (!ok) {
      return NextResponse.json({ error: "Discord webhook failed" }, { status: 502 });
    }

    return NextResponse.json({ success: true, spotlight: title, lane, anilistId: media.id });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Spotlight failed" }, { status: 500 });
  }
}
