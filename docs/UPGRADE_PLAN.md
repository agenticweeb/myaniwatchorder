# MyAniWatchOrder — Upgrade Plan

**Date:** 2026-12-18 · **Branch:** `masterclass-upgrade` (off `security-audit-fixes` @ `d7d4952`)
**Status:** Planning/research only. No app code edited. Implementation waits for owner go-ahead.
**Inputs:** Read-only forensic audit (2026-12-18, file:line findings summarized in §1)
and `docs/RESEARCH_DOSSIER.md`.

**Positioning in one line:** the only watch-order tool that unifies relation-graph order
+ episode-level filler + progress + time-saved, with every indexed page server-rendered
and every claim traceable to AniList or a curated source. Competitors each do one of
those; nobody does all four (see dossier §1).

**Non-negotiables:** $0 new paid infrastructure; preserve CSP/security headers, rate
limits, auth checks, `.gitignore`, lockfiles; no `@ts-ignore`/`@ts-nocheck`/new unsafe
`any`; no fabricated stats, testimonials, or watch-order claims; nothing merges to
`main` or deploys without explicit instruction.

---

## 1. Ranked fix list (High + Medium audit findings)

### Tier 0 — correctness of what crawlers and first-time visitors see

1. **Homepage crawlable front door.** `InteractiveSearch`'s nuqs `useQueryState`
   (`src/components/InteractiveSearch.tsx:138,210`) triggers a CSR bailout at
   `src/app/page.tsx:129-130`; initial HTML has zero `<h1>`, no hero, no search, and
   the only crawlable franchise links are 6 footer chips. Fix: server-render an H1,
   one-line value statement, and real `<a href="/watch-order/...">` franchise/filler
   links outside the Suspense boundary; keep the interactive builder as enhancement.
   Featured cards become links (today `<button onClick>`, `HomepageDiscovery.tsx:39-41`),
   with the guide link no longer a 32px/10px secondary target.
