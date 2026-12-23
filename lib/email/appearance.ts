// lib/email/appearance.ts
//
// How every site-generated email looks: an optional logo (with its size,
// and whether the name shows beside it), the header and accent colours,
// one shared footer line and an optional link to the website. Edited at
// Admin > Emails > Appearance and kept in public.email_settings
// (appearance_* columns, supabase/migrations/20261223010000_email_appearance.sql).
//
// Structured values only, never HTML. Every value is checked twice: when
// an administrator saves it (appearanceInputSchema) and again whenever
// it's read (appearanceFromRow), so a bad row can't put anything but a
// #RRGGBB colour into a style attribute or anything but an https URL into
// an <img>. The templates escape the footer text.
//
// The defaults are the original look (navy header, saffron label, no
// logo, no footer line, no link), which is also what every email gets
// before the migration is applied (the columns are absent).
//
// Pure (no server-only imports): the admin preview renders the real
// templates with these values in the browser.

import { z } from "zod";

export const DEFAULT_HEADER_COLOR = "#151F33";
export const DEFAULT_ACCENT_COLOR = "#C1832B";

/** Display height of the logo in the header, in pixels. */
export const LOGO_SIZES = { small: 32, medium: 48, large: 64 } as const;
export type LogoSize = keyof typeof LOGO_SIZES;
export const LOGO_SIZE_NAMES = Object.keys(LOGO_SIZES) as LogoSize[];
export const DEFAULT_LOGO_SIZE: LogoSize = "medium";
/** A very wide logo is scaled down to this width instead. */
export const LOGO_MAX_DISPLAY_WIDTH = 240;

/** PNG, JPEG and GIF show in every common email app; SVG and WebP don't (Gmail, Outlook). */
export const EMAIL_LOGO_TYPES = ["image/png", "image/jpeg", "image/gif"] as const;
export const EMAIL_LOGO_EXTENSIONS = ["png", "jpg", "jpeg", "gif"] as const;
export const EMAIL_LOGO_MAX_BYTES = 1024 * 1024;
export const EMAIL_LOGO_MIN_PIXELS = 16;
export const EMAIL_LOGO_MAX_PIXELS = 4000;
/** Uploads go to site-media/email-logo/ in the public media bucket. */
export const EMAIL_LOGO_FOLDER = "email-logo";
export const EMAIL_LOGO_KEY_PREFIX = `site-media/${EMAIL_LOGO_FOLDER}/`;

export const FOOTER_TEXT_MAX = 300;

export type EmailLogo = {
  url: string;
  /** Storage key, deleted when the logo is replaced or removed. */
  path: string;
  /** Natural size in pixels, so emails can give the <img> an exact width and height. */
  width: number;
  height: number;
};

export type EmailAppearance = {
  logo: EmailLogo | null;
  logoSize: LogoSize;
  /** Show the name beside the logo. Without a logo the name always shows. */
  showBrandName: boolean;
  /** Header band and buttons. */
  headerColor: string;
  /** The label beside the name in the header ("| Complaint received"). */
  accentColor: string;
  footerText: string | null;
  showWebsiteLink: boolean;
};

export const DEFAULT_EMAIL_APPEARANCE: EmailAppearance = Object.freeze({
  logo: null,
  logoSize: DEFAULT_LOGO_SIZE,
  showBrandName: true,
  headerColor: DEFAULT_HEADER_COLOR,
  accentColor: DEFAULT_ACCENT_COLOR,
  footerText: null,
  showWebsiteLink: false,
}) as EmailAppearance;

/** The appearance_* columns, in the order of the migration. */
export const APPEARANCE_COLUMNS = [
  "appearance_logo_url",
  "appearance_logo_path",
  "appearance_logo_width",
  "appearance_logo_height",
  "appearance_logo_size",
  "appearance_show_brand_name",
  "appearance_header_color",
  "appearance_accent_color",
  "appearance_footer_text",
  "appearance_show_website_link",
] as const;

export type AppearanceRow = {
  appearance_logo_url: string | null;
  appearance_logo_path: string | null;
  appearance_logo_width: number | null;
  appearance_logo_height: number | null;
  appearance_logo_size: string | null;
  appearance_show_brand_name: boolean;
  appearance_header_color: string | null;
  appearance_accent_color: string | null;
  appearance_footer_text: string | null;
  appearance_show_website_link: boolean;
};

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

