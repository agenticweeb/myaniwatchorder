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
    <nav aria-label="Mobile" className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-black/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
      <div className="grid grid-cols-5">
        {items.map(({ label, href, match, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith((match ?? href) + "/");
          return (
            <Link key={label} href={href} aria-current={active ? "page" : undefined}
              className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-xs font-bold ${active ? "text-amber-300" : "text-zinc-300"}`}>
              <Icon className="h-5 w-5" aria-hidden />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
