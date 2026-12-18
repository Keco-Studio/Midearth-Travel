import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("lets each Service promo image set its own uncropped aspect ratio", () => {
  const component = readFileSync(
    new URL("../src/components/services/service-detail-page.tsx", import.meta.url),
    "utf8",
  );
  const css = readFileSync(
    new URL("../src/components/services/service-page.module.css", import.meta.url),
    "utf8",
  );

  assert.doesNotMatch(css, /\.promoImageWrap\s*\{[\s\S]*?aspect-ratio:/);
  assert.match(component, /<img[\s\S]*?src=\{promoImage\.src\}[\s\S]*?className=\{styles\.promoImage\}/);
  assert.doesNotMatch(component, /<Image\s+src=\{promoImage\.src\}/);
  assert.doesNotMatch(component, /promoImageBackdrop/);
  assert.match(css, /\.promoImage\s*\{[\s\S]*?display:\s*block/);
  assert.match(css, /\.promoImage\s*\{[\s\S]*?width:\s*100%/);
  assert.match(css, /\.promoImage\s*\{[\s\S]*?height:\s*auto/);
  assert.match(css, /\.promoImage\s*\{[\s\S]*object-fit:\s*contain/);
  assert.match(css, /\.promoImage\s*\{[\s\S]*object-position:\s*center/);
});
