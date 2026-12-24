// The DC logo in the header of every email the site sends (v1.32.0):
// one static PNG file (public/email-assets/dc-logo-192.png), the same
// image as the browser-tab icon's drawing, at an absolute https address
// email apps can load without cookies; explicit dimensions and alt text;
// the name always written out beside it, so an email that hides images
// still says who it's from; and the Appearance settings (on/off, size,
// position) reach every kind of email, the recovery notice included.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  DEFAULT_EMAIL_APPEARANCE,
  SITE_AVATAR_FILE,
  SITE_AVATAR_PIXELS,
  SITE_LOGO_ALT,
  SITE_LOGO_FILE,
  SITE_LOGO_PATH,
  SITE_LOGO_PIXELS,
  type EmailAppearance,
} from "@/lib/email/appearance";
import {
  EMAIL_CARD_WIDTH,
  RESPONSIVE_STYLE,
  renderComplaintReceipt,
  renderOfficeNotification,
  renderPlainMessage,
  renderRecoveryNotice,
  renderReminder,
  renderTestEmail,
  type RenderedEmail,
} from "@/lib/email/templates";
import { buildOtpEmailHtml, buildOtpEmailText } from "@/lib/email/otp-template";
import { SITE_URL } from "@/lib/site-url";

const ROOT = path.resolve(import.meta.dirname, "../..");
const LOGO_URL = "https://janatardipak.com/email-assets/dc-logo-192.png";
/** The PNG every email has shown since v1.30.0 (sha256 of the live /email-logo.png on 24 Dec 2026). */
const LOGO_SHA256 = "de6dc00390dad29dca50c5f605764c75ec30f12161d50d6d31b1933dceb57990";

function pngInfo(bytes: Buffer) {
  return {
    signature: bytes.subarray(0, 8).toString("hex"),
    chunk: bytes.subarray(12, 16).toString("ascii"),
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
    bitDepth: bytes[24],
    colourType: bytes[25],
    interlace: bytes[28],
  };
}

test("the logo file: a plain PNG of the DC mark, 192 px square, small, the same bytes emails have shown since v1.30.0", () => {
  assert.equal(SITE_LOGO_PATH, `/${SITE_LOGO_FILE}`);
  const bytes = readFileSync(path.join(ROOT, "public", SITE_LOGO_FILE));
  assert.deepEqual(pngInfo(bytes), {
    signature: "89504e470d0a1a0a",
    chunk: "IHDR",
    width: SITE_LOGO_PIXELS,
    height: SITE_LOGO_PIXELS,
    bitDepth: 8,
    colourType: 6, // RGBA: transparent background, like the tab icon
    interlace: 0,
  });
  assert.ok(bytes.length < 10 * 1024, "a few KB");
  assert.equal(createHash("sha256").update(bytes).digest("hex"), LOGO_SHA256);
});

test("the avatar picture: the same mark on the header colour, 512 px square, for a contact photo, never in an email", () => {
  assert.equal(SITE_AVATAR_FILE, "email-assets/dc-avatar-512.png");
  const bytes = readFileSync(path.join(ROOT, "public", SITE_AVATAR_FILE));
  const info = pngInfo(bytes);
  assert.equal(info.signature, "89504e470d0a1a0a");
  assert.equal(info.width, SITE_AVATAR_PIXELS);
  assert.equal(info.height, SITE_AVATAR_PIXELS);
  assert.ok(bytes.length < 32 * 1024, "small");
  assert.equal(createHash("sha256").update(bytes).digest("hex"), "f49898d7458bdd9d493926addf5e859ea45c459d41a59aa77cb9147c81fb1c1a");
  for (const [kind, email] of Object.entries(everyEmail())) {
    assert.ok(!email.html.includes("dc-avatar"), `${kind}: an email can't set the inbox avatar, so none links it`);
  }
});

