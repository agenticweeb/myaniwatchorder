import Link from "next/link";
import { ArrowLeft, Compass, Search } from "lucide-react";

export default function NotFound() {
  return (
    <main className="min-h-dvh flex items-center justify-center px-6 py-16">
      <div className="ticket-card max-w-md w-full p-8 text-center space-y-5 border border-chrono-border/40">
        <p className="text-xs font-black uppercase tracking-[0.25em] text-chrono-primary">
          404 · Not Found
        </p>
        <h1 className="page-title font-extrabold text-white">
          This timeline doesn&apos;t exist
        </h1>
        <p className="text-sm text-chrono-text-muted leading-relaxed">
          The page or watch-order guide you requested could not be found. Search any anime on the homepage or browse our curated franchise guides.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <Link href="/" className="btn-primary text-xs px-4 py-2.5">
            <Search className="w-4 h-4" />
            Search Any Anime
          </Link>
          <Link href="/watch-order" className="btn-secondary text-xs px-4 py-2.5">
            <Compass className="w-4 h-4" />
            All Watch Orders
          </Link>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-chrono-text-dim hover:text-white transition-colors pt-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Home
        </Link>
      </div>
    </main>
  );
}
