import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { ProgressSync } from "@/components/ProgressSync";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { MobileBottomNav } from "@/components/MobileBottomNav";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-mono",
});

// AI Optimization (AIO) Schema Graph
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://aniwatchorder.cc";

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${siteUrl}/#organization`,
      "name": "MyAniWatchOrder",
      "url": siteUrl,
      "logo": `${siteUrl}/apple-icon.png`,
      "sameAs": [
        "https://x.com/WatchOrderHQ",
        "https://github.com/agenticweeb/myaniwatchorder"
      ]
    },
    {
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      "url": siteUrl,
      "name": "MyAniWatchOrder",
      "publisher": { "@id": `${siteUrl}/#organization` },
      "potentialAction": {
        "@type": "SearchAction",
        "target": `${siteUrl}/?q={search_term_string}`,
        "query-input": "required name=search_term_string"
      }
    },
    {
      "@type": "WebApplication",
      "@id": `${siteUrl}/#webapp`,
      "url": siteUrl,
      "name": "MyAniWatchOrder Anime Watch Order Generator",
      "applicationCategory": "EntertainmentApplication",
      "operatingSystem": "Web",
      "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" },
      "publisher": { "@id": `${siteUrl}/#organization` }
    }
  ]
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "MyAniWatchOrder — Watch Orders & Filler Lists, No Guesswork",
    template: "%s · MyAniWatchOrder",
  },
  description:
    "Spoiler-safe anime watch orders and filler lists, checked against AniList data. Watch-order guides & filler lists only — no video streams.",
  applicationName: "MyAniWatchOrder",
  alternates: {
    types: {
      "application/rss+xml": [{ url: "/feed.xml", title: "MyAniWatchOrder — Anime News + Charts" }],
    },
  },
  authors: [{ name: "agenticweeb", url: "https://x.com/WatchOrderHQ" }],
  keywords: [
    "anime watch order",
    "Fate watch order",
    "Monogatari order",
    "filler skip guide",
    "anime timeline",
    "MyAniWatchOrder",
  ],
  openGraph: {
    type: "website",
    title: "MyAniWatchOrder — Anime Watch Order Guides & Filler Lists",
    description:
      "Spoiler-safe watch orders for Fate, Monogatari, Gundam and more, with episode-level filler lists. Guides only — no video streams.",
    siteName: "MyAniWatchOrder",
    url: siteUrl,
    images: [
      {
        url: `${siteUrl}/api/og?franchise=${encodeURIComponent("Anime Watch Order Guides")}`,
        width: 1200,
        height: 630,
        alt: "MyAniWatchOrder — anime watch order guides and filler lists",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    creator: "@WatchOrderHQ",
    title: "MyAniWatchOrder — Watch Orders & Filler Lists, No Guesswork",
    description:
      "Spoiler-safe watch orders and filler lists. Guides only — no video streams.",
    images: [
      `${siteUrl}/api/og?franchise=${encodeURIComponent("Anime Watch Order Guides")}`,
    ],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#030306" },
    { media: "(prefers-color-scheme: light)", color: "#030306" },
  ],
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable} dark antialiased`}>
      <body className="bg-background text-foreground min-h-dvh relative pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0 overflow-x-hidden font-sans selection:bg-chrono-primary/30 selection:text-white">
        {/* Feed autodiscovery: explicit link because page-level
            alternates.canonical overrides layout alternates.types in
            Next metadata merging, so metadata alone never renders. */}
        <link rel="alternate" type="application/rss+xml" title="MyAniWatchOrder — Anime News + Charts" href="/feed.xml" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        <div className="fixed inset-0 kinetic-grid pointer-events-none z-0" aria-hidden="true" />
        <div className="hidden sm:block fixed top-[-15%] left-[-10%] w-[55vw] h-[55vw] max-w-[640px] rounded-full bg-chrono-primary/10 blur-[120px] pointer-events-none z-0" aria-hidden="true" />
        <div className="hidden sm:block fixed bottom-[-15%] right-[-10%] w-[50vw] h-[50vw] max-w-[560px] rounded-full bg-chrono-accent/5 blur-[110px] pointer-events-none z-0" aria-hidden="true" />
        
        <div className="relative z-10">
          <NuqsAdapter>
            <Providers>
              <ProgressSync />
              <SiteHeader />
              {children}
              <SiteFooter />
              <MobileBottomNav />
            </Providers>
          </NuqsAdapter>
        </div>
        
        {/* Microsoft Clarity (Free Heatmaps & Traffic) */}
        <script
          type="text/javascript"
          dangerouslySetInnerHTML={{
            __html: `
              (function(c,l,a,r,i,t,y){
                  c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
                  t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
                  y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
              })(window, document, "clarity", "script", "ym5c0vm1qc");
            `
          }}
        />
      </body>
    </html>
  );
}