export function isHexColor(value: unknown): value is string {
  return typeof value === "string" && HEX_COLOR.test(value);
}

function isHttpsUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 500 || /["'<>\s\\]/.test(value)) return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function isPixelSize(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 1 && (value as number) <= EMAIL_LOGO_MAX_PIXELS;
}

/** A storage key the Appearance page could have written: site-media/email-logo/<file>.png|jpg|jpeg|gif. */
export function isEmailLogoKey(path: unknown): path is string {
  if (typeof path !== "string" || !path.startsWith(EMAIL_LOGO_KEY_PREFIX) || path.length > 300) return false;
  const rest = path.slice(EMAIL_LOGO_KEY_PREFIX.length);
  if (!rest || rest.includes("/") || rest.includes("..") || !/^[A-Za-z0-9._-]+$/.test(rest)) return false;
  const extension = rest.split(".").pop()?.toLowerCase() ?? "";
  return (EMAIL_LOGO_EXTENSIONS as readonly string[]).includes(extension);
}

function isLogoSize(value: unknown): value is LogoSize {
  return typeof value === "string" && (LOGO_SIZE_NAMES as string[]).includes(value);
}

/**
 * Plain footer text: control characters out (line breaks kept), Windows
 * line ends unified, each line trimmed, at most one blank line in a row.
 */
export function cleanFooterText(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, "")
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** The stored row (or a row from before the migration, without the columns) as a safe appearance. */
export function appearanceFromRow(row: Partial<AppearanceRow> | null | undefined): EmailAppearance {
  if (!row) return { ...DEFAULT_EMAIL_APPEARANCE };
  const logo =
    isHttpsUrl(row.appearance_logo_url) &&
    isEmailLogoKey(row.appearance_logo_path) &&
    isPixelSize(row.appearance_logo_width) &&
    isPixelSize(row.appearance_logo_height)
      ? {
          url: row.appearance_logo_url,
          path: row.appearance_logo_path,
          width: row.appearance_logo_width,
          height: row.appearance_logo_height,
        }
      : null;
  const footer = typeof row.appearance_footer_text === "string" ? cleanFooterText(row.appearance_footer_text) : "";
  return {
    logo,
    logoSize: isLogoSize(row.appearance_logo_size) ? row.appearance_logo_size : DEFAULT_LOGO_SIZE,
    showBrandName: row.appearance_show_brand_name !== false,
    headerColor: isHexColor(row.appearance_header_color) ? row.appearance_header_color.toUpperCase() : DEFAULT_HEADER_COLOR,
    accentColor: isHexColor(row.appearance_accent_color) ? row.appearance_accent_color.toUpperCase() : DEFAULT_ACCENT_COLOR,
    footerText: footer ? footer.slice(0, FOOTER_TEXT_MAX) : null,
    showWebsiteLink: row.appearance_show_website_link === true,
  };
}

/** The columns to write for `appearance`; defaults are stored as NULL (and the two flags as their defaults). */
export function appearanceToRow(appearance: EmailAppearance): AppearanceRow {
  return {
    appearance_logo_url: appearance.logo?.url ?? null,
    appearance_logo_path: appearance.logo?.path ?? null,
    appearance_logo_width: appearance.logo?.width ?? null,
    appearance_logo_height: appearance.logo?.height ?? null,
    appearance_logo_size: appearance.logoSize === DEFAULT_LOGO_SIZE ? null : appearance.logoSize,
    appearance_show_brand_name: appearance.showBrandName,
    appearance_header_color: appearance.headerColor === DEFAULT_HEADER_COLOR ? null : appearance.headerColor,
    appearance_accent_color: appearance.accentColor === DEFAULT_ACCENT_COLOR ? null : appearance.accentColor,
    appearance_footer_text: appearance.footerText,
    appearance_show_website_link: appearance.showWebsiteLink,
  };
}

export function sameAppearance(a: EmailAppearance, b: EmailAppearance): boolean {
  return JSON.stringify(appearanceToRow(a)) === JSON.stringify(appearanceToRow(b));
}

// ---------------------------------------------------------------------------
// Admin input

