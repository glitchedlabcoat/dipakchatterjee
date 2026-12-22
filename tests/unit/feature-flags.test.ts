// Admin 2FA (an emailed 6-digit code after the password) is the owner's
// manual switch again: off until ENABLE_ADMIN_2FA=true is set on Render.
import { test } from "node:test";
import assert from "node:assert/strict";

const { isAdmin2faRequired } = await import("@/lib/feature-flags");

test("2FA is off with no settings at all", () => {
  assert.equal(isAdmin2faRequired({}), false);
});

test("ENABLE_ADMIN_2FA=true turns it on, written any reasonable way", () => {
  for (const value of ["true", "TRUE", "True", " true ", "true\n"]) {
    assert.equal(isAdmin2faRequired({ ENABLE_ADMIN_2FA: value }), true, `ENABLE_ADMIN_2FA=${JSON.stringify(value)}`);
  }
});

test("anything else leaves it off", () => {
  for (const value of ["false", "", "1", "yes", "on", "truee"]) {
    assert.equal(isAdmin2faRequired({ ENABLE_ADMIN_2FA: value }), false, `ENABLE_ADMIN_2FA=${JSON.stringify(value)}`);
  }
});

test("the old DISABLE_ADMIN_2FA switch from v1.25.1 is gone and does nothing", () => {
  assert.equal(isAdmin2faRequired({ DISABLE_ADMIN_2FA: "false" }), false);
  assert.equal(isAdmin2faRequired({ DISABLE_ADMIN_2FA: "true", ENABLE_ADMIN_2FA: "true" }), true);
});
