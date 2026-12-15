import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const statusSource = readFileSync(
  new URL("../src/components/tour/departure-status.tsx", import.meta.url),
  "utf8",
);
const statusCss = readFileSync(
  new URL("../src/components/tour/departure-status.module.css", import.meta.url),
  "utf8",
);
const detailCss = readFileSync(
  new URL("../src/components/tour/tour-detail.module.css", import.meta.url),
  "utf8",
);

test("departure date and availability share one compact status tag", () => {
  assert.match(
    statusSource,
    /className=\{`\$\{styles\.badge\}[\s\S]*?<time[\s\S]*?formatTourDepartureDate[\s\S]*?getTourDepartureStatusLabel/,
  );
  assert.doesNotMatch(statusSource, /<h2|styles\.title/);
  assert.match(
    statusCss,
    /\.list\s*\{[^}]*display:\s*flex;[^}]*flex-wrap:\s*wrap;/,
  );
  assert.match(
    statusCss,
    /\.badge\s*\{[^}]*border-radius:\s*999px;[^}]*white-space:\s*nowrap;/,
  );
});

test("booking action and departure tags share a wrapping row", () => {
  assert.match(
    detailCss,
    /\.departureBookingLead\s*\{[^}]*display:\s*flex;[^}]*align-items:\s*center;[^}]*flex-wrap:\s*wrap;/,
  );
});
