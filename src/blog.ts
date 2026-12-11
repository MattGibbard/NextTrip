// The blog: articles about deciding where to go, at /blog/<slug>. Each post is a JSON file in
// content/blog, written in the editor at /admin. Like the guides, every page knows enough about each
// post to link to it (scripts/destination-cards.mjs), and a post's words load on its own page.
import { PAGES, SITE, postPath } from "../shared/seo";
import type { Meta } from "../shared/seo";
import { plainText } from "./infoPages";
import { imageUrl } from "./photos";
import { BLOG_TAGS, TAG_INDEX_MIN, isBlogTag, tagInSentence, tagPath } from "./blogTags";
import type { BlogTag } from "./blogTags";
import type { MonthRating } from "./months";

/** The people who write the posts. */
export const AUTHORS = ["Matt", "Brogan"] as const;

/** A post's cover photo: its own, or a guide's photo with the guide it came from. */
export interface Cover {
  /** The guide the photo came from, or empty for the post's own photo. */
  guide: string;
  image: string;
  alt: string;
  size?: [number, number];
}

/** What every page knows about each post: enough to link to it, find related posts and show its photo. */
export interface PostCard {
  slug: string;
  published: boolean;
  title: string;
  /** When it was first published, as YYYY-MM-DD. Newest posts come first. */
  date: string;
  /** When its advice was last checked or changed in a way readers should know about, as YYYY-MM-DD, if it has been. */
  updated: string;
  /** One or two sentences under the heading, on the blog's front page and in search results. */
  intro: string;
  seo_title: string;
  /** Who wrote it, one of AUTHORS, or empty for the site itself. */
  author: string;
  tags: BlogTag[];
  /** The UK or Irish airport an airport post is about, e.g. MAN, for its departures board and its links to the airport's guide and other posts. Empty for other posts. */
  airport: string;
  /** The guides and hubs it links to, by slug (worked out by scripts/destination-cards.mjs). */
  guides: string[];
  hubs: string[];
  cover?: Cover;
}

/** A guide a post is about, with what its booking links and departures board need (scripts/destination-cards.mjs). */
export interface PostPlace {
  slug: string;
  name: string;
  country: string;
  country_code: string;
  lat: number | null;
  lon: number | null;
  to_code: string;
  image: string;
  image_alt: string;
  image_size: [number, number] | null;
  months: { code: string; rating: MonthRating }[];
}

/** One part of a post under its heading. */
export interface Section {
  heading: string;
  text: string;
  /** Its own photo (public/images/blog), with a description and an optional caption. */
  image: string;
  image_alt: string;
  image_caption: string;
  image_size: [number, number] | null;
}

export interface Post extends PostCard {
  seo_description: string;
  /** The guides it's about: its cover photo's guide, then the ones it links to, in order. */
  places: PostPlace[];
  /**
   * Each section's text is short paragraphs, "- " lists, **bold** and [links](/somewhere), as on the content pages,
   * plus Tip:/Watch out:/Local knowledge: boxes and "|" tables. A section may have its own photo, shown after its words.
   */
  sections: Section[];
  faqs: { question: string; answer: string }[];
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === "object") : []);
const strings = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);
// The editor's date picker may add a time; only the day matters.
const day = (v: unknown) => {
  const d = str(v).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : "";
};

function readCover(v: unknown): Cover | undefined {
  if (!v || typeof v !== "object") return undefined;
  const c = v as Record<string, unknown>;
  const size = Array.isArray(c.size) && c.size.length === 2 && c.size.every((n) => typeof n === "number") ? (c.size as [number, number]) : undefined;
  return str(c.image) ? { guide: str(c.guide), image: str(c.image), alt: str(c.alt), ...(size ? { size } : {}) } : undefined;
}

/**
 * Turns a file from the editor into a post, filling gaps rather than breaking the build over a missing
 * field. The guides it links to and its cover photo are only on its card (see withCard).
 */
