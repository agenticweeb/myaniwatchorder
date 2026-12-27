"use client";

import { useState } from "react";

/** Share kit: X / Bluesky / Telegram / Pinterest intents + copy link.
 *  pinImage = absolute vertical card URL for Pinterest media param. */
export function ShareBar({
  title,
  url,
  pinImage,
}: {
  title: string;
  url: string;
  pinImage?: string;
}) {
  const [copied, setCopied] = useState(false);
  const text = encodeURIComponent(title);
  const link = encodeURIComponent(url);
  const links = [
    { label: "Post on X", href: `https://x.com/intent/post?text=${text}&url=${link}` },
    { label: "Bluesky", href: `https://bsky.app/intent/compose?text=${encodeURIComponent(`${title} ${url}`)}` },
    { label: "Telegram", href: `https://t.me/share/url?url=${link}&text=${text}` },
    ...(pinImage
      ? [{ label: "Pin it", href: `https://www.pinterest.com/pin/create/button/?url=${link}&media=${encodeURIComponent(pinImage)}&description=${text}` }]
      : []),
  ];
  return (
    <div className="flex w-full min-w-0 max-w-full flex-nowrap items-center gap-2 overflow-x-auto whitespace-nowrap pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Share this page">
      <span className="shrink-0 text-xs font-black uppercase tracking-widest text-zinc-500">
        Start a fight:
      </span>
      {links.map((l) => (
        <a
          key={l.label}
          href={l.href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] shrink-0 items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200 transition-colors hover:border-amber-400/60 hover:text-amber-300"
        >
          {l.label}
        </a>
      ))}
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
          } catch {
            setCopied(false);
          }
        }}
        className="inline-flex min-h-[44px] shrink-0 items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200 transition-colors hover:border-amber-400/60 hover:text-amber-300"
      >
        {copied ? "Copied ✓" : "Copy link"}
      </button>
    </div>
  );
}
