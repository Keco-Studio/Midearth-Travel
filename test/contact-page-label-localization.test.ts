import assert from "node:assert/strict";
import test from "node:test";
import { homeModuleSeeds } from "../src/data/cms-seed.ts";
import { getLocalizedContent } from "../src/lib/localized-content.ts";

test("exposes editable Chinese phone and email labels on Contact Us", () => {
  const contactPage = homeModuleSeeds.find((module) => module.id === "contactPage");
  assert.ok(contactPage);

  const fieldKeys = contactPage.fields.map((field) => field.key);
  assert.ok(fieldKeys.includes("phoneLabelEn"));
  assert.ok(fieldKeys.includes("phoneLabelZh"));
  assert.ok(fieldKeys.includes("emailLabelEn"));
  assert.ok(fieldKeys.includes("emailLabelZh"));
  assert.equal(
    getLocalizedContent(contactPage.data, "phoneLabel", "zh", "fallback"),
    "电话",
  );
  assert.equal(
    getLocalizedContent(contactPage.data, "emailLabel", "zh", "fallback"),
    "邮箱",
  );
});
