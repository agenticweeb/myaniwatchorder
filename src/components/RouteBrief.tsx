"use client";

import { Clock, Film, Play, Route } from "lucide-react";
import { SuggestionImage } from "@/components/SuggestionImage";

interface RouteEntry {
  title: string;
  imageUrl?: string;
  tier: string;
  episodeCount?: number;
  timeEstimate?: string;
  whyWatch?: string;
  trailerUrl?: string | null;
}

interface RouteBriefProps {
  franchise: string;
  summary?: string;
  firstEntry?: RouteEntry;
  totalEntries: number;
  totalEpisodes: number;
  totalTime: string;
  essentialEntries: number;
  optionalEntries: number;
  progress: number;
  onPlayTrailer: (url: string) => void;
}

export function RouteBrief({ summary, firstEntry, totalEntries, totalEpisodes, totalTime, essentialEntries, optionalEntries, progress, onPlayTrailer }: RouteBriefProps) {
  if (!firstEntry) return null;
  const trailerUrl = firstEntry.trailerUrl || null;
  return (
    <section className="relative overflow-hidden border-2 border-[#1A1714] bg-white p-4 shadow-[5px_5px_0_#1A1714] sm:p-5" aria-labelledby="route-brief-title">
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex w-full items-center gap-3 sm:w-[42%] sm:min-w-0">
          <div className="h-24 w-16 shrink-0 overflow-hidden border-2 border-[#1A1714] bg-[#FFFDF7] sm:h-20 sm:w-14">
            <SuggestionImage src={firstEntry.imageUrl} alt={firstEntry.title} franchise={firstEntry.title} priority className="h-full w-full object-cover" />
          </div>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs font-black uppercase tracking-[0.18em] text-[#D92B1F]"><Route className="h-3.5 w-3.5" /> Route brief</p>
            <h2 id="route-brief-title" className="font-headline mt-1 text-xl font-bold normal-case text-[#1A1714]">{progress === 100 ? "Journey complete" : "Your first move"}</h2>
            <p className="text-sm font-semibold sm:line-clamp-2 leading-snug text-[#1A1714]">{firstEntry.title}</p>
            <span className="mt-1 inline-flex rounded-full border border-[#2456C8] px-2 py-0.5 text-xs font-black uppercase tracking-wider text-[#2456C8]">{firstEntry.tier}</span>
          </div>
        </div>
        <div className="w-full flex-1 space-y-3 sm:w-auto sm:space-y-2">
          <p className="text-sm sm:line-clamp-3 leading-relaxed text-[#3d372f]">{firstEntry.whyWatch || summary || `Start with ${firstEntry.title} to establish the core story before the connected branches.`}</p>
          <div className="grid grid-cols-2 gap-2 text-xs font-semibold text-[#3d372f] sm:flex sm:flex-wrap sm:gap-x-4 sm:gap-y-1">
            <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-[#D92B1F]" /> {firstEntry.timeEstimate || `${firstEntry.episodeCount || 1} eps`}</span>
            <span>{essentialEntries} essential</span>
            <span>{optionalEntries} optional</span>
            <span>{totalEntries} titles · {totalEpisodes} eps</span>
          </div>
          {progress === 100 ? <p className="text-xs font-semibold text-[#2456C8]">You finished this route. Explore the next universe below.</p> : progress > 0 && <p className="text-xs font-semibold text-[#2456C8]">You are already {progress}% through this route.</p>}
        </div>
        <div className="grid w-full shrink-0 grid-cols-2 gap-2 sm:w-auto sm:flex sm:flex-col">
          {trailerUrl ? <button type="button" onClick={() => onPlayTrailer(trailerUrl)} className="btn-primary inline-flex min-h-11 items-center justify-center gap-1.5 px-3 py-2 text-xs"><Play className="h-3.5 w-3.5 fill-current" /> Preview start</button> : <a href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${firstEntry.title} official trailer`)}`} target="_blank" rel="noopener noreferrer" className="btn-secondary inline-flex min-h-11 items-center justify-center gap-1.5 px-3 py-2 text-xs"><Film className="h-3.5 w-3.5" /> Find preview</a>}
        </div>
      </div>
      <p className="relative mt-3 border-t border-[#E4DCCB] pt-3 text-center text-xs text-[#5c554b] sm:text-left">{totalTime} commitment · Preview the first move, then follow the route without hunting through five conflicting guides.</p>
    </section>
  );
}
