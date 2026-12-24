import assert from "node:assert/strict";
import test from "node:test";
import { homeModuleSeeds } from "../src/data/cms-seed.ts";
import {
  getFieldSectionHeader,
  getFieldValue,
  getHomeModuleEditorKey,
  getImageFieldAction,
  getModuleFieldViewModels,
  validateModuleData,
} from "../src/lib/module-editor.ts";
import * as moduleEditor from "../src/lib/module-editor.ts";
import type { HomeModuleRecord } from "../src/types/cms.ts";

const sampleModule: HomeModuleRecord = {
  id: "hero",
  index: 2,
  name: "Hero",
  description: "Hero content",
  status: "draft",
  publishedVersion: 7,
  draftVersion: 8,
  updatedAt: "2026-07-06T09:00:00Z",
  fields: [
    { key: "titleMain", label: "Main title", type: "text", required: true, maxLength: 8 },
    { key: "isVisible", label: "Visible", type: "toggle" },
  ],
  data: {
    titleMain: "Travel",
    isVisible: true,
  },
};

test("reads typed field values from module data", () => {
  assert.equal(getFieldValue(sampleModule, "titleMain"), "Travel");
  assert.equal(getFieldValue(sampleModule, "isVisible"), true);
  assert.equal(getFieldValue(sampleModule, "missing"), "");
});

test("creates field view models with values and validation errors", () => {
  const moduleWithInvalidData = {
    ...sampleModule,
    data: {
      titleMain: "Too long title",
      isVisible: true,
    },
  };

  assert.deepEqual(getModuleFieldViewModels(moduleWithInvalidData), [
    {
      definition: sampleModule.fields[0],
      value: "Too long title",
      errors: ["Main title must be 8 characters or fewer."],
    },
    {
      definition: sampleModule.fields[1],
      value: true,
      errors: [],
    },
  ]);
});

test("validates all module fields", () => {
  const invalidModule = {
    ...sampleModule,
    data: {
      titleMain: "",
      isVisible: true,
    },
  };

  assert.deepEqual(validateModuleData(invalidModule), {
    titleMain: ["Main title is required."],
  });
});

test("changes the editor key when persisted module data is refreshed", () => {
  const refreshedModule = {
    ...sampleModule,
    draftVersion: 9,
    updatedAt: "2026-07-23T12:00:00Z",
  };

  assert.notEqual(
    getHomeModuleEditorKey(sampleModule),
    getHomeModuleEditorKey(refreshedModule),
  );
  assert.equal(
    getHomeModuleEditorKey(refreshedModule),
    "hero:2026-07-23T12:00:00Z:9",
  );
});

test("groups booking confirmation email fields by language", () => {
  assert.equal(
    getFieldSectionHeader("bookingPage", "confirmationEmailSubjectEn"),
    "Payment success email — English",
  );
  assert.equal(
    getFieldSectionHeader("bookingPage", "confirmationEmailSubjectZh"),
    "Payment success email — Chinese",
  );
});

test("groups Service contact settings by public language and platform", () => {
  assert.equal(
    getFieldSectionHeader("aboutSection", "whatsappLabel"),
    "English Service pages — WhatsApp",
  );
  assert.equal(
    getFieldSectionHeader("aboutSection", "wechatLabel"),
    "Chinese Service pages — WeChat",
  );
});

test("provides bounded slider settings with a durable reset value", () => {
  const getSliderFieldSettings = (
    moduleEditor as typeof moduleEditor & {
      getSliderFieldSettings?: (
        definition: HomeModuleRecord["fields"][number],
        value: HomeModuleRecord["data"][string] | "",
      ) => {
        min: number;
        max: number;
        step: number;
        defaultValue: number;
        value: number;
      };
    }
  ).getSliderFieldSettings;

  assert.equal(typeof getSliderFieldSettings, "function");
  assert.deepEqual(
    getSliderFieldSettings?.(
      {
        key: "titleMainFontSizeZh",
        label: "Chinese main title size",
        type: "slider",
        min: 36,
        max: 80,
        step: 1,
        defaultValue: 64,
      },
      72,
    ),
    {
      min: 36,
      max: 80,
      step: 1,
      defaultValue: 64,
      value: 72,
    },
  );
});

test("resets default homepage images but removes optional images", () => {
  const navbar = homeModuleSeeds.find((module) => module.id === "navbar")!;
  const hero = homeModuleSeeds.find((module) => module.id === "hero")!;
  const about = homeModuleSeeds.find((module) => module.id === "aboutSection")!;
  const booking = homeModuleSeeds.find((module) => module.id === "bookingPage")!;

  assert.deepEqual(
    getImageFieldAction(
      "navbar",
      navbar.fields.find((field) => field.key === "logoImage")!,
    ),
    { kind: "reset", value: "/logo.png" },
  );
  assert.deepEqual(
    getImageFieldAction(
      "hero",
      hero.fields.find((field) => field.key === "card4IconImage")!,
    ),
    { kind: "reset", value: "/icons/ship.svg" },
  );
  assert.deepEqual(
    getImageFieldAction(
      "aboutSection",
      about.fields.find((field) => field.key === "wechatQrImage")!,
    ),
    { kind: "remove", value: "" },
  );
  assert.deepEqual(
    getImageFieldAction(
      "bookingPage",
      booking.fields.find((field) => field.key === "backgroundImage")!,
    ),
    { kind: "reset", value: "" },
  );
});
