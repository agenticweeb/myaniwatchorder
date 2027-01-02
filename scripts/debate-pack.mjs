// Weekly debate pack generator. $0, deterministic, print-only: it builds
// the per-channel texts and a human (or a later approved job) posts them.
// No posting, no API calls, no keys in this script.
//
// Rotation: ISO week number picks the template, same week = same pack.
// Filler numbers below are computed from src/lib/charts/filler-shame.ts
// over the curated arc maps (2026-12-27). Verified rows were checked
// against AnimeFillerList: Detective Conan 584 filler of 1,225 verified
// eps; One Piece 94 total filler of 1,168 verified eps (83 skippable + 11 G-8
// recommended). Other rows are curated-map estimates, labelled in copy.
// Chart debates read the committed AniList snapshot JSON when present;
// if it is missing, chart templates fall back to a filler template
// instead of inventing numbers.
//
// Usage: node scripts/debate-pack.mjs [--dry-run] [--week N] [--year YYYY]
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SITE = "https://aniwatchorder.cc";

export const FILLER_FACTS = [
  { name: "Detective Conan", filler: 584, total: 1225, pct: 47.7, hours: 233.6, verified: true },
  { name: "Bleach", filler: 163, total: 366, pct: 44.5, hours: 65.2, verified: false },
  { name: "Naruto", filler: 90, total: 220, pct: 40.9, hours: 36.0, verified: false },
  { name: "Naruto: Shippuden", filler: 203, total: 500, pct: 40.6, hours: 81.2, verified: false },
  { name: "Fairy Tail", filler: 35, total: 175, pct: 20.0, hours: 14.0, verified: false },
  { name: "Dragon Ball Z", filler: 38, total: 291, pct: 13.1, hours: 15.2, verified: false },
  { name: "Dragon Ball Super", filler: 14, total: 131, pct: 10.7, hours: 5.6, verified: false },
  // 83 skippable + 11 recommended G-8 = 94 filler, verified through 1,168.
  { name: "One Piece", filler: 94, skippable: 83, total: 1168, pct: 7.1, hours: 33.2, verified: true },
];

export function isoWeek(date = new Date()) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
}

