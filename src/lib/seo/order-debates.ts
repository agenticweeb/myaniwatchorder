/**
 * Order Debate Diff data for contested curated franchises.
 *
 * Framing rules: this is a community debate, not settled fact. Copy is
 * spoiler-safe — it describes what each route preserves or trades away in
 * structural terms (reveals, chronology, pacing) without naming plot
 * points. Anything closer to a reveal lives in `spoilerNote` and is only
 * ever rendered behind Reddit spoiler syntax in the markdown export.
 * Route contents match the curated guides in
 * src/lib/knowledge/curated-franchises.ts.
 */

export interface DebateCamp {
  id: string;
  name: string;
  /** Entry sequence this camp watches, in order. */
  order: string[];
  /** What this route preserves. */
  preserves: string;
  /** What this route trades away. */
  tradeoff: string;
  /** Who should pick it. */
  bestFor: string;
}

export interface DebateDivergence {
  /** Where the camps split. */
  point: string;
  /** Spoiler-safe explanation of the split. */
  detail: string;
  /** Optional closer-to-the-reveal note; spoiler-wrapped on export. */
  spoilerNote?: string;
}

export interface OrderDebate {
  slug: string;
  franchise: string;
  question: string;
  /** Concise server-rendered summary. */
  summary: string;
  camps: DebateCamp[];
  divergences: DebateDivergence[];
  /** This guide's default, and why. */
  verdict: string;
}

