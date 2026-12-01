/**
 * HowItWorks — asymmetric bento walkthrough.
 * Pure Server Component: zero client JS added to the bundle.
 */

import { Search, Route, CheckCircle2 } from "lucide-react";

export function HowItWorks() {
  return (
    <section id="how-it-works" className="w-full max-w-5xl mx-auto px-4 sm:px-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-chrono-primary">
            Workflow
          </span>
          <h2 className="mt-1.5 text-2xl font-extrabold tracking-[-0.02em] text-white sm:text-3xl">
            From tangled franchise to clear next episode.
          </h2>
        </div>
        <a
          href="#chrono-search"
          className="btn-primary inline-flex min-h-[44px] items-center gap-2 px-5 py-2.5 text-xs shrink-0 self-start sm:self-auto"
        >
          <Search className="h-3.5 w-3.5" />
          <span>Start a route</span>
        </a>
      </div>

      {/* Asymmetric bento: 1 primary wide card + 2 stacked precision cards */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <article className="md:col-span-7 glass-card p-6 sm:p-7 flex flex-col justify-between gap-6">
          <div className="flex items-center justify-between">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-chrono-primary/30 bg-chrono-primary/15 text-chrono-primary">
              <Search className="h-5 w-5" />
            </div>
            <span className="font-mono text-xs text-chrono-text-dim tabular-data">STEP 01</span>
          </div>
          <div>
            <h3 className="text-lg font-bold tracking-tight text-white">
              Map the verified relation graph
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-chrono-text-muted">
              Search any series — seasonal hit or 40-year-old universe. We traverse live AniList prequel, sequel, movie, OVA, and spin-off edges before assembling a single step, so unverified or hallucinated titles can never appear.
            </p>
          </div>
        </article>

        <div className="md:col-span-5 flex flex-col gap-4">
          <article className="glass-card p-5 flex-1 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <div className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-sky-400">
                <Route className="h-4 w-4" />
              </div>
              <span className="font-mono text-[11px] text-chrono-text-dim tabular-data">STEP 02</span>
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Filter filler &amp; preserve reveals</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-chrono-text-dim">
                Every entry is tagged Essential, Recommended, Optional, or Skip with spoiler-safe explanations.
              </p>
            </div>
          </article>

          <article className="glass-card p-5 flex-1 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <div className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <span className="font-mono text-[11px] text-chrono-text-dim tabular-data">STEP 03</span>
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Track progress &amp; export schedule</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-chrono-text-dim">
                Check off episodes locally or sync across devices with an optional free account and `.ics` calendar export.
              </p>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
