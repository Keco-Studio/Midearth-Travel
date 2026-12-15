import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
const statusCss = readFileSync(
  new URL("../src/components/tour/departure-status.module.css", import.meta.url),
  "utf8",
);

test("detail renders one status list and persistent booking controls", () => {
  assert.match(detail, /<DepartureStatusList/);
  assert.match(detail, /<TourBookingPanel/);
  assert.match(panelCss, /position:\s*sticky/);
  assert.match(panelCss, /position:\s*fixed/);
  assert.match(panelCss, /env\(safe-area-inset-bottom/);
});

test("defines all five approved status treatments", () => {
  for (const name of ["accepting", "limited", "soldOut", "upcoming", "inquiry"]) {
    assert.match(statusCss, new RegExp(`\\.${name}\\s*\\{`));
  }
});

test("places booking before essentials and groups inclusions responsively", () => {
  assert.ok(detail.indexOf("<TourBookingPanel") < detail.indexOf("tripEssentials"));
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

test("stretches the desktop sidebar across the itinerary grid row", () => {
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
    /@media \(min-width:\s*1024px\)[\s\S]*\.panel\s*\{[^}]*position:\s*sticky;/,
  );
});

test("reserves mobile booking-bar clearance on the wrapper containing the final CTA", () => {
  assert.match(
    detail,
    /<main\s+className=\{cn\([\s\S]*?styles\.tourPage[\s\S]*?\)\}>/,
  );
  assert.match(
    detailCss,
    /@media \(max-width:\s*767px\)[\s\S]*\.tourPage\s*\{[^}]*padding-bottom:\s*calc\(4\.5rem\s*\+\s*env\(safe-area-inset-bottom\)\);/,
  );
});
