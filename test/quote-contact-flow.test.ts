import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("takes a quote email to Contact Us and pre-fills the form", () => {
  const newsletter = readFileSync(
    new URL("../src/components/newsletter.tsx", import.meta.url),
    "utf8",
  );
  const contactRoute = readFileSync(
    new URL("../src/app/contact/page.tsx", import.meta.url),
    "utf8",
  );
  const contactPage = readFileSync(
    new URL("../src/components/contact/contact-page.tsx", import.meta.url),
    "utf8",
  );

  assert.match(newsletter, /getContactQuoteHref\(undefined, email\)/);
  assert.match(contactRoute, /email\?: string/);
  assert.match(contactRoute, /prefilledEmail=\{email\}/);
  assert.match(contactRoute, /key=\{`\$\{tour \?\? ""\}:\$\{quote \?\? ""\}:\$\{email \?\? ""\}`\}/);
  assert.match(contactPage, /prefilledEmail\?: string/);
  assert.match(contactPage, /email: prefilledEmail \?\? ""/);
  assert.match(contactPage, /requirements: getInitialContactRequirements\(/);
  assert.doesNotMatch(contactPage, /useEffect/);
});

test("centers the Final CTA action below a balanced two-QR row", () => {
  const component = readFileSync(
    new URL("../src/components/final-cta.tsx", import.meta.url),
    "utf8",
  );
  const css = readFileSync(
    new URL("../src/app/globals.css", import.meta.url),
    "utf8",
  );

  assert.match(component, /\{primaryButtonText\}/);
  assert.match(component, /className="final-cta-contact-grid"/);
  assert.match(css, /\.final-cta-contact-grid\s*\{[\s\S]*grid-template-columns:\s*repeat\(3,\s*1fr\)/);
  assert.match(css, /\.final-cta-contact-grid\s*\{[\s\S]*row-gap:\s*24px/);
  assert.match(css, /\.final-cta-qr\s*\{[\s\S]*grid-template-areas:\s*"wechat whatsapp"\s*"action action"/);
  assert.match(css, /\.final-cta-actions\s*\{[\s\S]*grid-area:\s*action/);
  assert.match(css, /\.final-cta-meta\s*\{[\s\S]*grid-column:\s*1\s*\/\s*-1/);
  assert.match(css, /\.final-cta-actions \.btn-primary\s*\{[\s\S]*padding:\s*18px\s+36px;[\s\S]*font-size:\s*18px/);
});

test("sends both homepage quote actions directly to the quote form", () => {
  const home = readFileSync(
    new URL("../src/app/page.tsx", import.meta.url),
    "utf8",
  );
  const hero = readFileSync(
    new URL("../src/components/hero.tsx", import.meta.url),
    "utf8",
  );
  const finalCta = readFileSync(
    new URL("../src/components/final-cta.tsx", import.meta.url),
    "utf8",
  );

  assert.match(hero, /getContactQuoteHref\(\)/);
  assert.doesNotMatch(hero, /secondaryButtonLink\s*=\s*"#contact"/);
  assert.doesNotMatch(home, /<Newsletter/);
  assert.doesNotMatch(home, /getHomeModule\(modules, "newsletter"\)/);
  assert.match(finalCta, /href=\{primaryButtonLink\}/);
  assert.doesNotMatch(finalCta, /<Link[^>]*>\s*<button/);
});

test("shows each configured shared QR image independently in the Final CTA", () => {
  const component = readFileSync(
    new URL("../src/components/final-cta.tsx", import.meta.url),
    "utf8",
  );
  const css = readFileSync(
    new URL("../src/app/globals.css", import.meta.url),
    "utf8",
  );

  assert.match(component, /wechatQrImage\s*\?/);
  assert.match(component, /whatsappQrImage\s*\?/);
  assert.match(component, /className="final-cta-qr"/);
  assert.match(component, /className="final-cta-qr-item(?:\s|")/);
  assert.match(component, /className="final-cta-qr-image"/);
  assert.match(css, /\.final-cta-qr\s*\{/);
  assert.match(css, /\.final-cta-qr-image\s*\{[\s\S]*object-fit:\s*contain/);
});
