/** Word-boundary truncation for share-card lines: never cut mid-word. */
export function truncateWords(text: string, max: number): string {
  const t = text.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 0 ? cut.slice(0, lastSpace) : cut).trimEnd().replace(/\s+(of|the|a|an|and|or|to|in|on|for|with)$/i, "");
}