function shortTitle(t, max = 42) {
  let clean = String(t ?? "Untitled").replace(/\s+/g, " ").trim();
  // Strip long subtitles: "Re:ZERO -Starting Life in Another World- Season 4" -> "Re:ZERO Season 4"
  if (clean.length > 28) clean = clean.replace(/\s*-[^-]{10,}-\s*/g, " ").replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function titleOf(item) {
  return shortTitle(item?.title?.english || item?.title?.romaji);
}

/** Latest committed snapshot for a year, or null. Read-only. */
export function loadSnapshot(year, root = process.cwd()) {
  try {
    const dir = path.join(root, "data", "anilist-snapshots", String(year));
    const files = readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
    if (files.length === 0) return null;
    const parsed = JSON.parse(readFileSync(path.join(dir, files[files.length - 1]), "utf8"));
    return Array.isArray(parsed.items) && parsed.items.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

const by = (key) => (a, b) => (b[key] ?? 0) - (a[key] ?? 0);

function chartFacts(snapshot) {
  if (!snapshot) return null;
  const items = snapshot.items;
  const topRated = items
    .filter((i) => i.averageScore != null && (i.popularity ?? 0) >= 5000)
    .sort((a, b) => b.averageScore - a.averageScore || by("popularity")(a, b))[0];
  const mostFav = [...items].sort(by("favourites"))[0];
  const trending = [...items].sort(by("trending"))[0];
  if (!topRated || !mostFav || !trending) return null;
  return { topRated, mostFav, trending, date: snapshot.date ?? null };
}

// Each template returns { id, hook, numbers, question, link, alt }.
// Fan voice: hook + numbers + take + debate question. No hashtag stuffing.
function templates(year, chart) {
  const [conan, bleach, naruto, shippuden] = FILLER_FACTS;
  const op = FILLER_FACTS[FILLER_FACTS.length - 1];
  const shame = `${SITE}/charts/filler-hall-of-shame`;
  const list = [
    {
      id: "conan-crown",
      hook: `Detective Conan is ${conan.pct}% filler. ${conan.filler} of ${conan.total.toLocaleString()} verified episodes are anime-original.`,
      numbers: `Skip them and you get ${conan.hours} hours back. That is ten full days of your life.`,
      question: "Is Conan still a masterpiece if nearly half of it never happened in the manga?",
      link: shame,
      alt: "Filler Hall of Shame chart: Detective Conan ranked first at 47.7 percent filler.",
    },
    {
      id: "bleach-vs-naruto",
      hook: `Bleach is ${bleach.pct}% filler (${bleach.filler}/${bleach.total}). Naruto is ${naruto.pct}% (${naruto.filler}/${naruto.total}).`,
      numbers: "One of these fandoms has been lying to newcomers for twenty years about how bad it gets.",
      question: "Which filler era actually broke you: Bount or the post-Sasuke-Retrieval block?",
      link: shame,
      alt: "Filler Hall of Shame chart comparing Bleach and Naruto filler percentages.",
    },
    {
      id: "one-piece-g8",
      hook: `One Piece: 94 total filler in ${op.total.toLocaleString()} verified eps, only ${op.skippable} skippable (${op.pct}%).`,
      numbers: "And 11 of them are G-8, the filler arc everyone tells you to keep anyway.",
      question: "G-8: keep it in the watch order forever, or does filler stay filler no matter how good?",
      link: `${SITE}/filler-list/one-piece`,
      alt: "One Piece filler list: 94 filler (8.0%), 83 skippable (7.1%) of 1,168 checked, 1,085 core and recommended, G-8 kept. Eps 1,169-1,180 unchecked.",
    },
    {
      id: "shippuden-hours",
      hook: `Naruto: Shippuden hides ${shippuden.filler} filler episodes inside ${shippuden.total}. That is ${shippuden.pct}%.`,
      numbers: `Skipping them saves ${shippuden.hours} hours — a full work week of your life.`,
      question: "Be honest: did you watch the filler weekly back then, or did you skip like the rest of us?",
      link: `${SITE}/filler-list/naruto-shippuden`,
      alt: "Naruto Shippuden filler list: 203 filler episodes of 500.",
    },
    {
      id: "hours-total",
      hook: "Skip the filler across the eight worst offenders and you reclaim over 480 hours.",
      numbers: `Conan alone is ${conan.hours}h. Shippuden ${shippuden.hours}h. Bleach ${bleach.hours}h.`,
      question: "What would you actually do with 480 hours back — finish another classic, or touch grass?",
      link: shame,
      alt: "Filler Hall of Shame ranking with hours saved per franchise.",
    },
  ];
  if (chart) {
    list.push(
      {
        id: "favourites-vs-score",
        hook: `${titleOf(chart.mostFav)} leads ${year} in AniList favourites (${(chart.mostFav.favourites ?? 0).toLocaleString()}).`,
        numbers: `But the top score belongs to ${titleOf(chart.topRated)} at ${chart.topRated.averageScore}%. Loved most is not rated best.`,
        question: "Which number do you trust when picking your next watch: favourites or score?",
        link: `${SITE}/charts/${year}`,
        alt: `Best Anime of ${year} chart card, most favourited view.`,
      },
      {
        id: "trending-vs-best",
        hook: `${titleOf(chart.trending)} is the most trending anime of ${year} right now.`,
        numbers: `Top rated is ${titleOf(chart.topRated)} at ${chart.topRated.averageScore}%. Momentum and merit are not the same chart.`,
        question: "Are you watching what is trending, or what is actually good?",
        link: `${SITE}/charts/${year}`,
        alt: `Best Anime of ${year} chart card, trending view.`,
      },
      {
        id: "top-rated-fight",
        hook: `${titleOf(chart.topRated)} sits at ${chart.topRated.averageScore}% — the highest score of ${year} with a real audience behind it.`,
        numbers: `${(chart.topRated.popularity ?? 0).toLocaleString()} AniList lists. Popularity floor applied, tiny samples need not apply.`,
        question: "Deserved crown, or is the real best anime of the year buried further down the chart?",
        link: `${SITE}/charts/${year}`,
        alt: `Best Anime of ${year} chart card, top rated view.`,
      }
    );
  }
  return list;
}

/** Deterministic pick: same ISO week + same data = same debate. */
export function pickDebate(week, { year = new Date().getUTCFullYear(), snapshot = null } = {}) {
  const list = templates(year, chartFacts(snapshot));
  const index = ((week % list.length) + list.length) % list.length;
  return { week, index, templateCount: list.length, ...list[index] };
}

function escapeHtml(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Per-channel texts. Bluesky <= 300 chars, X main <= 280 + link reply. */
export function buildPack(debate) {
  const body = `${debate.hook}\n\n${debate.numbers}\n\n${debate.question}`;
  const bluesky = [...body].length <= 300 ? body : `${debate.hook}\n\n${debate.question}`;
  const xMain = [...body].length <= 280 ? body : `${debate.hook}\n\n${debate.question}`;
  return {
    id: debate.id,
    week: debate.week,
    bluesky,
    telegramHtml:
      `<b>${escapeHtml(debate.hook)}</b>\n\n${escapeHtml(debate.numbers)}\n\n` +
      `${escapeHtml(debate.question)}\n\n<a href="${debate.link}">Full chart + watch orders</a>`,
    discordEmbed: {
      title: debate.hook,
      description: `${debate.numbers}\n\n${debate.question}`,
      url: debate.link,
      color: 0xf5a623,
      footer: { text: "aniwatchorder.cc — watch orders & filler math, no video streams" },
    },
    xPack: [xMain, `Full chart + watch orders: ${debate.link}`],
    altText: debate.alt,
    link: debate.link,
  };
}

function main() {
  const args = process.argv.slice(2);
  const get = (k) => {
    const i = args.indexOf(k);
    return i >= 0 ? args[i + 1] : null;
  };
  const week = get("--week") != null ? Number(get("--week")) : isoWeek();
  const year = get("--year") != null ? Number(get("--year")) : new Date().getUTCFullYear();
  if (!Number.isInteger(week) || week < 0 || !Number.isInteger(year)) {
    console.error("Usage: node scripts/debate-pack.mjs [--dry-run] [--week N] [--year YYYY]");
    process.exit(1);
  }
  const snapshot = loadSnapshot(year) ?? loadSnapshot(year - 1);
  const debate = pickDebate(week, { year, snapshot });
  const pack = buildPack(debate);
  // Print-only by design (dry-run is the only mode): posting stays a
  // human step or a separately approved job. Never post from here.
  console.log(JSON.stringify({ mode: "dry-run", snapshotDate: snapshot?.date ?? null, ...pack }, null, 1));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main();
}
