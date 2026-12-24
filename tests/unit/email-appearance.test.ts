// lib/email/appearance.ts and the shared header/footer in
// lib/email/templates.ts: the saved look (Admin > Emails > Appearance)
// reaches every template, the defaults are the original colours with the
// site's DC icon as the logo (which can be turned off, resized, centred
// or replaced by an upload),
// stored values are re-checked on the way out, anything typed is escaped,
// the required notices stay, and every colour choice stays readable.
import { test } from "node:test";
import assert from "node:assert/strict";

const {
  BODY_TEXT,
  DARK_TEXT,
  DEFAULT_EMAIL_APPEARANCE,
  SITE_LOGO_PATH,
  appearanceFromRow,
  appearanceToRow,
  contrastRatio,
  emailPalette,
  headerLogo,
  isEmailLogoKey,
  logoDisplaySize,
  sameAppearance,
  siteLogoUrl,
  validateAppearanceInput,
} = await import("@/lib/email/appearance");
const { renderComplaintReceipt, renderPlainMessage, renderTestEmail } = await import("@/lib/email/templates");
const { buildOtpEmailHtml, buildOtpEmailText } = await import("@/lib/email/otp-template");

type Appearance = typeof DEFAULT_EMAIL_APPEARANCE;

const LOGO = {
  url: "https://media.example.org/site-media/email-logo/9f1c.png",
  path: "site-media/email-logo/9f1c.png",
  width: 300,
  height: 100,
};
const styled: Appearance = {
  logoEnabled: true,
  logo: LOGO,
  logoSize: "medium",
  logoAlign: "left",
  showBrandName: true,
  headerColor: "#0B3D2E",
  accentColor: "#F2C14E",
  footerText: "Office of Dipak Chatterjee\nChanchal, Malda",
  showWebsiteLink: true,
};
const SITE = "https://janatardipak.com";
const DC_ICON = `${SITE}/email-assets/dc-logo-192.png`;
const receipt = (appearance?: Appearance) =>
  renderComplaintReceipt({
    brandName: "Dipak Chatterjee",
    reference: "REF-1A2B3C4D",
    submittedAt: new Date("2026-12-23T04:30:00Z"),
    timeZone: "Asia/Kolkata",
    office: { email: "office@example.org", address: null },
    siteUrl: SITE,
    appearance,
  });

test("by default every email has the site's DC icon at the left of the original navy header, and the name beside it", () => {
  const before = receipt();
  const defaults = receipt({ ...DEFAULT_EMAIL_APPEARANCE });
  assert.equal(defaults.html, before.html, "no saved appearance = the defaults");
  assert.equal(defaults.text, before.text);
  assert.ok(before.html.includes("background-color:#151F33"));
  assert.ok(before.html.includes("color:#C1832B"));
  assert.ok(before.html.includes(`<img src="${DC_ICON}" width="48" height="48" alt="DC"`), "medium, https, fixed size, alt text");
  assert.ok(before.html.includes("Dipak Chatterjee <span"), "the name is written out as text beside it");
  assert.ok(!before.html.includes('<table role="presentation" align="center"'), "at the left: no centred header table");
  assert.ok(!before.html.includes("text-align:center;\">"), "and the header cell is not centred");
  assert.ok(!before.text.includes("\n-- \n"));
  assert.ok(!before.text.includes("dc-logo"), "no logo in the plain-text version");

  const otp = buildOtpEmailHtml("482913", "Dec 23, 2026, 10:00 AM IST", { siteUrl: SITE });
  assert.equal(buildOtpEmailHtml("482913", "Dec 23, 2026, 10:00 AM IST", { appearance: { ...DEFAULT_EMAIL_APPEARANCE }, siteUrl: SITE }), otp);
  assert.ok(otp.includes("#151F33"));
  assert.ok(otp.includes(`src="${DC_ICON}"`), "the login code email too");
});

test("turned off, the header is the original one: no logo, just the name and label", () => {
  const off = receipt({ ...DEFAULT_EMAIL_APPEARANCE, logoEnabled: false });
  assert.ok(!off.html.includes("<img"));
  assert.ok(off.html.includes("Dipak Chatterjee <span"));
  const noSite = renderTestEmail({ brandName: "X", sentAt: new Date(0), timeZone: "UTC" });
  assert.ok(!noSite.html.includes("<img"), "without the site's https address there is no DC icon to link to");
});

