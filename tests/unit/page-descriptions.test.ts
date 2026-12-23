// lib/page-descriptions.ts: meta descriptions for the dedicated pages,
// built only from what an admin entered (never invented copy).
import { test } from "node:test";
import assert from "node:assert/strict";

const { DESCRIPTION_MAX, notablePeopleDescription, plainTextSnippet } = await import("@/lib/page-descriptions");

test("plainTextSnippet keeps short text whole, with whitespace collapsed", () => {
  assert.equal(plainTextSnippet("  A   short\n\nbio.  "), "A short bio.");
});

test("plainTextSnippet cuts long text at a word boundary, ending in an ellipsis, within the limit", () => {
  const long = "Teacher and organiser ".repeat(20).trim();
  const out = plainTextSnippet(long);
  assert.ok(out.length <= DESCRIPTION_MAX, `${out.length} chars`);
  assert.ok(out.endsWith("…"));
  assert.ok(long.startsWith(out.slice(0, -1)), "a prefix of the original text");
  assert.match(out, /(Teacher|organiser)…$/, "cut after a whole word");
});

test("plainTextSnippet drops trailing punctuation before the ellipsis", () => {
  const out = plainTextSnippet(`${"word ".repeat(29)}end, and more words after the cut`, 155);
  assert.ok(!/[,;:]…$/.test(out), out);
});

test("plainTextSnippet of nothing is empty", () => {
  assert.equal(plainTextSnippet(null), "");
  assert.equal(plainTextSnippet(undefined), "");
  assert.equal(plainTextSnippet("   "), "");
});

const slide = (title: string | null, caption: string | null) => ({ title, caption });

test("notablePeopleDescription lists each person's name and role from the gallery", () => {
  assert.equal(
    notablePeopleDescription({
      subtitle: null,
      feature_media: [slide("Person One", "Spiritual Leader"), slide("Person Two", null), slide(null, "Caption only")],
    }),
    "Person One, Spiritual Leader; Person Two; Caption only"
  );
});

test("notablePeopleDescription leads with the gallery's subtitle when there is one", () => {
  assert.equal(
    notablePeopleDescription({ subtitle: "People he has worked with", feature_media: [slide("Person One", "Leader")] }),
    "People he has worked with: Person One, Leader"
  );
  assert.equal(
    notablePeopleDescription({ subtitle: "People he has worked with.", feature_media: [slide("Person One", "Leader")] }),
    "People he has worked with. Person One, Leader"
  );
});

test("notablePeopleDescription is empty for a gallery without text", () => {
  assert.equal(notablePeopleDescription({ subtitle: "  ", feature_media: [slide(null, null)] }), "");
});
