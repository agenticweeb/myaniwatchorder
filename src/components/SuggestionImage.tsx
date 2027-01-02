'use client';

import React, { useState, useCallback, useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

type Props = {
  src?: string | null;
  alt: string;
  franchise?: string;
  className?: string;
  ratio?: 'portrait' | 'landscape' | 'square';
  /** Above-the-fold primary cover: eager load, high fetch priority. */
  priority?: boolean;
  /** Thumbnail slots get the AniList medium variant instead of large. */
  size?: 'small' | 'large';
};

/** Downgrade AniList large covers to medium for small thumbnail slots. */
export function coverVariant(src: string, size: 'small' | 'large'): string {
  if (size === 'small') return src.replace('/cover/large/', '/cover/medium/');
  return src;
}

const ASPECTS = {
  portrait:  'aspect-[2/3]',
  landscape: 'aspect-[3/2]',
  square:    'aspect-square',
};

function monogram(text: string): string {
  return text
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map(w => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 3) || '?';
}

function hueFor(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h % 360;
}

const BRAND_HUE = 258;

export function SuggestionImage({
  src,
  alt,
  franchise = '',
  className,
  ratio = 'portrait',
  priority = false,
  size = 'small',
}: Props) {
  const [errorCount, setErrorCount] = useState(0);
  const imgRef = useRef<HTMLImageElement>(null);
  const onError = useCallback(() => {
    setErrorCount(prev => Math.min(prev + 1, 2));
  }, []);
  useEffect(() => {
    const check = () => { const img = imgRef.current; if (img && img.complete && img.naturalWidth === 0) onError(); };
    check(); const t = setInterval(check, 400); const stop = setTimeout(() => clearInterval(t), 4000);
    return () => { clearInterval(t); clearTimeout(stop); };
  }, [src, errorCount, onError]);

  // Standard monogram render when both direct and proxy fail
  if (!src || errorCount >= 2) {
    const initials = monogram(franchise || alt || '?');
    const hue = (BRAND_HUE + hueFor(franchise || alt) * 0.5) % 360;
    const accentHue = (hue + 60) % 360;
    return (
      <div
        role="img"
        aria-label={`Cover for ${franchise || alt || 'unknown'}`}
        className={cn(
          ASPECTS[ratio],
          'relative grid place-items-center overflow-hidden rounded-lg',
          'bg-zinc-900 ring-1 ring-white/10',
          className
        )}
        style={{ backgroundColor: `hsl(${hue} 45% 16%)`, boxShadow: `inset 0 -18px 0 hsl(${accentHue} 70% 32%)` }}
      >
        <span
          className="relative font-bold tracking-tight text-white/90 select-none animate-fade-in text-lg"
        >
          {initials}
        </span>
      </div>
    );
  }

  // Failover architecture:
  // Tier 1: Load direct CDN image with referrer blockers
  // Tier 2: Fetch image through server-side proxy
  const sizedSrc = coverVariant(src, size);
  const resolvedSrc = errorCount === 1
    ? `/api/image-proxy?url=${encodeURIComponent(sizedSrc)}`
    : sizedSrc;

  return (
    // eslint-disable-next-line @next/next/no-img-element -- AniList CDN covers with proxy failover; next/image optimizer is disabled site-wide
    <img
      ref={imgRef}
      src={resolvedSrc}
      alt={alt}
      onError={onError}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      referrerPolicy="no-referrer"
      className={cn(ASPECTS[ratio], 'object-cover rounded-lg', className)}
    />
  );
}