export const ORDER_DEBATES: OrderDebate[] = [
  {
    slug: "fate-series",
    franchise: "Fate Series",
    question: "Unlimited Blade Works first, Fate/Zero first, or the 2006 Deen route?",
    summary:
      "Fate/stay night has three routes and Fate/Zero is a prequel written after them. The debate is reveal order versus chronology: Zero assumes you already know things the stay night routes save for their endings, so watching it first trades those reveals for a straight timeline.",
    camps: [
      {
        id: "ubw-first",
        name: "UBW-first (this guide's default)",
        order: [
          "Fate/stay night: Unlimited Blade Works",
          "Fate/stay night: Heaven's Feel (3 films)",
          "Fate/Zero",
          "Fate/stay night (2006, optional)",
        ],
        preserves:
          "The stay night routes' reveals land in the order they were written, and Zero then recontextualizes them as a prequel should.",
        tradeoff:
          "Zero's own ending is partly known going in, and the timeline jumps backwards at the end.",
        bestFor:
          "First-time viewers who want the reveals protected. This is the community-consensus first watch.",
      },
      {
        id: "zero-first",
        name: "Zero-first (chronological)",
        order: [
          "Fate/Zero",
          "Fate/stay night: Unlimited Blade Works",
          "Fate/stay night: Heaven's Feel (3 films)",
        ],
        preserves:
          "A single chronological timeline, and Zero's self-contained tragedy plays without foreknowledge of its outcome.",
        tradeoff:
          "Zero openly states outcomes and identities that UBW and Heaven's Feel build toward as reveals — several stay night twists arrive pre-spoiled.",
        bestFor:
          "Viewers who prioritize chronology over reveals, or who bounced off UBW's slower opening and want Zero's hook first.",
      },
      {
        id: "deen-2006",
        name: "Deen 2006 route first",
        order: [
          "Fate/stay night (2006)",
          "Fate/stay night: Unlimited Blade Works",
          "Fate/stay night: Heaven's Feel (3 films)",
          "Fate/Zero",
        ],
        preserves:
          "The original Fate route's story, which has no modern adaptation, plus the gentlest introduction to the setting's rules.",
        tradeoff:
          "Dated production, and the 2006 series mixes in material from other routes, which muddies a couple of later reveals.",
        bestFor:
          "Completionists who want every route, or viewers who prefer starting with the original visual novel's first route.",
      },
    ],
    divergences: [
      {
        point: "Where Fate/Zero sits",
        detail:
          "First (chronology) or after the stay night routes (reveal order). This single placement is most of the debate.",
        spoilerNote:
          "Zero names the outcome of the previous war and the true identity behind one stay night character's backstory in its opening episodes.",
      },
      {
        point: "Whether the 2006 series is required",
        detail:
          "It adapts the Fate route, which ufotable never remade. Optional for the story's spine, required only for full route coverage.",
      },
      {
        point: "Heaven's Feel before or after Zero",
        detail:
          "Heaven's Feel assumes familiarity the other routes build; both camps keep it after UBW, but Zero-first viewers sometimes slot it last either way.",
      },
    ],
    verdict:
      "Default here: UBW → Heaven's Feel → Zero, with 2006 as an optional route-completion watch. It is the order that spoils the least.",
  },
  {
    slug: "monogatari-series",
    franchise: "Monogatari Series",
    question: "Light-novel order or anime broadcast order?",
    summary:
      "Monogatari's arcs are deliberately out of chronological order, and the anime released some seasons years after their novels. Novel order and broadcast order differ mainly in where Kizumonogatari and Hanamonogatari sit; strict chronology is a rewatch order, not a first watch.",
    camps: [
      {
        id: "novel-order",
        name: "Novel order (this guide's default)",
        order: [
          "Bakemonogatari",
          "Kizumonogatari (3 films)",
          "Nisemonogatari",
          "Nekomonogatari: Kuro",
          "Monogatari Series: Second Season (Hanamonogatari inside)",
          "Tsukimonogatari → Owarimonogatari → Koyomimonogatari → Zoku Owarimonogatari",
        ],
        preserves:
          "The author's intended reveal sequence: Kizumonogatari answers Bakemonogatari's opening mystery while it is still fresh, and Hanamonogatari lands where the novels place it.",
        tradeoff:
          "The Kizumonogatari films look and feel different from the TV seasons around them, which can jar mid-marathon.",
        bestFor:
          "First-time viewers. Novel order is the closest thing to consensus the fandom has.",
      },
      {
        id: "broadcast-order",
        name: "Broadcast / release order",
        order: [
          "Bakemonogatari",
          "Nisemonogatari",
          "Nekomonogatari: Kuro",
          "Monogatari Series: Second Season",
          "Hanamonogatari",
          "Tsukimonogatari → Owarimonogatari → Koyomimonogatari",
          "Kizumonogatari (3 films)",
          "Zoku Owarimonogatari",
        ],
        preserves:
          "The experience weekly viewers had: mysteries stay open for seasons, and the Kizumonogatari films arrive as a long-delayed payoff.",
        tradeoff:
          "Some character context the novels front-load arrives very late, and Hanamonogatari's placement spoils a Second Season outcome earlier than intended.",
        bestFor:
          "Viewers who want the original broadcast experience, or who prefer finishing the TV seasons before the films.",
      },
    ],
    divergences: [
      {
        point: "Kizumonogatari: after Bakemonogatari or years later",
        detail:
          "Novels place it second; the films released after most TV seasons. It is a prequel either way — the question is how long its answers stay withheld.",
        spoilerNote:
          "Kizumonogatari explains the spring-break incident Bakemonogatari only alludes to, including how the protagonist's condition started.",
      },
      {
        point: "Hanamonogatari inside Second Season or after it",
        detail:
          "Novel order slots it between Second Season's halves; broadcast aired it after. Placement changes when one character's fate is confirmed.",
      },
      {
        point: "Koyomimonogatari before or after Owarimonogatari",
        detail:
          "Contested even among novel-order readers: it is a side-story collection whose final episodes bridge into later material, so both placements are defensible.",
      },
    ],
    verdict:
      "Default here: novel order, Kizumonogatari immediately after Bakemonogatari. Broadcast order is a valid rewatch variant, not a mistake.",
  },
  {
    slug: "gundam-uc",
    franchise: "Gundam Universal Century",
    question: "0079 TV or the movie trilogy — and where does The Origin go?",
    summary:
      "Universal Century's spine is 0079 → Zeta → ZZ → Char's Counterattack. The debate is format, not sequence: the 0079 TV series versus its compilation movie trilogy, and whether the later prequel The Origin belongs at the start (it does not — it assumes the original).",
    camps: [
      {
        id: "tv-first",
        name: "0079 TV series (this guide's default)",
        order: [
          "Mobile Suit Gundam (1979 TV)",
          "Mobile Suit Zeta Gundam (TV)",
          "Mobile Suit Gundam ZZ",
          "Char's Counterattack",
          "The Origin (after, optional prequel)",
        ],
        preserves:
          "Full character development and the episodes the compilation films cut, including material ZZ and Char's Counterattack call back to.",
        tradeoff:
          "43 episodes of 1979 television pacing and animation, including a few toy-commercial detours.",
        bestFor:
          "First-time UC viewers who want the complete spine and can accept vintage production.",
      },
      {
        id: "movie-trilogy",
        name: "0079 movie trilogy instead",
        order: [
          "Mobile Suit Gundam I–III (compilation films)",
          "Mobile Suit Zeta Gundam (TV)",
          "Mobile Suit Gundam ZZ",
          "Char's Counterattack",
          "The Origin (after, optional prequel)",
        ],
        preserves:
          "The same spine in roughly a third of the runtime, with some re-animated footage and a tighter ending.",
        tradeoff:
          "Cut subplots and compressed character beats; a few later callbacks land with less weight. Watch the trilogy instead of the TV series, not as well as it.",
        bestFor:
          "Viewers short on time or put off by 1979 TV pacing. This is the accepted shortcut, not a lesser canon.",
      },
    ],
    divergences: [
      {
        point: "0079 TV vs. compilation trilogy",
        detail:
          "Either/or, never both back-to-back. The trilogy is a legitimate replacement; the TV series is the complete version.",
      },
      {
        point: "Zeta TV vs. A New Translation films",
        detail:
          "Not a real debate: the compilation films change the ending in a way that breaks ZZ and Char's Counterattack continuity. Zeta TV only.",
        spoilerNote:
          "A New Translation's revised ending removes the setup ZZ's opening depends on.",
      },
      {
        point: "The Origin first or last",
        detail:
          "Chronologically earliest, but written and animated decades later for viewers who know the original cast. Watching it first front-loads backstory whose payoff is recognition. After Char's Counterattack, never first.",
      },
    ],
    verdict:
      "Default here: 0079 TV → Zeta TV → ZZ → Char's Counterattack, Origin afterwards. The movie trilogy is the sanctioned time-saver for the first step only.",
  },
  {
    slug: "steins-gate",
    franchise: "Steins;Gate",
    question: "Release order, or the chronological episode 23β split into Steins;Gate 0?",
    summary:
      "Steins;Gate 0 branches from an alternate version of episode 23 (23β). Release order finishes the original first; the split route pauses the original near its climax, watches 0, then returns for the finale. Both are spoiler-safe if done as described — they differ in pacing, not reveals.",
    camps: [
      {
        id: "release-order",
        name: "Release order (this guide's default)",
        order: [
          "Steins;Gate (TV)",
          "Steins;Gate OVA (episode 25)",
          "Steins;Gate: The Movie (optional)",
          "Episode 23β (alternate)",
          "Steins;Gate 0",
        ],
        preserves:
          "The original series' ending lands uninterrupted, exactly as broadcast, before the alternate branch reopens it.",
        tradeoff:
          "Steins;Gate 0 then rewinds to a branch point you have already passed, which some viewers find deflating after the finale.",
        bestFor:
          "First-time viewers. Finishing the original first is the safe default and this guide's route.",
      },
      {
        id: "split-route",
        name: "Chronological split route",
        order: [
          "Steins;Gate episodes 1–22",
          "Episode 23β (alternate)",
          "Steins;Gate 0",
          "Steins;Gate episodes 23–24 + OVA",
        ],
        preserves:
          "Branch chronology: 0 plays as the long road that makes the original finale possible, so the ending hits with full context.",
        tradeoff:
          "Pauses the original one episode from its climax for a full second series — a pacing gamble, and it requires sourcing 23β separately.",
        bestFor:
          "Rewatchers, or first-timers who know they prefer chronological assembly and will not lose momentum during 0.",
      },
    ],
    divergences: [
      {
        point: "When to watch episode 23β",
        detail:
          "It is the branch point into Steins;Gate 0. Release order watches it after the original ends; the split route swaps it in place of the original episode 23.",
        spoilerNote:
          "23β differs from the broadcast episode 23 in one decision at the episode's end; everything before that point is shared.",
      },
      {
        point: "The movie's placement",
        detail:
          "Optional either way and set after the original ending; release-order viewers slot it before 23β, split-route viewers after the finale.",
      },
      {
        point: "Whether 0 is essential",
        detail:
          "It is a midquel branch, not a sequel: the original is complete without it. Both camps treat 0 as recommended, neither as required for the ending to work.",
      },
    ],
    verdict:
      "Default here: original → OVA → movie (optional) → 23β → 0. The split route is the connoisseur's rewatch, noted as the alternate.",
  },
];

