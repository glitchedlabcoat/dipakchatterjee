// Admin 2FA (an emailed 6-digit code after the password) is on in code.
// The old opt-in variable no longer matters; only an explicit emergency
// switch turns it off.
import { test } from "node:test";
import assert from "node:assert/strict";

const { isAdmin2faRequired } = await import("@/lib/feature-flags");

test("2FA is required with no settings at all", () => {
  assert.equal(isAdmin2faRequired({}), true);
});

test("a leftover ENABLE_ADMIN_2FA=false on Render no longer turns it off", () => {
  assert.equal(isAdmin2faRequired({ ENABLE_ADMIN_2FA: "false" }), true);
  assert.equal(isAdmin2faRequired({ ENABLE_ADMIN_2FA: "" }), true);
});

test("only DISABLE_ADMIN_2FA set to exactly \"true\" turns it off (emergency switch)", () => {
  assert.equal(isAdmin2faRequired({ DISABLE_ADMIN_2FA: "true" }), false);
  for (const value of ["false", "1", "TRUE", "yes", " true", ""]) {
    assert.equal(isAdmin2faRequired({ DISABLE_ADMIN_2FA: value }), true, `DISABLE_ADMIN_2FA=${JSON.stringify(value)}`);
  }
});
