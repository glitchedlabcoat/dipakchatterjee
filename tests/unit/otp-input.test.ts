// lib/otp-input.ts: the admin sign-in code field takes digits only, never
// more than six, never loses a digit to a stray key, and takes the digits
// out of whatever is pasted. (Made-up codes throughout.)
import { test } from "node:test";
import assert from "node:assert/strict";

const { typedCode, pastedCode } = await import("@/lib/otp-input");

test("typing and deleting digits edits the code, up to six", () => {
  assert.equal(typedCode("1", "", 6), "1");
  assert.equal(typedCode("123", "12", 6), "123");
  assert.equal(typedCode("12", "123", 6), "12", "Backspace");
  assert.equal(typedCode("", "123456", 6), "", "everything deleted");
  assert.equal(typedCode("1234567", "123456", 6), "123456", "a seventh digit is dropped");
  assert.equal(typedCode("7", "123456", 6), "7", "a digit typed over the whole selected code replaces it");
  assert.equal(typedCode("012345", "01234", 6), "012345", "a leading zero stays");
});

test("a letter or other key never changes the code", () => {
  assert.equal(typedCode("12a", "12", 6), null, "a letter at the end");
  assert.equal(typedCode("1a3456", "123456", 6), null, "a letter over a selected digit doesn't delete it");
  assert.equal(typedCode("a", "123456", 6), null, "a letter over the whole selected code");
  assert.equal(typedCode("123456 ", "123456", 6), null, "a space");
  assert.equal(typedCode("e", "", 6), null, "no number formatting: 'e' is just a letter");
});

test("autofilled or dictated text keeps its digits", () => {
  assert.equal(typedCode("123 456", "", 6), "123456");
  assert.equal(typedCode("123-456", "12", 6), "123456");
  assert.equal(typedCode("654 321", "123456", 6), "654321", "a formatted code replacing a whole code");
});

test("pasting takes the digits; a whole code replaces the field", () => {
  assert.deepEqual(pastedCode("", 0, 0, "Your code: 654 321", 6), { code: "654321", caret: 6 });
  assert.deepEqual(pastedCode("12", 2, 2, "654321", 6), { code: "654321", caret: 6 }, "a whole code replaces what was typed");
  assert.deepEqual(pastedCode("", 0, 0, "6543210987", 6), { code: "654321", caret: 6 }, "more than six digits: the first six");
});

test("pasting fewer digits goes in at the selection", () => {
  assert.deepEqual(pastedCode("12", 2, 2, "34", 6), { code: "1234", caret: 4 });
  assert.deepEqual(pastedCode("123456", 2, 3, "9", 6), { code: "129456", caret: 3 }, "over one selected digit");
  assert.deepEqual(pastedCode("12345", 1, 1, "99", 6), { code: "199234", caret: 3 }, "never more than six");
});

test("a paste without digits changes nothing", () => {
  assert.equal(pastedCode("12", 2, 2, "abc", 6), null);
  assert.equal(pastedCode("12", 2, 2, "", 6), null);
});
