// lib/social-metadata.ts: the Open Graph object each public page sends
// (Twitter's tags are filled from it by Next). Next merges metadata
// shallowly, so a page's openGraph replaces the layout's whole object: every
// builder here repeats the site-wide fields, and only the layout's object
// leaves out url, so no page can inherit the homepage's URL.
import { test } from "node:test";
import assert from "node:assert/strict";

const {
  DEFAULT_META_DESCRIPTION,
  DEFAULT_SITE_TITLE,
  homeTitle,
  pageOpenGraph,
  postHeadline,
  postOpenGraph,
  postShareImage,
  siteOpenGraph,
  siteSocial,
} = await import("@/lib/social-metadata");

const HERO = "https://media.example/hero.jpg";
const site = { siteName: "Janatar Dipak", description: "Site description.", image: HERO };

function post(overrides: Record<string, unknown> = {}) {
  return {
    id: "dc7b70de-0000-4000-8000-000000000001",
    title: "চাঁচলে সচেতনতামূলক প্রচার অভিযান",
    body: "দীপক চট্টোপাধ্যায়ের উদ্যোগে চাঁচলে সচেতনতামূলক প্রচার অভিযান।",
    thumbnail_url: "https://media.example/thumb.png",
    published_at: "2021-06-10T03:51:00+00:00",
    updated_at: "2026-10-20T09:15:00+00:00",
    post_media: [] as { kind: "image" | "video"; public_url: string }[],
    ...overrides,
  };
}

test("site defaults come from Settings, trimmed, with the built-in title and description when unset", () => {
  assert.deepEqual(
    siteSocial({ site_title: "  Janatar Dipak ", meta_description: " About him. ", hero_image_url: HERO }),
    { siteName: "Janatar Dipak", description: "About him.", image: HERO }
  );
  assert.deepEqual(siteSocial(null), { siteName: DEFAULT_SITE_TITLE, description: DEFAULT_META_DESCRIPTION, image: null });
  assert.deepEqual(siteSocial({ site_title: "   ", meta_description: "", hero_image_url: null }), {
    siteName: DEFAULT_SITE_TITLE,
    description: DEFAULT_META_DESCRIPTION,
    image: null,
  });
});

test("the layout's site-wide Open Graph has no url, so no page can inherit the homepage URL", () => {
  const og = siteOpenGraph(site);
  assert.equal("url" in og, false);
  assert.deepEqual(og, {
    type: "website",
    siteName: "Janatar Dipak",
    title: "Janatar Dipak",
    description: "Site description.",
    images: [{ url: HERO }],
  });
});

test("a page's Open Graph has its own url, title and description, and keeps the site name and default image", () => {
  assert.deepEqual(pageOpenGraph(site, { path: "/about", title: "Dipak Chatterjee", description: "His bio." }), {
    type: "website",
    siteName: "Janatar Dipak",
    url: "/about",
    title: "Dipak Chatterjee",
    description: "His bio.",
    images: [{ url: HERO }],
  });
});

test("a page without its own description falls back to the site's", () => {
  assert.equal(pageOpenGraph(site, { path: "/privacy", title: "Privacy" }).description, "Site description.");
  assert.equal(pageOpenGraph(site, { path: "/privacy", title: "Privacy", description: "" }).description, "Site description.");
});

test("no image anywhere means no images field, rather than an empty one", () => {
  const og = pageOpenGraph({ ...site, image: null }, { path: "/complaints", title: "Complaints" });
  assert.equal("images" in og, false);
});

test("a post shares its thumbnail, then its first image, then the site's default image", () => {
  assert.equal(postShareImage(post(), HERO), "https://media.example/thumb.png");

  const media = [
    { kind: "video" as const, public_url: "https://media.example/clip.mp4" },
    { kind: "image" as const, public_url: "https://media.example/first.jpg" },
    { kind: "image" as const, public_url: "https://media.example/second.jpg" },
  ];
  assert.equal(postShareImage(post({ thumbnail_url: null, post_media: media }), HERO), "https://media.example/first.jpg");

  const videoOnly = [{ kind: "video" as const, public_url: "https://media.example/clip.mp4" }];
  assert.equal(postShareImage(post({ thumbnail_url: null, post_media: videoOnly }), HERO), HERO);
  assert.equal(postShareImage(post({ thumbnail_url: null, post_media: null }), null), null);
});

test("a post's Open Graph is an article at its own URL, with its full title, text, image, dates and bn_IN locale", () => {
  assert.deepEqual(postOpenGraph(site, post()), {
    type: "article",
    siteName: "Janatar Dipak",
    url: "/posts/dc7b70de-0000-4000-8000-000000000001",
    title: "চাঁচলে সচেতনতামূলক প্রচার অভিযান",
    description: "দীপক চট্টোপাধ্যায়ের উদ্যোগে চাঁচলে সচেতনতামূলক প্রচার অভিযান।",
    images: [{ url: "https://media.example/thumb.png" }],
    publishedTime: "2021-06-10T03:51:00+00:00",
    modifiedTime: "2026-10-20T09:15:00+00:00",
    locale: "bn_IN",
  });
});

test("a post's long text is cut to a description-length snippet; the title is never cut", () => {
  const longTitle = "শিরোনাম ".repeat(20).trim();
  const og = postOpenGraph(site, post({ title: longTitle, body: "শব্দ ".repeat(100) }));
  assert.equal(og.title, longTitle);
  assert.ok(typeof og.description === "string" && og.description.length <= 160 && og.description.endsWith("…"));
});

test("a post without a title, text or dates still gets a complete card", () => {
  const og = postOpenGraph(site, post({ title: null, body: null, published_at: null, updated_at: null }));
  assert.equal(og.title, "Update");
  assert.equal(og.description, "Site description.");
  assert.equal("publishedTime" in og, false);
  assert.equal("modifiedTime" in og, false);
});

test("a post's page title is its whole headline on one line, however long", () => {
  // The longest live headline is 193 characters; none is shortened.
  const long = "চাঁচল বিধানসভার উন্নয়নে দীপক চট্টোপাধ্যায়ের উদ্যোগে ".repeat(5).trim();
  assert.equal(postHeadline(long), long);
  assert.equal(postHeadline("  প্রথম লাইন\n  দ্বিতীয় লাইন  "), "প্রথম লাইন দ্বিতীয় লাইন");
  assert.equal(postHeadline(null), "Update");
  assert.equal(postHeadline("   "), "Update");
});

test("the homepage title is the one set in Settings, or null to keep the site title", () => {
  assert.equal(homeTitle({ home_title: "  জনতার দীপক  " }), "জনতার দীপক");
  assert.equal(homeTitle({ home_title: "" }), null);
  assert.equal(homeTitle({ home_title: null }), null);
  assert.equal(homeTitle({}), null, "before the migration the column is missing");
  assert.equal(homeTitle(null), null);
});

test("a post marked English shares with the en_IN locale; anything else is bn_IN", () => {
  assert.equal(postOpenGraph(site, post({ language: "en", title: "Awareness drive in Chanchal" })).locale, "en_IN");
  assert.equal(postOpenGraph(site, post({ language: "bn" })).locale, "bn_IN");
  assert.equal(postOpenGraph(site, post({ language: "fr" })).locale, "bn_IN");
});
