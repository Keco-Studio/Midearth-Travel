import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("keeps the wide Service promo frame while showing the complete image", () => {
  const component = readFileSync(
    new URL("../src/components/services/service-detail-page.tsx", import.meta.url),
    "utf8",
  );
  const css = readFileSync(
    new URL("../src/components/services/service-page.module.css", import.meta.url),
    "utf8",
  );

  assert.match(css, /\.promoImageWrap\s*\{[\s\S]*aspect-ratio:\s*5\s*\/\s*1/);
  assert.match(component, /className=\{styles\.promoImageBackdrop\}/);
  assert.match(css, /\.promoImageBackdrop\s*\{[\s\S]*object-fit:\s*cover/);
  assert.match(css, /\.promoImageBackdrop\s*\{[\s\S]*filter:\s*blur/);
  assert.match(css, /\.promoImage\s*\{[\s\S]*object-fit:\s*contain/);
  assert.match(css, /\.promoImage\s*\{[\s\S]*object-position:\s*center/);
});