2. **Cold-failure HTTP status + fallbacks.** Failed generation currently returns an
   indexable HTTP 200 "calculating" page (`src/app/watch-order/[slug]/page.tsx:101-122`)
   with full indexable metadata. Fix: degraded/failed renders must not be indexable
   (throw to error boundary or explicit noindex + correct status semantics — decide
   with a test, since page components can't set status directly); verify whether ISR
   `revalidate = 21600` actually engages (build manifest suggests the route is dynamic
   SSR today) and make caching intentional either way. Expand curated fallback beyond
   5/37 franchises, prioritizing Monogatari, Steins;Gate, Gundam UC, Evangelion, AoT.
3. **AniList 429 cooldown bug.** Global 20s cooldown self-poisons retries and blocks
   all franchises (`src/lib/knowledge/relation-graph.ts:57-58,83-89`). Fix: per-request
   backoff honoring `Retry-After` if present, no global lock (or a correctly scoped
   one), partial-graph results flagged degraded and never presented as complete.
4. **Degraded-result caching + invisible warnings.** Quality gate
   (`src/app/actions.ts:469-481`) lets AI-failed/truncated results cache 7–30 days;
   `warnings` render nowhere. Fix: degraded ⇒ short TTL, no 30-day snapshot, warning
   shown on-page and excluded from FAQ/schema totals.
5. **Cold-request time budget.** Relation-graph fetch has no timeout
   (`relation-graph.ts:63-68`); sequential BFS + up to 4×10s AI providers; no
   `maxDuration` on the page route. Fix: fetch timeouts, bounded parallelism,
   route `maxDuration`, fail fast to curated/snapshot.

### Tier 1 — user-data safety

6. **Supabase sync.** `.update()`-only with ignored errors and no upsert anywhere
   (`ProgressSync.tsx:62-75,97-100`) can silently never save; debounce race can write
   one account's progress to another (`:92-105`). Fix: upsert, surface errors, clear
   timer + capture user ID on sign-out, version/timestamp check against stale tabs.
   Verify whether a DB trigger creates `user_progress` rows (not in repo).
7. **`.ics` loop guard.** Infinite loop/hung tab on impossible custom schedules
   (`src/lib/calendar-generator.ts:98-152`). Fix: iteration cap + validation errors;
   also fold lines at 75 octets, unique UIDs per export.
8. **Progress merge/store bugs.** Merge resurrects unwatched progress, NaN timestamp
   can crash hydrate (`ProgressSync.tsx:19-38`); `updateProgress` deletes rating/notes
   (`store.ts:116-120`). Delete or wire up dead `ChronoCache` (`src/lib/cache.ts`,
   zero imports) — no phantom 7-day cache claims.

### Tier 2 — data accuracy

9. **Jikan 400-episode cap.** Silent truncation mislabels totals
   (`src/lib/anime/jikan-filler.ts:29,119,170`); arc-maps don't prevent it because
   they're never converted to `innerOrder`. Fix: convert arc-maps to inner order,
   flag truncation, raise/justify the cap for Conan-class shows, enrich more than
   2 entries or disclose the limit.
10. **Arc-map expansion.** Only `ranges[0]` used; filler arcs inherit parent tier
    (`src/lib/grouping/heuristic-grouper.ts:27-46`). Fix: all ranges, arc `importance`
    drives tier. Re-verify "VERIFY"-marked boundaries (`detective-conan.ts:38-103`
    etc.) and stale end episodes (One Piece ep 1155) against AnimeFillerList.
11. **Relation-graph edges.** SUMMARY/COMPILATION/CONTAINS silently dropped; MUSIC
    mapping dead; wrong-root fallback without title validation
    (`relation-graph.ts:175-178,257-264`). Fix: explicit include/exclude with warnings,
    validate root match.

### Tier 3 — build health & performance

12. **ESLint CLI migration for Next 16.** `"lint": "next lint"` (`package.json:11`)
    targets a removed command; no ESLint config exists. Fix: `eslint.config.mjs`
    (flat config, `eslint-config-next`), `lint` script → `eslint .`, add `typecheck`
    script, CI workflow running lint + typecheck + build on PRs (today only the
    filler-map verifier runs, and only on arc-map changes).
13. **Tests.** Zero test files. Minimum viable suite: unit tests for calendar
    generator, markdown export, share-code round-trip, arc-map expansion, 429/backoff
    logic, cold-failure metadata/status; one smoke test asserting homepage initial
    HTML contains H1 + franchise links.
14. **Code-splitting.** No `next/dynamic` anywhere; `html-to-image` ships in every
    franchise page's initial bundle (`FlowchartV2.tsx:53,62`); homepage ships the full
    flowchart graph. Fix: lazy-load export/share/preference UI; keep Supabase/React
    Query off anonymous SEO landings where possible (40/66 components are client).
15. **Images.** `images.unoptimized: true` (`next.config.ts:25`), raw `<img>` without
    `sizes`, `large` covers for thumbnails, lazy-loading above the fold. Fix within
    the Cloudflare-403 constraint: correct cover variant per slot, `fetchPriority`
    for the LCP image, aspect-ratio everywhere (mostly done).

### Tier 4 — SEO/GEO hygiene (from dossier §3)

16. **robots.txt split:** allow search/citation bots (`OAI-SearchBot`,
    `Claude-SearchBot`, `PerplexityBot`, `DuckAssistBot`, `meta-webindexer`);
    disallow training bots (`GPTBot`, `ClaudeBot`, `Google-Extended`, `CCBot`,
    `meta-externalagent`) — owner decision, but make it a *decision*, not an accident.
    Verify CDN/WAF doesn't 403 AI search bots.
17. **Sitemap:** drop priority/changefreq (Google ignores them); add `lastmod` only
    from real per-franchise content-change timestamps, else omit.
18. **JSON-LD honesty:** FAQPage earns no rich result for this site — keep FAQ content,
    markup optional; add ItemList only as machine-readable ordering (no rich-result
    expectation); keep BreadcrumbList. Schema totals must match visible, non-degraded data.
19. **Direct-answer block** at top of franchise/filler pages: 2–3 spoiler-free
    sentences (recommended start, entry/episode count, filler verdict) — justified as
    UX/quotable grounding, not a ranking hack. Accuracy is mandatory.
20. **No thin-page scaling.** Every indexed page needs distinct verified data +
    editorial value (scaled-content-abuse policy). New franchise pages only with
    curated/editorial backing, not relation-graph dumps.

## 2. Search + Reddit growth plan (build on what exists)

Already built and worth keeping: dynamic `/api/og` cards, Web Share + platform
intents, Reddit/Discord markdown copy, PNG watch/time cards, `.ics` export, Discord
slash bot + spotlight/airing crons, `?id=`/`?q=` deep links. The plan fixes and
connects these instead of adding new surface area.

1. **Brand clarity first.** On-page line in hero + footer + share text: "Watch-order
   guides only — no video, no streams, no popups." Remove the unverified
   "10,000+ titles" badge (`InteractiveSearch.tsx:706`) and "Filter 10,000+ anime…"
   (`:863`); replace with verifiable counts (37 guides, 13 filler lists — computed
   from the data, not typed). This is the AniWatch-confusion antidote (dossier §2).
2. **Reddit Markdown copy, fixed.** Today it silently truncates at 25 entries
   (`FlowchartV2.tsx:456`), has no spoiler tags, lowercase raw tiers, and clipboard
   failures still show "Copied!". Upgrade: full list or explicit "+N more in the
   guide"; proper tier labels; notes column optional; spoiler syntax
   `[Show Ep. X] >!...!<` for any note beyond setup level; route-debate line where
   applicable ("Zero-first vs UBW-first — this list preserves reveals"); one
   attribution line with full URL; await clipboard and report failure honestly.
   The comment must answer the question by itself — the link is a footnote.
3. **Wire `generateShareCode` URL state.** Helpers exist with zero callers
   (`src/hooks/useProgress.ts:63-75`, `src/lib/utils.ts:62-81`). Encode path mode +
   progress in the share URL so recipients land on *your* order, not the default.
   Delete the dead share-text helper pointing at the wrong domain (`utils.ts:57`).
4. **Lock down + expand `/api/og`.** Validate `entries`/`hours` as bounded numbers,
   cap all params, fix 180-char cache-key truncation collisions (`route.tsx:32-40`),
   rate-limit. Then wire OG images to homepage, directories, filler, and season pages
   (today franchise-only; homepage Twitter card declares `summary_large_image` with
   no image, `layout.tsx:80-94`).
5. **Discord bot → SEO slugs.** Bot embeds link `/?q=<title>` (`interactions/route.ts:186,276`);
   point them at `/watch-order/[slug]` when one exists (spotlight cron already does).
   Add slash-command registration to the repo; check `patchOriginal` responses;
   per-show links in the airing embed.
6. **Compact view.** A dense, text-first rendering of a guide (chiaki/AFL density,
   our tiers/filler): one screen, copyable, printable. This is the bookmark format
   wiki curators respect and the screenshot format that travels. Include hide-titles
   (spoiler) toggle like AnimeFillerList.
7. **Internal linking clusters.** Franchise ↔ its filler list ↔ season catch-up ↔
   comparison ("Release vs Chronological — trade-offs without spoilers") with real
   anchors in initial HTML, not buttons. Zero orphan pages among the 59 sitemap URLs.
8. **Community launch discipline (no spam).** One r/anime tool-release post when
   there's something genuinely new; otherwise Daily-thread answers and
   r/Animesuggest/franchise-sub replies that answer in-comment with disclosed
   ownership. No shorteners, no affiliate links, no AI-generated copy posted as
   human, spoiler format exactly as each sub requires. Earn citations; don't chase them.

## 3. Wildcard feature ideas (ranked impact vs. build effort)

1. **Catch-Up Bridge — "I dropped it at episode X."** User picks where they stopped
   (or "I only watched Season 1 in 2019"); tool computes the minimum-canon path to
   the latest season/movie, with hours and a finish-by date before the premiere.
   *Impact: high* — this is the single most-asked sequel-season question on Reddit,
   and no competitor answers it (chiaki lists everything, wiki is static).
   *Effort: medium* — progress state, arc-maps, and `.ics` already exist; needs
   entry-point math + a shareable result URL.
2. **Order Debate Diff.** Pick two camps (Fate: UBW-first vs Zero-first; Monogatari:
   release vs novel order); show exactly where they diverge, what each choice spoils
   or preserves, in one spoiler-safe diff view. *Impact: high* — debate threads are
   where citations are won; a diff is screenshot- and comment-ready.
   *Effort: medium-high* — needs curated path pairs per contested franchise
   (start with Fate/Monogatari/Gundam) and careful spoiler labeling.
3. **Time-Saved Receipt.** A shareable completion card: "Naruto: 220 eps → 130 canon,
   34.5 hours of filler skipped" with progress share-code baked into the URL/QR.
   Upgrades the existing PNG brag card (`ShareCard.tsx`) with real, checkable math
   and the wired-up share state from §2.3. *Impact: medium* — receipts travel on
   Discord/X and close the loop back to the guide. *Effort: low* — mostly assembly
   of existing pieces.

## 4. Batch 1 — first vertical slice (build + test end-to-end before scaling)

**Theme: crawlable front door + one flagship share loop.** Small enough to verify
completely; touches the highest-ranked fixes without a repo-wide overhaul.

Scope:

- Homepage: server-rendered H1, clarity line ("watch-order guides only — no video,
  no streams"), verifiable counts replacing "10,000+ titles," real anchor links to
  top franchise + filler guides outside the Suspense boundary. Interactive builder
  unchanged as enhancement.
- One flagship franchise page (Fate — already curated, most debated): direct-answer
  block, cold-failure guard (no indexable thin 200), warnings rendered if degraded.
- Share loop for that page: fixed Reddit Markdown (no silent truncation, spoiler
  syntax, honest clipboard), `/api/og` param validation + homepage OG image wired.
- robots.txt search-vs-training split (owner confirms training-bot stance);
  sitemap priority/changefreq removed, lastmod only where a real timestamp exists.
- Build health minimum: ESLint flat config + `typecheck` script + CI
  (lint/typecheck/build) + the §1.13 smoke/unit tests covering Batch 1 changes.

Explicitly out of Batch 1: Supabase sync rewrite, 429 redesign beyond the
cooldown fix if trivial, code-splitting, new franchise pages, wildcard features.
Those are Batch 2 (reliability), Batch 3 (sync/data), Batch 4 (growth scale).

Verification gate (all must pass before Batch 2):

- `npm run lint`, `npm run typecheck`, `npm run build` exit 0 in CI and locally.
- Raw no-JS HTML of `/` contains H1, clarity line, and franchise anchors;
  `/watch-order/fate-series` contains direct-answer block + full table.
- Simulated AniList failure on a cold franchise slug does not produce an indexable
  200 (status/noindex verified by test).
- Markdown export pasted into a Reddit draft renders correctly, spoiler tags intact,
  no silent truncation; OG cards validate for home + Fate; robots.txt/sitemap fetch clean.
- No CSP/security-header regression; diff touches no lockfile/`.gitignore`.

## 5. Adversarial review of this plan (5 skeptical perspectives)

Scores are for the plan as written, before the listed changes. Anything below 9/10
lists specific changes required; Batch 1 does not start until the owner accepts the
plan with those changes folded in.

### 5.1 First-time mobile visitor from Reddit — 7.5/10

- Still no explicit 360px budget: hero + clarity line + links could push search
  below the fold. **Change:** Batch 1 acceptance includes search reachable within
  first viewport at 360×640 and tap targets ≥44px for new links.
- Clarity line is planned but wording untested; "no popups" is a claim to verify
  (feedback widget, banners). **Change:** audit every overlay before claiming it.
- Compact view (§2.6) is Batch 4, but mobile density is the daily pain.
  **Change:** ship the Fate page's compact table styling in Batch 1 as the template.

### 5.2 Staff engineer (reliability/builds) — 8/10

- Cold-failure status semantics hand-waved ("decide with a test"). **Change:** spike
  first — prove throw/noindex behavior under ISR + Vercel before committing Batch 1 scope.
- Curated-fallback expansion (32 franchises) is editorial labor with no owner or
  accuracy process. **Change:** name the verification source per franchise
  (wiki consensus + AniList) and cap Batch 2 at the top 5.
- No rollback/feature-flag story for homepage restructure. **Change:** keep builder
  subtree untouched; SSR block is additive and independently revertible — state it.
- Supabase row-creation question (§1.6) blocks estimating Batch 3. **Change:** owner
  checks Supabase dashboard/triggers before Batch 3 planning.

### 5.3 Search / AI-search strategist — 8.5/10

- Training-bot disallow is a values/visibility trade-off presented as hygiene.
  **Change:** owner explicitly decides; note GPTBot/ClaudeBot blocks don't affect
  search citation, OAI-SearchBot/Claude-SearchBot blocks do.
- `lastmod` source data may not exist per franchise. **Change:** if no real
  timestamp, omit — never synthesize from build date (plan says this; enforce in review).
- Direct-answer blocks risk becoming templated thin content across 37 pages.
  **Change:** hand-write for curated franchises; generated ones must contain
  franchise-specific verified facts or not ship.
- No measurement plan. **Change:** Search Console + Bing Webmaster verification and
  sitemap submission as owner checklist items at Batch 1 end; baseline indexed-URL
  count recorded before changes.

### 5.4 Copy/design editor (anti-generic-filler) — 7/10

- Existing copy debt not fully inventoried: OG description "The ultimate grounded
  watch-order engine. AI-powered pathfinding…" (`layout.tsx:87-88`), purple-fuchsia
  gradient logo/hero (`page.tsx:107`, `CinematicHero.tsx:61`), hero animating from
  `opacity: 0` (invisible if hydration fails). **Change:** Batch 1 includes a copy
  sweep of homepage/metadata with a banned-phrase list; hero visible without JS.
- "Verifiable counts" could become its own vanity metric. **Change:** counts only
  where they help a decision (guides/filler lists), computed from data.
- Clarity line must sound human, not legal. **Change:** draft 3 options, owner picks.

### 5.5 r/anime wiki curator (accuracy + spoiler safety) — 7.5/10

- Plan doesn't state how curated orders are checked against wiki consensus, or what
  happens when we disagree (Fate has no agreed anime-only order). **Change:**
  methodology page lists per-franchise sources; disagreements explained on-page,
  never silently overridden.
- AI-assigned tiers for non-curated franchises are the accuracy weak point; r/anime
  bans AI-generated content posts, so guides must be human-verified before anyone
  links them there. **Change:** label AI-generated vs curated on-page; only curated/
  verified guides are promoted in community replies.
- Spoiler surface beyond notes: episode titles, cover art, synopses in schema/OG.
  **Change:** hide-titles option in compact view; audit OG/schema text for spoilers.
- Filler taxonomy must match fan vocabulary (manga/mixed/anime-canon/filler), not
  just essential/skip. **Change:** filler pages show the 4-category split where
  arc-map data supports it; say so where it doesn't.

### Summary

| Critic | Score | Blocking changes |
|---|---|---|
| Mobile visitor | 7.5 | 360px budget, overlay audit, compact template in Batch 1 |
| Staff engineer | 8.0 | Status-semantics spike, curated scope cap, Supabase check |
| Search/AI strategist | 8.5 | Owner bot decision, lastmod enforcement, measurement baseline |
| Copy/design editor | 7.0 | Copy sweep + banned phrases, no-JS-visible hero |
| Wiki curator | 7.5 | Source methodology, AI-vs-curated labeling, spoiler audit |

No critic clears 9/10 yet — correctly. The changes above fold into Batch 1 scope and
acceptance criteria; re-score after Batch 1 verification, before scaling.
