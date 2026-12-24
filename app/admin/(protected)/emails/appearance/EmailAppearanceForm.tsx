// app/admin/(protected)/emails/appearance/EmailAppearanceForm.tsx
//
// The Appearance controls and a live preview. Nothing reaches an email
// until Save: the preview renders the real templates
// (lib/email/templates.ts, lib/email/otp-template.ts) in the browser
// with the values on screen and sample content, inside a sandboxed frame
// (no scripts, no access to this page).
//
// The logo is the site's DC icon (the browser-tab icon) unless an
// uploaded one replaces it; it can be turned off, resized and centred.
// An uploaded logo goes to the public media bucket as soon as it's chosen,
// so the preview can show it, but emails only use it after Save. A logo
// uploaded here and then discarded (Discard changes, Restore defaults,
// Remove, or another upload) is deleted again; the server deletes the
// previously saved logo once a save replaces or removes it.

"use client";

import { useState, useTransition } from "react";
import { Loader2, RotateCcw, Save, Trash2, Undo2 } from "lucide-react";
import DropzoneUpload from "@/components/admin/DropzoneUpload";
import { deleteUploadedMediaFile, uploadMediaFile } from "@/lib/media-upload-client";
import { useUnsavedChangesWarning } from "@/lib/useUnsavedChangesWarning";
import { SITE_BUCKET } from "@/types/domain";
import {
  DEFAULT_ACCENT_COLOR,
  DEFAULT_EMAIL_APPEARANCE,
  DEFAULT_HEADER_COLOR,
  EMAIL_LOGO_FOLDER,
  EMAIL_LOGO_MAX_BYTES,
  EMAIL_LOGO_MAX_PIXELS,
  EMAIL_LOGO_MIN_PIXELS,
  FOOTER_TEXT_MAX,
  LIGHT_TEXT,
  LOGO_ALIGNS,
  LOGO_SIZES,
  SITE_AVATAR_FILE,
  SITE_LOGO_ALT,
  cleanFooterText,
  emailPalette,
  headerLogo,
  isHexColor,
  logoDisplaySize,
  sameAppearance,
  type EmailAppearance,
  type EmailLogo,
  type LogoAlign,
  type LogoSize,
} from "@/lib/email/appearance";
import {
  renderComplaintReceipt,
  renderOfficeNotification,
  renderPlainMessage,
  renderRecoveryNotice,
  renderReminder,
  renderTestEmail,
  type OfficeContact,
  type RenderedEmail,
} from "@/lib/email/templates";
import { buildOtpEmailHtml, buildOtpEmailText, OTP_BRAND_NAME } from "@/lib/email/otp-template";
import { saveEmailAppearance } from "../actions";

const LOGO_TYPE_EXTENSIONS: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif" };

/** The DC mark as a square avatar picture (scripts/export-email-logo.tsx), for the owner's own contacts. */
const SITE_AVATAR_PATH = `/${SITE_AVATAR_FILE}`;
const SIZE_LABELS: Record<LogoSize, string> = { small: "Small", medium: "Medium", large: "Large" };
const ALIGN_LABELS: Record<LogoAlign, string> = { left: "Left, beside the name", center: "Centred, above the name" };

type PreviewKind = "receipt" | "notification" | "reminder" | "message" | "test" | "login" | "recovery";

const PREVIEWS: { id: PreviewKind; label: string }[] = [
  { id: "receipt", label: "Complaint receipt (to the citizen)" },
  { id: "notification", label: "New complaint (to the office)" },
  { id: "reminder", label: "Unresolved complaints reminder" },
  { id: "message", label: "Message or reply from Emails" },
  { id: "test", label: "Test email" },
  { id: "login", label: "Admin login code" },
  { id: "recovery", label: "Recovery code used (to the admin)" },
];

// Fixed sample values, so the server and browser render the same preview.
const SAMPLE_TIME = new Date("2026-12-23T04:30:00Z");
const SAMPLE_REFERENCE = "REF-1A2B3C4D";
const SAMPLE_CODE = "482913";

type FormState = {
  logoEnabled: boolean;
  logo: EmailLogo | null;
  logoSize: LogoSize;
  logoAlign: LogoAlign;
  showBrandName: boolean;
  headerColor: string;
  accentColor: string;
  footerText: string;
  showWebsiteLink: boolean;
};

