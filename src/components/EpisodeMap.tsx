import type { CSSProperties } from "react";
import Link from "next/link";
import { onePieceArcMap } from "@/data/arc-maps/one-piece";
import type { ArcImportance } from "@/types/arc-map";

/**
 * Design A episode ruler. Every segment and every number is computed
 * from the real per-episode arc ranges in src/data/arc-maps/one-piece.ts,
 * clipped at fillerVerifiedThrough — nothing here is hardcoded, so the
 * map and the copy can never disagree with the guide data.
 *
 * Number contract (all labelled, no contradiction):
 *   total mapped/verified = fillerVerifiedThrough (1,168)
 *   filler total          = skippable + recommended (83 + 11 = 94, 8.0%)
 *   skippable             = 83 (7.1% of 1,168)
 *   aired 1,180; eps 1,169-1,180 unverified, shown grey, never labelled
 *   recommended (G-8)     = 11
 */

const SEGMENT_STYLE: Record<ArcImportance, CSSProperties> = {
  core: { backgroundColor: "#1A1714" },
  skippable: {
    backgroundImage:
      "repeating-linear-gradient(45deg, #D92B1F 0 5px, #FFFDF7 5px 10px)",
  },
  recommended: { backgroundColor: "#2456C8" },
  unverified: {
    backgroundImage:
      "repeating-linear-gradient(45deg, #8a8175 0 4px, #e8e0cf 4px 8px)",
  },
};