export function debateForSlug(slug: string): OrderDebate | undefined {
  return ORDER_DEBATES.find((d) => d.slug === slug);
}

function escapeCell(text: string): string {
  return text.replace(/\|/g, "/").replace(/\r?\n/g, " ").trim();
}

/**
 * Reddit-ready debate summary. Spoiler-adjacent notes are wrapped as
 * `[Show] >!note!<`; everything else is structural and safe to read.
 */
export function buildDebateRedditMarkdown(
  debate: OrderDebate,
  url: string,
): string {
  const lines: string[] = [
    `### ${debate.franchise} Order Debate: ${debate.question}`,
    "",
    debate.summary,
    "",
  ];
  for (const camp of debate.camps) {
    lines.push(
      `**${camp.name}**`,
      camp.order.map((step, i) => `${i + 1}. ${escapeCell(step)}`).join("\n"),
      `- Preserves: ${camp.preserves}`,
      `- Trades away: ${camp.tradeoff}`,
      `- Pick this if: ${camp.bestFor}`,
      "",
    );
  }
  lines.push("**Where the camps split**", "");
  for (const divergence of debate.divergences) {
    lines.push(`- **${divergence.point}.** ${divergence.detail}`);
    if (divergence.spoilerNote) {
      lines.push(
        `  [${escapeCell(debate.franchise)}] >!${escapeCell(divergence.spoilerNote)}!<`,
      );
    }
  }
  lines.push(
    "",
    debate.verdict,
    "",
    `Full guide with filler ranges and progress tracking: [MyAniWatchOrder](${url})`,
    "Watch-order guides & filler lists only — no video streams.",
  );
  return lines.join("\n");
}
