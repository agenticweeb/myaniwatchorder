import Link from "next/link";
import { getCharacters, getStudios } from "@/lib/charts/people-charts";
import { listChartYears } from "@/lib/charts/year-chart";
import { chartYears } from "@/lib/dynamic-date";

const tabClass = (active: boolean) =>
  `inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-sm font-bold ${
    active
      ? "border-amber-400/60 text-amber-300"
      : "border-white/15 text-zinc-200 hover:border-amber-400/60 hover:text-amber-300"
  }`;

/** Chart nav. Archive years with real data on disk ride in an Archive
 *  disclosure so 2010-2025 stays reachable without 16 pills of clutter.
 *  Empty people charts stay labelled "soon" until snapshot rows land. */
export async function ChartTabs({ current }: { current: string }) {
  const [characters, studios, allYears] = await Promise.all([
    getCharacters(), getStudios(), listChartYears(),
  ]);
  const liveYears = chartYears();
  const archiveYears = allYears.filter((y) => !liveYears.includes(y));
  const tabs: [string, string][] = [
    ...liveYears.map((y): [string, string] => [`/charts/${y}`, String(y)]),
    ["/charts/filler-hall-of-shame", "Filler Hall of Shame"],
    ["/charts/time-cost", "Time-Cost"],
    ["/charts/characters", characters.items.length > 0 ? "Characters" : "Characters · soon"],
    ["/charts/studios", studios.items.length > 0 ? "Studio Wars" : "Studio Wars · soon"],
  ];
  const currentIsArchive = archiveYears.some((y) => current === `/charts/${y}`);
  return (
    <nav aria-label="Charts" className="flex flex-nowrap items-center gap-2 overflow-x-auto whitespace-nowrap pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {tabs.map(([href, label]) => (
        <Link key={href} href={href} aria-current={href === current ? "page" : undefined}
          className={tabClass(href === current)}>
          {label}
        </Link>
      ))}
      {archiveYears.length > 0 ? (
        <details className="relative shrink-0" open={currentIsArchive || undefined}>
          <summary className={`${tabClass(currentIsArchive)} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
            Archive {archiveYears[0]}–{archiveYears[archiveYears.length - 1]} ▾
          </summary>
          <span className="mt-2 flex flex-nowrap gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {archiveYears.map((y) => (
              <Link key={y} href={`/charts/${y}`}
                aria-current={current === `/charts/${y}` ? "page" : undefined}
                className={tabClass(current === `/charts/${y}`)}>
                {y}
              </Link>
            ))}
          </span>
        </details>
      ) : null}
    </nav>
  );
}