test("centred: the logo sits above the name, both centred, in email-safe markup", () => {
  const centred = receipt({ ...DEFAULT_EMAIL_APPEARANCE, logoAlign: "center", logoSize: "large" });
  assert.ok(centred.html.includes('<td class="em-header" align="center" style="background-color:#151F33;padding:22px 32px;text-align:center;">'));
  assert.ok(centred.html.includes('<table role="presentation" align="center"'));
  assert.ok(centred.html.includes(`<img src="${DC_ICON}" width="64" height="64" alt="DC"`), "large = 64 px");
  assert.ok(centred.html.includes("margin:0 auto;"));
  assert.ok(centred.html.includes("text-align:center;\">"), "the name line is centred too");
  assert.ok(centred.html.indexOf("dc-logo-192.png") < centred.html.indexOf("Dipak Chatterjee <span"), "logo above the name");
});

test("the DC icon always keeps the name beside it; only an uploaded logo can replace the name", () => {
  const icon = receipt({ ...DEFAULT_EMAIL_APPEARANCE, showBrandName: false });
  assert.ok(icon.html.includes("Dipak Chatterjee <span"), "the DC icon is a monogram, not the name");
  const uploaded = receipt({ ...DEFAULT_EMAIL_APPEARANCE, logo: LOGO, showBrandName: false });
  assert.ok(!uploaded.html.includes("Dipak Chatterjee <span"));
  assert.ok(uploaded.html.includes('alt="Dipak Chatterjee"'));
  assert.ok(!uploaded.html.includes("dc-logo-192.png"), "the upload replaces the DC icon");
});

test("the DC icon's address: https only, from the site address", () => {
  assert.equal(SITE_LOGO_PATH, "/email-assets/dc-logo-192.png");
  assert.equal(siteLogoUrl("https://janatardipak.com"), "https://janatardipak.com/email-assets/dc-logo-192.png");
  assert.equal(siteLogoUrl("https://janatardipak.com/"), "https://janatardipak.com/email-assets/dc-logo-192.png");
  assert.equal(siteLogoUrl("http://localhost:3000"), null, "emails only load https images");
  assert.equal(siteLogoUrl(undefined), null);
  assert.deepEqual(headerLogo({ logoEnabled: true, logo: null }, SITE), { url: DC_ICON, width: 192, height: 192, source: "site" });
  assert.deepEqual(headerLogo({ logoEnabled: true, logo: LOGO }, SITE), { ...LOGO, source: "uploaded" });
  assert.equal(headerLogo({ logoEnabled: false, logo: LOGO }, SITE), null);
});

test("the saved logo, colours, footer text and website link reach the email, and the required notices stay", () => {
  const email = receipt(styled);
  assert.ok(email.html.includes(`src="${LOGO.url}"`));
  assert.ok(email.html.includes('width="144" height="48"'), "medium is 48 px tall, keeping the logo's shape");
  assert.ok(email.html.includes('alt="Dipak Chatterjee"'), "the name stands in when images are blocked");
  assert.ok(email.html.includes("background-color:#0B3D2E"));
  assert.ok(email.html.includes("Office of Dipak Chatterjee<br />Chanchal, Malda"));
  assert.ok(email.html.includes('href="https://janatardipak.com"'));
  // The receipt's own privacy and no-outcome notices are untouched.
  assert.ok(email.html.includes("You are receiving this because this email address was entered on the complaint form"));
  assert.ok(email.html.includes("acknowledgement of receipt only"));
  assert.ok(email.text.includes("You are receiving this because"));
  assert.ok(email.text.endsWith("\n\n-- \nOffice of Dipak Chatterjee\nChanchal, Malda\nhttps://janatardipak.com"));
  // The shared footer comes after the required one.
  assert.ok(email.html.indexOf("You are receiving this because") < email.html.indexOf("Office of Dipak Chatterjee<br />"));
});

test("the login code email takes the same look and keeps its safety notice", () => {
  const html = buildOtpEmailHtml("482913", "Dec 23, 2026, 10:00 AM IST", { appearance: styled, siteUrl: SITE });
  const text = buildOtpEmailText("482913", "Dec 23, 2026, 10:00 AM IST", { appearance: styled, siteUrl: SITE });
  assert.ok(html.includes(`src="${LOGO.url}"`));
  assert.ok(html.includes("482913"));
  assert.ok(html.includes("no one from Dipak Chatterjee&rsquo;s office will ever ask you for it"));
  assert.ok(text.includes("482913") && text.includes("Never share it with"));
  assert.ok(text.endsWith("https://janatardipak.com"));
});

