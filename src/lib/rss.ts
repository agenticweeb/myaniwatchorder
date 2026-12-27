/** RSS 2.0 builder. Pure + escaped; dates only from source data. */
export interface FeedEntry { title: string; link: string; guid: string; description: string; pubDate: string | null; category?: string }
export function escapeXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
export function buildRss(opts: { title: string; link: string; description: string; entries: FeedEntry[] }): string {
  const items = opts.entries.map((e) => {
    const date = e.pubDate && !Number.isNaN(Date.parse(e.pubDate))
      ? `\n      <pubDate>${new Date(e.pubDate).toUTCString()}</pubDate>` : "";
    const cat = e.category ? `\n      <category>${escapeXml(e.category)}</category>` : "";
    return `    <item>\n      <title>${escapeXml(e.title)}</title>\n      <link>${escapeXml(e.link)}</link>\n      <guid isPermaLink="false">${escapeXml(e.guid)}</guid>\n      <description>${escapeXml(e.description)}</description>${cat}${date}\n    </item>`;
  }).join("\n");
  const lastBuild = opts.entries.map((e) => e.pubDate).filter(Boolean).sort().at(-1);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n  <channel>\n    <title>${escapeXml(opts.title)}</title>\n    <link>${escapeXml(opts.link)}</link>\n    <description>${escapeXml(opts.description)}</description>\n    <language>en</language>\n    <atom:link href="${escapeXml(opts.link.replace(/\/$/, ""))}/feed.xml" rel="self" type="application/rss+xml"/>${lastBuild ? `\n    <lastBuildDate>${new Date(lastBuild).toUTCString()}</lastBuildDate>` : ""}\n${items}\n  </channel>\n</rss>\n`;
}
