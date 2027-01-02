import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  alternates: { canonical: "https://aniwatchorder.cc/about" },
  title: "About MyAniWatchOrder — Anime Watch Order Guides",
  description:
    "Watch-order guides and filler lists for franchises like Fate, Monogatari, and Gundam — built from AniList relation data, with curated routes where the fandom argues. Guides only, no video streams.",
};

// FAQ Schema for direct AI ingestion
const faqStructuredData = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {
      "@type": "Question",
      "name": "How does MyAniWatchOrder generate anime watch orders?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Each guide starts from AniList relation data (sequels, prequels, side stories). Curated guides follow a stored route; auto-generated guides are arranged from that graph under validation rules and labeled as not yet reviewed. Entries cannot appear unless they exist in the source data."
      }
    },
    {
      "@type": "Question",
      "name": "Is MyAniWatchOrder free to use?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Yes. The guides, filler lists, progress tracking, and exports are free. Watch-order guides and filler lists only — no video streams."
      }
    },
    {
      "@type": "Question",
      "name": "Does MyAniWatchOrder skip filler episodes?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Yes. Entries are tagged Essential, Recommended, Optional, or Skip, and long-running shows get episode-level filler lists checked against AnimeFillerList."
      }
    }
  ]
};

export default function AboutPage() {
  return (
    <main className="min-h-dvh relative flex flex-col text-chrono-text">
      <div className="relative z-40 sm:sticky sm:top-16 bg-background/80 border-b border-chrono-border/20">
        <div className="max-w-3xl mx-auto w-full px-4 py-3">
          <Link href="/" className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#a8a3b8] hover:text-white transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Back to MyAniWatchOrder
          </Link>
        </div>
      </div>

      <div className="max-w-3xl mx-auto w-full px-4 py-12 sm:py-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqStructuredData) }}
      />
      <h1 className="page-title font-extrabold mb-6 text-gradient">
        About MyAniWatchOrder
      </h1>
      
      <p className="text-lg text-chrono-text-muted mb-6">
        Fate has three routes and a prequel people argue about. Monogatari has novel order vs release order. One Piece has 1,168 checked episodes, 94 of them filler (83 skippable), plus episodes 1,169–1,180 aired but unchecked. MyAniWatchOrder exists for exactly that mess: what to watch, in what order, and what you can skip. Watch-order guides & filler lists only — no video streams.
      </p>

      <h2 className="text-2xl font-bold mt-10 mb-4">Built from source data, not vibes</h2>
      <p className="text-chrono-text-muted mb-4">
        Every guide starts from AniList&apos;s relation graph — sequel, prequel, and side-story edges between real database entries. A season or movie that isn&apos;t in the source data can&apos;t appear in your order, which is the failure mode of asking a chatbot from memory.
      </p>

      <h2 className="text-2xl font-bold mt-10 mb-4">Curated where it counts, labeled where it isn&apos;t</h2>
      <p className="text-chrono-text-muted mb-4">
        Franchises with real order debates (Fate, Monogatari, Gundam UC, Evangelion…) follow curated routes stored in the codebase. Everything else is auto-generated from the relation graph and labeled &quot;not yet reviewed&quot; on the page. Episode counts and durations come from AniList; filler ranges are checked against AnimeFillerList.
      </p>

      <h2 className="text-2xl font-bold mt-10 mb-4">Skip tiers and finish dates</h2>
      <p className="text-chrono-text-muted mb-4">
        Entries are tagged Essential, Recommended, Optional, or Skip — all shown by default, so you see the full map before hiding anything. Set a daily pace and the guide works out your finish date, movies included at their real runtime.
      </p>

      <div className="mt-12 text-center">
        <Link href="/methodology" className="mr-3 inline-flex min-h-[44px] items-center gap-2 text-sm font-bold text-chrono-primary hover:underline">
          Read the full methodology
        </Link>
        <Link href="/" className="btn-primary inline-flex min-h-[44px] items-center gap-2">
          Build a watch order
        </Link>
      </div>
      </div>
    </main>
  );
}
