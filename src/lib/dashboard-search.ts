export type StoredSearchResult = {
  id: string;
  title: string;
  group: string;
  snippet: string;
  href: string;
};

type SearchRow = Record<string, unknown> & { id: string; title: string };

export function searchableText(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(searchableText).filter(Boolean).join(" ");
  if (value && typeof value === "object") {
    return Object.entries(value).filter(([key]) => key !== "id").map(([, child]) => searchableText(child)).filter(Boolean).join(" ");
  }
  return "";
}

export function matchSearchRow(row: SearchRow, fields: readonly string[], query: string): string | null {
  const term = query.toLocaleLowerCase("id-ID");
  const title = row.title.toLocaleLowerCase("id-ID");
  if (title.includes(term)) return row.title;
  for (const field of fields) {
    const text = searchableText(row[field]).replace(/\s+/g, " ").trim();
    const position = text.toLocaleLowerCase("id-ID").indexOf(term);
    if (position >= 0) return `${position > 40 ? "…" : ""}${text.slice(Math.max(0, position - 40), position + term.length + 90)}${position + term.length + 90 < text.length ? "…" : ""}`;
  }
  return null;
}
