import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Your Watchlist — Saved Anime & Catch-Up Progress",
  description:
    "Your saved anime, watch status, and episodes left. Watch-order guides & filler lists only — no video streams.",
  alternates: { canonical: "/watchlist" },
};

export default function WatchlistLayout({ children }: { children: React.ReactNode }) {
  return children;
}
