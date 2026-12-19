"use client";

import { useState } from "react";
import type { OrderDebate } from "@/lib/seo/order-debates";

/** Debate as rendered on-page: spoilerNotes stripped server-side so they
 *  never appear in the initial HTML or RSC payload. */
export type PublicOrderDebate = Omit<OrderDebate, "divergences"> & {
  divergences: Array<{ point: string; detail: string }>;
};

/**
 * Order Debate Diff. All summary/camp/divergence text renders in the
 * initial HTML (client components are server-rendered by Next), so search
 * and AI fetchers read it without JS. The toggle only changes emphasis —
 * no content is hidden behind interaction. Spoiler-adjacent notes are
 * never rendered on-page; they exist only in the Reddit export, wrapped
 * in spoiler syntax.
 */
export function OrderDebateDiff({
  debate,
  canonicalUrl,
}: {
  debate: PublicOrderDebate;
  canonicalUrl: string;
}) {
  const [activeCamp, setActiveCamp] = useState(debate.camps[0]?.id);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  const handleCopy = async () => {
    try {
      // Lazy-load the full debate data (incl. spoiler notes) only on click,
      // so spoiler-adjacent text stays out of the initial HTML entirely.
      const { buildDebateRedditMarkdown, debateForSlug } = await import(
        "@/lib/seo/order-debates"
      );
      const full = debateForSlug(debate.slug);
      if (!full) throw new Error("debate not found");
      await navigator.clipboard.writeText(
        buildDebateRedditMarkdown(full, canonicalUrl),
      );
      setCopyError(null);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
      setCopyError("Copy failed — your browser blocked clipboard access.");
    }
  };

  return (
    <section
      aria-label={`${debate.franchise} order debate`}
      className="mx-auto mt-12 max-w-3xl rounded-2xl border border-chrono-border/30 bg-chrono-surface/30 p-5 sm:p-6 text-left"
    >
      <h2 className="text-xl font-bold text-white">Order Debate Diff</h2>
      <p className="mt-1 text-sm font-semibold text-white">{debate.question}</p>
      <p className="mt-2 text-sm leading-6 text-chrono-text-muted">
        {debate.summary}
      </p>

      <div
        className="mt-4 flex flex-wrap gap-2"
        role="group"
        aria-label="Compare camps"
      >
        {debate.camps.map((camp) => (
          <button
            key={camp.id}
            type="button"
            aria-pressed={activeCamp === camp.id}
            onClick={() => setActiveCamp(camp.id)}
            className={`inline-flex min-h-[44px] items-center rounded-full border px-4 text-sm font-semibold transition-colors ${
              activeCamp === camp.id
                ? "border-chrono-primary/70 bg-white/10 text-white"
                : "border-chrono-border/60 bg-white/5 text-chrono-text-muted hover:text-white"
            }`}
          >
            {camp.name}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {debate.camps.map((camp) => (
          <article
            key={camp.id}
            className={`min-w-0 rounded-xl border p-4 ${
              activeCamp === camp.id
                ? "border-chrono-primary/50 bg-white/[0.05]"
                : "border-chrono-border/30 bg-white/[0.02]"
            }`}
          >
            <h3 className="break-words text-base font-bold text-white">
              {camp.name}
            </h3>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-6 text-chrono-text-muted">
              {camp.order.map((step) => (
                <li key={step} className="break-words">
                  {step}
                </li>
              ))}
            </ol>
            <p className="mt-3 text-sm leading-6 text-chrono-text-muted">
              <strong className="text-white">Preserves:</strong> {camp.preserves}
            </p>
            <p className="mt-1 text-sm leading-6 text-chrono-text-muted">
              <strong className="text-white">Trades away:</strong> {camp.tradeoff}
            </p>
            <p className="mt-1 text-sm leading-6 text-chrono-text-muted">
              <strong className="text-white">Pick this if:</strong> {camp.bestFor}
            </p>
          </article>
        ))}
      </div>

      <h3 className="mt-5 text-base font-bold text-white">
        Where the camps split
      </h3>
      <ul className="mt-2 space-y-2 text-sm leading-6 text-chrono-text-muted">
        {debate.divergences.map((divergence) => (
          <li key={divergence.point} className="break-words">
            <strong className="text-white">{divergence.point}.</strong>{" "}
            {divergence.detail}
          </li>
        ))}
      </ul>

      <p className="mt-4 text-sm leading-6 text-chrono-text-muted">
        {debate.verdict}
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-chrono-border/60 bg-white/5 px-4 text-sm font-semibold text-white hover:border-chrono-primary/50 transition-colors"
        >
          {copied ? "Copied!" : "Copy debate summary (Reddit Markdown)"}
        </button>
      </div>
      {copyError && (
        <p role="alert" className="mt-2 text-sm text-amber-200">
          {copyError}
        </p>
      )}
    </section>
  );
}
