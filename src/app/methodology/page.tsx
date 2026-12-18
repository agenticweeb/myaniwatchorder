import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Database, GitBranch, ShieldCheck, Sparkles } from "lucide-react";

export const metadata: Metadata = {
  title: "How MyAniWatchOrder Works — Sources and Methodology",
  description: "Learn how MyAniWatchOrder combines AniList relation data, deterministic graph rules, AI-assisted arrangement, and editorial checks to build anime watch orders.",
  alternates: { canonical: "https://aniwatchorder.cc/methodology" },
};

const steps = [
  {
    icon: Database,
    title: "1. Start with source data",
    body: "The engine begins with public anime metadata and relation edges from AniList, with supplementary search support where appropriate. A title cannot appear in a generated route unless it exists in the verified data graph used for that request.",
  },
  {
    icon: GitBranch,
    title: "2. Build a relation graph",
    body: "Sequel, prequel, side-story, compilation, and related-media edges are mapped into a franchise graph. The graph is bounded so distant crossovers do not quietly turn a focused guide into an unrelated mega-list.",
  },
  {
    icon: Sparkles,
    title: "3. Arrange the route with AI assistance",
    body: "AI helps classify franchise shape, explain why a route is confusing, and arrange eligible entries into useful paths. It does not get to invent IDs, episode counts, or titles outside the verified graph.",
  },
  {
    icon: ShieldCheck,
    title: "4. Apply deterministic safeguards",
    body: "Validation checks the root entry, required timeline groups, entry coverage, crossover tiers, and user filters. If AI output is incomplete, the system falls back to a deterministic graph order instead of presenting an empty or unsupported route.",
  },
];

export default function MethodologyPage() {
  return (
    <main className="min-h-dvh relative flex flex-col">
      <div className="sticky top-0 z-50 border-b border-chrono-border/20 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto w-full max-w-4xl px-4 py-3">
          <Link href="/" className="inline-flex items-center gap-2 text-xs font-semibold text-chrono-text-muted transition-colors hover:text-white">
            <ArrowLeft className="h-4 w-4" /> Back to MyAniWatchOrder
          </Link>
        </div>
      </div>

      <article className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
        <p className="text-[10px] font-black uppercase tracking-[0.25em] text-chrono-primary">Sources &amp; methodology</p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white break-words sm:text-5xl">How MyAniWatchOrder builds a watch order</h1>
        <p className="mt-5 max-w-3xl text-base leading-8 text-chrono-text-muted">
          MyAniWatchOrder is designed for anime fans who want more than a generic chatbot answer. It combines a verified relation graph with deterministic validation and AI-assisted explanation, then presents the result as a route you can actually follow.
        </p>

        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          {steps.map(({ icon: Icon, title, body }) => (
            <section key={title} className="rounded-2xl border border-chrono-border/25 bg-chrono-surface/35 p-6">
              <Icon className="h-5 w-5 text-chrono-primary" aria-hidden="true" />
              <h2 className="mt-4 text-lg font-bold text-white">{title}</h2>
              <p className="mt-3 text-sm leading-7 text-chrono-text-muted">{body}</p>
            </section>
          ))}
        </div>

        <section className="mt-10 rounded-2xl border border-chrono-border/25 bg-chrono-surface/25 p-6 sm:p-8">
          <h2 className="text-xl font-bold text-white">Human-curated vs. auto-generated guides</h2>
          <p className="mt-3 text-sm leading-7 text-chrono-text-muted">
            Every guide page is labeled. <strong className="text-white">Human-curated guides</strong> (currently
            Fate, Re:Zero, JoJo, One Piece, Naruto, Bleach, Monogatari, Steins;Gate, Gundam Universal Century,
            Evangelion, and Attack on Titan) follow a hand-checked route stored in the codebase: entry order,
            tiers, and spoiler-safe notes were written and verified by a person, and that route is the source
            of truth — automation only enriches it with current AniList metadata (covers, scores, status).
            If live data is unavailable, a curated guide still renders from that stored route.
          </p>
          <p className="mt-3 text-sm leading-7 text-chrono-text-muted">
            <strong className="text-white">Auto-generated guides</strong> are built per request from the AniList
            relation graph, arranged with AI assistance under deterministic validation, and are labeled
            “not yet human-reviewed.” AI arrangement never invents titles or IDs outside the verified graph;
            if AI output is incomplete, the guide falls back to deterministic graph order and says so on the
            page. Degraded or partial guides show a warning and omit episode totals rather than presenting
            incomplete counts as complete.
          </p>
          <h3 className="mt-6 text-base font-bold text-white">Reference sources</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-7 text-chrono-text-muted">
            <li>AniList — relation graph (sequel/prequel/side-story edges), episode counts, formats, status.</li>
            <li>MyAnimeList — cross-checked IDs and episode data where AniList is ambiguous.</li>
            <li>AnimeFillerList — episode-level filler/canon classifications for filler lists, re-verified by an automated weekly check.</li>
            <li>Community wiki consensus (e.g. r/anime and franchise wikis) — the bar curated routes are checked against.</li>
          </ul>
          <h3 className="mt-6 text-base font-bold text-white">When orders disagree</h3>
          <p className="mt-2 text-sm leading-7 text-chrono-text-muted">
            Some franchises have no consensus order (Fate Zero-first vs. stay-night-first, Monogatari novel
            vs. release order, Gundam 0079 TV vs. movie trilogy). Curated guides pick one route, name the
            other camp in a route-debate note, and flag contested placements in the list itself instead of
            pretending agreement exists. If a placement is unverified, the entry says so rather than
            presenting a guessed ID or order as fact.
          </p>
          <p className="mt-3 text-sm leading-7 text-chrono-text-muted">
            If you spot a wrong relationship, missing entry, or misleading recommendation, use the feedback
            control on the site. Corrections are more valuable than adding another generic page.
          </p>
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-bold text-white">Explore the guides</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {["fate-series", "monogatari-series", "steins-gate", "gundam-uc", "one-piece", "naruto", "bleach", "dragon-ball", "neon-genesis-evangelion", "jojo-bizarre-adventure"].map((slug) => (
              <Link key={slug} href={`/watch-order/${slug}`} className="inline-flex items-center gap-2 rounded-full border border-chrono-primary/25 bg-chrono-primary/10 px-4 py-2 text-xs font-bold text-chrono-primary hover:bg-chrono-primary/20">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {slug.replaceAll("-", " ")}
              </Link>
            ))}
          </div>
        </section>
      </article>
    </main>
  );
}
