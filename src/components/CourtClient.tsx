"use client";
import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import { COURT_STORAGE_KEY, courtCardPath, courtSharePath, parseVerdicts, verdictLabel, type Trial } from "@/lib/court";
import { ShareBar } from "@/components/ShareBar";

/** Verdicts live in localStorage: external store, no set-state-in-effect.
 *  Snapshot is the raw string (stable identity); parse is memoized. */
const listeners = new Set<() => void>();
function subscribeVerdicts(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => { if (e.key === COURT_STORAGE_KEY) onChange(); };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(onChange); window.removeEventListener("storage", onStorage); };
}
const getVerdictsSnapshot = () => localStorage.getItem(COURT_STORAGE_KEY);
const getVerdictsServerSnapshot = () => null;

export function CourtClient({ trials }: { trials: Trial[] }) {
  const raw = useSyncExternalStore(subscribeVerdicts, getVerdictsSnapshot, getVerdictsServerSnapshot);
  const verdicts = useMemo(() => parseVerdicts(raw), [raw]);
  const rule = (slug: string, campId: string) => {
    const next = { ...verdicts, [slug]: campId };
    localStorage.setItem(COURT_STORAGE_KEY, JSON.stringify(next));
    listeners.forEach((l) => l());
  };
  return (
    <div className="space-y-10">
      {trials.map((t) => {
        const verdict = verdicts[t.slug];
        const camps = [
          { campId: t.defense.campId, name: t.defense.name, side: "Defense (guide default)", preserves: t.defense.preserves, bestFor: t.defense.bestFor, order: t.defense.order },
          ...t.prosecution.map((p) => ({ campId: p.campId, name: p.name, side: "Prosecution", preserves: p.preserves, bestFor: p.bestFor, order: p.order })),
        ];
        return (
          <article key={t.slug} className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-7">
            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-amber-400">Case: {t.franchise}</p>
            <h2 className="mt-1 text-2xl font-black text-white">{t.question}</h2>
            <p className="mt-2 text-sm leading-6 text-zinc-400">{t.summary}</p>
            {t.prosecution[0] && <p className="mt-3 rounded-xl border border-red-400/30 bg-red-400/5 p-3 text-sm text-red-200"><strong>Charge:</strong> {t.prosecution[0].charge}</p>}
            <div className="mt-5 grid gap-3 md:grid-cols-2">
              {camps.map((c) => (
                <section key={c.campId} className={`rounded-2xl border p-4 ${verdict === c.campId ? "border-amber-400/70 bg-amber-400/10" : "border-white/10"}`}>
                  <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">{c.side}</p>
                  <h3 className="mt-1 font-black text-white">{c.name}</h3>
                  <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-zinc-300">{c.order.map((o) => <li key={o}>{o}</li>)}</ol>
                  <p className="mt-3 text-sm text-zinc-400"><strong className="text-zinc-200">Preserves:</strong> {c.preserves}</p>
                  <p className="mt-1 text-sm text-zinc-400"><strong className="text-zinc-200">Best for:</strong> {c.bestFor}</p>
                  <button type="button" onClick={() => rule(t.slug, c.campId)}
                    className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-amber-400 px-4 text-sm font-black text-black hover:bg-amber-300">
                    {verdict === c.campId ? "⚖️ Your verdict" : "Rule for this side"}
                  </button>
                </section>
              ))}
            </div>
            <h3 className="mt-6 font-black text-white">Evidence</h3>
            <div className="mt-2 grid gap-3 sm:grid-cols-3">
              {t.evidence.map((e) => (
                <div key={e.point} className="rounded-xl border border-white/10 p-3">
                  <p className="text-sm font-bold text-amber-200">{e.point}</p>
                  <p className="mt-1 text-sm leading-6 text-zinc-400">{e.detail}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-sm text-zinc-400"><strong className="text-zinc-200">Guide ruling:</strong> {t.guideVerdict}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={`/watch-order/${t.slug}`} className="inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200">Full {t.franchise} guide →</Link>
              <a href="https://discord.gg/xXQYPUNum" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200">Fight it out on Discord</a>
            </div>
            {verdict && verdictLabel(t, verdict) && (
              <div className="mt-6">
                <p className="text-sm font-bold text-white">Verdict stamped: {verdictLabel(t, verdict)} <span className="font-normal text-zinc-400">(stored on this device only — no global tally, we do not fake one)</span></p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={courtCardPath(t.slug, verdict)} alt={`${t.franchise} verdict stamp card`} className="mt-3 w-full rounded-2xl border border-white/10" loading="lazy" />
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <a href={courtCardPath(t.slug, verdict)} download={`${t.slug}-verdict.png`} className="inline-flex min-h-[44px] items-center rounded-full bg-amber-400 px-4 text-sm font-black text-black">Download PNG</a>
                  <ShareBar title={`Order Court verdict on ${t.franchise}: ${verdictLabel(t, verdict)}`} url={`https://aniwatchorder.cc${courtSharePath(t.slug, verdict)}`} />
                </div>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
