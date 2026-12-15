import assert from "node:assert/strict";
import test from "node:test";
import {
  ADMISSION_PRICE_FIELDS,
  createAdmissionPriceRow,
  formatAdmissionPriceCell,
  fromAdmissionPriceFormRows,
  getLocalizedAdmissionPriceName,
  normalizeAdmissionPriceRows,
  toAdmissionPriceFormRows,
  validateAdmissionPriceRows,
} from "../src/lib/admission-prices.ts";
import type { AdmissionPriceRow } from "../src/lib/admission-prices.ts";

const row: AdmissionPriceRow = {
  id: "reford-gardens",
  name: "  Reford Gardens  ",
  localizedName: "  梅蒂斯花园  ",
  infantPriceCents: 0,
  childPriceCents: 500,
  youthPriceCents: 1400,
  adultPriceCents: 2900,
  seniorPriceCents: null,
};

test("defines fixed admission columns from youngest to oldest", () => {
  assert.deepEqual(ADMISSION_PRICE_FIELDS, [
    "infantPriceCents",
    "childPriceCents",
    "youthPriceCents",
    "adultPriceCents",
    "seniorPriceCents",
  ]);
});

test("normalizes names without losing free or unavailable prices", () => {
  assert.deepEqual(normalizeAdmissionPriceRows([row]), [{
    ...row,
    name: "Reford Gardens",
    localizedName: "梅蒂斯花园",
  }]);
});

test("validates bilingual names, at least one price, and integer cents", () => {
  assert.equal(validateAdmissionPriceRows([row]), null);
  assert.match(validateAdmissionPriceRows([{ ...row, localizedName: " " }]) ?? "", /Chinese/i);
  assert.match(validateAdmissionPriceRows([{
    ...row,
    infantPriceCents: null,
    childPriceCents: null,
    youthPriceCents: null,
    adultPriceCents: null,
    seniorPriceCents: null,
  }]) ?? "", /price/i);
  assert.match(validateAdmissionPriceRows([{ ...row, adultPriceCents: 29.5 }]) ?? "", /cents/i);
});

test("converts stored cents to editor CAD amounts and back", () => {
  const formRows = toAdmissionPriceFormRows([row]);
  assert.equal(formRows[0].adultPriceCents, 29);
  assert.equal(formRows[0].infantPriceCents, 0);
  assert.equal(formRows[0].seniorPriceCents, null);
  assert.deepEqual(fromAdmissionPriceFormRows(formRows), normalizeAdmissionPriceRows([row]));

  const decimalRows = fromAdmissionPriceFormRows([{
    ...formRows[0],
    adultPriceCents: 29.99,
    infantPriceCents: 0,
    seniorPriceCents: null,
  }]);
  assert.equal(decimalRows[0].adultPriceCents, 2999);
  assert.equal(decimalRows[0].infantPriceCents, 0);
  assert.equal(decimalRows[0].seniorPriceCents, null);
});

test("creates empty rows and localizes public values", () => {
  assert.deepEqual(createAdmissionPriceRow("new-row"), {
    id: "new-row",
    name: "",
    localizedName: "",
    infantPriceCents: null,
    childPriceCents: null,
    youthPriceCents: null,
    adultPriceCents: null,
    seniorPriceCents: null,
  });
  assert.equal(getLocalizedAdmissionPriceName(row, "en"), "Reford Gardens");
  assert.equal(getLocalizedAdmissionPriceName(row, "zh"), "梅蒂斯花园");
  assert.equal(formatAdmissionPriceCell(null, "en"), "—");
  assert.equal(formatAdmissionPriceCell(0, "en"), "Free");
  assert.equal(formatAdmissionPriceCell(0, "zh"), "免费");
  assert.equal(formatAdmissionPriceCell(2900, "en"), "CAD $29.00");
});
