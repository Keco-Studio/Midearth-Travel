import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("keeps the existing Service promo frame while showing the complete image", () => {
  const component = readFileSync(
    new URL("../src/components/services/service-detail-page.tsx", import.meta.url),
    "utf8",
  );
  const css = readFileSync(
    new URL("../src/components/services/service-page.module.css", import.meta.url),
    "utf8",
  );

  assert.match(css, /\.promoImageWrap\s*\{[\s\S]*aspect-ratio:\s*5\s*\/\s*1/);
  assert.doesNotMatch(component, /promoImageBackdrop/);
  assert.match(css, /@media \(max-width:\s*560px\)[\s\S]*\.promoImageWrap\s*\{[\s\S]*aspect-ratio:\s*16\s*\/\s*7/);
  assert.match(css, /\.promoImage\s*\{[\s\S]*object-fit:\s*contain/);
  assert.match(css, /\.promoImage\s*\{[\s\S]*object-position:\s*center/);
});