function toForm(appearance: EmailAppearance): FormState {
  return { ...appearance, footerText: appearance.footerText ?? "" };
}

function readImageSize(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      reject(new Error("unreadable"));
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

function renderPreview(
  kind: PreviewKind,
  appearance: EmailAppearance,
  ctx: { brandName: string; office: OfficeContact; siteUrl: string; timeZone: string }
): RenderedEmail {
  const look = { appearance, siteUrl: ctx.siteUrl };
  const adminUrl = `${ctx.siteUrl}/admin/complaints?complaint=sample`;
  switch (kind) {
    case "receipt":
      return renderComplaintReceipt({
        brandName: ctx.brandName,
        reference: SAMPLE_REFERENCE,
        submittedAt: SAMPLE_TIME,
        timeZone: ctx.timeZone,
        office: ctx.office,
        ...look,
      });
    case "notification":
      return renderOfficeNotification({
        brandName: ctx.brandName,
        reference: SAMPLE_REFERENCE,
        submittedAt: SAMPLE_TIME,
        timeZone: ctx.timeZone,
        adminUrl,
        attachmentCount: 1,
        phoneProvided: true,
        emailProvided: true,
        ...look,
      });
    case "reminder":
      return renderReminder({
        brandName: ctx.brandName,
        items: [
          { reference: SAMPLE_REFERENCE, submittedAt: new Date(SAMPLE_TIME.getTime() - 3 * 86_400_000), adminUrl },
          { reference: "REF-5E6F7A8B", submittedAt: new Date(SAMPLE_TIME.getTime() - 86_400_000), adminUrl },
        ],
        total: 2,
        now: SAMPLE_TIME,
        timeZone: ctx.timeZone,
        complaintsUrl: `${ctx.siteUrl}/admin/complaints`,
        scheduleLabel: "Every Monday at 09:00 (sample)",
        ...look,
      });
    case "message":
      return renderPlainMessage({
        brandName: ctx.brandName,
        subject: "Sample message",
        body: "This is how a message or reply written in Admin > Emails looks.\n\nThe text you type appears here, as plain text.",
        ...look,
      });
    case "test":
      return renderTestEmail({
        brandName: ctx.brandName,
        sentAt: SAMPLE_TIME,
        timeZone: ctx.timeZone,
        providerName: "Brevo",
        ...look,
      });
    case "login": {
      const timestamp = "Dec 23, 2026, 10:00 AM IST";
      return {
        subject: `${SAMPLE_CODE} is your ${OTP_BRAND_NAME} admin verification code`,
        html: buildOtpEmailHtml(SAMPLE_CODE, timestamp, look),
        text: buildOtpEmailText(SAMPLE_CODE, timestamp, look),
      };
    }
    case "recovery":
      return renderRecoveryNotice({ brandName: OTP_BRAND_NAME, usedAt: "Dec 23, 2026, 10:00 AM IST", ...look });
  }
}

function ColorField({
  id,
  label,
  value,
  onChange,
  defaultValue,
  disabled,
  help,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  defaultValue: string;
  disabled: boolean;
  help: string;
}) {
  const valid = isHexColor(value.trim());
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-navy-900 mb-1.5">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label}: colour picker`}
          value={valid ? value.trim().toLowerCase() : defaultValue.toLowerCase()}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          disabled={disabled}
          className="h-10 w-12 rounded border border-line bg-white p-1 disabled:opacity-60"
        />
        <input
          id={id}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          maxLength={7}
          spellCheck={false}
          aria-invalid={!valid}
          className="w-28 rounded-md border border-line bg-white px-3 py-2 font-mono text-sm text-ink focus:border-saffron focus:outline-none disabled:opacity-60"
        />
        {value.trim().toUpperCase() !== defaultValue && (
          <button
            type="button"
            onClick={() => onChange(defaultValue)}
            disabled={disabled}
            className="text-xs font-semibold text-saffron-600 hover:text-saffron disabled:opacity-50"
          >
            Use default
          </button>
        )}
      </div>
      {!valid && <p className="text-xs text-rust mt-1.5">Enter a colour as # and six letters or digits, e.g. {defaultValue}.</p>}
      <p className="text-xs text-ink-400 mt-1.5">{help}</p>
    </div>
  );
}

export default function EmailAppearanceForm({
  initial,
  canEdit,
  logoControlsReady,
  brandName,
  office,
  siteUrl,
  timeZone,
}: {
  initial: EmailAppearance;
  canEdit: boolean;
  /** False before 20261223020000_email_logo_controls.sql: the logo then stays on, at the left. */
  logoControlsReady: boolean;
  /** The sender name from Email settings: the name in every email's header except the login code. */
  brandName: string;
  office: OfficeContact;
  siteUrl: string;
  timeZone: string;
}) {
  const [saved, setSaved] = useState<EmailAppearance>(initial);
  const [form, setForm] = useState<FormState>(() => toForm(initial));
  // A logo uploaded on this page and not saved yet; deleted if it's discarded.
  const [pendingPath, setPendingPath] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewKind>("receipt");
  const [view, setView] = useState<"html" | "text">("html");
  const [narrow, setNarrow] = useState(false);
  const [isPending, startTransition] = useTransition();

  const headerValid = isHexColor(form.headerColor.trim());
  const accentValid = isHexColor(form.accentColor.trim());
  const footerClean = cleanFooterText(form.footerText);
  const footerTooLong = footerClean.length > FOOTER_TEXT_MAX;

  // What the emails would look like with the values on screen (the last
  // valid colour while one is being typed).
  const current: EmailAppearance = {
    logoEnabled: form.logoEnabled,
    logo: form.logo,
    logoSize: form.logoSize,
    logoAlign: form.logoAlign,
    showBrandName: form.showBrandName,
    headerColor: headerValid ? form.headerColor.trim().toUpperCase() : saved.headerColor,
    accentColor: accentValid ? form.accentColor.trim().toUpperCase() : saved.accentColor,
    footerText: footerClean.slice(0, FOOTER_TEXT_MAX) || null,
    showWebsiteLink: form.showWebsiteLink,
  };
  const dirty = !sameAppearance(current, saved) || !headerValid || !accentValid || footerTooLong;
  const canSave = canEdit && dirty && headerValid && accentValid && !footerTooLong && !uploading && !isPending;
  useUnsavedChangesWarning(canEdit && dirty);

  const palette = emailPalette(current);
  // Cheap string building; the frame only reloads when the HTML changes.
  const rendered = renderPreview(preview, current, { brandName, office, siteUrl, timeZone });

  function update(patch: Partial<FormState>) {
    setForm((f) => ({ ...f, ...patch }));
    setStatus(null);
    setError(null);
  }

  /** Deletes the logo uploaded here and not saved, if there is one (best effort). */
  function dropPending() {
    if (pendingPath) void deleteUploadedMediaFile(pendingPath);
    setPendingPath(null);
  }

  async function handleLogoFiles(files: File[]) {
    const file = files[0];
    if (!file) return;
    setLogoError(null);
    const extension = LOGO_TYPE_EXTENSIONS[file.type];
    if (!extension) {
      setLogoError("Choose a PNG, JPG or GIF image. SVG and WebP images don't show in every email app.");
      return;
    }
    if (file.size > EMAIL_LOGO_MAX_BYTES) {
      setLogoError("The logo must be 1 MB or smaller. A small file (under about 200 KB) loads fastest in emails.");
      return;
    }
    let size: { width: number; height: number };
    try {
      size = await readImageSize(file);
    } catch {
      setLogoError("This image couldn't be read. Try another file.");
      return;
    }
    if (size.width < EMAIL_LOGO_MIN_PIXELS || size.height < EMAIL_LOGO_MIN_PIXELS) {
      setLogoError(`The logo is too small (at least ${EMAIL_LOGO_MIN_PIXELS} pixels each way).`);
      return;
    }
    if (size.width > EMAIL_LOGO_MAX_PIXELS || size.height > EMAIL_LOGO_MAX_PIXELS) {
      setLogoError(`The logo is too large (at most ${EMAIL_LOGO_MAX_PIXELS} pixels each way). Resize it and try again.`);
      return;
    }

    setUploading(true);
    try {
      const uploaded = await uploadMediaFile(file, SITE_BUCKET, `${EMAIL_LOGO_FOLDER}/${crypto.randomUUID()}.${extension}`);
      dropPending();
      setPendingPath(uploaded.path);
      update({ logo: { url: uploaded.public_url, path: uploaded.path, width: size.width, height: size.height } });
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  function removeLogo() {
    dropPending();
    update({ logo: null });
  }

  function discardChanges() {
    dropPending();
    setForm(toForm(saved));
    setError(null);
    setStatus("Changes discarded. The form shows the saved appearance again.");
  }

  function restoreDefaults() {
    dropPending();
    setForm(toForm(DEFAULT_EMAIL_APPEARANCE));
    setError(null);
    setStatus("The original look is filled in. Press Save to use it for every email.");
  }

  function save() {
    setError(null);
    setStatus(null);
    startTransition(async () => {
      const result = await saveEmailAppearance({
        logoEnabled: form.logoEnabled,
        logo: form.logo,
        logoSize: form.logoSize,
        logoAlign: form.logoAlign,
        showBrandName: form.showBrandName,
        headerColor: form.headerColor,
        accentColor: form.accentColor,
        footerText: form.footerText,
        showWebsiteLink: form.showWebsiteLink,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSaved(result.appearance);
      setForm(toForm(result.appearance));
      setPendingPath(null);
      setStatus("Saved. Emails sent from now on use this appearance.");
    });
  }

  const disabled = !canEdit || isPending;
  // The logo the emails would show: the uploaded one, else the DC icon; none when turned off.
  const shownLogo = headerLogo(current, siteUrl);
  const logoBox = shownLogo ? logoDisplaySize(shownLogo, form.logoSize) : null;
  const logoOff = !form.logoEnabled;
  const siteHost = siteUrl.replace(/^https?:\/\//, "");

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] items-start">
      <div className="space-y-6">
        <div className="bg-white border border-line rounded-xl p-6 md:p-8 text-sm text-ink-600 leading-relaxed">
          <p className="font-semibold text-navy-900 mb-2">How this works</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              These settings change how <strong>every email the website sends</strong> looks: complaint receipts to
              citizens, new-complaint notifications and reminders to the office, messages and replies sent from Emails,
              test emails, admin login codes, and the notice an admin gets when a recovery code is used.
            </li>
            <li>
              Only the look changes. What each email says, who it goes to, the sender, and how it is sent (through Brevo)
              stay the same. Required notices, such as why a citizen received a receipt or the warning never to share a
              login code, are always included and can&apos;t be edited here.
            </li>
            <li>
              Nothing changes until you press <strong>Save</strong>. Saved changes apply to emails sent afterwards; emails
              already sent don&apos;t change. Messages already waiting in the Outbox keep the look they were written with.
            </li>
            <li>
              The name in each email&apos;s header is the sender name from Email settings (login codes always say{" "}
              {OTP_BRAND_NAME}).
            </li>
            <li>The preview uses sample content and updates as you change things.</li>
          </ul>
          <p className="font-semibold text-navy-900 mt-4 mb-2">To change the logo</p>
          <ol className="list-decimal pl-5 space-y-1.5">
            <li>Tick or untick &ldquo;Show a logo in emails&rdquo;, then pick a size and a position.</li>
            <li>Check the preview on the right; the list above it switches between the seven kinds of email.</li>
            <li>
              Press <strong>Save</strong>. To see it in a real inbox, send yourself a test email from Email settings.
            </li>
          </ol>
          <p className="text-xs text-ink-400 mt-3">
            Some email apps hide pictures until you allow them (Outlook, or Gmail set to &ldquo;Ask before displaying
            external images&rdquo;). Until then the header keeps the logo&apos;s space with &ldquo;{SITE_LOGO_ALT}&rdquo;
            in it, and the name is still written beside it, so the email still says who it&apos;s from.
          </p>
          <p className="text-xs text-ink-400 mt-2">
            On phones the header tightens and the label moves under the name; switch the preview to phone width to see
            it.
          </p>
          <p className="text-xs text-ink-400 mt-2">
            The round picture beside the sender&apos;s name in the inbox list (a letter or a silhouette today) isn&apos;t
            part of the email, so it can&apos;t be set here: each reader&apos;s email app chooses it. To see the DC mark
            there in your own Gmail, add the sender address to your Google Contacts and give it{" "}
            <a
              href={SITE_AVATAR_PATH}
              target="_blank"
              rel="noopener noreferrer"
              className="underline text-navy-900 hover:text-saffron"
            >
              this picture
            </a>
            .
          </p>
        </div>

        <div className="bg-white border border-line rounded-xl p-6 md:p-8 space-y-5">
          <div>
            <p className="text-sm font-semibold text-navy-900 mb-1">Logo</p>
            <p className="text-xs text-ink-400">
              Every email shows a logo in its coloured header. By default it&apos;s the site&apos;s <strong>DC icon</strong>,
              the same one as the browser tab, so nothing needs uploading. You can upload a different logo instead (PNG,
              JPG or GIF, at most 1 MB; SVG and WebP don&apos;t show in every email app) or turn the logo off. The name is
              always written out as text too, so an email still says who it&apos;s from when an email app blocks images:
              the logo&apos;s space stays and shows &ldquo;{SITE_LOGO_ALT}&rdquo; (or, for an uploaded logo, the name)
              instead.
            </p>
          </div>

          <label className={`flex items-start gap-2.5 text-sm text-navy-900 ${!logoControlsReady ? "opacity-60" : ""}`}>
            <input
              type="checkbox"
              checked={form.logoEnabled}
              onChange={(e) => update({ logoEnabled: e.target.checked })}
              disabled={disabled || !logoControlsReady}
              className="mt-0.5 w-4 h-4 rounded border-line"
            />
            <span>
              Show a logo in emails
              <span className="block text-xs text-ink-400">
                {logoControlsReady
                  ? "Turn this off for a header with the name only."
                  : "Needs a database update first (see the note at the top); until then the logo stays on."}
              </span>
            </span>
          </label>

          <div className={`flex items-start gap-5 ${logoOff ? "opacity-60" : ""}`}>
            <div
              className="shrink-0 rounded-lg border border-line px-4 py-3 min-w-[9rem] min-h-[4.5rem] flex items-center justify-center"
              style={{ backgroundColor: palette.header }}
            >
              {shownLogo && logoBox ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={shownLogo.url} alt="Logo preview" width={logoBox.width} height={logoBox.height} />
              ) : (
                <span className="text-xs font-semibold" style={{ color: palette.onHeader }}>
                  No logo
                </span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs text-ink-600 mb-2">
                {form.logo ? (
                  <>Using <strong>your uploaded logo</strong>.</>
                ) : (
                  <>Using <strong>the site&apos;s DC icon</strong> (the browser-tab icon).</>
                )}
              </p>
              <DropzoneUpload
                accept="image/png,image/jpeg,image/gif"
                disabled={disabled || uploading || logoOff}
                label={
                  uploading
                    ? "Uploading…"
                    : form.logo
                      ? "Drop a new logo to replace it, or click to browse"
                      : "Optional: drop a different logo here, or click to browse"
                }
                onFiles={handleLogoFiles}
              />
              <div className="flex items-center justify-between mt-2">
                {uploading ? (
                  <p className="text-xs text-saffron-600 flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Uploading…
                  </p>
                ) : (
                  <span />
                )}
                {form.logo && !uploading && (
                  <button
                    type="button"
                    onClick={removeLogo}
                    disabled={disabled}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-rust hover:text-rust/80 disabled:opacity-60"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove uploaded logo (use the DC icon again)
                  </button>
                )}
              </div>
              {logoError && (
                <p className="text-xs text-rust mt-2" role="alert">
                  {logoError}
                </p>
              )}
            </div>
          </div>

          <fieldset disabled={disabled || logoOff} className="disabled:opacity-60">
            <legend className="block text-sm font-medium text-navy-900 mb-1.5">Logo size</legend>
            <div className="flex flex-wrap gap-4">
              {(Object.keys(LOGO_SIZES) as LogoSize[]).map((size) => (
                <label key={size} className="flex items-center gap-2 text-sm text-ink">
                  <input
                    type="radio"
                    name="logoSize"
                    value={size}
                    checked={form.logoSize === size}
                    onChange={() => update({ logoSize: size })}
                  />
                  {SIZE_LABELS[size]} <span className="text-xs text-ink-400">({LOGO_SIZES[size]} px tall)</span>
                </label>
              ))}
            </div>
            <p className="text-xs text-ink-400 mt-1.5">
              Height of the logo in the header. A very wide logo is narrowed to fit, keeping its shape.
            </p>
          </fieldset>

          <fieldset disabled={disabled || logoOff || !logoControlsReady} className="disabled:opacity-60">
            <legend className="block text-sm font-medium text-navy-900 mb-1.5">Logo position</legend>
            <div className="flex flex-wrap gap-4">
              {LOGO_ALIGNS.map((align) => (
                <label key={align} className="flex items-center gap-2 text-sm text-ink">
                  <input
                    type="radio"
                    name="logoAlign"
                    value={align}
                    checked={form.logoAlign === align}
                    onChange={() => update({ logoAlign: align })}
                  />
                  {ALIGN_LABELS[align]}
                </label>
              ))}
            </div>
            <p className="text-xs text-ink-400 mt-1.5">
              {logoControlsReady
                ? "Centred puts the logo above the name, with the name centred under it."
                : "Needs a database update first (see the note at the top); until then the logo stays at the left."}
            </p>
          </fieldset>

          <label className={`flex items-start gap-2.5 text-sm text-navy-900 ${logoOff || !form.logo ? "opacity-60" : ""}`}>
            <input
              type="checkbox"
              checked={form.showBrandName}
              onChange={(e) => update({ showBrandName: e.target.checked })}
              disabled={disabled || logoOff || !form.logo}
              className="mt-0.5 w-4 h-4 rounded border-line"
            />
            <span>
              Show the name next to an uploaded logo
              <span className="block text-xs text-ink-400">
                Turn this off only if your uploaded logo already includes the name. Beside the DC icon, or without a logo,
                the name is always shown.
              </span>
            </span>
          </label>
        </div>

        <div className="bg-white border border-line rounded-xl p-6 md:p-8 space-y-5">
          <p className="text-sm font-semibold text-navy-900">Colours</p>
          <ColorField
            id="headerColor"
            label="Header colour"
            value={form.headerColor}
            onChange={(headerColor) => update({ headerColor })}
            defaultValue={DEFAULT_HEADER_COLOR}
            disabled={disabled}
            help="The band at the top of every email, and its buttons (e.g. Open in the dashboard). The text on it switches between white and dark by itself, so it stays readable."
          />
          <ColorField
            id="accentColor"
            label="Accent colour"
            value={form.accentColor}
            onChange={(accentColor) => update({ accentColor })}
            defaultValue={DEFAULT_ACCENT_COLOR}
            disabled={disabled}
            help="The label beside the name in the header, e.g. “| Complaint received”."
          />
          {(palette.onHeader !== LIGHT_TEXT || palette.label !== current.accentColor || palette.ink !== current.headerColor) && (
            <ul className="text-xs text-ink-600 space-y-1 border-l-2 border-saffron pl-3">
              {palette.onHeader !== LIGHT_TEXT && <li>This header colour is light, so the text on it is dark.</li>}
              {palette.label !== current.accentColor && (
                <li>The accent colour is too close to the header colour to read, so the label uses the header&apos;s text colour.</li>
              )}
              {palette.ink !== current.headerColor && (
                <li>
                  This header colour is too light for links and reference numbers on white, so those use dark text
                  instead.
                </li>
              )}
            </ul>
          )}
        </div>

        <div className="bg-white border border-line rounded-xl p-6 md:p-8 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="footerText" className="block text-sm font-medium text-navy-900">
                Footer text <span className="font-normal text-ink-400">(optional)</span>
              </label>
              <span className={`text-xs ${footerTooLong ? "text-rust font-medium" : "text-ink-400"}`}>
                {footerClean.length} / {FOOTER_TEXT_MAX}
              </span>
            </div>
            <textarea
              id="footerText"
              rows={3}
              value={form.footerText}
              onChange={(e) => update({ footerText: e.target.value })}
              disabled={disabled}
              className="w-full rounded-md border border-line bg-white px-4 py-3 text-sm text-ink focus:border-saffron focus:outline-none resize-y disabled:opacity-60"
            />
            <p className="text-xs text-ink-400 mt-1.5">
              Plain text added at the bottom of every email, under its own footer, in the HTML and the plain-text version.
              For example, the office&apos;s name or address. Line breaks are kept; formatting and links aren&apos;t.
              Citizens receive it too, so don&apos;t put anything private here.
            </p>
            {footerTooLong && <p className="text-xs text-rust mt-1.5">Keep the footer text under {FOOTER_TEXT_MAX} characters.</p>}
          </div>

          <label className="flex items-start gap-2.5 text-sm text-navy-900">
            <input
              type="checkbox"
              checked={form.showWebsiteLink}
              onChange={(e) => update({ showWebsiteLink: e.target.checked })}
              disabled={disabled}
              className="mt-0.5 w-4 h-4 rounded border-line"
            />
            <span>
              Add a link to the website
              <span className="block text-xs text-ink-400">Adds {siteHost} at the very bottom of every email.</span>
            </span>
          </label>
        </div>

        <div className="bg-white border border-line rounded-xl p-6 md:p-8">
          {error && (
            <p className="text-sm text-rust mb-3" role="alert">
              {error}
            </p>
          )}
          {status && !error && (
            <p className="text-sm text-forest mb-3" role="status">
              {status}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={save}
              disabled={!canSave}
              className={`inline-flex items-center gap-2 disabled:opacity-60 text-white font-semibold px-5 py-3 rounded-md transition-colors ${
                dirty && canEdit
                  ? "bg-rust hover:bg-rust/90 shadow-[0_0_0_3px_rgba(180,75,61,0.2)]"
                  : "bg-saffron hover:bg-saffron-600"
              }`}
            >
              {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {isPending ? "Saving…" : "Save"}
            </button>
            {dirty && canEdit && (
              <button
                type="button"
                onClick={discardChanges}
                disabled={isPending}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-600 hover:text-navy-900 disabled:opacity-60 px-2 py-2"
              >
                <Undo2 className="w-4 h-4" />
                Discard changes
              </button>
            )}
            <button
              type="button"
              onClick={restoreDefaults}
              disabled={disabled || sameAppearance(current, DEFAULT_EMAIL_APPEARANCE)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-600 hover:text-navy-900 disabled:opacity-40 px-2 py-2 ml-auto"
            >
              <RotateCcw className="w-4 h-4" />
              Restore defaults
            </button>
          </div>
          <ul className="text-xs text-ink-400 mt-4 space-y-1">
            <li>
              <strong className="font-semibold text-ink-600">Save</strong>: every email sent from now on uses what&apos;s on
              this page.
            </li>
            <li>
              <strong className="font-semibold text-ink-600">Discard changes</strong>: back to the last saved appearance;
              nothing is sent to the server.
            </li>
            <li>
              <strong className="font-semibold text-ink-600">Restore defaults</strong>: fills in the original look (navy
              header, saffron label, the site&apos;s DC icon at the left at medium size, no footer text, no website link).
              Press Save to apply it.
            </li>
          </ul>
        </div>
      </div>

      <div className="bg-white border border-line rounded-xl p-6 md:p-8 xl:sticky xl:top-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <p className="text-sm font-semibold text-navy-900">Preview</p>
          <div className="flex gap-1.5">
            {(["html", "text"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                aria-pressed={view === v}
                className={`text-xs font-semibold px-3 py-1.5 rounded-md border ${
                  view === v ? "border-navy-900 bg-navy-900 text-white" : "border-line text-ink-600"
                }`}
              >
                {v === "html" ? "As shown" : "Plain text"}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setNarrow((n) => !n)}
              aria-pressed={narrow}
              className={`text-xs font-semibold px-3 py-1.5 rounded-md border ${
                narrow ? "border-navy-900 bg-navy-900 text-white" : "border-line text-ink-600"
              }`}
            >
              Phone width
            </button>
          </div>
        </div>
        <label htmlFor="previewKind" className="sr-only">
          Email to preview
        </label>
        <select
          id="previewKind"
          value={preview}
          onChange={(e) => setPreview(e.target.value as PreviewKind)}
          className="w-full rounded-md border border-line bg-white px-3 py-2.5 text-sm text-ink focus:border-saffron focus:outline-none mb-3"
        >
          {PREVIEWS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        <p className="text-xs text-ink-400 mb-3 break-words">
          Subject: <span className="text-ink-600">{rendered.subject}</span>
          <span className="block">Sample content; real emails carry their own details.</span>
        </p>
        <div className={narrow ? "max-w-[380px] mx-auto" : ""}>
          {view === "html" ? (
            <iframe
              title="Email preview"
              sandbox=""
              referrerPolicy="no-referrer"
              srcDoc={rendered.html}
              className="w-full h-[40rem] rounded-lg border border-line bg-white"
            />
          ) : (
            <pre className="whitespace-pre-wrap break-words font-sans text-sm text-ink leading-relaxed border border-line rounded-lg p-4 bg-paper-100 h-[40rem] overflow-y-auto">
              {rendered.text}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
