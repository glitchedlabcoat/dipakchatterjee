// lib/otp-input.ts
//
// The editing rules of the admin sign-in code field
// (components/admin/OtpCodeInput.tsx), kept free of the DOM so they can be
// unit-tested (tests/unit/otp-input.test.ts). Nothing here logs or keeps
// the code.

/**
 * The code after the field's text changed to `raw` (typing, deleting,
 * autofill, dictation), or null to keep `previous` as it is.
 *
 * Only digits go in, at most `length`. A change that brings in something
 * other than a digit and adds nothing new (a letter typed at the end) or
 * loses digits (a letter typed over a selected digit) is refused, so a
 * stray key never deletes a digit. Text that carries a different code,
 * such as an autofilled "123 456", is kept as its digits.
 */
export function typedCode(raw: string, previous: string, length: number): string | null {
  const digits = raw.replace(/\D/g, "");
  if (/\D/.test(raw) && (digits.length < previous.length || digits === previous)) return null;
  return digits.slice(0, length);
}

/**
 * The code after pasting `text` over the selection [start, end), and where
 * the caret goes; null when the text has no digits at all. Only the digits
 * are taken ("654 321", "Your code: 654321"). A whole code (or more)
 * replaces the field; fewer digits go in at the selection.
 */
export function pastedCode(
  previous: string,
  start: number,
  end: number,
  text: string,
  length: number
): { code: string; caret: number } | null {
  const pasted = text.replace(/\D/g, "");
  if (!pasted) return null;
  if (pasted.length >= length) {
    const code = pasted.slice(0, length);
    return { code, caret: code.length };
  }
  const code = (previous.slice(0, start) + pasted + previous.slice(end)).slice(0, length);
  return { code, caret: Math.min(start + pasted.length, code.length) };
}
