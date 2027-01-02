#!/usr/bin/env node
/**
 * Automated Filler & Arc Map Verification Pipeline
 *
 * Modes:
 *   1. Offline structural check (default, fast, safe for CI/prebuild):
 *      node scripts/verify-filler-maps.mjs
 *      Verifies every src/data/arc-maps/*.ts file tiles cleanly (1..N), has no
 *      episode gaps or overlaps, and has sequential order values.
 *
 *   2. Online ground-truth audit (--sync-check):
 *      node scripts/verify-filler-maps.mjs --sync-check
 *      Fetches per-episode classifications from AnimeFillerList.com and diffs
 *      every mapped arc against real Filler vs Manga/Mixed/Anime Canon episodes.
 */

import fs from "node:fs";
import path from "node:path";

const ARC_MAPS_DIR = path.resolve(process.cwd(), "src/data/arc-maps");

const AFL_SLUG_BY_FILE = {
  "bleach.ts": "bleach",
  "naruto.ts": "naruto",
  "naruto-shippuden.ts": "naruto-shippuden",
  "one-piece.ts": "one-piece",
  "dragon-ball.ts": "dragon-ball",
  "dragon-ball-z.ts": "dragon-ball-z",
  "dragon-ball-gt.ts": "dragon-ball-gt",
  "dragon-ball-super.ts": "dragon-ball-super",
  "fairy-tail.ts": "fairy-tail",
  "detective-conan.ts": "detective-conan",
  "gintama.ts": "gintama",
};

function parseArcMapFile(filePath) {
  const src = fs.readFileSync(filePath, "utf8");
  const nameMatch = src.match(/franchiseName:\s*"([^"]+)"/);
  const franchiseName = nameMatch ? nameMatch[1] : path.basename(filePath, ".ts");

  const arcs = [];
  // Match each arc object block inside arcs: [ ... ]
  const arcBlocks = src.split(/\n\s*\{\s*\n\s*id:/).slice(1);
  for (const rawBlock of arcBlocks) {
    const block = "id:" + rawBlock;
    const id = block.match(/id:\s*"([^"]+)"/)?.[1] || "unknown";
    const name = block.match(/name:\s*"([^"]+)"/)?.[1] || id;
    const order = Number(block.match(/order:\s*(\d+)/)?.[1] || 0);
    const importance = block.match(/importance:\s*"([^"]+)"/)?.[1] || "core";

    const ranges = [];
    const rangeRegex = /startEpisode:\s*(\d+)\s*,\s*endEpisode:\s*(\d+|Infinity)/g;
    let m;
    while ((m = rangeRegex.exec(block)) !== null) {
      const start = Number(m[1]);
      const end = m[2] === "Infinity" ? Infinity : Number(m[2]);
      ranges.push({ start, end, openEnded: m[2] === "Infinity" });
    }
    arcs.push({ id, name, order, importance, ranges });
  }
  // Scattered-episode filler ranges (Detective Conan) live outside arcs.
  const fillerRanges = [];
  const fillerBlock = src.match(/fillerRanges:\s*\[([\s\S]*?)\n\s*\],/);
  if (fillerBlock) {
    const rangeRegex = /startEpisode:\s*(\d+)\s*,\s*endEpisode:\s*(\d+|Infinity)/g;
    let m;
    while ((m = rangeRegex.exec(fillerBlock[1])) !== null) {
      fillerRanges.push({
        start: Number(m[1]),
        end: m[2] === "Infinity" ? Infinity : Number(m[2]),
      });
    }
  }
  const verifiedThrough = Number(
    src.match(/fillerVerifiedThrough:\s*(\d+)/)?.[1] || 0
  );
  const airedThrough = Number(src.match(/airedThrough:\s*(\d+)/)?.[1] || 0);

  return { franchiseName, arcs, fillerRanges, verifiedThrough, airedThrough };
}

