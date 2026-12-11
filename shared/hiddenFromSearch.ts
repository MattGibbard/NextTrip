// Pages kept out of search results while they're improved, edited at /admin (Site > Hidden from search,
// content/site/hidden-from-search.json). They stay on the site for visitors and keep their links, but carry
// a noindex tag, no canonical, and drop out of the sitemap. Take a page off the list to put it back in search.
// test/hiddenFromSearch.test.ts checks each one is a real page.
import file from "../content/site/hidden-from-search.json";
import { cleanPath } from "./redirects";

/** Every address on the list, tidied, skipping blank rows. */
export function readHidden(raw: unknown): Set<string> {
  const rows = raw && typeof raw === "object" && Array.isArray((raw as { paths?: unknown }).paths) ? (raw as { paths: unknown[] }).paths : [];
  return new Set(
    rows
      .map((r) => (r && typeof r === "object" ? String((r as { path?: unknown }).path ?? "").trim() : ""))
      .filter(Boolean)
      .map(cleanPath)
      .filter((p) => p !== "/"),
  );
}

export const HIDDEN_FROM_SEARCH = readHidden(file);

/** Whether a page is kept out of search results for now. */
export function hiddenFromSearch(path: string): boolean {
  return HIDDEN_FROM_SEARCH.has(cleanPath(path));
}
