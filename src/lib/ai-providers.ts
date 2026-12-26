/**
 * AI Provider Configuration & Auto-Failover Engine (Vercel AI SDK)
 * 
 * MIGRATED: Replaced custom fetch logic with `generateText` from `ai` package.
 * This provides native provider fallback, standardized routing, and automatic retries.
 */

import { generateText } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { AIProvider } from "@/types";
import { aiCircuitBreaker, AI_CHAIN_BUDGET_MS } from "@/lib/ai-circuit";

// ── Provider Definitions (Kept for backwards compat) ───────────────────────────────────
export const AI_PROVIDERS: AIProvider[] = [
  { name: "cerebras", endpoint: "https://api.cerebras.ai/v1/chat/completions", model: "gpt-oss-120b", apiKeyEnv: "CEREBRAS_API_KEY", priority: 1, headers: {} },
  { name: "groq-direct", endpoint: "https://api.groq.com/openai/v1/chat/completions", model: "openai/gpt-oss-120b", apiKeyEnv: "GROQ_API_KEY", priority: 2, headers: {} },
  { name: "google-gemini", endpoint: "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", model: "gemini-3.5-flash-lite", apiKeyEnv: "GOOGLE_AI_API_KEY", priority: 3, headers: {} },
  { name: "mistral", endpoint: "https://api.mistral.ai/v1/chat/completions", model: "mistral-small-latest", apiKeyEnv: "MISTRAL_API_KEY", priority: 4, headers: {} },
  { name: "cloudflare-workers-ai", endpoint: "https://api.cloudflare.com/client/v4/accounts/{account}/ai/v1/chat/completions", model: "@cf/meta/llama-3.3-70b-instruct-fp8-fast", apiKeyEnv: "CLOUDFLARE_AI_TOKEN", priority: 5, headers: {} },
  { name: "openrouter-groq", endpoint: "https://openrouter.ai/api/v1/chat/completions", model: "meta-llama/llama-3.3-70b-instruct", apiKeyEnv: "OPENROUTER_API_KEY", priority: 6, headers: {} }
];

/** Chain order, exported for tests. Free-tier quotas stack; circuit breaker
 *  disables permanent failures (401/403/404 model), 429s fall through. */
export const AI_CHAIN_ORDER = ["cerebras", "groq", "google", "mistral", "cloudflare", "openrouter"] as const;

// ── Verified Entry Shape ──
export interface VerifiedEntry {
  anilistId: number;
  malId?: number;
  title: string;
  type?: string;          
  episodes?: number | null;
  duration?: number | null;      
  popularity?: number;
  format?: string | null;        
  description?: string | null;    
  trailer?: {                     
    id: string;
    site: string;
  } | null;
  imageUrl?: string | null;
  coverImage?: {
    large: string;
    medium: string;
  } | null;
  averageScore?: number | null;
  score?: number | null;
  genres?: string[];
  status?: string | null;
  titleJapanese?: string | null;
  relationType?: string | null;
}