function checkStructure(file, parsed) {
  const errors = [];
  const episodeOwners = new Map();
  let maxEp = 0;

  const sorted = [...parsed.arcs].sort((a, b) => a.order - b.order);
  sorted.forEach((arc, idx) => {
    if (arc.order !== idx + 1) {
      errors.push(`Non-sequential order on "${arc.id}": expected ${idx + 1}, got ${arc.order}`);
    }
    if (arc.ranges.length === 0) {
      errors.push(`Arc "${arc.id}" has 0 episode ranges`);
    }
    for (const r of arc.ranges) {
      const effectiveEnd = r.openEnded ? r.start : r.end;
      if (r.start > effectiveEnd) {
        errors.push(`Invalid range ${r.start}-${r.end} in "${arc.id}"`);
        continue;
      }
      if (effectiveEnd > maxEp) maxEp = effectiveEnd;
      for (let ep = r.start; ep <= effectiveEnd; ep++) {
        if (episodeOwners.has(ep)) {
          errors.push(`Overlap on Ep ${ep}: "${episodeOwners.get(ep)}" and "${arc.id}"`);
        } else {
          episodeOwners.set(ep, arc.id);
        }
      }
    }
  });

  const gaps = [];
  for (let ep = 1; ep <= maxEp; ep++) {
    if (!episodeOwners.has(ep)) gaps.push(ep);
  }
  if (gaps.length > 0) {
    errors.push(`Episode gaps detected (${gaps.length} eps): ${compressRanges(gaps).join(", ")}`);
  }

  return { errors, maxEp, episodeOwners };
}

function compressRanges(nums) {
  if (!nums.length) return [];
  const sorted = [...new Set(nums)].sort((a, b) => a - b);
  const out = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === prev + 1) {
      prev = sorted[i];
    } else {
      out.push(start === prev ? `${start}` : `${start}-${prev}`);
      start = prev = sorted[i];
    }
  }
  out.push(start === prev ? `${start}` : `${start}-${prev}`);
  return out;
}

