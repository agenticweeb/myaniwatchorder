import { test } from "node:test";
import assert from "node:assert/strict";
import {
  decideCacheGate,
  DEGRADED_TTL_SECONDS,
  VERIFIED_TTL_SECONDS,
} from "../src/lib/cache-gate.ts";
import {
  classifyRelationEdge,
  isAnimeFormat,
  parseEntryFormat,
  pickValidatedRoot,
  rootTitleMatches,
} from "../src/lib/relation-edges.ts";
import {
  CURATED_FRANCHISES,
  findCuratedFranchise,
} from "../src/lib/knowledge/curated-franchises.ts";

// --- Degraded-result cache gate ---

test("cache gate: verified result gets 7d TTL and snapshot", () => {
  const gate = decideCacheGate({
    provider: "google",
    warnings: [],
    enrichmentRate: 0.9,
  });
  assert.equal(gate.degraded, false);
  assert.equal(gate.ttlSeconds, VERIFIED_TTL_SECONDS);
  assert.equal(gate.writeSnapshot, true);
});

test("cache gate: AI-failed deterministic fallback never snapshots", () => {
  const gate = decideCacheGate({
    provider: "deterministic-fallback",
    warnings: ["AI generation failed. Falling back to deterministic graph order."],
    enrichmentRate: 1,
  });
  assert.equal(gate.degraded, true);
  assert.equal(gate.ttlSeconds, DEGRADED_TTL_SECONDS);
  assert.ok(gate.ttlSeconds <= 3600);
  assert.equal(gate.writeSnapshot, false);
});

test("cache gate: truncated/partial graph warnings are degraded", () => {
  for (const warning of [
    "Graph capped at 70 nodes (node budget) — partial graph, distant crossover relations skipped",
    "Depth limit 8 reached for 3 entries — partial graph, deeper sequels may be missing",
    "AniList rate-limited graph expansion. Stopped at the verified relation frontier; partial graph — no unverified titles were added.",
    "Used deterministic graph order because AI output was empty or invalid.",
  ]) {
    const gate = decideCacheGate({ provider: "google", warnings: [warning], enrichmentRate: 1 });
    assert.equal(gate.degraded, true, warning);
    assert.equal(gate.writeSnapshot, false, warning);
  }
});

test("cache gate: low enrichment is degraded, curated provider is not", () => {
  assert.equal(
    decideCacheGate({ provider: "google", warnings: [], enrichmentRate: 0.2 }).degraded,
    true,
  );
  const curated = decideCacheGate({
    provider: "curated-ground-truth",
    warnings: ["Used curated ground truth for Fate Series"],
    enrichmentRate: 0.9,
  });
  assert.equal(curated.degraded, false);
  assert.equal(curated.writeSnapshot, true);
});

// --- Relation-graph edge handling ---

test("edges: SUMMARY/COMPILATION/CONTAINS included and flagged recap", () => {
  for (const type of ["SUMMARY", "COMPILATION", "CONTAINS"]) {
    assert.deepEqual(classifyRelationEdge(type), { action: "include", recap: true });
  }
  assert.deepEqual(classifyRelationEdge("SEQUEL"), { action: "include", recap: false });
  assert.deepEqual(classifyRelationEdge("SIDE_STORY"), { action: "include", recap: false });
});

test("edges: crossover/unknown excluded with warning, never silently", () => {
  for (const type of ["CHARACTER", "OTHER", "SOURCE", "unknown", undefined]) {
    assert.equal(classifyRelationEdge(type).action, "exclude-warn", String(type));
  }
});

test("edges: MUSIC is included as SPECIAL, manga formats excluded", () => {
  assert.equal(isAnimeFormat("MUSIC"), true);
  assert.equal(parseEntryFormat("MUSIC"), "SPECIAL");
  assert.equal(isAnimeFormat("MANGA"), false);
  assert.equal(isAnimeFormat("NOVEL"), false);
  assert.equal(parseEntryFormat("TV_SHORT"), "TV");
});

// --- Root title validation ---

test("root validation: franchise descriptor names validate", () => {
  assert.equal(
    rootTitleMatches("Gundam Universal Century", { english: "Mobile Suit Gundam" }),
    true,
  );
  assert.equal(
    rootTitleMatches("Monogatari Series", { romaji: "Bakemonogatari" }),
    true,
  );
  assert.equal(
    rootTitleMatches("Attack on Titan", { english: "Attack on Titan", romaji: "Shingeki no Kyojin" }),
    true,
  );
  assert.equal(rootTitleMatches("Steins;Gate", { romaji: "Steins;Gate" }), true);
});

test("root validation: wrong franchise rejected", () => {
  assert.equal(
    rootTitleMatches("Attack on Titan", { english: "Mobile Suit Gundam" }),
    false,
  );
  assert.equal(rootTitleMatches("Evangelion", { english: "Cowboy Bebop" }), false);
  assert.equal(
    pickValidatedRoot("Naruto", [
      { title: { english: "Boruto: Naruto Next Generations" } },
      { title: { english: "Naruto" } },
    ])?.title.english,
    "Boruto: Naruto Next Generations", // containment: first validating result wins
  );
  assert.equal(
    pickValidatedRoot("Naruto", [{ title: { english: "One Piece" } }]),
    null,
  );
});

// --- Curated fallback resolution (Batch 2 additions) ---

const NEW_CURATED = [
  ["Monogatari Series", "Monogatari"],
  ["Steins;Gate", "Steins;Gate"],
  ["Gundam Universal Century", "Gundam"],
  ["Neon Genesis Evangelion", "Evangelion"],
  ["Attack on Titan", "Attack on Titan"],
];

test("curated: 5 new franchises resolve by SEO name with valid entries", () => {
  assert.ok(CURATED_FRANCHISES.length >= 11, "6 existing + 5 new");
  for (const [seoName, label] of NEW_CURATED) {
    const curated = findCuratedFranchise(seoName);
    assert.ok(curated, `${seoName} resolves`);
    assert.match(curated.franchise, new RegExp(label.replace(";", "\\;"), "i"));
    const entries = curated.paths[0].groups.flatMap((g) => g.entries);
    assert.ok(entries.length >= 5, `${seoName} has ${entries.length} entries`);
    for (const entry of entries) {
      assert.ok(
        ["essential", "recommended", "optional", "skip"].includes(entry.tier),
        `${seoName}: ${entry.title} tier ${entry.tier}`,
      );
      assert.ok(entry.episodes >= 1, `${entry.title} episodes`);
      assert.ok(entry.whyWatch.length > 10, `${entry.title} note`);
    }
    assert.ok(curated.summary.length > 40, `${seoName} direct-answer summary`);
  }
});

test("curated: AoT OVA carries no unverified AniList ID", () => {
  const aot = findCuratedFranchise("Attack on Titan");
  const entries = aot.paths.flatMap((p) => p.groups.flatMap((g) => g.entries));
  const ova = entries.find((e) => /ova/i.test(e.title) && e.malId === 18397);
  assert.ok(ova, "AoT OVA entry present with MAL 18397");
  assert.equal(ova.anilistId, undefined, "unverified AniList ID omitted");
});

test("curated: matcher does not cross-match new franchises", () => {
  assert.match(findCuratedFranchise("Monogatari Series").franchise, /Monogatari/);
  assert.doesNotMatch(findCuratedFranchise("Steins;Gate").franchise, /Monogatari/);
  assert.equal(findCuratedFranchise("Cowboy Bebop"), null);
});
