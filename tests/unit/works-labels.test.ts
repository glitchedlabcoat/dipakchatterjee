// lib/works-labels.ts: the admin-editable name and heading of the posts
// section ("Record of Service") and its archive page. Unset fields keep
// the site exactly as it was before the setting existed.
import { test } from "node:test";
import assert from "node:assert/strict";

const { DEFAULT_WORKS_HEADING, DEFAULT_WORKS_TITLE, worksLabels } = await import("@/lib/works-labels");

test("unset (or a database without the columns yet) keeps today's output", () => {
  for (const settings of [null, {}, { works_title: null, works_heading: null }, { works_title: "  ", works_heading: "" }]) {
    assert.deepEqual(worksLabels(settings), {
      title: DEFAULT_WORKS_TITLE,
      eyebrow: null,
      heading: DEFAULT_WORKS_HEADING,
    });
  }
  assert.equal(DEFAULT_WORKS_TITLE, "Notable Works");
  assert.equal(DEFAULT_WORKS_HEADING, "A record of service, community work, and public action.");
});

test("an admin-set name becomes the archive title and a visible label above the heading", () => {
  assert.deepEqual(worksLabels({ works_title: " Record of Service ", works_heading: null }), {
    title: "Record of Service",
    eyebrow: "Record of Service",
    heading: DEFAULT_WORKS_HEADING,
  });
});

test("an admin-set heading replaces the default heading", () => {
  assert.equal(worksLabels({ works_title: null, works_heading: "Record of Service" }).heading, "Record of Service");
});
