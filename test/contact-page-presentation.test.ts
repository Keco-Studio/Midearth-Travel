import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { homeModuleSeeds } from "../src/data/cms-seed.ts";

test("registers an optional Contact Us map image upload", () => {
  const contactPage = homeModuleSeeds.find((module) => module.id === "contactPage");
  assert.ok(contactPage);

  const field = contactPage.fields.find((candidate) => candidate.key === "mapImage");
  assert.ok(field);
  assert.equal(field.type, "image");
  assert.equal(field.allowEmpty, true);
});

test("keeps Google Maps click-through and presents an uploaded map without cropping", () => {
  const component = readFileSync(
    new URL("../src/components/contact/contact-page.tsx", import.meta.url),
    "utf8",
  );
  const css = readFileSync(
    new URL("../src/components/contact/contact-page.module.css", import.meta.url),
    "utf8",
  );

  assert.match(component, /href="https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
  assert.match(component, /mapImage\s*\?/);
  assert.match(component, /className=\{styles\.mapImage\}/);
  assert.match(component, /className=\{styles\.mapPlaceholder\}/);
  assert.match(css, /\.mapImage\s*\{[\s\S]*object-fit:\s*contain/);
});

test("shows the configured WeChat and WhatsApp QR images independently", () => {
  const component = readFileSync(
    new URL("../src/components/contact/contact-page.tsx", import.meta.url),
    "utf8",
  );

  assert.match(component, /wechatQrImage\s*\?/);
  assert.match(component, /whatsappQrImage\s*\?/);
  assert.match(component, /src=\{wechatQrImage\}/);
  assert.match(component, /src=\{whatsappQrImage\}/);
  assert.doesNotMatch(component, /src="\/contact\/whatsapp-qr\.jpg"/);
});