test("with the name turned off, the logo carries the header; without a logo the name always shows", () => {
  const nameless = renderTestEmail({ brandName: "Dipak Chatterjee", sentAt: new Date(0), timeZone: "UTC", appearance: { ...styled, showBrandName: false } });
  assert.ok(!nameless.html.includes("Dipak Chatterjee <span"), "no name beside the logo");
  assert.ok(nameless.html.includes('font-weight:600;">Test</span>'), "the label stays, without the divider");
  assert.ok(nameless.html.includes('alt="Dipak Chatterjee"'), "still the alt text");

  const noLogo = renderTestEmail({ brandName: "Dipak Chatterjee", sentAt: new Date(0), timeZone: "UTC", appearance: { ...styled, logo: null, showBrandName: false } });
  assert.ok(noLogo.html.includes("Dipak Chatterjee <span"), "the name shows when there's no logo");
});

test("everything typed is escaped: footer text, sender name, message text", () => {
  const email = renderPlainMessage({
    brandName: 'Dipak "DC" <b>Chatterjee</b>',
    subject: "Hi",
    body: "<script>alert(1)</script>",
    appearance: { ...styled, footerText: '<a href="https://evil.example">click</a>' },
    siteUrl: SITE,
  });
  assert.ok(!email.html.includes("<script>"));
  assert.ok(!email.html.includes('<a href="https://evil.example">'));
  assert.ok(email.html.includes("&lt;a href=&quot;https://evil.example&quot;&gt;click&lt;/a&gt;"));
  assert.ok(email.html.includes('alt="Dipak &quot;DC&quot; &lt;b&gt;Chatterjee&lt;/b&gt;"'));
});

test("the website link appears only when it is turned on", () => {
  assert.ok(!receipt({ ...styled, showWebsiteLink: false }).text.includes("\nhttps://janatardipak.com"));
  const noSite = renderTestEmail({ brandName: "X", sentAt: new Date(0), timeZone: "UTC", appearance: styled });
  assert.ok(!noSite.html.includes('href="'), "no siteUrl given, so no link even when turned on");
});

test("before the logo-controls migration the logo is on, at the left; stored switch and position are re-checked", () => {
  const older = appearanceToRow(styled) as Record<string, unknown>;
  delete older.appearance_logo_enabled;
  delete older.appearance_logo_align;
  const read = appearanceFromRow(older);
  assert.equal(read.logoEnabled, true);
  assert.equal(read.logoAlign, "left");
  assert.equal(appearanceFromRow({ appearance_logo_enabled: false }).logoEnabled, false);
  assert.equal(appearanceFromRow({ appearance_logo_align: "center" }).logoAlign, "center");
  assert.equal(appearanceFromRow({ appearance_logo_align: "right" }).logoAlign, "left");
  assert.equal(appearanceFromRow({ appearance_logo_enabled: "no" as unknown as boolean }).logoEnabled, true);
});

test("stored values are re-checked: anything invalid falls back to the default", () => {
  assert.deepEqual(appearanceFromRow(null), DEFAULT_EMAIL_APPEARANCE);
  assert.deepEqual(appearanceFromRow({}), DEFAULT_EMAIL_APPEARANCE, "a row from before the migration");
  const bad = appearanceFromRow({
    appearance_logo_url: "javascript:alert(1)",
    appearance_logo_path: LOGO.path,
    appearance_logo_width: 300,
    appearance_logo_height: 100,
    appearance_logo_size: "huge",
    appearance_header_color: "red",
    appearance_accent_color: "#12345G",
    appearance_footer_text: "   ",
    appearance_show_website_link: "yes" as unknown as boolean,
  });
  assert.deepEqual(bad, DEFAULT_EMAIL_APPEARANCE);
  assert.equal(appearanceFromRow({ ...appearanceToRow(styled), appearance_logo_path: "site-media/other/x.png" }).logo, null, "a logo outside its folder");
  assert.equal(appearanceFromRow({ appearance_header_color: "#0b3d2e" }).headerColor, "#0B3D2E");
});

test("saving and loading round-trips, and the defaults are stored as nulls", () => {
  assert.deepEqual(appearanceFromRow(appearanceToRow(styled)), styled);
  const row = appearanceToRow(DEFAULT_EMAIL_APPEARANCE);
  assert.equal(row.appearance_header_color, null);
  assert.equal(row.appearance_accent_color, null);
  assert.equal(row.appearance_logo_size, null);
  assert.equal(row.appearance_footer_text, null);
  assert.equal(row.appearance_show_brand_name, true);
  assert.equal(row.appearance_show_website_link, false);
  assert.equal(row.appearance_logo_enabled, true);
  assert.equal(row.appearance_logo_align, null, "left, the default, is stored as null");
  assert.equal(appearanceToRow({ ...DEFAULT_EMAIL_APPEARANCE, logoAlign: "center" }).appearance_logo_align, "center");
  assert.ok(sameAppearance(appearanceFromRow(row), DEFAULT_EMAIL_APPEARANCE));
  assert.ok(!sameAppearance(styled, DEFAULT_EMAIL_APPEARANCE));
});

