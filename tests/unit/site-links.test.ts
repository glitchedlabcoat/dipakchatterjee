// lib/site-links.ts: which homepage anchors exist right now, and which
// admin-managed links (header nav, header actions, footer quick links,
// hero buttons) the public site may render. A link to a homepage
// section that isn't on the page is dropped, never rendered dead.
import { test } from "node:test";
import assert from "node:assert/strict";

const {
  ABOUT_PATH,
  FALLBACK_NAV_LINKS,
  homepageFragment,
  isLiveHref,
  NOTABLE_PEOPLE_PATH,
  normalizeSiteHref,
  planHomepageAnchors,
  publicLinks,
  resolveNavLinks,
  siteDestinations,
} = await import("@/lib/site-links");

type F = { id: string; type: "about" | "public_life_gallery" | "stats" | "custom_section"; title: string; display_order: number };
type P = { id: string; title: string; sort_order: number };

function plan(over: { features?: F[]; phases?: P[]; storedOrder?: unknown; showPostsFeed?: boolean } = {}) {
  return planHomepageAnchors({
    storedOrder: over.storedOrder ?? null,
    features: over.features ?? [],
    phases: over.phases ?? [],
    showPostsFeed: over.showPostsFeed ?? true,
    heroLabel: "About Dipak",
    postsLabel: "Record of Service",
  });
}

const gallery = (id: string, order: number, title = `Gallery ${id}`): F => ({
  id,
  type: "public_life_gallery",
  title,
  display_order: order,
});

test("today's homepage: hero is #about, the gallery #public-life, the posts feed #works", () => {
  const p = plan({ features: [gallery("g1", 0, "Notable People")] });
  assert.equal(p.heroAnchorId, "about");
  assert.equal(p.featureAnchorIds.get("g1"), "public-life");
  assert.deepEqual([...p.liveIds].sort(), ["about", "contact", "main", "public-life", "works"]);
  assert.deepEqual(
    p.anchors.map((a) => [a.id, a.label]),
    [
      ["about", "About Dipak"],
      ["public-life", "Notable People"],
      ["works", "Record of Service"],
      ["contact", "Contact (footer)"],
    ]
  );
});

test("a hidden posts feed removes #works", () => {
  const p = plan({ showPostsFeed: false });
  assert.equal(p.liveIds.has("works"), false);
  assert.equal(p.anchors.some((a) => a.id === "works"), false);
});

test("only the first gallery in page order gets #public-life; later ones get feature-<id>", () => {
  const p = plan({
    features: [gallery("g1", 0), gallery("g2", 1)],
    storedOrder: ["feature:g2", "feature:g1", "posts", "organizations"],
  });
  assert.equal(p.featureAnchorIds.get("g2"), "public-life");
  assert.equal(p.featureAnchorIds.get("g1"), "feature-g1");
  const ids = [...p.featureAnchorIds.values()];
  assert.equal(new Set(ids).size, ids.length, "no duplicate ids");
});

test("a published About-type feature owns #about and the hero gets no id", () => {
  const p = plan({ features: [{ id: "a1", type: "about", title: "About", display_order: 0 }] });
  assert.equal(p.featureAnchorIds.get("a1"), "about");
  assert.equal(p.heroAnchorId, null);
  assert.equal(p.anchors.filter((a) => a.id === "about").length, 1);
});

test("stats and custom sections and phases get stable per-row ids", () => {
  const p = plan({
    features: [
      { id: "s1", type: "stats", title: "", display_order: 0 },
      { id: "c1", type: "custom_section", title: "Custom", display_order: 1 },
    ],
    phases: [{ id: "p1", title: "Headmaster years", sort_order: 2 }],
  });
  assert.equal(p.featureAnchorIds.get("s1"), "feature-s1");
  assert.equal(p.featureAnchorIds.get("c1"), "feature-c1");
  assert.ok(p.liveIds.has("phase-p1"));
  assert.equal(p.anchors.find((a) => a.id === "feature-s1")?.label, "Stats Strip");
  assert.equal(p.anchors.find((a) => a.id === "phase-p1")?.label, "Headmaster years");
});

test("plan.order is the same order the homepage renders", () => {
  const p = plan({ features: [gallery("g1", 0)], storedOrder: ["posts"] });
  assert.deepEqual(p.order, ["posts", "organizations", "feature:g1"]);
});

test("normalizeSiteHref makes bare #anchors root-relative and trims", () => {
  assert.equal(normalizeSiteHref("  #works "), "/#works");
  assert.equal(normalizeSiteHref("/notable-works"), "/notable-works");
  assert.equal(normalizeSiteHref("https://www.facebook.com/x"), "https://www.facebook.com/x");
});

test("homepageFragment recognises only links to a section of this site's homepage", () => {
  assert.equal(homepageFragment("/#works"), "works");
  assert.equal(homepageFragment("#works"), "works");
  assert.equal(homepageFragment("https://janatardipak.com/#about"), "about");
  assert.equal(homepageFragment("/#"), "");
  assert.equal(homepageFragment("/"), null);
  assert.equal(homepageFragment("/notable-works"), null);
  assert.equal(homepageFragment("/notable-works#top"), null);
  assert.equal(homepageFragment("https://www.facebook.com/#x"), null);
  assert.equal(homepageFragment("mailto:office@example.com"), null);
});

