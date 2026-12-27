"use client";

import { useState } from "react";
import { WatchlistButton } from "@/components/WatchlistButton";
import { VIBE_CHIPS } from "@/lib/discover-hub";
import { SEO_FRANCHISES } from "@/lib/seo/franchises";

interface VibeMatch {
  anilistId: number; title: string; imageUrl?: string; score?: number;
  genres?: string[]; vibeReasons?: string[];
}

/** Vibe Search as the Discover hero: tell us the vibe, we find the
 *  show. Same grounded /api/vibe-search engine as the homepage tab,
 *  results as fan-pitch cards with reasons + watchlist. */
export function VibeHero() {
  const [value, setValue] = useState("");
  const [matches, setMatches] = useState<VibeMatch[]>([]);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function run(prompt: string) {
    const clean = prompt.trim().slice(0, 200);
    if (!clean) { setError("Give us a vibe first — mood, reference show, or a hard no."); return; }
    setValue(clean); setLoading(true); setError(""); setMatches([]); setNote("");
    try {
      const res = await fetch(`/api/vibe-search?q=${encodeURIComponent(clean)}`);
      const payload = await res.json().catch(() => null);
      if (!res.ok || !payload?.success) throw new Error(payload?.error || "Vibe Search could not find matches that fit.");
      setMatches(payload.data || []);
      const filters: string[] = payload.interpretation?.appliedFilters ?? [];
      const relaxed: string[] = payload.interpretation?.relaxed ?? [];
      setNote(`${filters.length ? filters.join(" · ") : "Your vibe"} — ${(payload.data || []).length} matches that fit${relaxed.length ? `; loosened: ${relaxed.join(", ")}` : ""}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Vibe Search is temporarily unavailable.");
    } finally { setLoading(false); }
  }

  return (
    <section aria-labelledby="vibe-hero-title" className="mt-6 rounded-3xl border border-amber-400/30 bg-amber-400/[0.04] p-5 sm:p-8">
      <h2 id="vibe-hero-title" className="text-2xl font-black text-white sm:text-3xl">Tell us the vibe. We find the show.</h2>
      <p className="mt-1 text-sm text-zinc-400">Mood, reference anime, hard nos — plain words. Every match is a real AniList title with the reason it fits. No invented shows, ever.</p>
      <form className="mt-4 flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); void run(value); }}>
        <input value={value} maxLength={200} onChange={(e) => setValue(e.target.value)}
          placeholder="cozy cry, but make it sci-fi…" aria-label="Describe the vibe you want"
          className="min-h-[52px] min-w-0 flex-1 rounded-2xl border border-white/15 bg-black/40 px-4 text-base text-white outline-none placeholder:text-zinc-500 focus:border-amber-400" />
        <button type="submit" disabled={loading} className="min-h-[52px] rounded-2xl bg-amber-400 px-6 text-base font-black text-black hover:bg-amber-300 disabled:opacity-60">
          {loading ? "Reading the vibe…" : "Find my show"}
        </button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        {VIBE_CHIPS.map((c) => (
          <button key={c.label} type="button" onClick={() => void run(c.prompt)}
            className="inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200 hover:border-amber-400/60 hover:text-amber-300">
            {c.label}
          </button>
        ))}
      </div>
      {error ? <p role="alert" className="mt-3 text-sm font-bold text-red-300">{error}</p> : null}
      {note ? <p className="mt-4 text-xs font-black uppercase tracking-widest text-amber-300">{note}</p> : null}
      {note && matches.length === 0 && !loading ? <p className="mt-3 text-sm font-bold text-zinc-300">Nothing fit every rule. Loosen one hard-no and we show real matches, not near-miss padding.</p> : null}
      {matches.length > 0 ? (
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {matches.slice(0, 12).map((m) => (
            <li key={m.anilistId} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
              <a href={`https://anilist.co/anime/${m.anilistId}`} target="_blank" rel="noopener noreferrer" className="block">
                {m.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.imageUrl} alt={`${m.title} cover`} loading="lazy" className="aspect-[3/4] w-full object-cover" />
                ) : <div aria-hidden className="flex aspect-[3/4] items-center justify-center bg-[#141318] text-3xl font-black text-amber-400/70">{m.title.slice(0, 1)}</div>}
              </a>
              <div className="p-3">
                <p className="text-xs font-black text-amber-400">{m.score ? `${Math.round(m.score * 10)}%` : "—"} · {(m.genres ?? []).slice(0, 2).join(" / ")}</p>
                {(() => { const g = SEO_FRANCHISES.find((f) => f.anilistId === m.anilistId); return g
                  ? <a href={`/watch-order/${g.slug}`} className="mt-0.5 line-clamp-2 block text-sm font-bold leading-snug text-white hover:text-amber-300">{m.title} · watch order →</a>
                  : <a href={`https://anilist.co/anime/${m.anilistId}`} target="_blank" rel="noopener noreferrer" className="mt-0.5 line-clamp-2 block text-sm font-bold leading-snug text-white hover:text-amber-300">{m.title} ↗</a>; })()}
                {m.vibeReasons?.length ? <p className="mt-1 text-[11px] leading-snug text-zinc-400">Why you: {m.vibeReasons.slice(0, 2).join(" · ")}</p> : null}
                <div className="mt-2"><WatchlistButton slug={String(m.anilistId)} anilistId={m.anilistId} title={m.title} coverImage={m.imageUrl} /></div>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
