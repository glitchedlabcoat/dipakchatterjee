// lib/hero-content.ts: the hero's text and portrait, shared by the
// homepage hero and the /about page so both always show the same thing.
import { test } from "node:test";
import assert from "node:assert/strict";

const { FALLBACK_HERO_BODY, FALLBACK_HERO_HEADLINE, heroContent } = await import("@/lib/hero-content");

test("heroContent uses the admin's Hero & Bio fields", () => {
  assert.deepEqual(
    heroContent({
      hero_headline: " About Dipak ",
      hero_body: "A bio.",
      hero_image_url: "https://cdn.example/portrait.jpg",
      hero_badge_title: "Headmaster",
      hero_badge_subtitle: "Since 2001",
    }),
    {
      headline: "About Dipak",
      body: "A bio.",
      imageUrl: "https://cdn.example/portrait.jpg",
      badgeTitle: "Headmaster",
      badgeSubtitle: "Since 2001",
    }
  );
});

test("heroContent falls back to the homepage's default copy when the headline or bio is blank", () => {
  for (const settings of [null, {}, { hero_headline: "  ", hero_body: "" }]) {
    const hero = heroContent(settings);
    assert.equal(hero.headline, FALLBACK_HERO_HEADLINE);
    assert.equal(hero.body, FALLBACK_HERO_BODY);
    assert.equal(hero.imageUrl, null);
  }
});

test("blank badge fields stay empty: no placeholder badge", () => {
  const hero = heroContent({ hero_badge_title: " ", hero_badge_subtitle: null });
  assert.equal(hero.badgeTitle, "");
  assert.equal(hero.badgeSubtitle, "");
});
