# MyAniWatchOrder — Research Dossier

**Date:** 2026-12-18 · **Branch:** `masterclass-upgrade` (off `security-audit-fixes` @ `d7d4952`)
**Scope:** How anime fans currently search for and share watch orders and filler lists;
competitor teardown; Reddit community norms; technical SEO / AI-search citation practices.
Anything not verified from a primary or live source is in [Not Verified](#not-verified)
and must not be shipped as fact.

---

## 1. Competitor teardown (accessed 2026-12-18)

| Site | What it does | Why fans link/bookmark it | Main frustrations / gaps |
|---|---|---|---|
| [chiaki.site](https://chiaki.site/?/tools/watch_order) | Auto-generates a franchise list for *any* title, sorted by air date, from MyAnimeList + Shikimori. Search + autosuggest; "Most popular" / "Largest groups" tables | Works for obscure franchises no guide covers; zero editorializing — the complete related-titles list. MAL connection adds watch status/progress | Release-date order only: no chronological/story toggle, no essential/optional tiers, no filler data, no spoiler guidance (a spoiling prequel sits wherever it aired). Recaps/specials clutter large franchises. Its own forum invites alternative orders because the default is purely mechanical |
| [animefillerlist.com](https://www.animefillerlist.com/node/17) | Per-episode filler wiki: Manga Canon / Mixed Canon-Filler / Anime Canon / Filler, copyable "Quick List" ranges up top, full episode table, filters, hide-titles toggle | The 4-category taxonomy is the reference standard — other filler sites state they checked ranges against it; Quick List ranges paste cleanly into Reddit comments | Dense, dated wiki UI; episode titles are spoiler surface (hide-titles mitigates); pages go stale (Naruto page "Updated April 14, 2024"); conflicting duplicate pages (Boruto regular vs "(Definitive)" with different classifications); no watch-order/movie guidance, no progress, no time-saved math |
| [r/anime wiki watch_order](https://www.reddit.com/r/anime/wiki/watch_order/) | Community-maintained per-franchise watch-order pages | Trusted community consensus, spoiler-aware, lives where the question is asked; linked instead of re-litigating Fate/Monogatari order every thread | Static text: no toggles, no filler episode data, no progress, coverage limited to what volunteers wrote up. *(Direct fetch blocked — see Not Verified)* |
| [orderofanime.com](https://orderofanime.com/guide/naruto) | Hand-written guides + live AniList release-order lookup. Direct-answer summary up top, First-Timer / Story / Release tabs, per-entry notes, "Explained" FAQ; [about page](https://orderofanime.com/about) claims two-source verification | Best first-15-seconds experience: answer in the first paragraph, tabs resolve release-vs-story explicitly, filler ranges and canon-movie verdicts stated plainly | Very long pages; three tabs repeat near-identical lists (mobile scrolling); per-entry synopses can spoil; filler is prose ranges, not an episode table; no progress or share/export observed |
| [animesensei.app](https://animesensei.app/guide) | ~20 curated spoiler-free franchise guides + catalog database (seasons/episodes, filler counts, completeness, "where to continue reading" manga/LN checkpoints) | Reading-continuation angle is unique ("after S5, resume at volume 19"); guides handle split-season/recap traps carefully ([Monogatari guide](https://animesensei.app/guide/monogatari)); dated "Last checked" stamps | Catalog pages extremely dense; placeholder synopses ("Information is being updated"); filler counts exclude mixed/anime-canon, so totals aren't comparable to AnimeFillerList; narrow guide coverage; no progress/share observed |

### Cross-cutting takeaways

- **Linkability formula:** one URL that answers in the first screen (orderofanime's
  direct answer, AnimeFillerList's Quick List, wiki consensus) + copyable ranges/tables
  for comments. None of the five offers Reddit-markdown export, progress-synced share
  links, or calendar export — that lane is open, and this repo already has early versions
  of all three.
- **Release vs. story order is the core debate.** Winners show both with labels
  (orderofanime tabs) or pick one and defend it. Pure air-date sorting (chiaki) is
  treated as raw material, not advice.
- **Filler taxonomy is vocabulary.** Manga-canon / mixed / anime-canon / filler is how
  fans talk; counting only pure filler leaves the mixed-episode question unanswered.
- **Spoiler handling is a trust marker:** hide-titles (AnimeFillerList), spoiler-free
  route framing (animesensei), consensus placement (wiki). Per-entry synopses are the risk.
- **Nobody unifies** watch order + episode-level filler + progress + time-saved.
  Users currently combine chiaki/wiki + AnimeFillerList manually. That unification is
  MyAniWatchOrder's defensible position — if the data is accurate and the pages are crawlable.

## 2. Reddit community norms (accessed 2026-12-18)

Source-quality warning: Reddit primary pages did not fetch directly. Best r/anime source
is a mirror of its wiki rules page crawled 2026-06-30
(<https://r.datuan.dev/r/anime/wiki/rules>) — near-primary but ~6 months stale.
Other subs are rule-title aggregators / sidebar mirrors (marked †).

### r/anime

- Posts require **10 comment karma earned in r/anime**; questions/recommendations go in
  the pinned Daily thread. Text posts <100 characters removed; titles descriptive,
  ≥4 words, no clickbait; Review/Essay flairs require ≥1500 characters.
- **Spoilers are the strictest rule:** "anything you don't learn in the first few minutes
  of the first episode should have a spoiler tag." Required format names the source
  first: `[MM! Ep. 10] >!spoiler!<`; medium (VN/manga/LN) must be stated; no spoilers
  in titles ever.
- **Piracy:** no linking *or leading* to torrents/unofficial streams, including
  explicitly mentioning specific streaming sites or their watermarks.
- **Selling/self-promo:** no selling, affiliate links, crowdfunding, or referral scams;
  accounts deemed primarily advertising are removed. Link shorteners prohibited;
  promoting other communities prohibited. AI-generated content is listed under
  Prohibited Content — directly relevant to any AI-generated guide copy posted there.
- **Tool announcements:** "Anime related tools/websites can be announced when they're
  released, but minor outages or small updates will not be allowed" — one launch post
  is contemplated; update-spam is not.
- The old "10% self-promotion" sidebar line appears only in an archived snapshot, not
  the current wiki mirror — do not cite it as current policy.

### r/Animesuggest † and franchise subs †

- r/Animesuggest: descriptive posts, correct flair, no untagged spoilers, search before
  posting, no piracy, posts <50 characters auto-removed, **"Self promotion is not
  allowed"** (rule 12). Specific requests (liked/dropped, length) get answers;
  advert-toned comments get downvoted.
- r/araragi: sidebar leads with spoiler tagging + its own watch-order wiki
  (`/r/araragi/wiki/order`); newcomers are directed there. An external tool must beat
  or complement that wiki, not duplicate it.
- r/OnePiece: no spoilers in titles, tag anything not yet in the anime, respect the
  OP's progress point; self-promotion must be thoughtful/limited following 9:1;
  FAQ-answered questions removed.
- r/Gundam: read FAQ first, search before asking, tag spoilers, flair required;
  repeat self-promotion is noticed quickly.
- Sitewide: no enforced ratio — 9:1 is a Reddiquette rule of thumb; binding policy is
  authentic participation + not misleading about affiliation. Disclose ownership in
  the same comment; subreddit rules are the binding layer.

### AniWatch name-confusion risk (verified context)

"Aniwatch.to" was the former name (Jul 2023–Mar 2024) of Zoro.to → HiAnime, a major
illegal streaming site shut down March 2026; clones still reuse the name
(<https://en.wikipedia.org/wiki/HiAnime>). Combined with r/anime's rule against even
*mentioning* illegal streaming sites, a brand containing "aniwatch" risks reflexive
reports/removal and user distrust. Mitigation must be on-page and in the comment itself:
"watch-order guide only — no video, no streams," full unshortened URL, no
streaming-site visual language.

### What comment-ready guides look like (inferred from rules, not measured upvote data)

Answer the exact question **inside the comment** (numbered list or markdown table:
order, format, episodes, essential/optional/skip), spoiler-free at setup level;
anything beyond episode-1-minutes gets `[Show Ep. X] >!...!<` with source named.
Acknowledge route debates (Fate Zero-first vs UBW-first) instead of declaring one true
order. Link is one optional attribution line at the end, full URL, ownership disclosed.
In r/anime this belongs in the Daily thread or as a reply — not a standalone promo post.

## 3. Technical SEO + AI-search citation (accessed 2026-12-18, primary sources)

### Crawlable HTML; do AI crawlers run JS?

- Googlebot renders JS, but Google says server-side/pre-rendering "is still a great
  idea because it makes your website faster for users and crawlers, and not all bots
  can run JavaScript." App-shell HTML with no content is the named anti-pattern.
  <https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics>
- AI Overviews/AI Mode are rooted in the core Search index; eligibility = indexed,
  snippet-eligible, crawlable, HTTP 200 with indexable content. No separate AI layer.
  <https://developers.google.com/search/docs/fundamentals/ai-optimization-guide>
- No AI vendor documents JS execution. Best measurement (Vercel/MERJ, Dec 2024): none
  of GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, PerplexityBot, Meta-ExternalAgent,
  CCBot executed JS; 2026 tests still find prompt-time fetchers read raw HTML only.
  Practical rule: primary text, links, meta, JSON-LD must be in initial HTML.
  (One unreplicated Nov 2026 claim of partial OpenAI rendering — see Not Verified.)

### robots.txt: search/citation vs training crawlers

Search/citation (allow for visibility):

- `OAI-SearchBot` — ChatGPT search surfacing; opted-out sites not shown in answers.
  <https://developers.openai.com/api/docs/bots.md>
- `Claude-SearchBot` — Claude search index; blocking may reduce search visibility.
  <https://privacy.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler>
- `PerplexityBot` — surfaces/links sites in Perplexity search; explicitly *not* used
  for foundation-model training. <https://docs.perplexity.ai/docs/resources/perplexity-crawlers>
- `DuckAssistBot`, `meta-webindexer` — AI-answer citation fetchers (vendor docs via
  secondary directory; Meta doesn't state robots.txt treatment).

Training (disallow to opt out, independent of search):

- `GPTBot` (OpenAI foundation models; independent of OAI-SearchBot), `ClaudeBot`
  (Anthropic training collection), `CCBot` (Common Crawl archive),
  `meta-externalagent` (Meta training/product indexing).
- `Google-Extended` is a **product token, not a crawler** — it limits Gemini training/
  grounding, and does **not** affect Search or AI Overviews.
  <https://developers.google.com/crawling/docs/google-extended>

User-triggered fetchers (`ChatGPT-User`, `Perplexity-User`) generally ignore robots.txt
because a user requested the fetch; `Claude-User` is the exception (Anthropic honors
robots.txt for all three of its bots). robots.txt allow is also insufficient if a
CDN/WAF 403s these bots — verify against published IP lists.

**Current site state:** `src/app/robots.ts` allows GPTBot/ClaudeBot (training) in the
same group as OAI-SearchBot/PerplexityBot, and omits Claude-SearchBot, DuckAssistBot,
meta-webindexer, Google-Extended, and CCBot entirely. There is no search-vs-training
distinction today.

### Sitemap `lastmod`

Google ignores `<priority>`/`<changefreq>` and uses `<lastmod>` only if "consistently
and verifiably accurate" against actual page modification. Update it only on meaningful
content change; never set it to serve-time "now"; omit rather than fabricate.
<https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap>
Current sitemap emits priority/changeFrequency and no lastmod — exactly backwards.

### JSON-LD

- **FAQPage: no Google rich result for this site.** Restricted Aug 2023 to
  authoritative government/health sites; secondary reports say FAQ rich results ended
  entirely in May 2026 (primary changelog not retrieved — see Not Verified). Keep FAQ
  *content* for readers/AI grounding; markup is optional and earns nothing in Search.
- **ItemList:** Google's supported use is the host carousel (Course/Movie/Recipe/
  Restaurant). A watch-order ItemList is valid schema.org but eligible for no rich
  result; its value is machine-readable ordering for other consumers.
- **BreadcrumbList:** still supported; keep.
- Google: structured data "isn't required for generative AI search, and there's no
  special schema.org markup you need to add." Markup must match visible content.

### Top-of-page direct answers

No primary guidance endorses a "BLUF block" as a ranking/citation tactic; Google
explicitly myth-busts chunking/rewriting-for-AI. A concise direct-answer summary is
justified as UX + quotable grounding text for raw-HTML fetchers — but a wrong top
summary gets cited verbatim, so accuracy is the whole game.

### Thin / programmatic pages

Scaled content abuse (spam policy): many pages generated primarily to manipulate
rankings, large amounts of unoriginal low-value content "no matter how it's created,"
including AI pages without added value. AI content itself isn't banned; it must be
fact-checked. Every indexed franchise/filler page needs distinct verified data +
editorial value; auto-generating hundreds of slug pages from the relation graph alone
is the named risk.
<https://developers.google.com/search/docs/essentials/spam-policies>

### llms.txt

Not a standard; Google Search ignores it in writing ("You don't need to create new
machine readable files, AI text files, markup, or Markdown to appear in Google
Search"). Ahrefs (May 2026, 137,210 domains): ~28% had llms.txt, 97% of those got
zero requests for it that month. Keep the existing file as a cheap navigation aid only;
never a substitute for crawlable HTML and internal links.

## Not Verified

- Live current text of r/anime, r/Animesuggest, r/Fate, r/Gundam, r/OnePiece,
  r/araragi rules/wiki (Reddit primary pages not fetched; r/anime mirror is
  2026-06-30, others are aggregators/sidebar mirrors). r/Fate rules/karma gates:
  no source found. Whether r/anime still enforces a 10% self-promo ratio in practice.
- Current content/coverage/last-edit dates of `r/anime/wiki/watch_order` and
  `r/araragi/wiki/order` (existence confirmed via references only).
- Actual Reddit mention frequency/upvotes for any competitor; "why Redditors link it"
  is inferred from forum/third-party citations, not measured Reddit data. Empirical
  claims about what gets upvoted/saved (no post-level data sampled).
- Traffic, user counts, or bookmark numbers for all five competitor sites.
- Competitor ads/clutter and true mobile rendering (text fetches don't show ad slots
  or layout); chiaki.site current UI (fetched copy crawled 2026-03-29); whether
  orderofanime/animesensei have accounts/progress/share behind interactions.
- Accuracy of any competitor's filler/order claims beyond spot consistency; no
  episode-level audit performed.
- Whether background AI indexers have begun JS rendering in late 2026 (vendor docs
  silent; one unreplicated Nov 2026 log study vs Dec 2024 + 2026 tests showing none).
- Exact primary-source dates for Google's May–June 2026 FAQ rich-result removal
  (consistent secondary reporting; Aug 2023 restriction is solid).
- Whether Claude-SearchBot content is also used for training; meta-webindexer
  robots.txt behavior; CCBot/meta-externalagent/DuckAssistBot details are secondary
  summaries of vendor docs.
- Any citation/ranking benefit from llms.txt, non-carousel ItemList, or direct-answer
  formatting in ChatGPT/Claude/Perplexity specifically — no primary vendor guidance.
- Current WAF/CDN behavior for AI search bots on aniwatchorder.cc (not tested).
- Whether moderators would treat an "aniwatchorder" link as an illegal-stream mention
  (risk inferred from rule text + HiAnime history, not an observed removal).
