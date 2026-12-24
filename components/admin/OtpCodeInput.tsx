// components/admin/OtpCodeInput.tsx
//
// The admin sign-in code field (app/admin/verify-otp/VerifyOtpForm.tsx):
// six visible digit boxes, one real input.
//
// There is a single <input>: labelled, numeric keyboard on phones,
// autocomplete="one-time-code". It holds the whole code, so screen readers
// meet one field (its label, its value, any error), and pasting or
// autofilling the code works as in any text field. The input is laid over
// the six boxes with transparent text and caret. The boxes only draw the
// digits and which one is active, and are aria-hidden.
//
// Behaviour:
//   - Typing: digits only. A letter or other key changes nothing and shows
//     "The code is digits only". The field never holds more than `length`
//     digits.
//   - Boxes: clicking or tapping one selects its digit, so the next digit
//     typed replaces it and moves on. Left/Right move one box, Home/End
//     go to the first or next empty box. Backspace deletes the digit
//     before the caret (or the selected one); Delete deletes the selected
//     one.
//   - Paste: the digits in the pasted text ("123 456", "Your code is
//     123456" and so on). A full code replaces what's there; a shorter one
//     goes in at the caret.
//   - Enter with fewer than `length` digits says how many are still needed
//     (the submit button stays disabled until the code is complete, as it
//     always was).
//
// type="text" with inputMode="numeric", not type="number": no spinner, no
// "e" or thousands separators, and a leading 0 stays.
//
// The editing rules (what typing and pasting do to the code) are in
// lib/otp-input.ts, with unit tests.
//
// In forced-colors mode (Windows High Contrast) the browser would repaint
// the input's transparent text and caret, drawing the code over the first
// box, and would drop the boxes' rings: the input opts out of forced
// colours, and the active or selected boxes get a system-colour outline.
//
// The code never leaves this field except as the value the form submits:
// it isn't logged, put in a URL or used in a message.

"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type Ref } from "react";
import { pastedCode, typedCode } from "@/lib/otp-input";