export function readPost(slug: string, raw: Record<string, unknown>): Post {
  const date = day(raw.date);
  const updated = day(raw.updated);
  const author = str(raw.author);
  return {
    slug,
    published: raw.published === true,
    title: str(raw.title) || slug,
    date,
    updated: updated > date ? updated : "",
    intro: str(raw.intro),
    seo_title: str(raw.seo_title),
    author: (AUTHORS as readonly string[]).includes(author) ? author : "",
    tags: [...new Set(strings(raw.tags).filter(isBlogTag))],
    guides: strings(raw.guides),
    hubs: strings(raw.hubs),
    cover: readCover(raw.cover),
    seo_description: str(raw.seo_description),
    airport: /^[A-Za-z]{3}$/.test(str(raw.airport)) ? str(raw.airport).toUpperCase() : "",
    places: list(raw.places).map(readPlace),
    sections: list(raw.sections)
      .map((s): Section => ({
        heading: str(s.heading),
        text: str(s.text),
        image: str(s.image),
        image_alt: str(s.image_alt),
        image_caption: str(s.image_caption),
        image_size: size(s.image_size),
      }))
      .filter((s) => s.heading || s.text),
    faqs: list(raw.faqs)
      .map((f) => ({ question: str(f.question), answer: str(f.answer) }))
      .filter((f) => f.question && f.answer),
  };
}

const size = (v: unknown) => (Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number") ? (v as [number, number]) : null);

function readPlace(p: Record<string, unknown>): PostPlace {
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  return {
    slug: str(p.slug),
    name: str(p.name),
    country: str(p.country),
    country_code: str(p.country_code),
    lat: num(p.lat),
    lon: num(p.lon),
    to_code: str(p.to_code),
    image: str(p.image),
    image_alt: str(p.image_alt),
    image_size: size(p.image_size),
    months: list(p.months).map((m) => ({ code: str(m.code), rating: m.rating === "best" || m.rating === "good" ? m.rating : "quiet" })),
  };
}

/** A post in full, with what only its card knows: the guides it links to and its cover photo. */
export function withCard(p: Post): Post {
  const card = findPost(p.slug);
  return card ? { ...p, guides: card.guides, hubs: card.hubs, cover: card.cover } : p;
}

const slugOf = (path: string) => path.replace(/^.*\/|\.json(\?.*)?$/g, "");

const cards = import.meta.glob<Record<string, unknown>>("/content/blog/*.json", { eager: true, query: "?card", import: "default" });
// In full, with the guides it's about (scripts/destination-cards.mjs).
const files = import.meta.glob<Record<string, unknown>>("/content/blog/*.json", { query: "?post", import: "default" });

/** Every published post, newest first. */
export const POSTS: PostCard[] = Object.entries(cards)
  .map(([path, raw]): PostCard => {
    const { seo_description: _d, sections: _s, faqs: _f, places: _p, ...card } = readPost(slugOf(path), raw);
    return card;
  })
  .filter((p) => p.published)
  .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, "en-GB"));

export function findPost(slug: string): PostCard | undefined {
  return POSTS.find((p) => p.slug === slug);
}

const loaded = new Map<string, Post>();

/** A published post in full, once loadPost() has fetched it. */
export function loadedPost(slug: string): Post | undefined {
  return loaded.get(slug);
}

/** Fetches a published post in full. Undefined when there's no such post. */
export async function loadPost(slug: string): Promise<Post | undefined> {
  const load = findPost(slug) && files[`/content/blog/${slug}.json`];
  if (!load) return undefined;
  const p = loaded.get(slug) ?? withCard(readPost(slug, await load()));
  loaded.set(slug, p);
  return p;
}

/** Whether a section is a post's opening "The short answer" (or "The short version"), shown as a box. */
export function isShortAnswer(s: { heading: string }): boolean {
  return /^the short (answer|version)$/i.test(s.heading.trim());
}

/** A photo inside a post: the section's own, or a guide's that the section links to. */
export interface PostPhoto {
  image: string;
  alt: string;
  size: [number, number] | null;
  caption: string;
  /** The guide it came from, and its name, for the caption's link. Empty for the section's own photo. */
  guide: string;
  name: string;
}

