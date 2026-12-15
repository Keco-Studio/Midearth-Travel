import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const component = readFileSync(
  new URL("../src/components/tour/admission-price-table.tsx", import.meta.url),
  "utf8",
);
const css = readFileSync(
  new URL("../src/components/tour/admission-price-table.module.css", import.meta.url),
  "utf8",
);
const detail = readFileSync(
  new URL("../src/components/tour/tour-detail.tsx", import.meta.url),
  "utf8",
);

test("renders a semantic fixed-age admission table", () => {
  assert.match(component, /<table/);
  assert.match(component, /scope="col"/);
  assert.match(component, /scope="row"/);
  assert.match(component, /formatAdmissionPriceCell/);
  assert.match(component, /getLocalizedAdmissionPriceName/);
  assert.match(component, /rows\.length === 0/);
});

test("places the admission table after tour content and before the final CTA", () => {
  const overview = detail.indexOf("styles.overviewBlock");
  const table = detail.indexOf("<AdmissionPriceTable");
  const finalCta = detail.indexOf('id="book-cta"');

  assert.ok(overview >= 0 && table > overview && finalCta > table);
});

test("keeps the mobile table scrollable with a sticky first column", () => {
  assert.match(component, /tabIndex=\{0\}/);
  assert.match(css, /overflow-x:\s*auto/);
  assert.match(css, /position:\s*sticky/);
  assert.match(css, /font-variant-numeric:\s*tabular-nums/);
});

test("keeps the heading and first column on the same vertical text axis", () => {
  assert.match(
    css,
    /\.heading\s*\{[^}]*padding[^;}]*var\(--admission-content-inset\)/s,
  );
  assert.match(
    css,
    /\.table th:first-child\s*\{[^}]*padding-left:\s*var\(--admission-content-inset\)/s,
  );
  assert.match(
    css,
    /@media \(min-width:\s*640px\)\s*\{[\s\S]*?--admission-content-inset:\s*2rem;/,
  );
  assert.match(
    css,
    /@media \(min-width:\s*1024px\)\s*\{[\s\S]*?--admission-content-inset:\s*3rem;/,
  );
});
