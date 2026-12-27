'use client';

import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { Clock } from "lucide-react";
import { HeaderActions } from "@/components/HeaderActions";
import { primaryChartYear } from "@/lib/dynamic-date";

const NAV = [
  { label: "Discover", href: "/discover" },
  { label: "News", href: "/news" },
  { label: "Charts", href: "__CHARTS__" },
  { label: "Guides", href: "/watch-order" },
  { label: "Play", href: "/play" },
  { label: "Watchlist", href: "/watchlist" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const chartsHref = `/charts/${primaryChartYear()}`;
  return (
    <header className="sticky top-0 z-50 h-16 border-b border-white/10 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" className="flex min-h-[44px] shrink-0 items-center gap-2.5" aria-label="MyAniWatchOrder home">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-chrono-primary shadow-lg shadow-chrono-primary/25" aria-hidden="true">
            <Clock className="h-4 w-4 text-white" />
          </span>
          <span className="leading-none">
            <span className="block text-sm font-extrabold tracking-tight text-white">MyAniWatchOrder</span>
            <span className="mt-0.5 hidden text-xs font-semibold uppercase tracking-widest text-[#a8a3b8] sm:block">Watch Orders, No Filler</span>
          </span>
        </Link>
        <nav aria-label="Primary" className="hidden items-center gap-0.5 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.label}
              href={item.href === "__CHARTS__" ? chartsHref : item.href}
              aria-current={pathname === (item.href === "__CHARTS__" ? chartsHref : item.href) || pathname.startsWith((item.href === "__CHARTS__" ? "/charts" : item.href) + "/") ? "page" : undefined}
              className={`inline-flex min-h-[44px] items-center rounded-full px-2 text-xs lg:px-3 lg:text-sm font-semibold transition-colors hover:bg-white/5 hover:text-white ${pathname === (item.href === "__CHARTS__" ? chartsHref : item.href) || pathname.startsWith((item.href === "__CHARTS__" ? "/charts" : item.href) + "/") ? "bg-white/10 text-white" : "text-zinc-300"}`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <Suspense fallback={<div className="h-8 w-28 rounded-full skeleton" />}>
          <HeaderActions />
        </Suspense>
      </div>
    </header>
  );
}
