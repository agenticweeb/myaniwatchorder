"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface CoverImageProps {
  src?: string | null;
  /** Title shown in the fallback placeholder; also seeds its colour. */
  title: string;
  /**
   * Defaults to "" (decorative): nearly every cover sits next to its
   * title text, so announcing "X cover" only duplicates it. Pass a
   * real alt only when no adjacent title names the image.
   */
  alt?: string;
  /** Sizing/shape classes for the slot (aspect, w/h, rounded, …). */
  className?: string;
  /** Above-the-fold cover: eager load, high fetch priority. */
  priority?: boolean;
  /** Tiny thumbnail slot: initials only, no title text in fallback. */
  compact?: boolean;
}

function initials(text: string): string {
  return (
    text
      .replace(/[^a-zA-Z0-9 ]/g, "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 3)
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 3) || "?"
  );
}

function hueFor(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h % 360;
}

/**
 * Cover art with a real fallback. Failover: direct CDN -> image proxy
 * -> styled placeholder (initials + title on a tinted ground, signal
 * bar) — never a black box or raw alt text. Empty/missing src goes
 * straight to the placeholder, so callers need no conditional.
 */
export function CoverImage({
  src,
  title,
  alt = "",
  className,
  priority = false,
  compact = false,
}: CoverImageProps) {
  const [errorCount, setErrorCount] = useState(0);
  const imgRef = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const check = () => {
      const img = imgRef.current;
      if (img && img.complete && img.naturalWidth === 0) setErrorCount((c)=>Math.min(c+1,2));
    };
    check();
    const t = setInterval(check, 400);
    const stop = setTimeout(() => clearInterval(t), 4000);
    return () => { clearInterval(t); clearTimeout(stop); };
  }, [src, errorCount]);
  useEffect(() => setErrorCount(0), [src]);

  // A caller hiding the slot (hidden sm:block) must keep hiding the
  // placeholder, so don't force a display utility over theirs.
  const callerControlsDisplay = /\bhidden\b/.test(className ?? "");

  if (!src || errorCount >= 2) {
    const hue = hueFor(title);
    return (
      <div
        {...(alt
          ? { role: "img", "aria-label": alt }
          : { "aria-hidden": true })}
        className={cn(
          "relative overflow-hidden bg-[#1c1a17] ring-1 ring-inset ring-white/10",
          className,
        )}
        style={{
          backgroundColor: `hsl(${hue} 32% 15%)`,
          boxShadow: "inset 0 -6px 0 #e63b2e",
        }}
      >
        <div className="flex h-full w-full flex-col items-center justify-center gap-1 px-2 py-2 text-center">
          <span
            className={cn(
              "font-black leading-none tracking-tight text-[#f2ead9]",
              compact ? "text-base" : "text-2xl",
            )}
          >
            {initials(title)}
          </span>
          {!compact && (
            <span className="line-clamp-3 text-[11px] font-bold leading-tight text-[#f2ead9]/80">
              {title}
            </span>
          )}
        </div>
      </div>
    );
  }

  const resolvedSrc =
    errorCount === 1
      ? `/api/image-proxy?url=${encodeURIComponent(src)}`
      : src;

  return (
    // eslint-disable-next-line @next/next/no-img-element -- AniList CDN covers with proxy failover; next/image optimizer is disabled site-wide
    <img
      ref={imgRef}
      src={resolvedSrc}
      alt={alt}
      onError={() => setErrorCount((c) => c + 1)}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      referrerPolicy="no-referrer"
      className={cn(
        "bg-[#E4DCCB] object-cover",
        !callerControlsDisplay && "block",
        className,
      )}
    />
  );
}