test("only a logo uploaded by the Appearance page is accepted", () => {
  for (const ok of ["site-media/email-logo/9f1c.png", "site-media/email-logo/a-b_c.JPG", "site-media/email-logo/x.gif", "site-media/email-logo/x.jpeg"]) {
    assert.equal(isEmailLogoKey(ok), true, ok);
  }
  for (const bad of ["site-media/email-logo/", "site-media/email-logo/x.svg", "site-media/email-logo/a/b.png", "site-media/email-logo/../x.png", "post-media/email-logo/x.png", "site-media/email-logo/x y.png", null]) {
    assert.equal(isEmailLogoKey(bad), false, String(bad));
  }
});

test("input validation: structured values only", () => {
  const input = { ...styled, footerText: styled.footerText ?? "" };
  assert.equal(validateAppearanceInput(input).ok, true);
  assert.equal(validateAppearanceInput({ ...input, headerColor: "#0b3d2e" }).ok, true, "lowercase is fine");
  assert.equal(validateAppearanceInput({ ...input, footerText: "   " }).ok, true);
  const blank = validateAppearanceInput({ ...input, footerText: "   " });
  assert.equal(blank.ok && blank.value.footerText, null, "a blank footer is no footer");
  for (const bad of [
    { ...input, headerColor: "rgb(0,0,0)" },
    { ...input, accentColor: "" },
    { ...input, footerText: "x".repeat(301) },
    { ...input, logoSize: "huge" },
    { ...input, logoAlign: "right" },
    { ...input, logoEnabled: "yes" },
    { ...input, logoEnabled: undefined },
    { ...input, showBrandName: "yes" },
    { ...input, logo: { ...LOGO, url: "http://media.example.org/site-media/email-logo/9f1c.png" } },
    { ...input, logo: { ...LOGO, width: 0 } },
    { ...input, logo: { ...LOGO, height: 5000 } },
    { ...input, html: "<b>not allowed</b>", headerColor: "nope" },
  ]) {
    assert.equal(validateAppearanceInput(bad).ok, false, JSON.stringify(bad).slice(0, 120));
  }
  const extra = validateAppearanceInput({ ...input, html: "<b>ignored</b>" });
  assert.ok(extra.ok && !("html" in extra.value), "unknown fields are dropped");
});

test("colours stay readable whatever is picked", () => {
  const original = emailPalette(DEFAULT_EMAIL_APPEARANCE);
  assert.deepEqual(original, { header: "#151F33", onHeader: "#FFFFFF", label: "#C1832B", ink: "#151F33" });

  const light = emailPalette({ headerColor: "#FFF4D6", accentColor: "#FFFFFF" });
  assert.equal(light.onHeader, DARK_TEXT, "dark text on a light header");
  assert.equal(light.label, DARK_TEXT, "an accent that vanishes on the header falls back to the header text colour");
  assert.equal(light.ink, BODY_TEXT, "links on white don't use a light header colour");

  for (const header of ["#000000", "#FFFFFF", "#777777", "#C1832B", "#151F33", "#00FF00"]) {
    const p = emailPalette({ headerColor: header, accentColor: "#C1832B" });
    // The better of white or dark text: never below about 4.2, even on mid-grey.
    assert.ok(contrastRatio(p.header, p.onHeader) >= 4, `${header}: header text`);
    assert.ok(contrastRatio(p.header, p.label) >= 3, `${header}: label`);
    assert.ok(contrastRatio("#FFFFFF", p.ink) >= 4.5, `${header}: links on white`);
  }
});

test("the logo keeps its shape at each size and is narrowed when very wide", () => {
  assert.deepEqual(logoDisplaySize({ width: 300, height: 100 }, "small"), { width: 96, height: 32 });
  assert.deepEqual(logoDisplaySize({ width: 300, height: 100 }, "medium"), { width: 144, height: 48 });
  assert.deepEqual(logoDisplaySize({ width: 100, height: 100 }, "large"), { width: 64, height: 64 });
  assert.deepEqual(logoDisplaySize({ width: 2000, height: 100 }, "large"), { width: 240, height: 12 });
});
