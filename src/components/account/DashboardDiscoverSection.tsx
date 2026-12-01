import Link from "next/link";
import { ArrowRight, Flame, Layers, Sparkles, Tv } from "lucide-react";
import { SuggestionImage } from "@/components/SuggestionImage";
import type { RecommendationCard } from "@/app/actions";
import { FILLER_LISTS } from "@/lib/seo/filler-lists";
import { SEO_FRANCHISES } from "@/lib/seo/franchises";

interface AiringShow {
  id: number;
  title: string;
  coverImage: string;
  episodes: number | null;
  nextAiringEpisode: { airingAt: number; episode: number } | null;
}

interface Props {
  sourceTitle?: string;
  recommendations: RecommendationCard[];
  airingAnime: AiringShow[];
  topGenres: string[];
}

export function DashboardDiscoverSection({
  sourceTitle,
  recommendations,
  airingAnime,
  topGenres,
}: Props) {
  const fillerShortcuts = FILLER_LISTS.slice(0, 6);

  return (
    <div className="space-y-8">
      {/* Taste Profile + Personalized Recommendations */}
      {recommendations.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-chrono-primary">
                <Sparkles className="h-3.5 w-3.5" /> Personalized for you
              </p>
              <h2 className="mt-1 text-xl font-black text-white">
                {sourceTitle ? `Because you explored ${sourceTitle}` : "Recommended starting universes"}
              </h2>
              {topGenres.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-chrono-text-dim">Your top genres:</span>
                  {topGenres.map((genre) => (
                    <span
                      key={genre}
                      className="rounded-full border border-chrono-primary/30 bg-chrono-primary/10 px-2.5 py-0.5 text-[10px] font-bold text-chrono-primary"
                    >
                      {genre}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <Link
              href="/?tab=discover"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-chrono-primary hover:text-white"
            >
              Open Discovery Library <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            {recommendations.slice(0, 6).map((rec) => {
              const seoMatch = SEO_FRANCHISES.find((f) => f.anilistId === rec.anilistId);
              const href = seoMatch ? `/watch-order/${seoMatch.slug}` : `/?id=${rec.anilistId}`;
              return (
                <Link
                  key={rec.anilistId}
                  href={href}
                  className="group glass-card overflow-hidden border border-chrono-border/30 hover:border-chrono-primary/50 transition-all flex flex-col"
                >
                  <div className="relative aspect-[2/3] bg-chrono-surface overflow-hidden">
                    <SuggestionImage
                      src={rec.imageUrl}
                      alt={rec.title}
                      franchise={rec.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    {rec.score ? (
                      <span className="absolute bottom-2 left-2 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                        ★ {rec.score.toFixed(1)}
                      </span>
                    ) : null}
                  </div>
                  <div className="p-2.5">
                    <p className="text-xs font-bold text-white group-hover:text-chrono-primary truncate">
                      {rec.title}
                    </p>
                    <p className="text-[10px] text-chrono-text-dim mt-0.5">
                      {rec.type || "TV"} · {rec.episodes ? `${rec.episodes} eps` : "Ongoing"}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Airing This Week */}
      {airingAnime.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-rose-400">
                <Flame className="h-3.5 w-3.5" /> Live seasonal tracker
              </p>
              <h2 className="mt-1 text-xl font-black text-white">Airing this week</h2>
            </div>
            <Link
              href="/watch-order"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-chrono-text-muted hover:text-white"
            >
              Browse all guides <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {airingAnime.slice(0, 6).map((show) => {
              const nextEp = show.nextAiringEpisode;
              const hoursLeft = nextEp ? Math.max(1, Math.round((nextEp.airingAt * 1000 - Date.now()) / 3600000)) : null;
              const countdown = hoursLeft !== null
                ? hoursLeft >= 24
                  ? `Ep ${nextEp!.episode} in ${Math.floor(hoursLeft / 24)}d`
                  : `Ep ${nextEp!.episode} in ${hoursLeft}h`
                : "Airing";

              return (
                <Link
                  key={show.id}
                  href={`/?id=${show.id}`}
                  className="group flex items-center gap-3 rounded-2xl border border-chrono-border/30 bg-white/[0.025] p-3 hover:border-chrono-primary/40 hover:bg-white/[0.05] transition-all"
                >
                  <div className="h-14 w-10 shrink-0 overflow-hidden rounded-lg bg-chrono-surface">
                    <SuggestionImage
                      src={show.coverImage}
                      alt={show.title}
                      franchise={show.title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-white group-hover:text-chrono-primary">
                      {show.title}
                    </p>
                    <p className="mt-1 flex items-center gap-2 text-[11px] text-chrono-text-dim">
                      <span className="inline-flex items-center gap-1 text-rose-300 font-semibold">
                        <Tv className="h-3 w-3" /> {countdown}
                      </span>
                      {show.episodes ? <span>· {show.episodes} eps</span> : null}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-chrono-text-dim group-hover:text-chrono-primary" />
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Filler-Skip Quick Access */}
      <section className="glass-card rounded-2xl border border-chrono-border/30 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-chrono-primary" />
            <h2 className="text-sm font-black uppercase tracking-wider text-white">
              Quick Filler-Skip Guides
            </h2>
          </div>
          <Link href="/filler-list" className="text-xs font-bold text-chrono-primary hover:underline">
            View all 13 →
          </Link>
        </div>
        <div className="flex flex-wrap gap-2">
          {fillerShortcuts.map((item) => (
            <Link
              key={item.slug}
              href={`/filler-list/${item.slug}`}
              className="rounded-full border border-chrono-border/40 bg-white/[0.03] px-3.5 py-1.5 text-xs font-semibold text-chrono-text-muted hover:border-chrono-primary/50 hover:text-white transition-colors"
            >
              {item.arcMap.franchiseName}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