export function EpisodeMap() {
  const verifiedThrough = onePieceArcMap.fillerVerifiedThrough ?? 0;
  const airedThrough = onePieceArcMap.airedThrough ?? verifiedThrough;

  const segments = onePieceArcMap.arcs.flatMap((arc) =>
    arc.ranges
      .filter((range) => range.startEpisode <= airedThrough)
      .map((range) => {
        const start = range.startEpisode;
        const cap = arc.importance === "unverified" ? airedThrough : verifiedThrough;
        const end = Math.min(range.endEpisode, cap);
        return {
          key: `${arc.id}-${start}`,
          name: arc.name,
          importance: arc.importance ?? "core",
          start,
          end,
          width: end - start + 1,
        };
      }),
  );

  const unverified = segments.filter((s) => s.importance === "unverified").reduce((sum, s) => sum + s.width, 0);
  const total = segments.reduce((sum, s) => sum + s.width, 0) - unverified;
  const countOf = (importance: ArcImportance) =>
    segments
      .filter((s) => s.importance === importance)
      .reduce((sum, s) => sum + s.width, 0);
  const core = countOf("core");
  const skippable = countOf("skippable");
  const recommended = countOf("recommended");
  const fillerTotal = skippable + recommended;
  const pct = (n: number) => ((n / total) * 100).toFixed(1);
  const fmt = (n: number) => n.toLocaleString("en-US");
  const recommendedRange = segments.find((s) => s.importance === "recommended");

  return (
    <section aria-labelledby="episode-map-heading" className="mt-10 border-t-[3px] border-[#1A1714] pt-7 sm:mt-14 sm:pt-9">
      <h2
        id="episode-map-heading"
        className="text-[28px] font-bold leading-[1.1] tracking-[-0.02em] text-[#1A1714] normal-case font-headline sm:text-[40px]"
      >
        One Piece, marked up in pen
      </h2>
      <p className="mt-3 max-w-[62ch] text-base leading-relaxed text-[#1A1714] sm:text-lg">
        <span className="tabular-nums font-bold">{fmt(total)}</span> episodes
        mapped, filler-verified through episode{" "}
        <span className="tabular-nums font-bold">{fmt(verifiedThrough)}</span>.{" "}
        <span className="tabular-nums font-bold">{fmt(fillerTotal)}</span> are
        filler (<span className="tabular-nums font-bold">{pct(fillerTotal)}%</span>{" "}
        of {fmt(total)}):{" "}
        <span className="tabular-nums font-bold">{fmt(skippable)}</span>{" "}
        skippable (<span className="tabular-nums font-bold">{pct(skippable)}%</span>{" "}
        of {fmt(total)}) plus{" "}
        <span className="tabular-nums font-bold">{fmt(recommended)}</span>{" "}
        recommended G-8 episodes we refuse to let you skip.{" "}
        {unverified > 0 && (
          <>
            Episodes {fmt(verifiedThrough + 1)}–{fmt(airedThrough)} have
            aired but no source has classified them yet, so we mark them
            unverified — not canon, not filler.
          </>
        )}
      </p>

      <div
        role="img"
        aria-label={`One Piece episode map, episodes 1 to ${fmt(verifiedThrough)}: ${fmt(core)} core episodes to watch, ${fmt(skippable)} skippable filler episodes (${pct(skippable)} percent of ${fmt(total)}), and ${fmt(recommended)} recommended G-8 filler episodes${recommendedRange ? ` (episodes ${recommendedRange.start} to ${recommendedRange.end})` : ""}. Filler total is ${fmt(fillerTotal)} episodes, ${pct(fillerTotal)} percent of ${fmt(total)}.`}
        className="mt-6 flex h-[72px] w-full overflow-hidden border-2 border-[#1A1714] bg-white sm:h-[88px]"
      >
        {segments.map((segment) => (
          <div
            key={segment.key}
            aria-hidden="true"
            title={`${segment.name}: episodes ${segment.start}–${segment.end}`}
            style={{
              ...SEGMENT_STYLE[segment.importance],
              width: `${(segment.width / (total + unverified)) * 100}%`,
            }}
            className="h-full shrink-0"
          />
        ))}
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-4 text-sm font-semibold text-[#1A1714]">
        <span className="tabular-nums">Ep 1</span>
        <span className="tabular-nums text-right">
          verified through {fmt(verifiedThrough)} · aired {fmt(airedThrough)}
        </span>
      </div>

      <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-[#1A1714] sm:text-base">
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="inline-block h-[14px] w-[22px] border-2 border-[#1A1714] bg-[#1A1714]" />
          <span>Core — watch (<span className="tabular-nums">{fmt(core)}</span>)</span>
        </li>
        <li className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-block h-[14px] w-[22px] border-2 border-[#1A1714]"
            style={SEGMENT_STYLE.skippable}
          />
          <span>Skippable filler (<span className="tabular-nums">{fmt(skippable)}</span>, <span className="tabular-nums">{pct(skippable)}%</span>)</span>
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="inline-block h-[14px] w-[22px] border-2 border-[#1A1714] bg-[#2456C8]" />
          <span>G-8 — filler, watch it (<span className="tabular-nums">{fmt(recommended)}</span>
          {recommendedRange ? (
            <>
              , eps{" "}
              <span className="tabular-nums">
                {recommendedRange.start}–{recommendedRange.end}
              </span>
            </>
          ) : null}
          )</span>
        </li>
        {unverified > 0 && (
          <li className="flex items-center gap-2">
            <span aria-hidden="true" className="inline-block h-[14px] w-[22px] border-2 border-[#1A1714]" style={SEGMENT_STYLE.unverified} />
            <span>Aired, unverified (<span className="tabular-nums">{fmt(unverified)}</span>, eps <span className="tabular-nums">{fmt(verifiedThrough + 1)}–{fmt(airedThrough)}</span>)</span>
          </li>
        )}
      </ul>

      <p className="mt-4 text-lg italic text-[#2456C8] font-headline motion-safe:-rotate-1 sm:inline-block">
        G-8 is filler. Watch it anyway. Trust us on this one.
      </p>
      <div className="mt-4">
        <Link
          href="/watch-order/one-piece"
          className="inline-flex min-h-[44px] items-center border-2 border-[#1A1714] bg-white px-4 font-semibold text-[#1A1714] transition-colors hover:border-[#D92B1F] hover:text-[#D92B1F] focus-visible:outline-solid focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#2456C8] motion-reduce:transition-none"
        >
          Open the One Piece guide
        </Link>
      </div>
    </section>
  );
}
