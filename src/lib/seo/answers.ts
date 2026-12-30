/** Answer-first blocks + FAQ schema builders. Blocks run 40-60
 *  words: direct answer first, numbers second, caveat last — the
 *  shape AI answers and featured snippets lift. Question H2s use
 *  Reddit phrasing ("what order do I watch X in?"). */

export function faqSchema(qas: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: qas.map(({ q, a }) => ({
      "@type": "Question", name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };
}

export function itemListSchema(name: string, url: string, items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList", name, url,
    numberOfItems: items.length,
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem", position: i + 1, name: item.name, url: item.url,
    })),
  };
}

export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}