/** Every kind of email the site sends, rendered as it is sent. */
function everyEmail(appearance?: EmailAppearance): Record<string, RenderedEmail> {
  const look = { appearance, siteUrl: SITE_URL };
  const common = { brandName: "Dipak Chatterjee", timeZone: "Asia/Kolkata", ...look };
  const submittedAt = new Date("2026-12-23T04:30:00Z");
  const adminUrl = `${SITE_URL}/admin/complaints?complaint=c1`;
  const timestamp = "Dec 24, 2026, 10:00 AM IST";
  return {
    "complaint receipt": renderComplaintReceipt({ ...common, reference: "REF-1A2B3C4D", submittedAt, office: { email: null, address: null } }),
    "office notification": renderOfficeNotification({
      ...common,
      reference: "REF-1A2B3C4D",
      submittedAt,
      adminUrl,
      attachmentCount: 0,
      phoneProvided: false,
      emailProvided: false,
    }),
    reminder: renderReminder({
      ...common,
      items: [{ reference: "REF-1A2B3C4D", submittedAt, adminUrl }],
      total: 1,
      now: new Date("2026-12-24T04:30:00Z"),
      complaintsUrl: `${SITE_URL}/admin/complaints`,
      scheduleLabel: "Every Monday at 09:00",
    }),
    // New messages and replies from Admin > Emails both use this.
    "message or reply": renderPlainMessage({ ...common, subject: "Re: your letter", body: "Thank you." }),
    "test email": renderTestEmail({ ...common, sentAt: submittedAt, providerName: "Brevo" }),
    "login code": {
      subject: "login code",
      html: buildOtpEmailHtml("482913", timestamp, look),
      text: buildOtpEmailText("482913", timestamp, look),
    },
    "recovery notice": renderRecoveryNotice({ ...common, usedAt: timestamp }),
  };
}

const imgTags = (html: string) => html.match(/<img\b[^>]*>/g) ?? [];

