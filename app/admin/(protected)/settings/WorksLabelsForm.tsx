// app/admin/(protected)/settings/WorksLabelsForm.tsx
//
// Name and heading of the homepage posts section and its /notable-works
// archive page (e.g. "Record of Service"). Both optional: blank keeps
// the original copy. See lib/works-labels.ts for where each one shows.

"use client";

import { useState, useTransition } from "react";
import { Loader2, Save } from "lucide-react";
import { updateWorksLabels } from "./actions";
import {
  DEFAULT_WORKS_HEADING,
  DEFAULT_WORKS_TITLE,
  WORKS_HEADING_MAX,
  WORKS_TITLE_MAX,
} from "@/lib/works-labels";
import { useUnsavedChangesWarning } from "@/lib/useUnsavedChangesWarning";

export default function WorksLabelsForm({ title, heading }: { title: string; heading: string }) {
  const [saved, setSaved] = useState({ title, heading });
  const [values, setValues] = useState({ title, heading });
  const [status, setStatus] = useState<{ kind: "saved" } | { kind: "error"; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const dirty = values.title !== saved.title || values.heading !== saved.heading;
  useUnsavedChangesWarning(dirty);

  function save() {
    setStatus(null);
    startTransition(async () => {
      try {
        await updateWorksLabels({ works_title: values.title, works_heading: values.heading });
        setSaved(values);
        setStatus({ kind: "saved" });
      } catch (err) {
        setStatus({ kind: "error", message: err instanceof Error ? err.message : "Failed to save." });
      }
    });
  }

  const inputClass =
    "w-full rounded-md border border-line bg-white px-3 py-2.5 text-sm text-ink focus:border-saffron focus:outline-none";

  return (
    <div className="bg-white border border-line rounded-xl p-6 md:p-8 mb-4">
      <p className="text-sm font-semibold text-navy-900 mb-1">Posts section &amp; archive</p>
      <p className="text-xs text-ink-400 mb-5">
        What the homepage posts section and its full archive page are called. Leave a field blank to
        keep the original wording.
      </p>

      <div className="space-y-5">
        <div>
          <label htmlFor="works-title" className="block text-sm font-medium text-navy-900 mb-1.5">
            Section name
          </label>
          <input
            id="works-title"
            value={values.title}
            maxLength={WORKS_TITLE_MAX}
            onChange={(e) => setValues((v) => ({ ...v, title: e.target.value }))}
            placeholder={DEFAULT_WORKS_TITLE}
            className={inputClass}
          />
          <p className="text-xs text-ink-400 mt-1.5">
            Shown as a small label above the heading, and as the archive page&rsquo;s title in browser
            tabs and search results. For example: Record of Service.
          </p>
        </div>

        <div>
          <label htmlFor="works-heading" className="block text-sm font-medium text-navy-900 mb-1.5">
            Heading
          </label>
          <input
            id="works-heading"
            value={values.heading}
            maxLength={WORKS_HEADING_MAX}
            onChange={(e) => setValues((v) => ({ ...v, heading: e.target.value }))}
            placeholder={DEFAULT_WORKS_HEADING}
            className={inputClass}
          />
          <p className="text-xs text-ink-400 mt-1.5">
            The large heading of the homepage section and of the archive page.
          </p>
        </div>
      </div>

      <div className="mt-5 flex items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={isPending || !dirty}
          className={`inline-flex items-center gap-2 disabled:opacity-60 text-white font-semibold px-5 py-3 rounded-md transition-colors ${
            dirty
              ? "bg-rust hover:bg-rust/90 shadow-[0_0_0_3px_rgba(180,75,61,0.2)]"
              : "bg-saffron hover:bg-saffron-600"
          }`}
        >
          {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {isPending ? "Saving…" : dirty ? "Save Changes" : "Save"}
        </button>
        {dirty && !isPending && <span className="text-xs font-medium text-rust">You have unsaved changes.</span>}
        {status?.kind === "saved" && !isPending && !dirty && <span className="text-xs text-forest">Saved.</span>}
        {status?.kind === "error" && (
          <span className="text-xs text-rust" role="alert">
            {status.message}
          </span>
        )}
      </div>
    </div>
  );
}
