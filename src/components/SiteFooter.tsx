import Link from "next/link";
import {
  getCurrentSeasonSlug,
  getPreviousSeasonSlug,
} from "@/lib/anilist/get-season-anime";
import { seasonLinks } from "@/lib/seo/internal-links";
import { primaryChartYear } from "@/lib/dynamic-date";

/**
 * Server-rendered internal-link cluster on every page: indexes, current
 * + previous season, about/methodology, legal. Together with the
 * /watch-order and /filler-list directories (which list every guide),
 * this leaves zero sitemap URLs orphaned.
 */
export function SiteFooter() {
  const seasons = seasonLinks(getCurrentSeasonSlug(), getPreviousSeasonSlug());
  const links = [
    { href: "/watch-order", label: "All watch order guides" },
    { href: "/filler-list", label: "All filler lists" },
    { href: `/charts/${primaryChartYear()}`, label: `Best anime of ${primaryChartYear()}` },
    { href: "/discover", label: "Discover anime by mood" },
    { href: "/charts/filler-hall-of-shame", label: "Filler Hall of Shame" },
    { href: "/news", label: "Anime news" },
    { href: "/play", label: "Play: guess the filler + Roulette" },
    { href: "/start-cold", label: "Start cold: no homework" },
    { href: "/charts/time-cost", label: "Time-cost rankings" },
    { href: "/charts/characters", label: "Character charts" },
    { href: "/charts/studios", label: "Studio charts" },
    { href: "/passport", label: "Anime Passport" },
    { href: "/court", label: "Order Court" },
    { href: "/panic", label: "Sequel Panic Room" },
    { href: "/feed.xml", label: "RSS feed" },
    ...seasons,
    { href: "/about", label: "About" },
    { href: "/methodology", label: "Methodology" },
    { href: "/privacy", label: "Privacy" },
    { href: "/terms", label: "Terms" },
  ];
  return (
    <footer className="relative z-10 border-t border-chrono-border/20 mt-16">
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-8 space-y-4">
        <nav aria-label="Site" className="flex flex-wrap gap-x-2 gap-y-1">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex min-h-[44px] items-center rounded-md px-3 text-sm font-semibold text-chrono-text-muted hover:text-white transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <nav aria-label="Community" className="flex flex-wrap gap-x-2 gap-y-1">
          {[
            { href: "https://discord.gg/xXQYPUNum", label: "Discord" },
            { href: "https://bsky.app/profile/watchorderhq.bsky.social", label: "Bluesky @watchorderhq.bsky.social" },
            { href: "https://t.me/WatchOrderHQ", label: "Telegram @WatchOrderHQ" },
            { href: "https://x.com/WatchOrderHQ", label: "X @WatchOrderHQ" },
          ].map((link) => (
            <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer"
               className="inline-flex min-h-[44px] items-center rounded-md px-3 text-sm font-semibold text-chrono-text-muted hover:text-white transition-colors">
              {link.label}
            </a>
          ))}
        </nav>
        <p className="text-xs text-chrono-text-dim">
          MyAniWatchOrder — watch-order guides &amp; filler lists only, no
          video streams. Episode data from AniList; filler ranges checked
          against AnimeFillerList.
        </p>
      </div>
    </footer>
  );
}