test("every kind of email shows the DC logo by default: absolute https address, explicit size, alt text, email-safe style", () => {
  const emails = everyEmail();
  assert.equal(Object.keys(emails).length, 7);
  for (const [kind, email] of Object.entries(emails)) {
    const imgs = imgTags(email.html);
    assert.equal(imgs.length, 1, `${kind}: one image, the logo`);
    const img = imgs[0];
    assert.ok(img.includes(`src="${LOGO_URL}"`), `${kind}: the static logo file`);
    assert.ok(img.includes('width="48" height="48"'), `${kind}: explicit width and height attributes (medium)`);
    assert.ok(img.includes(`alt="${SITE_LOGO_ALT}"`), `${kind}: alt text`);
    assert.ok(img.includes("display:block;border:0;"), `${kind}: no gaps or borders in Outlook and Gmail`);
    assert.ok(!/src="(?!https:\/\/)/.test(email.html), `${kind}: no relative or http image address`);
    assert.ok(email.html.includes("Dipak Chatterjee <span"), `${kind}: the name is text beside the logo, readable with images blocked`);
    assert.ok(!email.text.includes("dc-logo"), `${kind}: no image in the plain-text version`);
    assert.ok(!/<(svg|picture|source|script)\b/i.test(email.html), `${kind}: nothing email apps strip or block`);
    // The one <style> block is the optional phone layout, in <head>, where
    // the apps that read it look for it (RESPONSIVE_STYLE below).
    const styles = email.html.match(/<style\b[^>]*>[\s\S]*?<\/style>/g) ?? [];
    assert.equal(styles.length, 1, `${kind}: one style block`);
    assert.ok(email.html.indexOf("<style") < email.html.indexOf("</head>"), `${kind}: the style block is in <head>`);
  }
});

// v1.33.0: phones. Gmail's app squeezed the 560 px card onto the screen and,
// with it, the logo's cell: the DC mark kept its 48 px height but lost
// width. Now the card is fluid, the icon's cell has a fixed width, and the
// image can only ever shrink evenly. Phone-only styles are an extra.
test("phones: a fluid card, a logo cell that can't be squeezed, and an image that keeps its shape", () => {
  for (const [kind, email] of Object.entries(everyEmail())) {
    const width = kind === "login code" ? 480 : EMAIL_CARD_WIDTH;
    assert.ok(
      email.html.includes(`width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:${width}px;`),
      `${kind}: the card is 100% wide up to ${width} px, so it fits a phone without being squeezed`
    );
    assert.ok(
      email.html.includes(`<!--[if mso]><table role="presentation" width="${width}" align="center"`),
      `${kind}: Outlook for Windows (no max-width) keeps the ${width} px card`
    );
    assert.ok(email.html.includes('<td class="em-logo" width="48" style="width:48px;'), `${kind}: the logo's cell has a fixed width`);
    const img = imgTags(email.html)[0] ?? "";
    assert.ok(img.includes("width:48px;max-width:100%;height:auto;"), `${kind}: if it ever shrinks, it shrinks evenly`);
    assert.ok(!/height:\d+px/.test(img), `${kind}: no fixed CSS height to squeeze it sideways`);
    assert.ok(
      email.html.includes('Dipak Chatterjee <span class="em-label" style="color:#C1832B;font-weight:600;"><span class="em-sep">|&nbsp;</span>'),
      `${kind}: "|" stays with the label when the header wraps`
    );
    for (const cls of ["em-outer", "em-header", "em-body", "em-footer"]) {
      assert.ok(email.html.includes(`class="${cls}"`), `${kind}: ${cls} for the phone styles`);
    }
    assert.ok(email.html.includes(RESPONSIVE_STYLE), `${kind}: the shared phone styles`);
  }
  for (const [size, px] of [["small", 32], ["large", 64]] as const) {
    for (const [kind, email] of Object.entries(everyEmail({ ...DEFAULT_EMAIL_APPEARANCE, logoSize: size }))) {
      assert.ok(email.html.includes(`<td class="em-logo" width="${px}" style="width:${px}px;`), `${kind}: ${size} keeps a fixed cell`);
    }
  }
});

test("phones: a wide uploaded logo may shrink evenly beside the name and goes above it on phones", () => {
  const wide = { ...DEFAULT_EMAIL_APPEARANCE, logo: { url: "https://media.example.com/logo.png", path: "x", width: 600, height: 150 } };
  for (const [kind, email] of Object.entries(everyEmail(wide))) {
    const img = imgTags(email.html)[0] ?? "";
    assert.ok(img.includes('width="192" height="48"'), `${kind}: its shape (4:1) at medium`);
    assert.ok(img.includes("width:192px;max-width:100%;height:auto;"), `${kind}: shrinks evenly`);
    assert.ok(email.html.includes('<td class="em-stack em-stack-logo"'), `${kind}: stacks on phones`);
    assert.ok(!email.html.includes('class="em-logo"'), `${kind}: no fixed cell that would push the card wider than a phone`);
  }
});

test("the phone styles: only inside a max-width 480 px query, so wider screens keep the desktop layout", () => {
  const css = RESPONSIVE_STYLE.replace(/<\/?style>/g, "").trim();
  assert.match(css, /^@media only screen and \(max-width:480px\) \{[\s\S]*\}$/);
  const inner = css.slice(css.indexOf("{") + 1, css.lastIndexOf("}"));
  assert.ok(!/@media|@import|url\(|expression|javascript/i.test(inner), "nothing an email app would drop the whole block for");
  for (const rule of inner.split("}").map((r) => r.trim()).filter(Boolean)) {
    assert.match(rule, /^\.em-[a-z-]+ \{ [^{}]+$/, `a single class per rule: ${rule}`);
    assert.ok(rule.includes("!important"), `overrides the inline style: ${rule}`);
  }
});

test("the Appearance switch, size and position reach every kind of email", () => {
  for (const [kind, email] of Object.entries(everyEmail({ ...DEFAULT_EMAIL_APPEARANCE, logoEnabled: false }))) {
    assert.equal(imgTags(email.html).length, 0, `${kind}: logo turned off`);
    assert.ok(email.html.includes("Dipak Chatterjee <span"), `${kind}: the name stays`);
  }
  for (const [kind, email] of Object.entries(everyEmail({ ...DEFAULT_EMAIL_APPEARANCE, logoAlign: "center", logoSize: "large" }))) {
    const img = imgTags(email.html)[0] ?? "";
    assert.ok(img.includes('width="64" height="64"'), `${kind}: large`);
    assert.ok(email.html.includes('<table role="presentation" align="center"'), `${kind}: centred`);
    assert.ok(email.html.indexOf(LOGO_URL) < email.html.indexOf("Dipak Chatterjee <span"), `${kind}: above the name`);
  }
  for (const [kind, email] of Object.entries(everyEmail({ ...DEFAULT_EMAIL_APPEARANCE, logoSize: "small" }))) {
    assert.ok(imgTags(email.html)[0]?.includes('width="32" height="32"'), `${kind}: small`);
  }
});

test("the logo file is served as a plain file: outside proxy.ts, with a day of caching", async () => {
  const { config } = await import("@/proxy");
  const source = (config.matcher[0] as { source: string }).source;
  const runsProxy = (pathname: string) => new RegExp(`^${source}$`).test(pathname);
  assert.equal(runsProxy(SITE_LOGO_PATH), false, "the email logo skips the proxy");
  assert.equal(runsProxy("/admin/emails"), true, "the dashboard still goes through it");
  assert.equal(runsProxy("/email-logo.png"), true, "the older route is unchanged");

  const { default: nextConfig } = await import("@/next.config");
  const rules = await nextConfig.headers();
  const rule = rules.find((r) => r.source === "/email-assets/:file*");
  assert.deepEqual(rule?.headers, [{ key: "Cache-Control", value: "public, max-age=86400" }]);
});