async function fetchAnimeFillerList(slug) {
  const url = `https://www.animefillerlist.com/shows/${slug}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "MyAniWatchOrder-Verifier/1.0 (+https://aniwatchorder.cc)" },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const html = await res.text();

  const rowRegex =
    /<tr[^>]*>\s*<td class="Number">(\d+)<\/td>[\s\S]*?<td class="Type"><span[^>]*>([^<]+)<\/span><\/td>/g;
  const episodes = new Map();
  let m;
  while ((m = rowRegex.exec(html)) !== null) {
    const ep = Number(m[1]);
    const type = m[2].trim(); // "Manga Canon" | "Mixed Canon/Filler" | "Filler" | "Anime Canon"
    episodes.set(ep, type);
  }
  return { url, episodes };
}

async function main() {
  const syncCheck = process.argv.includes("--sync-check");
  const files = fs
    .readdirSync(ARC_MAPS_DIR)
    .filter((f) => f.endsWith(".ts") && f !== "index.ts")
    .sort();

  let hasFailure = false;

  console.log(`\n=== Arc & Filler Map Verification (${files.length} files) ===\n`);

  for (const file of files) {
    const parsed = parseArcMapFile(path.join(ARC_MAPS_DIR, file));
    const { errors, maxEp } = checkStructure(file, parsed);
    const skippableArcs = parsed.arcs.filter((a) => a.importance === "skippable");

    if (errors.length > 0) {
      hasFailure = true;
      console.error(`❌ [STRUCTURE] ${file} (${parsed.franchiseName}):`);
      for (const e of errors) console.error(`   - ${e}`);
    } else {
      console.log(`✅ [STRUCTURE] ${file}: ${parsed.arcs.length} arcs, Eps 1-${maxEp}, ${skippableArcs.length} skippable arcs${parsed.fillerRanges?.length ? `, ${parsed.fillerRanges.length} filler ranges` : ""}`);
    }

    // Staleness guard: aired episodes past the verified range must warn,
    // never pass silently (root cause of One Piece sitting at 1,155
    // while 1,180 had aired: the sync check skipped the tail).
    if (parsed.airedThrough > parsed.verifiedThrough) {
      console.warn(`   ⚠️  [STALE] ${file}: aired through ${parsed.airedThrough}, filler-verified through ${parsed.verifiedThrough} — ${parsed.airedThrough - parsed.verifiedThrough} eps unclassified. Run --sync-check and update the map.`);
    }

    if (syncCheck && AFL_SLUG_BY_FILE[file]) {
      const aflSlug = AFL_SLUG_BY_FILE[file];
      try {
        const { url, episodes } = await fetchAnimeFillerList(aflSlug);
        if (episodes.size === 0) {
          console.warn(`⚠️  [SYNC] ${file}: 0 rows parsed from ${url}`);
          continue;
        }

        // Episodes we flag as filler: skippable arcs + fillerRanges.
        // "recommended" arcs (e.g. One Piece G-8) are acknowledged filler
        // we deliberately tell viewers to keep — not a mismatch.
        const ourSkippable = new Set();
        for (const arc of skippableArcs) {
          for (const r of arc.ranges) {
            for (let ep = r.start; ep <= r.end; ep++) ourSkippable.add(ep);
          }
        }
        for (const r of parsed.fillerRanges || []) {
          for (let ep = r.start; ep <= r.end; ep++) ourSkippable.add(ep);
        }
        const acknowledgedFiller = new Set(ourSkippable);
        for (const arc of parsed.arcs.filter((a) => a.importance === "recommended")) {
          for (const r of arc.ranges) {
            for (let ep = r.start; ep <= r.end; ep++) acknowledgedFiller.add(ep);
          }
        }
        const aflMaxEp = Math.max(...episodes.keys());
        if (aflMaxEp > (parsed.verifiedThrough || 0)) {
          console.warn(`   ⚠️  [STALE] ${file}: AnimeFillerList classifies through ${aflMaxEp}, map verified through ${parsed.verifiedThrough || 0} — update fillerVerifiedThrough.`);
        }
        if (parsed.airedThrough > aflMaxEp) {
          console.warn(`   ⚠️  [STALE] ${file}: aired through ${parsed.airedThrough} but AnimeFillerList stops at ${aflMaxEp} — eps ${aflMaxEp + 1}-${parsed.airedThrough} unclassified, keep them unverified.`);
        }
        const syncMaxEp = parsed.verifiedThrough || maxEp;

        const aflFiller = [];
        const missedFiller = [];
        const falsePositiveMixedOrCanon = [];

        for (const [ep, type] of episodes.entries()) {
          if (ep > syncMaxEp) continue; // past the verified range: airing/unverified tail
          const isPureFiller = type.toLowerCase() === "filler";
          if (isPureFiller) {
            aflFiller.push(ep);
            if (!acknowledgedFiller.has(ep)) missedFiller.push(ep);
          } else if (ourSkippable.has(ep)) {
            falsePositiveMixedOrCanon.push({ ep, type });
          }
        }

        if (missedFiller.length === 0 && falsePositiveMixedOrCanon.length === 0) {
          console.log(`   ✅ [SYNC] Matches ${aflSlug} (${aflFiller.length} pure filler eps in range 1-${syncMaxEp})`);
        } else {
          const skipModeNote = acknowledgedFiller.size === 0 ? " (currently saga-only, 0 filler flagged)" : "";
          console.warn(`   ⚠️  [SYNC] ${file}${skipModeNote}: AFL pure filler=${aflFiller.length}, ours=${ourSkippable.size}`);
          if (missedFiller.length > 0) {
            console.warn(`      Missed pure filler (${missedFiller.length} eps): ${compressRanges(missedFiller).join(", ")}`);
          }
          if (falsePositiveMixedOrCanon.length > 0) {
            console.warn(
              `      Marked filler but actually Canon/Mixed (${falsePositiveMixedOrCanon.length} eps): ${falsePositiveMixedOrCanon
                .map((x) => `${x.ep} (${x.type})`)
                .join(", ")}`
            );
          }
          if (acknowledgedFiller.size > 0) {
            // Strict check: if a map claims to be a filler list (has skippable arcs), mismatches fail --sync-check
            hasFailure = true;
          }
        }
      } catch (err) {
        console.warn(`   ⚠️  [SYNC] Failed fetching ${aflSlug}: ${err.message}`);
      }
    }
  }

  console.log("");
  if (hasFailure) {
    console.error("Verification failed. Fix structural or filler mismatches above.");
    process.exit(1);
  }
  console.log("All structural checks passed.");
}

main();