export default function OtpCodeInput({
  id,
  value,
  onChange,
  length = 6,
  invalid = false,
  describedBy,
  onHint,
  ref,
}: {
  id: string;
  value: string;
  onChange: (code: string) => void;
  length?: number;
  /** The last code was refused (or a hint is showing): boxes turn red and aria-invalid is set. */
  invalid?: boolean;
  /** ids of the help text and the message area, for aria-describedby. */
  describedBy?: string;
  /** A short hint about what was typed, or null to clear it (the parent shows it in its message area). */
  onHint?: (hint: string | null) => void;
  ref?: Ref<HTMLInputElement>;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [focused, setFocused] = useState(false);
  const [selection, setSelection] = useState<[number, number]>([0, 0]);
  // Where to put the caret after the next render (a paste sets it).
  const pendingCaret = useRef<number | null>(null);

  const setRefs = useCallback(
    (node: HTMLInputElement | null) => {
      inputRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref]
  );

  // A caret in front of a digit selects that digit instead, so typing
  // replaces it, as a box would. At the end it stays a caret.
  const syncSelection = useCallback(() => {
    const el = inputRef.current;
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    let end = el.selectionEnd ?? start;
    if (start === end && start < el.value.length) {
      el.setSelectionRange(start, start + 1);
      end = start + 1;
    }
    setSelection([start, end]);
  }, []);

  // autoFocus focuses the field before React is attached, so its focus
  // event is never seen: pick that focus up once on mount. The native
  // "select" event also covers a select() from the form (after a refused
  // code), which React's onSelect doesn't report.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.addEventListener("select", syncSelection);
    if (document.activeElement === el) {
      setFocused(true);
      syncSelection();
    }
    return () => el.removeEventListener("select", syncSelection);
  }, [syncSelection]);

  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el || document.activeElement !== el) return;
    if (pendingCaret.current !== null) {
      const caret = Math.min(pendingCaret.current, el.value.length);
      pendingCaret.current = null;
      el.setSelectionRange(caret, caret);
    }
    syncSelection();
  }, [value, syncSelection]);

  function moveTo(el: HTMLInputElement, position: number) {
    const pos = Math.max(0, Math.min(position, el.value.length));
    el.setSelectionRange(pos, pos < el.value.length ? pos + 1 : pos);
    syncSelection();
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    // A stray key (a letter, perhaps over a selected digit) keeps the code
    // as it was and says why; see typedCode.
    const next = typedCode(e.target.value, value, length);
    if (next === null) {
      onHint?.("The code is digits only (0–9).");
      requestAnimationFrame(syncSelection);
      return;
    }
    onHint?.(null);
    onChange(next);
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const el = e.currentTarget;
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? start;
    const result = pastedCode(value, start, end, e.clipboardData.getData("text"), length);
    if (!result) {
      onHint?.(`That paste had no digits. The code is ${length} digits (0–9).`);
      return;
    }
    pendingCaret.current = result.caret;
    onHint?.(null);
    onChange(result.code);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    const el = e.currentTarget;
    if (e.key === "Enter" && el.value.length < length) {
      e.preventDefault();
      const missing = length - el.value.length;
      onHint?.(`Enter all ${length} digits of the code (${missing} more ${missing === 1 ? "digit" : "digits"}).`);
      return;
    }
    if (e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
    const start = el.selectionStart ?? el.value.length;
    let target: number | null = null;
    if (e.key === "ArrowLeft") target = start - 1;
    else if (e.key === "ArrowRight") target = start + 1;
    else if (e.key === "Home") target = 0;
    else if (e.key === "End") target = el.value.length;
    if (target === null) return;
    e.preventDefault();
    moveTo(el, target);
  }

  // A click or tap lands on a box: select that box's digit (or the first
  // empty box, if it's past the end of what's typed).
  function handleClick(e: React.MouseEvent<HTMLInputElement>) {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const box = Math.floor(((e.clientX - rect.left) / rect.width) * length);
    moveTo(el, Math.max(0, Math.min(length - 1, box)));
  }

  // One box is "active" (where the next digit goes), or, with several
  // digits selected (all of them after a refused code), each selected box
  // is tinted and keeps its border, red included.
  const [start, end] = selection;
  const multi = focused && end - start > 1;
  const isActive = (i: number) => focused && !multi && i === Math.min(start, length - 1);
  const isSelected = (i: number) => multi && i >= start && i < end;

  return (
    <div className="relative">
      <div
        aria-hidden="true"
        className="grid gap-2 sm:gap-3 pointer-events-none select-none"
        style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}
      >
        {Array.from({ length }, (_, i) => {
          const digit = value[i] ?? "";
          const active = isActive(i);
          const selected = isSelected(i);
          return (
            <div
              key={i}
              className={`h-12 sm:h-14 rounded-md border flex items-center justify-center text-2xl font-semibold text-ink tabular-nums transition-colors ${
                selected ? "bg-saffron/10 ring-2 ring-saffron/30" : "bg-white"
              } ${
                active || selected
                  ? "forced-colors:outline-2 forced-colors:outline-offset-2 forced-colors:outline-solid forced-colors:outline-[color:Highlight]"
                  : ""
              } ${
                active
                  ? "border-saffron ring-2 ring-saffron/30"
                  : invalid
                    ? "border-rust/60"
                    : digit
                      ? "border-ink-400/50"
                      : "border-line"
              }`}
            >
              {digit || (active && i === value.length ? <span className="w-px h-6 bg-ink motion-safe:animate-pulse forced-color-adjust-none forced-colors:bg-[color:CanvasText]" /> : null)}
            </div>
          );
        })}
      </div>

      <input
        ref={setRefs}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        pattern={`[0-9]{${length}}`}
        required
        autoFocus
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        value={value}
        onChange={handleChange}
        onPaste={handlePaste}
        onKeyDown={handleKeyDown}
        onClick={handleClick}
        onSelect={syncSelection}
        onFocus={() => {
          setFocused(true);
          syncSelection();
        }}
        onBlur={() => setFocused(false)}
        className="absolute inset-0 w-full h-full rounded-md border-0 bg-transparent text-base text-transparent caret-transparent outline-none selection:bg-transparent forced-color-adjust-none autofill:[-webkit-text-fill-color:transparent] autofill:[transition:background-color_99999s_ease-out]"
      />
    </div>
  );
}
