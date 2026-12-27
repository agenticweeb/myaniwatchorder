"use client";
import Link from "next/link";
import { useWatchStore } from "@/lib/store";
import { visibleWatchlistItems } from "@/lib/watchlist";
import { buildPassport, passportCardPath, passportSharePath, type FillerRowLite } from "@/lib/passport";
import { ShareBar } from "@/components/ShareBar";

const KIND_LABEL = { completed: "Stamped · completed", "in-progress": "In transit", "visa-pending": "Visa pending · plan to watch", dropped: "Deported · dropped" } as const;
export function PassportClient({ fillerRows }: { fillerRows: FillerRowLite[] }) {
  const progressMap = useWatchStore((s) => s.progressMap);
  const watchlist = useWatchStore((s) => s.watchlist);
  const passport = buildPassport(Object.values(progressMap), visibleWatchlistItems(watchlist), fillerRows);
  const card = passportCardPath(passport);
  return (
    <div className="space-y-8">
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Passport totals">
        {[
          [`${passport.hoursTraveled}h`, "Hours traveled (24m/ep)"],
          [passport.episodesWatched, "Episodes watched"],
          [passport.completed, "Franchises completed"],
          [passport.fillerRefusableHours !== null ? `${passport.fillerRefusableHours}h` : "—", "Filler refusable in completed shame-table shows"],
        ].map(([v, l]) => (
          <div key={String(l)} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="text-2xl font-black text-white">{v}</div>
            <div className="mt-1 text-[11px] font-bold uppercase tracking-wider text-zinc-400">{l}</div>
          </div>
        ))}
      </section>
      {passport.fillerRefusableHours !== null && (
        <p className="text-sm text-zinc-400">
          {passport.fillerRefusableEps} filler episodes sat inside franchises you completed — up to{" "}
          {passport.fillerRefusableHours}h you were entitled to refuse. We do not claim you skipped them;{" "}
          <Link className="font-bold text-amber-300" href="/charts/filler-hall-of-shame">the shame table</Link> has receipts.
        </p>
      )}
      <section aria-label="Rare stamps">
        <h2 className="text-xl font-black text-white">Rare stamps</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {passport.rare.map((r) => (
            <div key={r.id} className={`rounded-2xl border p-4 ${r.earned ? "border-amber-400/60 bg-amber-400/10" : "border-white/10 bg-white/[0.02] opacity-60"}`}>
              <div className="font-black text-white">{r.earned ? "★ " : "☆ "}{r.label}</div>
              <div className="mt-1 text-xs text-zinc-400">{r.detail}{r.earned ? " — earned" : " — locked"}</div>
            </div>
          ))}
        </div>
      </section>
      <section aria-label="Your stamps">
        <h2 className="text-xl font-black text-white">Your stamps ({passport.stamps.length})</h2>
        {passport.stamps.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
            <p className="font-bold text-white">Blank passport. No stamps yet.</p>
            <p className="mt-1 text-sm text-zinc-400">Track episodes in any guide or add shows to your watchlist — stamps appear here from this device&apos;s saved progress. Nothing is uploaded to make this page.</p>
            <Link href="/watch-order" className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-amber-400 px-4 text-sm font-black text-black">Pick a first franchise →</Link>
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {passport.stamps.map((s) => (
              <article key={s.id} className="flex gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                {s.coverImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={s.coverImage} alt="" className="h-24 w-16 rounded-lg object-cover" />
                ) : <div className="flex h-24 w-16 items-center justify-center rounded-lg bg-zinc-900 text-2xl" aria-hidden>✦</div>}
                <div className="min-w-0">
                  <span className="rounded-full border border-amber-400/40 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-300">{KIND_LABEL[s.kind]}</span>
                  <h3 className="mt-2 truncate font-black text-white">{s.title}</h3>
                  <p className="text-xs text-zinc-400">{s.total > 0 ? `${s.watched}/${s.total} episodes${s.pct !== null ? ` · ${s.pct}%` : ""}` : "On your watchlist"}</p>
                  {s.slug && <Link href={`/watch-order/${s.slug}`} className="mt-1 inline-block text-xs font-bold text-amber-300">Open guide →</Link>}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      <section aria-label="Export share card">
        <h2 className="text-xl font-black text-white">Export your passport card</h2>
        <p className="mt-1 text-sm text-zinc-400">Built from the numbers above, on this device. No account, no fake global rank.</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={card} alt="Your Anime Passport share card" className="mt-3 w-full rounded-2xl border border-white/10" loading="lazy" />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <a href={card} download="anime-passport.png" className="inline-flex min-h-[44px] items-center rounded-full bg-amber-400 px-4 text-sm font-black text-black">Download PNG</a>
          <ShareBar title={`My Anime Passport: ${passport.stamps.length} stamps, ${passport.hoursTraveled}h traveled`} url={`https://aniwatchorder.cc${passportSharePath(passport)}`} />
        </div>
      </section>
    </div>
  );
}
