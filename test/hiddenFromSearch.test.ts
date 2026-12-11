import { describe, expect, it } from "vitest";
import { HIDDEN_FROM_SEARCH, hiddenFromSearch, readHidden } from "../shared/hiddenFromSearch";
import { metaTags } from "../shared/seo";
import { pages } from "../src/prerender";

const all = pages();
const byPath = new Map(all.map((p) => [p.path, p]));

describe("hidden from search", () => {
  it("tidies addresses from the editor", () => {
    expect([...readHidden({ paths: [{ path: "https://somewhere.party/blog/x/" }, { path: "" }, { path: "/" }, {}] })]).toEqual(["/blog/x"]);
    expect([...readHidden(null)]).toEqual([]);
  });

  it("lists only pages the site has", () => {
    for (const path of HIDDEN_FROM_SEARCH) expect(byPath.has(path), `there's no page at ${path}`).toBe(true);
  });

  it("keeps listed pages out of the sitemap and tags them noindex, without a canonical", () => {
    const path = [...HIDDEN_FROM_SEARCH][0];
    if (!path) return;
    expect(hiddenFromSearch(`${path}/`)).toBe(true);
    expect(byPath.get(path)!.index).toBe(false);
    const tags = metaTags({ path, title: "T", description: "D", index: true });
    expect(tags).toContain('<meta name="robots" content="noindex" />');
    expect(tags).not.toContain("canonical");
    expect(tags).toContain("og:title");
  });

  it("leaves other pages in search", () => {
    const tags = metaTags({ path: "/destinations/riga", title: "T", description: "D", index: true });
    expect(hiddenFromSearch("/destinations/riga")).toBe(false);
    expect(tags).toContain("canonical");
    expect(tags).not.toContain("noindex");
  });
});
