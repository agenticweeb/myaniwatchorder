# MyAniWatchOrder — Design

## Brief
- **Audience:** a fan staring at a confusing franchise — Fate routes, Monogatari order, Gundam timelines, 1,000+ One Piece episodes — who wants one clear answer, not a wiki dive.
- **Single primary action:** search a franchise → see what to watch next. Search is first, above the fold, phone and desktop.
- **Feeling:** relief. "Someone already sorted this mess for me."
- **Real proof only:** every number on the homepage is computed from the arc maps in `src/data/arc-maps/` or labelled with its source. No invented stats, testimonials, or user counts.
- **Banned:** gold/amber, pill badge above headline, decorative gradients, stat-row hero, cards-in-cards, low-contrast gray text.

## A — Timeline-first paper (homepage top section)
Fan-zine heritage: signal red on paper, ink rules, blue-pencil annotations.
- Colors: paper `#FFFDF7`, ink `#1A1714`, signal red `#D92B1F`, pencil blue `#2456C8`, rule `#E4DCCB`.
- Type: Georgia (display, tight, sentence case) + system sans (UI). Episode numbers tabular.
- Spacing: 8px base, generous section gaps, left-aligned, max 1120px content.
- Motion: none required to understand the page; any transform/transition is `motion-safe:` only and off under `prefers-reduced-motion`.
- Voice: a friend who marked up your episode list in pen. "Skip the filler." — only the word *filler* is struck through.
- Memorable element: a full-width One Piece episode ruler (`src/components/EpisodeMap.tsx`) — core in ink, skippable filler hatched in red, G-8 in blue pencil. Segments are proportional to real arc ranges, clipped at `fillerVerifiedThrough`.

## Number contract (episode map)
All figures computed in code from `onePieceArcMap`, never hardcoded:
- Total mapped / filler-verified: 1,155 episodes.
- Filler total: 94 = 83 skippable + 11 recommended (G-8); 94 is 8.1% of 1,155.
- Skippable: 83, which is 7.2% of 1,155.
- Every percentage is shown with its denominator so the figures cannot contradict each other.

## Floor
Visible `:focus-visible` (3px pencil-blue outline), labelled search, 44px+ touch targets, one swipeable franchise row on phone (`overflow-x-auto`, snap), tabular numerals for episode counts, honest countdowns that name the target date and why (AniList season start).