/**
 * The photos shown after each section. A section's own photo always shows. Otherwise the first section to
 * link a guide shows that guide's photo (two side by side when it links two), as long as the section
 * before had no photo, so there's a picture every screen or two without one after every section. The
 * opening short answer has none: places it links show with the section after it. The cover's guide is
 * skipped, and no guide's photo shows twice.
 */
export function sectionPhotos(post: Post): PostPhoto[][] {
  const shown = new Set(post.cover?.guide ? [post.cover.guide] : []);
  let last = -2;
  // Places the short answer links to show with the section after it.
  let fromAnswer: string[] = [];
  return post.sections.map((s, i) => {
    if (s.image) {
      last = i;
      return [{ image: s.image, alt: s.image_alt, size: s.image_size, caption: s.image_caption, guide: "", name: "" }];
    }
    const links = [...s.text.matchAll(/\]\(\/destinations\/([a-z0-9-]+)\)/g)].map((m) => m[1]);
    if (i === 0 && isShortAnswer(s)) {
      fromAnswer = links;
      return [];
    }
    if (i - last < 2) return [];
    const linked = [...new Set([...fromAnswer, ...links])];
    fromAnswer = [];
    const places = linked
      .filter((slug) => !shown.has(slug))
      .map((slug) => post.places.find((p) => p.slug === slug))
      .filter((p): p is PostPlace => !!p?.image)
      .slice(0, 2);
    if (places.length === 0) return [];
    last = i;
    places.forEach((p) => shown.add(p.slug));
    return places.map((p) => ({ image: p.image, alt: p.image_alt, size: p.image_size, caption: "", guide: p.slug, name: p.name }));
  });
}

/** A post's title in search results and the browser tab. */
export function postTitle(p: PostCard): string {
  return `${p.seo_title || p.title} | somewhere🎉`;
}

/** "12 October 2026". */
export function postDate(date: string): string {
  if (!date) return "";
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

const ORG = { "@type": "Organization", name: "somewhere🎉", url: `${SITE}/` };

/** Who wrote a post, for search results: the person, or the site itself. */
function authorData(p: PostCard) {
  return p.author ? { "@type": "Person", name: p.author } : ORG;
}

/** The share image for a post: its cover photo, or the site's own. */
function postImage(p: PostCard): string {
  return p.cover ? imageUrl(p.cover.image) : `${SITE}/og.png`;
}

/** Title, description and search-result data for a post. `updated` is when its file last changed, as an ISO date, if known. */
export function postMeta(p: Post, updated?: string): Meta {
  const url = SITE + postPath(p.slug);
  const description = p.seo_description || p.intro;
  const modified = [p.date, p.updated, updated ?? ""].sort().pop() || undefined;
  const jsonLd: unknown[] = [
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: p.title,
      description,
      url,
      mainEntityOfPage: url,
      image: p.cover
        ? { "@type": "ImageObject", url: postImage(p), ...(p.cover.size ? { width: p.cover.size[0], height: p.cover.size[1] } : {}), ...(p.cover.alt ? { caption: p.cover.alt } : {}) }
        : postImage(p),
      ...(p.date ? { datePublished: p.date } : {}),
      ...(modified ? { dateModified: modified } : {}),
      ...(p.tags.length ? { keywords: p.tags.map((t) => BLOG_TAGS[t]).join(", "), articleSection: BLOG_TAGS[p.tags[0]] } : {}),
      inLanguage: "en-GB",
      author: authorData(p),
      publisher: { ...ORG, logo: { "@type": "ImageObject", url: `${SITE}/icon-512.png` } },
      isPartOf: { "@type": "Blog", name: "somewhere🎉 blog", url: SITE + PAGES.blog.path },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
        { "@type": "ListItem", position: 2, name: "Blog", item: SITE + PAGES.blog.path },
        { "@type": "ListItem", position: 3, name: p.title, item: url },
      ],
    },
  ];
  if (p.faqs.length) {
    jsonLd.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: p.faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: plainText(f.answer) } })),
    });
  }
  return {
    path: postPath(p.slug),
    title: postTitle(p),
    description,
    index: true,
    type: "article",
    published: p.date || undefined,
    updated: modified,
    image: postImage(p),
    ...(p.cover ? { imageAlt: p.cover.alt || undefined, imageSize: p.cover.size } : { imageSize: [1200, 630] as [number, number] }),
    jsonLd,
  };
}

