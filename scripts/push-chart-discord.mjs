#!/usr/bin/env node
/**
 * Push year chart to Discord ($0 webhook). Same snapshot data as site/card.
 * Usage:
 *   node scripts/push-chart-discord.mjs --dry-run [--year 2026] [--view top-rated] [--date YYYY-MM-DD]
 *   DISCORD_POST_WEBHOOK=... node scripts/push-chart-discord.mjs --year 2026
 * Idempotency: embed footer carries chart date; pass --date to pin/replay
 * a specific snapshot. Check channel for that footer before re-running.
 * Webhook comes from env only. Never hardcode it.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const argValue = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const year = Number(argValue("--year", String(new Date().getUTCFullYear())));
const view = argValue("--view", "top-rated");
const site = process.env.NEXT_PUBLIC_SITE_URL || "https://aniwatchorder.cc";
const FLOOR = 5000;

if (!Number.isInteger(year) || year < 2000 || year > 2100) {
  console.error("Invalid --year");
  process.exit(2);
}
if (!["top-rated", "most-popular", "non-sequel", "risers"].includes(view)) {
  console.error("Invalid --view");
  process.exit(2);
}

const dir = path.join(process.cwd(), "data", "anilist-snapshots", String(year));
let files = [];
try {
  files = readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
} catch {
  files = [];
}
const wanted = argValue("--date", null);
const file = wanted ? `${wanted}.json` : files[files.length - 1];

let items = [];
let snapshotDate = wanted ?? "pending";
if (file && files.includes(file)) {
  const parsed = JSON.parse(readFileSync(path.join(dir, file), "utf8"));
  items = parsed.items ?? [];
  snapshotDate = parsed.date ?? file.slice(0, 10);
} else if (!dryRun) {
  console.error(`No snapshot for ${year} in ${dir}. Run the Actions snapshot first.`);
  process.exit(1);
}

const titleOf = (i) => i.title?.english || i.title?.romaji || "Untitled";
const isNonSequel = (i) =>
  ["TV", "TV_SHORT", "MOVIE", "ONA", "OVA"].includes(i.format ?? "") &&
  !(i.relations?.edges ?? []).some((e) => e.relationType === "PREQUEL");

let ranked = [];
if (view === "most-popular") {
  ranked = [...items].sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0));
} else if (view === "non-sequel") {
  ranked = items
    .filter((i) => isNonSequel(i) && i.averageScore != null && (i.popularity ?? 0) >= FLOOR)
    .sort((a, b) => b.averageScore - a.averageScore);
} else {
  // top-rated; risers needs 7 snapshots, handled on site — push top-rated meanwhile
  ranked = items
    .filter((i) => i.averageScore != null && (i.popularity ?? 0) >= FLOOR)
    .sort((a, b) => b.averageScore - a.averageScore || (b.popularity ?? 0) - (a.popularity ?? 0));
}
const top = ranked.slice(0, 10);
const label = {
  "top-rated": "Top Rated",
  "most-popular": "Most Popular",
  "non-sequel": "Non-Sequel Standouts",
  risers: "Biggest Risers (7d)",
}[view];
const cardUrl = `${site}/api/chart-card?year=${year}&view=${view}`;

const payload = {
  embeds: [
    {
      title: `Best Anime of ${year} — ${label}`,
      url: `${site}/charts/${year}`,
      description:
        top.length > 0
          ? top
              .map((i, idx) => `**${idx + 1}. ${titleOf(i)}** — ${i.averageScore ?? "—"}% · ${(i.popularity ?? 0).toLocaleString()} lists`)
              .join("\n")
          : "Collecting daily snapshots — chart unlocks soon. No fake numbers.",
      image: { url: cardUrl },
      footer: { text: `AniList data · snapshot ${snapshotDate} · aniwatchorder.cc/charts/${year}` },
    },
  ],
};

if (dryRun) {
  console.log(JSON.stringify({ dryRun: true, cardUrl, payload }, null, 2));
  process.exit(0);
}

const webhook = process.env.DISCORD_POST_WEBHOOK;
if (!webhook) {
  console.error("DISCORD_POST_WEBHOOK env missing. Set it via secure entry/host env.");
  process.exit(2);
}
const res = await fetch(webhook, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(payload),
  signal: AbortSignal.timeout(15000),
});
console.log(`Discord webhook HTTP ${res.status}`);
process.exit(res.ok ? 0 : 1);