test("isLiveHref drops empty links and links to sections that aren't rendered", () => {
  const live = new Set(["about", "works"]);
  assert.equal(isLiveHref("/#works", live), true);
  assert.equal(isLiveHref("/#about", live), true);
  assert.equal(isLiveHref("/#public-life", live), false);
  assert.equal(isLiveHref("/#", live), false);
  assert.equal(isLiveHref("   ", live), false);
  assert.equal(isLiveHref("/notable-works", live), true);
  assert.equal(isLiveHref("/complaints", live), true);
  assert.equal(isLiveHref("https://www.facebook.com/dipak", live), true);
});

test("publicLinks keeps visible, live links and normalizes their urls", () => {
  const live = new Set(["works"]);
  const rows = [
    { id: "1", label: "Works", url: "#works", is_visible: true },
    { id: "2", label: "Gone", url: "/#public-life", is_visible: true },
    { id: "3", label: "Hidden", url: "/#works", is_visible: false },
    { id: "4", label: "Archive", url: "/notable-works" },
  ];
  assert.deepEqual(
    publicLinks(rows, live).map((r) => [r.id, r.url]),
    [
      ["1", "/#works"],
      ["4", "/notable-works"],
    ]
  );
});

test("resolveNavLinks uses the fallback only when the table couldn't be read", () => {
  const live = new Set(["about", "public-life", "works", "contact", "main"]);
  assert.deepEqual(
    resolveNavLinks(null, live).map((l) => l.url),
    FALLBACK_NAV_LINKS.map((l) => l.url)
  );
  assert.deepEqual(resolveNavLinks([], live), [], "an admin who removed every link gets an empty menu");
  assert.deepEqual(
    resolveNavLinks([{ id: "x", label: "Hidden", url: "/#works", is_visible: false, display_order: 0, created_at: "" }], live),
    [],
    "an admin who hid every link gets an empty menu"
  );
});

test("resolveNavLinks sends only id, label and url to the browser", () => {
  const out = resolveNavLinks(
    [{ id: "x", label: "Record of Service", url: "/notable-works", is_visible: true, display_order: 0, created_at: "t" }],
    new Set()
  );
  assert.deepEqual(out, [{ id: "x", label: "Record of Service", url: "/notable-works" }]);
});

test("siteDestinations lists homepage sections and the fixed public pages for the admin picker", () => {
  const p = plan({ features: [gallery("g1", 0, "Notable People")] });
  const d = siteDestinations(p, "Record of Service");
  assert.deepEqual(d[0], { label: "Homepage (top)", href: "/" });
  assert.ok(d.some((x) => x.href === "/#about" && x.label.includes("About Dipak")));
  assert.ok(d.some((x) => x.href === "/#public-life" && x.label.includes("Notable People")));
  assert.ok(d.some((x) => x.href === "/notable-works" && x.label.includes("Record of Service")));
  assert.ok(d.some((x) => x.href === "/complaints"));
  assert.ok(d.some((x) => x.href === "/privacy"));
  assert.equal(new Set(d.map((x) => x.href)).size, d.length, "no duplicate destinations");
});

// Dedicated pages (2026-12-21, part 2): /about always exists (the hero
// has no hide switch); /notable-people exists only while its gallery is
// on the homepage, so every link to it follows the gallery's visibility.

test("the first gallery on the page is the Notable People section", () => {
  assert.equal(plan({ features: [gallery("g1", 0), gallery("g2", 1)] }).notablePeopleFeatureId, "g1");
  assert.equal(
    plan({ features: [gallery("g1", 1), gallery("g2", 0)] }).notablePeopleFeatureId,
    "g2",
    "follows page order, like #public-life"
  );
  assert.equal(plan().notablePeopleFeatureId, null, "no published gallery, no Notable People page");
  assert.equal(
    plan({ features: [{ id: "a", type: "about", title: "About", display_order: 0 }] }).notablePeopleFeatureId,
    null
  );
});

test("a link to /notable-people shows only while its gallery is on the homepage", () => {
  const withGallery = new Set(["main", "about", "public-life"]);
  const withoutGallery = new Set(["main", "about"]);
  for (const url of [
    "/notable-people",
    "/notable-people/",
    "/notable-people?ref=nav",
    "https://janatardipak.com/notable-people",
  ]) {
    assert.equal(isLiveHref(url, withGallery), true, url);
    assert.equal(isLiveHref(url, withoutGallery), false, url);
  }
  assert.equal(isLiveHref("/about", withoutGallery), true, "the About page always exists");
  assert.equal(isLiveHref("/notable-works", withoutGallery), true);
  assert.equal(isLiveHref("https://example.com/notable-people", withoutGallery), true, "another site's page");
});

test("siteDestinations offers the About page, and the Notable People page while it exists", () => {
  const withGallery = siteDestinations(plan({ features: [gallery("g1", 0, "Notable People")] }), "Record of Service", "About Dipak");
  assert.ok(withGallery.some((x) => x.href === ABOUT_PATH && x.label.includes("About Dipak")));
  assert.ok(withGallery.some((x) => x.href === NOTABLE_PEOPLE_PATH && x.label.includes("Notable People")));
  assert.equal(new Set(withGallery.map((x) => x.href)).size, withGallery.length, "no duplicate destinations");

  const withoutGallery = siteDestinations(plan(), "Record of Service", "About Dipak");
  assert.ok(withoutGallery.some((x) => x.href === ABOUT_PATH));
  assert.ok(!withoutGallery.some((x) => x.href === NOTABLE_PEOPLE_PATH));
});
