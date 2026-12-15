import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const detail = readFileSync(
  new URL("../src/components/tour/tour-detail.tsx", import.meta.url),
  "utf8",
);
const detailCss = readFileSync(
  new URL("../src/components/tour/tour-detail.module.css", import.meta.url),
  "utf8",
);
const panelCss = readFileSync(
  new URL("../src/components/tour/tour-booking-panel.module.css", import.meta.url),
  "utf8",
);
const panel = readFileSync(
  new URL("../src/components/tour/tour-booking-panel.tsx", import.meta.url),
  "utf8",
);
const statusCss = readFileSync(
  new URL("../src/components/tour/departure-status.module.css", import.meta.url),
  "utf8",
);
const detailRoute = readFileSync(
  new URL("../src/app/tours/[slug]/page.tsx", import.meta.url),
  "utf8",
);
const detailRouteCssUrl = new URL(
  "../src/app/tours/[slug]/page.module.css",
  import.meta.url,
);
const detailRouteCss = existsSync(detailRouteCssUrl)
  ? readFileSync(detailRouteCssUrl, "utf8")
  : "";

test("detail renders one status list and persistent booking controls", () => {
  assert.match(detail, /<DepartureStatusList/);
  assert.match(detail, /<TourBookingPanel/);
  assert.match(detail, /<TourFarePanel/);
  assert.match(panelCss, /position:\s*sticky/);
  assert.match(panelCss, /position:\s*fixed/);
  assert.match(panelCss, /env\(safe-area-inset-bottom/);
});

test("defines all five approved status treatments", () => {
  for (const name of ["accepting", "limited", "soldOut", "upcoming", "inquiry"]) {
    assert.match(statusCss, new RegExp(`\\.${name}\\s*\\{`));
  }
});

test("places compact booking first and the complete fare panel last", () => {
  assert.ok(detail.indexOf("<TourBookingPanel") < detail.indexOf("tripEssentials"));
  assert.ok(detail.indexOf("<TourFarePanel") > detail.indexOf("tour.policies"));
  assert.match(detail, /className=\{styles\.inclusionGrid\}/);
  assert.match(
    detailCss,
    /\.inclusionGrid\s*\{[^}]*grid-template-columns:\s*repeat\(2,/,
  );
  assert.match(
    detailCss,
    /@media \(max-width:\s*767px\)[\s\S]*\.inclusionGrid\s*\{[^}]*grid-template-columns:\s*1fr;/,
  );
});

test("places included and excluded costs after trip essentials", () => {
  const essentialsIndex = detail.indexOf("tripEssentials");
  const inclusionIndex = detail.indexOf("styles.inclusionGrid");
  const policiesIndex = detail.indexOf("tour.policies");

  assert.ok(essentialsIndex >= 0);
  assert.ok(inclusionIndex > essentialsIndex);
  assert.ok(policiesIndex > inclusionIndex);
});

test("keeps date selection in the compact card and out of the complete fare panel", () => {
  const bookingStart = panel.indexOf("export function TourBookingPanel");
  const fareStart = panel.indexOf("export function TourFarePanel");
  const compactPanel = panel.slice(bookingStart, fareStart);
  const completeFarePanel = panel.slice(fareStart);

  assert.ok(bookingStart >= 0);
  assert.ok(fareStart > bookingStart);
  assert.match(compactPanel, /getTourOriginalPrice\(tour\)/);
  assert.match(compactPanel, /getLocalizedStaticText\(lang, "bookNow"\)/);
  assert.match(compactPanel, /getLocalizedStaticText\(lang, "perPersonFrom"\)/);
  assert.match(compactPanel, /className=\{styles\.compactPriceLabel\}/);
  assert.match(compactPanel, /className=\{styles\.compactPriceValue\}/);
  assert.match(compactPanel, /<select/);
  assert.match(completeFarePanel, /<table/);
  assert.doesNotMatch(completeFarePanel, /<select/);

  assert.match(
    detailCss,
    /@media \(min-width:\s*1024px\)[\s\S]*\.overviewBlock\s*\{[^}]*align-items:\s*stretch;/,
  );
  assert.match(
    detailCss,
    /@media \(min-width:\s*1024px\)[\s\S]*\.overviewAside\s*\{[^}]*align-self:\s*stretch;/,
  );
  assert.match(
    panelCss,
    /@media \(min-width:\s*1024px\)[\s\S]*\.compactPanel\s*\{[^}]*position:\s*sticky;[^}]*top:\s*5\.5rem;/,
  );
  assert.doesNotMatch(
    panelCss,
    /\.farePanel\s*\{[^}]*position:\s*sticky;/,
  );
  assert.match(
    panelCss,
    /\.compactPriceValue\s*\{[^}]*color:\s*#163530;[^}]*font-size:\s*clamp\(1\.75rem,\s*2\.5vw,\s*2rem\);/,
  );
});

test("reserves mobile booking-bar clearance after the route footer", () => {
  assert.match(
    detailRoute,
    /<div className=\{styles\.tourDetailPage\}>[\s\S]*<TourDetail[\s\S]*<Footer \/>[\s\S]*<\/div>/,
  );
  assert.match(
    detailRouteCss,
    /@media \(max-width:\s*767px\)[\s\S]*\.tourDetailPage\s*\{[^}]*padding-bottom:\s*calc\(4\.5rem\s*\+\s*env\(safe-area-inset-bottom\)\);/,
  );
  assert.doesNotMatch(
    detailCss,
    /padding-bottom:\s*calc\(4\.5rem\s*\+\s*env\(safe-area-inset-bottom\)\);/,
  );
});
