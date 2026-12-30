'use client';
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Newspaper, BarChart3, BookOpen, Gamepad2 } from "lucide-react";
import { primaryChartYear } from "@/lib/dynamic-date";

export function MobileBottomNav() {
  const pathname = usePathname();
  const items = [
    { label: "Discover", href: "/discover", icon: Compass },
    { label: "News", href: "/news", icon: Newspaper },
    { label: "Charts", href: `/charts/${primaryChartYear()}`, match: "/charts", icon: BarChart3 },
    { label: "Guides", href: "/watch-order", icon: BookOpen },
    { label: "Play", href: "/play", icon: Gamepad2 },
  ];
  return (
    <nav aria-label="Mobile" className="fixed inset-x-0 bottom-0 z-50 border-t-2 border-[#f2ead9]/25 bg-[#0e0e10] pb-[env(safe-area-inset-bottom)] md:hidden">
      <div className="grid grid-cols-5">
        {items.map(({ label, href, match, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith((match ?? href) + "/");
          return (
            <Link key={label} href={href} aria-current={active ? "page" : undefined}
              className={`bottom-marker flex min-h-[56px] flex-col items-center justify-center gap-0.5 font-mono text-xs font-bold uppercase tracking-wide ${active ? "text-white" : "text-zinc-400"}`}>
              <Icon className={`h-5 w-5 ${active ? "text-[#e63b2e]" : ""}`} aria-hidden />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
