import Link from "next/link";
import { getCharacters, getStudios } from "@/lib/charts/people-charts";

/** Chart nav. Empty people charts stay labelled "soon" until real snapshot rows land. */
export async function ChartTabs({ current }: { current: string }) {
  const [characters, studios] = await Promise.all([getCharacters(), getStudios()]);
  const tabs: [string, string][] = [
    ["/charts/2026", "2026"],
    ["/charts/2027", "2027"],
    ["/charts/filler-hall-of-shame", "Filler Hall of Shame"],
    ["/charts/time-cost", "Time-Cost"],
    ["/charts/characters", characters.items.length > 0 ? "Characters" : "Characters · soon"],
    ["/charts/studios", studios.items.length > 0 ? "Studio Wars" : "Studio Wars · soon"],
  ];
  return (
    <nav aria-label="Charts" className="flex flex-wrap gap-2">
      {tabs.map(([href, label]) => (
        <Link
          key={href}
          href={href}
          aria-current={href === current ? "page" : undefined}
          className={`inline-flex min-h-[44px] items-center rounded-full border px-4 text-sm font-bold ${
            href === current
              ? "border-amber-400/60 text-amber-300"
              : "border-white/15 text-zinc-200 hover:border-amber-400/60 hover:text-amber-300"
          }`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
