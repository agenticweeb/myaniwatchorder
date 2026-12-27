"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { WatchlistButton } from "@/components/WatchlistButton";
import { ROULETTE_STORAGE_KEY, rouletteShareText, type RouletteArc } from "@/lib/roulette";

/**
 * Filler Roulette slot machine. Pool + daily cursed arc arrive as
 * server props (arc maps stay out of the client bundle). Hours saved
 * is a device-only localStorage counter — labelled as such, never a
 * fake global total.
 */
export function FillerRoulette({ pool, daily }: { pool: RouletteArc[]; daily: RouletteArc }) {
  const [current, setCurrent] = useState<RouletteArc>(daily);
  const [spinning, setSpinning] = useState(false);
  const [choice, setChoice] = useState<"endure" | "skip" | null>(null);
  const [sessionSaved, setSessionSaved] = useState<number | null>(null);
  const storedRaw = useSyncExternalStore(
    () => () => {},
    () => { try { return window.localStorage.getItem(ROULETTE_STORAGE_KEY); } catch { return null; } },
    () => null
  );
  const storedState = (() => {
    try { return storedRaw ? JSON.parse(storedRaw) as { hours?: number; skipDay?: string; skippedArcs?: string[] } : {}; }
    catch { return {}; }
  })();
  const saved = sessionSaved ?? (Number(storedState.hours) || 0);
  const [skipCapped, setSkipCapped] = useState(false);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

  const arcKey = (a: RouletteArc) => `${a.franchiseName}:${a.arcName}`;
  function spin() {
    if (spinning || pool.length === 0) return;
    setChoice(null); setCopied(false); setSkipCapped(false);
    // Never land on the arc already showing.
    const candidates = pool.filter((a) => arcKey(a) !== arcKey(current));
    const final = candidates[Math.floor(Math.random() * candidates.length)] ?? current;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setCurrent(final); return;
    }
    setSpinning(true);
    let ticks = 0;
    timer.current = setInterval(() => {
      ticks += 1;
      setCurrent(pool[Math.floor(Math.random() * pool.length)]);
      if (ticks >= 14) {
        if (timer.current) clearInterval(timer.current);
        setCurrent(final);
        setSpinning(false);
      }
    }, 70);
  }

  function decide(next: "endure" | "skip") {
    if (spinning || choice) return;
    setSkipCapped(false);
    setChoice(next);
    if (next === "skip") {
      // Each arc banks its hours once per UTC day — no farming.
      const today = new Date().toISOString().slice(0, 10);
      const skippedToday = storedState.skipDay === today ? (storedState.skippedArcs ?? []) : [];
      if (skippedToday.includes(arcKey(current))) {
        setSkipCapped(true);
        return;
      }
      const total = Math.round((saved + current.hours) * 10) / 10;
      setSessionSaved(total);
      try {
        window.localStorage.setItem(ROULETTE_STORAGE_KEY, JSON.stringify({
          hours: total, skipDay: today, skippedArcs: [...skippedToday, arcKey(current)],
        }));
      } catch { /* device counter is best-effort */ }
    }
  }

  async function copyShare() {
    if (!choice) return;
    try {
      await navigator.clipboard.writeText(rouletteShareText(current, choice, saved));
      setCopied(true);
    } catch { setCopied(false); }
  }

  const isDaily = current.franchiseName === daily.franchiseName && current.arcName === daily.arcName && !choice && !spinning;
  return (
    <section aria-label="Filler Roulette" className="rounded-2xl border border-red-400/40 bg-red-400/[0.06] p-5">
      <p className="text-xs font-black uppercase tracking-[0.25em] text-red-300">🎰 Filler Roulette</p>
      <h2 className="mt-2 text-xl font-black text-white">Spin. Get cursed. Endure it or skip it.</h2>
      <p className="mt-1 text-sm text-zinc-300">
        Every slot is a real mapped filler block from our arc maps — no invented arcs.
        {isDaily ? " This one is today's cursed arc, same for everyone until UTC midnight." : ""}
      </p>
      <div
        aria-live="polite"
        className={`mt-4 rounded-xl border border-white/15 bg-black/40 px-4 py-4 text-center transition-transform ${spinning ? "scale-[0.99] opacity-80" : ""}`}
      >
        <p className="text-xs font-black uppercase tracking-widest text-amber-400">{current.franchiseName}</p>
        <p className="mt-1 text-lg font-black leading-snug text-white">{current.arcName}</p>
        <p className="mt-1 text-sm font-bold text-zinc-300">
          {current.eps} episodes · {current.hours}h · {current.pctOfSeries}% of the series
          {current.verified ? " · source-verified" : " · fan-mapped"}
        </p>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={spin} disabled={spinning}
          className="min-h-[44px] rounded-full bg-red-400 px-5 text-sm font-black text-black hover:bg-red-300 disabled:opacity-60">
          {spinning ? "Spinning…" : "🎰 Spin the curse"}
        </button>
        <button type="button" onClick={() => decide("endure")} disabled={spinning || Boolean(choice)}
          className="min-h-[44px] rounded-full border border-white/25 px-5 text-sm font-black text-white hover:border-amber-400/70 disabled:opacity-50">
          😤 Endure it
        </button>
        <button type="button" onClick={() => decide("skip")} disabled={spinning || Boolean(choice)}
          className="min-h-[44px] rounded-full border border-emerald-400/50 px-5 text-sm font-black text-emerald-300 hover:bg-emerald-400/10 disabled:opacity-50">
          ⏭️ Skip it (+{current.hours}h)
        </button>
        {choice ? (
          <button type="button" onClick={copyShare}
            className="min-h-[44px] rounded-full border border-amber-400/50 px-5 text-sm font-black text-amber-300 hover:bg-amber-400/10">
            {copied ? "Copied ✓" : "Copy share text"}
          </button>
        ) : null}
      </div>
      {choice ? (
        <p className="mt-3 text-sm font-bold text-zinc-200">
          {choice === "skip"
            ? skipCapped
              ? `Already banked ${current.arcName} today — each arc pays out once a day. Spin a new curse.`
              : `Skipped. ${current.hours} hours of your life, returned. The fandom respects the hustle.`
            : `Enduring ${current.eps} episodes of filler. Completionist arc. We will light a candle.`}
        </p>
      ) : null}
      {choice === "endure" ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <WatchlistButton
            slug={current.fillerListSlug ?? current.franchiseName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}
            title={current.franchiseName}
          />
          <span className="text-xs font-bold text-zinc-400">Saved to your watchlist — no backing out now.</span>
        </div>
      ) : null}
      <p className="mt-3 text-xs leading-5 text-zinc-400">
        Hours saved on this device: <strong className="text-emerald-300">{saved.toFixed(1)}h</strong> (device-only
        counter, no global tally — we do not fake one).{" "}
        <a href="/api/chart-card?view=filler-shame" target="_blank" rel="noopener noreferrer" className="font-bold text-amber-300 hover:text-amber-200">
          Filler shame chart card ↗
        </a>{" · "}
        {current.fillerListSlug ? (
          <Link href={`/filler-list/${current.fillerListSlug}`} className="font-bold text-amber-300 hover:text-amber-200">
            Exact episodes to skip →
          </Link>
        ) : (
          <Link href="/charts/filler-hall-of-shame" className="font-bold text-amber-300 hover:text-amber-200">
            Full Hall of Shame →
          </Link>
        )}
      </p>
    </section>
  );
}