/** A post as an item in a list, for search results. */
function postItem(p: PostCard) {
  return {
    "@type": "BlogPosting",
    headline: p.title,
    url: SITE + postPath(p.slug),
    ...(p.date ? { datePublished: p.date } : {}),
    image: postImage(p),
    author: authorData(p),
  };
}

// Tags

/** Posts with this tag, newest first. */
export function postsTagged(tag: BlogTag): PostCard[] {
  return POSTS.filter((p) => p.tags.includes(tag));
}

/** The tags in use, with how many posts have each, most used first. */
export function usedTags(): { tag: BlogTag; count: number }[] {
  const counts = new Map<BlogTag, number>();
  for (const p of POSTS) for (const t of p.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || BLOG_TAGS[a.tag].localeCompare(BLOG_TAGS[b.tag], "en-GB"));
}

// Lists of posts: the blog's front page and each tag's page, a page of PAGE_SIZE posts at a time.

/** How many posts each page of the blog or a tag shows. */
export const PAGE_SIZE = 12;

/** One page of posts: all posts, or a tag's, newest first. */
export interface Listing {
  tag: BlogTag | null;
  /** Which page, from 1, and how many there are. */
  page: number;
  pages: number;
  posts: PostCard[];
  /** How many posts there are across every page. */
  total: number;
}

function makeListing(tag: BlogTag | null, page: number): Listing | null {
  const all = tag ? postsTagged(tag) : POSTS;
  const pages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  if (!Number.isInteger(page) || page < 1 || page > pages || (tag && all.length === 0)) return null;
  return { tag, page, pages, posts: all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: all.length };
}

/**
 * The page of posts a page name stands for: "blog" and "blog:2", or "tag:city-breaks" and
 * "tag:city-breaks:2". Null for anything else, a tag nobody uses, or a page past the end. Page 1
 * only has the short address, so "blog:1" isn't a page.
 */
export function listing(page: string | null | undefined): Listing | null {
  if (page === "blog") return makeListing(null, 1);
  const b = page?.match(/^blog:(\d+)$/);
  if (b) return Number(b[1]) > 1 ? makeListing(null, Number(b[1])) : null;
  const t = page?.match(/^tag:([a-z0-9-]+)(?::(\d+))?$/);
  if (!t || !isBlogTag(t[1])) return null;
  if (t[2] && Number(t[2]) < 2) return null;
  return makeListing(t[1], t[2] ? Number(t[2]) : 1);
}

/** Every page of posts, with its page name, for the build to write. */
export function listings(): (Listing & { id: string })[] {
  const out: (Listing & { id: string })[] = [];
  for (const tag of [null, ...usedTags().map((t) => t.tag)]) {
    const first = makeListing(tag, 1)!;
    for (let page = 1; page <= first.pages; page++) {
      const id = tag ? (page > 1 ? `tag:${tag}:${page}` : `tag:${tag}`) : page > 1 ? `blog:${page}` : "blog";
      out.push({ ...makeListing(tag, page)!, id });
    }
  }
  return out;
}

/** The address of a page of posts. */
export function listingPath(tag: BlogTag | null, page: number): string {
  if (tag) return tagPath(tag, page);
  return page > 1 ? `${PAGES.blog.path}/page/${page}` : PAGES.blog.path;
}

/** A page of posts' title in search results and the browser tab. */
export function listingTitle(l: Pick<Listing, "tag" | "page">): string {
  if (!l.tag) return l.page > 1 ? `Holiday ideas and advice: the somewhere🎉 blog, page ${l.page}` : PAGES.blog.title;
  return `${BLOG_TAGS[l.tag]}: articles and advice${l.page > 1 ? `, page ${l.page}` : ""} | somewhere🎉`;
}

/**
 * Title, description and search-result data for a page of posts. Every page has its own address, so
 * search engines can follow the Older links to every post. Only the first page of the blog and of each tag
 * goes in search results, and a tag with only a couple of posts stays out until it fills up.
 */