const hexColor = (label: string) =>
  z
    .string()
    .trim()
    .refine(isHexColor, `${label} must be a colour like #151F33.`)
    .transform((v) => v.toUpperCase());

export const appearanceInputSchema = z.object({
  logo: z
    .object({
      url: z.string().refine(isHttpsUrl, "The logo address isn't valid. Upload the logo again."),
      path: z.string().refine(isEmailLogoKey, "The logo wasn't uploaded from this page. Upload it again."),
      width: z.number().refine(isPixelSize, "The logo's size couldn't be read. Upload it again."),
      height: z.number().refine(isPixelSize, "The logo's size couldn't be read. Upload it again."),
    })
    .nullable(),
  logoSize: z.enum(["small", "medium", "large"]),
  showBrandName: z.boolean(),
  headerColor: hexColor("The header colour"),
  accentColor: hexColor("The accent colour"),
  footerText: z
    .string()
    .max(FOOTER_TEXT_MAX * 2, `Keep the footer text under ${FOOTER_TEXT_MAX} characters.`)
    .transform(cleanFooterText)
    .pipe(z.string().max(FOOTER_TEXT_MAX, `Keep the footer text under ${FOOTER_TEXT_MAX} characters.`))
    .transform((v) => v || null),
  showWebsiteLink: z.boolean(),
});

export type EmailAppearanceInput = z.input<typeof appearanceInputSchema>;

export type AppearanceValidation = { ok: true; value: EmailAppearance } | { ok: false; error: string };

export function validateAppearanceInput(input: unknown): AppearanceValidation {
  const parsed = appearanceInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the appearance and try again." };
  return { ok: true, value: parsed.data };
}

// ---------------------------------------------------------------------------
// Colour rules the templates use, so any colour an administrator picks
// stays readable.

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** WCAG contrast ratio of two #RRGGBB colours, 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export const LIGHT_TEXT = "#FFFFFF";
export const DARK_TEXT = "#111827";
/** The body's own text colour; links and reference numbers fall back to it. */
export const BODY_TEXT = "#1F2937";

/** White or near-black, whichever reads better on `background`. */
export function readableTextOn(background: string): string {
  return contrastRatio(background, LIGHT_TEXT) >= contrastRatio(background, DARK_TEXT) ? LIGHT_TEXT : DARK_TEXT;
}

export type EmailPalette = {
  header: string;
  /** Text on the header band and on buttons. */
  onHeader: string;
  /** The header label: the accent, or the header text colour when the accent is too faint on the header. */
  label: string;
  /** Links, reference numbers and the login code on the white body: the header colour when it reads well on white. */
  ink: string;
};

/** Minimum contrast for the header label (large text) and for coloured text on white (normal text). */
export const LABEL_MIN_CONTRAST = 3;
export const INK_MIN_CONTRAST = 4.5;

export function emailPalette(appearance: Pick<EmailAppearance, "headerColor" | "accentColor">): EmailPalette {
  const header = isHexColor(appearance.headerColor) ? appearance.headerColor : DEFAULT_HEADER_COLOR;
  const accent = isHexColor(appearance.accentColor) ? appearance.accentColor : DEFAULT_ACCENT_COLOR;
  const onHeader = readableTextOn(header);
  return {
    header,
    onHeader,
    label: contrastRatio(accent, header) >= LABEL_MIN_CONTRAST ? accent : onHeader,
    ink: contrastRatio(header, "#FFFFFF") >= INK_MIN_CONTRAST ? header : BODY_TEXT,
  };
}

/** The logo's width and height in the header for the chosen size, keeping its proportions. */
export function logoDisplaySize(logo: Pick<EmailLogo, "width" | "height">, size: LogoSize): { width: number; height: number } {
  let height: number = LOGO_SIZES[size] ?? LOGO_SIZES[DEFAULT_LOGO_SIZE];
  let width = Math.max(1, Math.round((height * logo.width) / logo.height));
  if (width > LOGO_MAX_DISPLAY_WIDTH) {
    width = LOGO_MAX_DISPLAY_WIDTH;
    height = Math.max(1, Math.round((LOGO_MAX_DISPLAY_WIDTH * logo.height) / logo.width));
  }
  return { width, height };
}
