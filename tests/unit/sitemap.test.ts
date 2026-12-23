// /sitemap.xml (app/sitemap.ts): every published post with its real
// updated_at, the public pages with no made-up dates, no changefreq or
// priority, and the static pages still served when the posts query fails.
// Also lib/queries/posts.ts's getPublishedPostDates underneath it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mockModule } from "@/tests/unit/helpers/mock-module";

type Call = [string, ...unknown[]];
type Result = { data: unknown; error: { code?: string; message: string } | null };
let calls: Call[] = [];
let results: Result[] = [];

// Records every builder call; each await takes the next queued result.
function recordingQuery(): Record<string, unknown> {
  const builder: Record<string, unknown> = {
    then: (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
      Promise.resolve(results.shift() ?? { data: [], error: null }).then(resolve, reject),
  };
  for (const name of ["from", "select", "eq", "order", "range"]) {
    builder[name] = (...args: unknown[]) => {
      calls.push([name, ...args]);
      return builder;
    };
  }
  return builder;
}

let notablePeopleFeatureId: string | null = "feature-g1";
let phases: { id: string }[] = [];

mockModule("@/utils/supabase/public", { createPublicClient: () => recordingQuery() });
// Outside Next there's no incremental cache; the wrappers just call through.
mockModule("@/lib/cache", {
  PUBLIC_CACHE_TAG: "public-content",
  PUBLIC_REVALIDATE_SECONDS: 600,
  TAG_POSTS_LIST: "posts-list",
  TAG_POST_ITEM: (id: string) => `post-${id}`,
  createTrackedCache: (_route: string, fn: unknown) => fn,
  trackedCacheRead: (_route: string, fn: () => unknown) => fn(),
});
mockModule("@/lib/queries/homepage", {
  getHomepageAnchorPlan: async () => ({ notablePeopleFeatureId }),
  getHomepageSections: async () => ({ phases }),
});

const { buildSitemapEntries } = await import("@/lib/sitemap");
const { getPublishedPostDates } = await import("@/lib/queries/posts");
const { default: sitemap } = await import("@/app/sitemap");

const BASE = "https://janatardipak.com";
const STATIC_URLS = [
  BASE,
  `${BASE}/about`,
  `${BASE}/notable-people`,
  `${BASE}/notable-works`,
  `${BASE}/complaints`,
  `${BASE}/privacy`,
];

function reset() {
  calls = [];
  results = [];
  notablePeopleFeatureId = "feature-g1";
  phases = [];
}

test("the public pages are listed with no lastModified, changefreq or priority, /complaints included", () => {
  const entries = buildSitemapEntries({ baseUrl: BASE, hasNotablePeople: true, posts: [], phaseIds: [] });
  assert.deepEqual(entries, STATIC_URLS.map((url) => ({ url })));
});

test("/notable-people is left out while its gallery isn't published", () => {
  const urls = buildSitemapEntries({ baseUrl: BASE, hasNotablePeople: false, posts: [], phaseIds: [] }).map((e) => e.url);
  assert.ok(!urls.includes(`${BASE}/notable-people`));
  assert.equal(urls.length, STATIC_URLS.length - 1);
});

test("every post is listed at its canonical URL, with its updated_at as lastModified", () => {
  const entries = buildSitemapEntries({
    baseUrl: BASE,
    hasNotablePeople: true,
    posts: [
      { id: "aaa", updated_at: "2026-10-20T09:15:00.123456+00:00" },
      { id: "bbb", updated_at: "2026-11-02T14:00:23.954468+00:00" },
    ],
    phaseIds: [],
  });
  assert.equal(entries.length, STATIC_URLS.length + 2);
  assert.deepEqual(entries.slice(-2), [
    { url: `${BASE}/posts/aaa`, lastModified: "2026-10-20T09:15:00.123Z" },
    { url: `${BASE}/posts/bbb`, lastModified: "2026-11-02T14:00:23.954Z" },
  ]);
});

test("a post without a readable updated_at is still listed, just without a date", () => {
  const entries = buildSitemapEntries({
    baseUrl: BASE,
    hasNotablePeople: true,
    posts: [
      { id: "nodate", updated_at: null },
      { id: "baddate", updated_at: "not a date" },
    ],
    phaseIds: [],
  });
  assert.deepEqual(entries.slice(-2), [{ url: `${BASE}/posts/nodate` }, { url: `${BASE}/posts/baddate` }]);
});

test("published phases are listed without a date (phases have no updated_at)", () => {
  const entries = buildSitemapEntries({ baseUrl: BASE, hasNotablePeople: true, posts: [], phaseIds: ["p1"] });
  assert.deepEqual(entries.at(-1), { url: `${BASE}/phases/p1` });
});

test("getPublishedPostDates reads id and updated_at of published posts, in pages of 1,000 until a short page", async () => {
  reset();
  const fullPage = Array.from({ length: 1000 }, (_, i) => ({ id: `p${i}`, updated_at: "2026-10-20T00:00:00+00:00" }));
  results = [
    { data: fullPage, error: null },
    { data: [{ id: "last", updated_at: "2026-11-02T00:00:00+00:00" }], error: null },
  ];

  const posts = await getPublishedPostDates();

  assert.equal(posts.length, 1001);
  assert.equal(posts.at(-1)?.id, "last");
  assert.deepEqual(
    calls.filter(([name]) => name !== "from"),
    [
      ["select", "id, updated_at"],
      ["eq", "is_published", true],
      ["order", "id", { ascending: true }],
      ["range", 0, 999],
      ["select", "id, updated_at"],
      ["eq", "is_published", true],
      ["order", "id", { ascending: true }],
      ["range", 1000, 1999],
    ]
  );
});

test("an offset past the last post (PostgREST's PGRST103) ends the read: exactly 1,000 posts are all kept", async () => {
  reset();
  const fullPage = Array.from({ length: 1000 }, (_, i) => ({ id: `p${i}`, updated_at: "2026-10-20T00:00:00+00:00" }));
  results = [
    { data: fullPage, error: null },
    { data: null, error: { code: "PGRST103", message: "Requested range not satisfiable" } },
  ];
  const posts = await getPublishedPostDates();
  assert.equal(posts.length, 1000);
});

test("getPublishedPostDates throws on a Supabase error, so a failure is never cached as 'no posts'", async () => {
  reset();
  results = [{ data: null, error: { message: "connection refused" } }];
  await assert.rejects(getPublishedPostDates(), /connection refused/);
});

test("the sitemap lists the public pages, then every published post and phase", async () => {
  reset();
  phases = [{ id: "ph1" }];
  results = [{ data: [{ id: "aaa", updated_at: "2026-11-02T14:00:23.954468+00:00" }], error: null }];

  const entries = await sitemap();

  assert.deepEqual(
    entries.map((e) => e.url),
    [...STATIC_URLS, `${BASE}/posts/aaa`, `${BASE}/phases/ph1`]
  );
  assert.ok(entries.every((e) => !("changeFrequency" in e) && !("priority" in e)));
});

test("when the posts query fails, the sitemap still serves the static pages and logs the error", async (t) => {
  reset();
  results = [{ data: null, error: { message: "connection refused" } }];
  const logged: unknown[][] = [];
  t.mock.method(console, "error", (...args: unknown[]) => {
    logged.push(args);
  });

  const entries = await sitemap();

  assert.deepEqual(
    entries.map((e) => e.url),
    STATIC_URLS
  );
  assert.equal(logged.length, 1);
  assert.match(String(logged[0].join(" ")), /sitemap.*connection refused/);
});
