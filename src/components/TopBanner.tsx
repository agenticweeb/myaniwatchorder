"use client";

import React, { useState } from "react";
import Link from "next/link";
import { X, Volume2, VolumeX } from "lucide-react";
import { useWatchStore } from "@/lib/store";

export function TopBanner({ guideCount, fillerCount }: { guideCount: number; fillerCount: number }) {
  const [dismissed, setDismissed] = useState(false);
  const { isAudioEnabled, toggleAudio } = useWatchStore();

  if (dismissed) return null;

  return (
    <div className="w-full bg-[#090910] border-b border-white/[0.07] py-1.5 px-4 flex items-center justify-between gap-3 text-[11px] relative z-[100]">
      <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0" aria-hidden="true" />
          <p className="truncate text-chrono-text-muted font-medium">
            <span className="font-semibold text-white">{guideCount} franchise watch orders</span>
            <span className="hidden sm:inline text-chrono-text-dim"> · {fillerCount} filler guides — no spoilers</span>
          </p>
          <Link
            href="/filler-list"
            className="hidden md:inline-flex items-center rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-mono text-chrono-primary hover:bg-white/[0.08] transition-colors shrink-0"
          >
            Filler Lists →
          </Link>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleAudio}
            className="inline-flex h-11 w-11 sm:h-7 sm:w-7 items-center justify-center rounded-md border border-white/10 bg-white/[0.03] text-chrono-text-dim hover:text-white hover:border-white/20 transition-colors cursor-pointer"
            aria-label={isAudioEnabled ? "Disable audio cues" : "Enable audio cues"}
            title={isAudioEnabled ? "Mute UI cues" : "Enable UI cues"}
          >
            {isAudioEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="inline-flex h-11 w-11 sm:h-7 sm:w-7 items-center justify-center rounded-md border border-white/10 bg-white/[0.03] text-chrono-text-dim hover:text-white hover:border-white/20 transition-colors cursor-pointer"
            aria-label="Dismiss banner"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
