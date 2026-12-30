import Link from "next/link";

const FEATURES = [
  { href: "/play", label: "Daily Game", note: "Guess the filler %", color: "#b8e62e" },
  { href: "/court", label: "Order Court", note: "Zero or UBW first?", color: "#e63b2e" },
  { href: "/passport", label: "Passport", note: "Your stamps, flexed", color: "#2e6bff" },
  { href: "/panic", label: "Panic Room", note: "Sequel drops. Catch up", color: "#ff4d8d" },
  { href: "/discover#roulette", label: "Roulette", note: "One pull. One show", color: "#7c5cff" },
  { href: "/watchlist", label: "Watchlist", note: "Your queue, counted", color: "#22c3d6" },
] as const;

/** Paper ticket-stub rail: surfaces the rooms users never found. */
export function FeatureRail() {
  return (
    <nav aria-label="Site features" className="paper-band">
      <div className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6">
        <p className="issue-header">Issue extras — every room in the house</p>
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {FEATURES.map((f) => (
            <li key={f.href} className="h-full">
              <Link
                href={f.href}
                className="flex h-full min-h-[84px] flex-col border-2 border-black bg-white/60 p-3 shadow-[4px_4px_0_#000] transition hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_#000]"
                style={{ borderTop: `8px solid ${f.color}` }}
              >
                <span className="block min-h-[2.5rem] text-base font-black uppercase leading-tight text-[#111014]">{f.label}</span>
                <span className="mono-stat mt-auto block pt-1 text-xs leading-snug text-zinc-700">{f.note}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
