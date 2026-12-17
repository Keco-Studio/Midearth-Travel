import test from "node:test";
import assert from "node:assert/strict";
import {
  getLocalizedServicePage,
  type ServicePageFields,
} from "../src/data/services.ts";
import { normalizePageFields } from "../src/lib/home-collections.ts";

const englishPage: ServicePageFields = {
  title: "FLIGHTS",
  intro: "English introduction",
  disclaimer: "English disclaimer",
  quoteLabel: "Flights",
  deals: [{ id: "deal-1", route: "Ottawa - Shanghai", priceLabel: "$****" }],
};

test("drops retired per-service sign-off and SEO fields from legacy page content", () => {
  const page = normalizePageFields({
    title: "FLIGHTS",
    intro: "English introduction",
    disclaimer: "English disclaimer",
    quoteLabel: "Flights",
    deals: [],
    signOff: "Legacy ending",
    signOffZh: "旧结束语",
    metaTitle: "Legacy title",
    metaTitleZh: "旧标题",
    metaDescription: "Legacy description",
    metaDescriptionZh: "旧描述",
  });

  assert.equal(Object.hasOwn(page, "signOff"), false);
  assert.equal(Object.hasOwn(page, "signOffZh"), false);
  assert.equal(Object.hasOwn(page, "metaTitle"), false);
  assert.equal(Object.hasOwn(page, "metaTitleZh"), false);
  assert.equal(Object.hasOwn(page, "metaDescription"), false);
  assert.equal(Object.hasOwn(page, "metaDescriptionZh"), false);
});

test("normalizes optional Chinese service page fields without losing legacy English content", () => {
  const page = normalizePageFields({
    ...englishPage,
    titleZh: "机票",
    introZh: "中文介绍",
    quoteLabelZh: "机票预订",
  }, englishPage, "Flights");

  assert.equal(page.title, "FLIGHTS");
  assert.equal(page.titleZh, "机票");
  assert.equal(page.introZh, "中文介绍");
  assert.equal(page.quoteLabelZh, "机票预订");
  assert.deepEqual(page.deals, englishPage.deals);
});

test("normalizes and localizes the independent detail promotional image", () => {
  const page = normalizePageFields({
    ...englishPage,
    promoImage: "/services/flights-detail.jpg",
  }, englishPage, "Flights");

  assert.equal(page.promoImage, "/services/flights-detail.jpg");
  assert.equal(
    getLocalizedServicePage(page, "zh").promoImage,
    "/services/flights-detail.jpg",
  );
});

test("selects Chinese service page copy and falls back per field when Chinese is blank", () => {
  const page = normalizePageFields({
    ...englishPage,
    titleZh: "机票",
    introZh: "中文介绍",
    quoteLabelZh: "",
  }, englishPage, "Flights");

  const localized = getLocalizedServicePage(page, "zh");

  assert.equal(localized.title, "机票");
  assert.equal(localized.intro, "中文介绍");
  assert.equal(localized.quoteLabel, "Flights");
  assert.equal(localized.disclaimer, "English disclaimer");
  assert.deepEqual(localized.deals, englishPage.deals);
});

test("selects configured Chinese fare rows instead of the English rows", () => {
  const page = normalizePageFields({
    ...englishPage,
    dealsZh: [{ id: "deal-zh-1", route: "渥太华－上海", priceLabel: "$**** 起" }],
  }, englishPage, "Flights");

  const localized = getLocalizedServicePage(page, "zh");

  assert.deepEqual(localized.deals, [
    { id: "deal-zh-1", route: "渥太华－上海", priceLabel: "$**** 起" },
  ]);
});
