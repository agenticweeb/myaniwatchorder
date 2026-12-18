"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, GitBranch, Layers, ShieldCheck } from "lucide-react";

const ease = [0.16, 1, 0.3, 1] as const;

const METRICS = [
  {
    icon: ShieldCheck,
    code: "01",
    label: "Curated Ground Truth",
    value: "Franchise Guides",
    detail: "Checked against AniList relation graphs; entries come from the database, not a model's memory.",
    href: "/watch-order",
  },
  {
    icon: Layers,
    code: "02",
    label: "Arc-Level Filler Maps",
    value: "Long-Runners",
    detail: "Exact canon vs filler ranges for One Piece, Naruto, Bleach & Gintama.",
    href: "/filler-list",
  },
  {
    icon: GitBranch,
    code: "03",
    label: "Skip What's Optional",
    value: "Canon, OVAs & Movies Tagged",
    detail: "Release, chronological, or optimal paths with exact finish-date math.",
    href: "/methodology",
  },
] as const;

export function CinematicHero({ guideCount, fillerCount }: { guideCount?: number; fillerCount?: number }) {
  return (
    <section
      className="relative max-w-5xl mx-auto pt-2 sm:pt-4"
      aria-labelledby="chrono-hero-heading"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        {/* Left: Asymmetric editorial display */}
        <motion.div
          initial={false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease }}
          className="lg:col-span-7 flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0b0b13]/80 p-6 sm:p-8 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]"
        >
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-mono text-chrono-text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-chrono-primary" aria-hidden="true" />
              <span>CURATED WATCH ORDERS &amp; FILLER MAPS</span>
            </div>

            <h2
              id="chrono-hero-heading"
              className="text-4xl sm:text-5xl font-black tracking-[-0.03em] leading-[1.03] text-white"
            >
              Stop guessing.{" "}
              <span className="text-chrono-primary block sm:inline">Watch it right.</span>
            </h2>

            <p className="text-sm sm:text-base text-chrono-text-muted leading-relaxed max-w-xl">
              Untangle multi-route universes, separate canon from filler, and calculate exact finish dates from your real weekly pace — without spoilers.
            </p>
          </div>

          <div className="mt-6 pt-5 border-t border-white/[0.07] flex flex-wrap items-center gap-3 text-xs">
            <Link
              href="/watch-order"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] px-4 py-2 font-semibold text-white hover:bg-white/[0.1] hover:border-white/20 transition-all"
            >
              Browse {guideCount ?? ""} Guides
              <ArrowUpRight className="w-3.5 h-3.5 text-chrono-primary" />
            </Link>
            <Link
              href="/filler-list"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-transparent px-3 py-2 font-semibold text-chrono-text-muted hover:text-white transition-colors"
            >
              Filler Episode Tables
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </motion.div>

        {/* Right: Stacked precision telemetry cards */}
        <motion.div
          initial={false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.08, ease }}
          className="lg:col-span-5 flex flex-col gap-3"
        >
          {METRICS.map(({ icon: Icon, code, label, value, detail, href }) => (
            <Link
              key={code}
              href={href}
              className="group glass-card flex-1 p-4 flex items-start gap-3.5 hover:-translate-y-0.5 active:scale-[0.99]"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-chrono-primary group-hover:border-chrono-primary/40 transition-colors">
                <Icon className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-chrono-text-dim tabular-data">
                    {code} · {label}
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-chrono-text-dim opacity-0 group-hover:opacity-100 group-hover:text-chrono-primary transition-all" />
                </div>
                <p className="mt-0.5 text-sm font-bold text-white tabular-data">{code === "01" && guideCount ? `${guideCount} ${value}` : code === "02" && fillerCount ? `${fillerCount} ${value}` : value}</p>
                <p className="mt-1 text-xs text-chrono-text-dim leading-snug">{detail}</p>
              </div>
            </Link>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