// ── Prompt Builder (Legacy, used by /api/watch-order/route.ts if it exists) ──
export function buildWatchOrderPrompt(
  animeName: string,
  preferences: any,
  verifiedEntries: VerifiedEntry[],
  scope?: string
): string {
  const verifiedBlock =
    verifiedEntries.length > 0
      ? verifiedEntries
          .map((e) => {
            const id = e.anilistId ?? e.malId ?? "?";
            const type = e.type || e.format || "Unknown";
            const eps = e.episodes ?? "Unknown";
            const dur = e.duration ? `${e.duration}m` : "?";
            return `- ID: ${id} | "${e.title}" | ${type} | ${eps} eps | ${dur}`;
          })
          .join("\n")
      : "(No verified entries available.)";

  const prefHints: string[] = [];
  if (preferences?.skipPreference) prefHints.push(`Skip preference: ${preferences.skipPreference}`);
  if (preferences?.includeMovies === false) prefHints.push("Exclude movies");
  if (preferences?.includeOVAs === false) prefHints.push("Exclude OVAs");
  if (preferences?.includeSpecials === false) prefHints.push("Exclude specials");
  if (preferences?.mood && preferences.mood.length > 0 && !preferences.mood.includes("all")) prefHints.push(`Mood tags: ${preferences.mood.join(", ")}`);
  const prefBlock = prefHints.length > 0 ? prefHints.join("\n") : "(none)";

  const isFranchiseScope = scope === "franchise";

  return `You are MyAniWatchOrder, an expert anime watch order curator with deep knowledge of narrative structures, story arcs, and filler lists.

TASK: Generate a curated watch order guide for "${animeName}".

The request scope is: [${(scope || "season").toUpperCase()}]

[OUTPUT FORMAT SELECTION]
 ${
  isFranchiseScope 
    ? `- CHOSEN CLASSIFICATION: TYPE A: FRANCHISE GUIDE (e.g. Fate Series, Monogatari, Gundam)
       * Output one entry per distinct show, season, or movie.
       * Keep descriptions to 1-3 highly descriptive sentences explaining what each entry is, where it fits, and why it is essential/recap/optional/filler.`
    : `- CHOSEN CLASSIFICATION: TYPE B: SINGLE SHOW GUIDE (e.g. Bleach, One Piece, Naruto, Fate/Zero)
       * Output an ARC-BASED skip guide for this specific show.
       * Each arc is ONE entry representing a folder block of episodes with an episode range like "21-63".
       * Mark filler arcs as tier "skip" with isFiller: true.
       * Mark canon arcs as tier "essential" or "recommended".
       * ALWAYS combine them into named arcs.`
}

[STRICT ARCHITECTURAL SAFETY RULES]
1. YOU CANNOT INVENT ANY ENTRIES. Every single item in your "entries" array MUST have an "id" matching an ID from the "Verified Database Entries" list below. If an ID is not in that list, you are strictly FORBIDDEN from including it.
2. DO NOT GUESS EPISODE COUNTS OR DURATIONS. The application backend will automatically overwrite these values with 100% verified database facts. Focus entirely on recommended viewing order.

Below is the VERIFIED LIST of anime entries fetched from the AniList database. These are real entries with real IDs. You MUST base your output on these entries. Do NOT invent titles or IDs.

 ${verifiedBlock}

User preferences:
 ${prefBlock}

OUTPUT FORMAT — Return ONLY valid JSON:
{
  "franchise": "string (the franchise name or main show name)",
  "description": "string (overview of how to watch, e.g. 'Linear shonen with ~50% filler. Skip marked arcs.')",
  "confidence": 0-100,
  "entries": [
    {
      "id": number (The EXACT database ID matching the verified input entries),
      "title": "string (The Arc name with episode range like 'Soul Society Arc (Eps 21-63)' or the Season Title)",
      "type": "TV" | "MOVIE" | "OVA" | "SPECIAL",
      "tier": "essential" | "recommended" | "optional" | "skip",
      "episodeRange": "X-Y" or null (The episode range of this specific arc if Type B, otherwise null),
      "position": 1,
      "prerequisites": [],
      "isFiller": boolean,
      "fillerClassification": "none|recap|side-story|character-intro|world-building|fanservice|transition|mixed",
      "fillerReason": "string (max 10 words)",
      "whyWatch": "string (highly descriptive context, why it matters, or character developments)",
      "skipWarning": "string or null (what you miss if skipped)",
      "watchIf": ["string"],
      "contentTags": ["Action","Adventure","Comedy","Drama","Fantasy","Sci-Fi","Shounen","Seinen","Supernatural"]
    }
  ],
  "paths": [
    {
      "name": "string",
      "description": "string",
      "entries": ["title1", "title2"],
      "totalTime": "string",
      "bestFor": ["string"]
    }
  ],
  "warnings": ["string or empty"]
}

Output the JSON now.`;
}
// ── Vercel AI SDK Auto-Failover Call ─────────────────────────────────────
export async function callAIWithFallback(
  prompt: string,
  maxRetries: number = 1
): Promise<{ content: string; provider: string; latency: number }> {
  const startTime = Date.now();

  // 1. Configure Providers explicitly
  const groq = createOpenAI({
    baseURL: "https://api.groq.com/openai/v1",
    apiKey: process.env.GROQ_API_KEY,
    name: "groq",
  });

  const google = createGoogleGenerativeAI({
    apiKey: process.env.GOOGLE_AI_API_KEY || process.env.GEMINI_API_KEY,
  });

  const cerebras = createOpenAI({
    baseURL: "https://api.cerebras.ai/v1",
    apiKey: process.env.CEREBRAS_API_KEY,
    name: "cerebras",
  });

  const mistral = createOpenAI({
    baseURL: "https://api.mistral.ai/v1",
    apiKey: process.env.MISTRAL_API_KEY,
    name: "mistral",
  });

  const cloudflare = createOpenAI({
    baseURL: `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/v1`,
    apiKey: process.env.CLOUDFLARE_AI_TOKEN,
    name: "cloudflare",
  });

  const openrouter = createOpenAI({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey: process.env.OPENROUTER_API_KEY,
    name: "openrouter",
    headers: {
      "HTTP-Referer": "https://aniwatchorder.cc",
      "X-Title": "MyAniWatchOrder",
    },
  });


  // 2. Provider Chain: Cerebras -> Groq -> Gemini -> Mistral -> Cloudflare -> OpenRouter.
  // All free tiers, quotas stack. GitHub Models removed 2026-12-18: discontinued.
  const providers = [
    { name: "cerebras", model: cerebras("gpt-oss-120b"), apiKey: process.env.CEREBRAS_API_KEY },
    { name: "groq", model: groq("openai/gpt-oss-120b"), apiKey: process.env.GROQ_API_KEY },
    { name: "google", model: google("gemini-3.5-flash-lite"), apiKey: process.env.GOOGLE_AI_API_KEY || process.env.GEMINI_API_KEY },
    { name: "mistral", model: mistral("mistral-small-latest"), apiKey: process.env.MISTRAL_API_KEY },
    { name: "cloudflare", model: cloudflare("@cf/meta/llama-3.3-70b-instruct-fp8-fast"),
      apiKey: process.env.CLOUDFLARE_AI_TOKEN && process.env.CLOUDFLARE_ACCOUNT_ID ? process.env.CLOUDFLARE_AI_TOKEN : undefined },
    // stealth/ox-alpha was retired by OpenRouter; use the same Llama 3.3 70B as the direct chain above.
    { name: "openrouter", model: openrouter("meta-llama/llama-3.3-70b-instruct"), apiKey: process.env.OPENROUTER_API_KEY }
  ];

  console.log(`[AI] Prompt length: ${prompt.length} chars, ~${Math.ceil(prompt.length / 4)} tokens`);

  for (const p of providers) {
    if (!p.apiKey) {
      console.log(`⚠️ ${p.name}: Key missing, skipping...`);
      continue;
    }
    if (aiCircuitBreaker.isDisabled(p.name)) {
      console.log(`⚠️ ${p.name}: disabled by circuit breaker (permanent config/auth/model error earlier this process), skipping...`);
      continue;
    }
    const remainingMs = AI_CHAIN_BUDGET_MS - (Date.now() - startTime);
    if (remainingMs <= 0) {
      console.warn(`⚠️ AI chain budget (${AI_CHAIN_BUDGET_MS}ms) exhausted before ${p.name}; falling back.`);
      break;
    }

    try {
      const { text, finishReason } = await generateText({
        model: p.model,
        prompt: prompt,
        maxOutputTokens: 4000,
        temperature: 0.1,
        // Lowered to 10s to prevent 30s hangs if a provider is unresponsive
        abortSignal: AbortSignal.timeout(Math.min(10000, remainingMs)) 
      });

      if (text && text.trim().length > 0 && finishReason !== "length") {
        const latency = Date.now() - startTime;
        console.log(`✅ AI SDK (${p.name}) responded in ${latency}ms`);
        return { content: text, provider: p.name, latency };
      } else {
        console.warn(`⚠️ ${p.name} returned empty or truncated text. Falling back...`);
      }
    } catch (error: any) {
      const message = error.message || String(error);
      console.error(`❌ ${p.name} failed:`, message);
      if (aiCircuitBreaker.recordFailure(p.name, message)) {
        console.warn(`⚠️ ${p.name}: permanent provider error — disabled for this process. Check env key/model/endpoint.`);
      }
    }
  }

  const latency = Date.now() - startTime;
  console.error(`❌ All AI SDK providers exhausted in ${latency}ms`);
  throw new Error("All AI providers exhausted. Please check your API keys in .env.local");
}
