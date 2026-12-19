"use client";

import { useState } from "react";
import { WandSparkles } from "lucide-react";

interface VibeSearchProps {
  onApply: (prompt: string) => void;
  interpretation?: string;
}

const EXAMPLES = [
  "something like Made in Abyss but shorter",
  "a dark mystery without harem or isekai",
  "a highly rated sci-fi from the 2010s",
];

export function VibeSearch({ onApply, interpretation }: VibeSearchProps) {
  const [value, setValue] = useState("");
  const [hint, setHint] = useState<string | null>(null);
  const submit = (prompt = value) => {
    const clean = prompt.trim().slice(0, 200);
    if (!clean) {
      setHint("Describe a mood, reference anime, or constraint first (or click an example below).");
      return;
    }
    setHint(null);
    setValue(clean);
    onApply(clean);
  };

  // Batch 6 declutter: this is a secondary discovery tool, so it no longer
  // competes with the primary search — no gradient, one quiet border,
  // more padding, and every control is a ≥44px target at ≥11px text.
  return (
    <section className="rounded-2xl border border-chrono-border/30 bg-white/[0.03] p-5 sm:p-6" aria-labelledby="vibe-search-title">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-chrono-primary/15 text-chrono-primary"><WandSparkles className="h-5 w-5" /></div>
        <div className="min-w-0 flex-1">
          <h2 id="vibe-search-title" className="text-base font-extrabold text-white">Describe what you want to watch</h2>
          <p className="mt-1 text-xs leading-relaxed text-chrono-text-dim">Vibe Search resolves references, verifies AniList metadata, and explains why each result fits.</p>
          <form className="mt-4 flex flex-col gap-2.5 sm:flex-row" onSubmit={(event) => { event.preventDefault(); submit(); }}>
            <input value={value} maxLength={200} onChange={(event) => { setValue(event.target.value); if (hint) setHint(null); }} placeholder={EXAMPLES[0]} className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-chrono-border/40 bg-black/20 px-3.5 py-3 text-sm text-white outline-none placeholder:text-chrono-text-dim focus:border-chrono-primary" aria-label="Describe the anime you want" />
            <button type="submit" className="min-h-[44px] rounded-xl bg-chrono-primary px-5 py-3 text-sm font-extrabold text-white transition-colors hover:bg-chrono-primary/90 cursor-pointer">Apply vibe</button>
          </form>
          {hint && <p role="alert" className="mt-2.5 text-xs text-amber-300">{hint}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            {EXAMPLES.map((example) => <button type="button" key={example} onClick={() => submit(example)} className="inline-flex min-h-[44px] items-center rounded-full border border-chrono-border/30 px-3.5 py-2 text-[11px] leading-snug text-chrono-text-muted hover:border-chrono-primary/50 hover:text-white">Try “{example}”</button>)}
          </div>
          {interpretation && <p className="mt-4 rounded-xl border border-chrono-primary/20 bg-chrono-primary/10 px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-violet-100">Matched: {interpretation}</p>}
        </div>
      </div>
    </section>
  );
}