export function listingMeta(l: Listing): Meta {
  const path = listingPath(l.tag, l.page);
  const url = SITE + path;
  const pageNote = l.page > 1 ? ` Page ${l.page} of ${l.pages}.` : "";
  const crumbs = [
    { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
    { "@type": "ListItem", position: 2, name: "Blog", item: SITE + PAGES.blog.path },
    ...(l.tag ? [{ "@type": "ListItem", position: 3, name: BLOG_TAGS[l.tag], item: SITE + tagPath(l.tag) }] : []),
  ];
  if (!l.tag) {
    return {
      ...PAGES.blog,
      // Later pages are only lists of links to posts, so they stay out of search results; search engines still
      // follow their links, and every post is in the sitemap.
      index: l.page === 1,
      path,
      title: listingTitle(l),
      description: PAGES.blog.description + pageNote,
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "Blog",
          name: "somewhere🎉 blog",
          description: PAGES.blog.description,
          url: SITE + PAGES.blog.path,
          inLanguage: "en-GB",
          publisher: ORG,
          blogPost: l.posts.map(postItem),
        },
        ...(l.page > 1 ? [{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: crumbs }] : []),
      ],
    };
  }
  const label = BLOG_TAGS[l.tag];
  const first = (l.page - 1) * PAGE_SIZE;
  return {
    path,
    title: listingTitle(l),
    description: `Articles about ${tagInSentence(l.tag)} from the somewhere🎉 blog: ideas and advice for choosing where to go on holiday and planning the trip.${pageNote}`,
    index: l.page === 1 && l.total >= TAG_INDEX_MIN,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: `${label} articles`,
        url,
        inLanguage: "en-GB",
        isPartOf: { "@type": "Blog", name: "somewhere🎉 blog", url: SITE + PAGES.blog.path },
        mainEntity: { "@type": "ItemList", itemListElement: l.posts.map((p, i) => ({ "@type": "ListItem", position: first + i + 1, url: SITE + postPath(p.slug), name: p.title })) },
      },
      { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: crumbs },
    ],
  };
}

// Links between posts, guides and hubs

const overlap = (a: string[], b: string[]) => a.filter((x) => b.includes(x)).length;

/** Other posts on the same subject: sharing guides counts most, then tags. Newest posts fill any gaps. */
export function relatedPosts(post: PostCard, n: number): PostCard[] {
  const others = POSTS.filter((p) => p.slug !== post.slug);
  const score = (p: PostCard) => 2 * overlap(p.guides, post.guides) + 2 * overlap(p.hubs, post.hubs) + overlap(p.tags, post.tags);
  const ranked = others
    .map((p, i) => ({ p, i, s: score(p) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.p);
  return [...ranked, ...others.filter((p) => !ranked.includes(p))].slice(0, n);
}

/** Posts that link to a guide, newest first. */
export function postsAboutGuide(slug: string, n: number): PostCard[] {
  return POSTS.filter((p) => p.guides.includes(slug)).slice(0, n);
}

/** Posts for a hub page: ones that link to it, then ones that link to two or more of its guides. */
export function postsAboutHub(slug: string, guides: string[], n: number): PostCard[] {
  return POSTS.map((p, i) => ({ p, i, s: (p.hubs.includes(slug) ? 10 : 0) + overlap(p.guides, guides) }))
    .filter((x) => x.s >= 2)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, n)
    .map((x) => x.p);
}

/** What an airport post is, for putting the ones about the same airport in a useful order. */
const airportPostRank = (slug: string) => (slug.startsWith("how-early-") ? 0 : /direct/.test(slug) ? 1 : 2);

/** The other posts about an airport (their `airport` field): how early to arrive, then direct flights, then the rest newest first. */
export function postsAboutAirport(code: string, except = ""): PostCard[] {
  if (!code) return [];
  return POSTS.map((p, i) => ({ p, i }))
    .filter(({ p }) => p.airport === code && p.slug !== except)
    .sort((a, b) => airportPostRank(a.p.slug) - airportPostRank(b.p.slug) || a.i - b.i)
    .map((x) => x.p);
}
