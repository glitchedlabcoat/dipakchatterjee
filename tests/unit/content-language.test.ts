// lib/content-language.ts: posts are Bengali unless marked English, the
// English headline is only ever the one an administrator wrote, and lang
// attributes appear only where a block's language differs from the
// English interface around it.
import { test } from "node:test";
import assert from "node:assert/strict";

const { englishHeadline, langAttribute, ogLocale, oneLine, postLanguage, scriptLanguage, toContentLanguage } = await import(
  "@/lib/content-language"
);

test("every post is Bengali unless it is explicitly marked English", () => {
  assert.equal(postLanguage({ language: "en" }), "en");
  assert.equal(postLanguage({ language: "bn" }), "bn");
  assert.equal(postLanguage({}), "bn", "before the migration there is no language column");
  assert.equal(postLanguage({ language: null }), "bn");
  for (const other of ["EN", "en-IN", "english", "", "fr", 1, undefined]) assert.equal(toContentLanguage(other), "bn", String(other));
});

test("the Open Graph locale follows the post's language", () => {
  assert.equal(ogLocale("bn"), "bn_IN");
  assert.equal(ogLocale("en"), "en_IN");
});

test("the English headline is the administrator's own text, never generated and never empty", () => {
  assert.equal(englishHeadline({ language: "bn", title_en: "  Awareness drive\n in Chanchal " }), "Awareness drive in Chanchal");
  assert.equal(englishHeadline({ language: "bn", title_en: "   " }), null, "a blank headline is no headline");
  assert.equal(englishHeadline({ language: "bn", title_en: null }), null);
  assert.equal(englishHeadline({}), null, "before the migration");
  assert.equal(englishHeadline({ language: "en", title_en: "Leftover" }), null, "an English post's headline already is the English one");
});

test("script detection marks Bengali text, and nothing for text without letters", () => {
  assert.equal(scriptLanguage("দীপক চট্টোপাধ্যায়"), "bn");
  assert.equal(scriptLanguage("About Dipak"), "en");
  assert.equal(scriptLanguage("দীপক চট্টোপাধ্যায় (Dipak)"), "bn", "mostly Bengali");
  assert.equal(scriptLanguage("2026 — 10:00"), null);
  assert.equal(scriptLanguage(""), null);
  assert.equal(scriptLanguage(null), null);
});

test("lang attributes only where the language differs from the English page around it", () => {
  assert.equal(langAttribute("bn"), "bn");
  assert.equal(langAttribute("en"), undefined, "English inside the English interface inherits");
  assert.equal(langAttribute(null), undefined);
  assert.equal(langAttribute("en", "bn"), "en");
});

test("oneLine collapses whitespace", () => {
  assert.equal(oneLine("  a\n\tb   c "), "a b c");
  assert.equal(oneLine(null), "");
  assert.equal(oneLine(undefined), "");
});
