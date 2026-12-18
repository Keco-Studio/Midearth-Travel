import assert from "node:assert/strict";
import test from "node:test";
import { homeModuleSeeds } from "../src/data/cms-seed.ts";
import { tours } from "../src/data/tours.ts";
import {
  canonicalizeHomeModule,
  canonicalizeHomeModuleForPublish,
  createDraftHomeModuleRow,
  createPublishedHomeModuleRow,
  getBooleanContent,
  getStringContent,
  mergeHomeModuleRows,
  toHomeModuleRow,
  type HomeModuleRow,
} from "../src/lib/home-content.ts";
import { TOP_PICKS_DATA_KEY, parseTopPickSlugs } from "../src/lib/top-picks.ts";
import {
  HERO_SLIDES_DATA_KEY,
  parseHeroSlides,
  withHeroSlides,
} from "../src/lib/hero-slides.ts";

const heroSeed = homeModuleSeeds.find((module) => module.id === "hero");

if (!heroSeed) {
  throw new Error("Hero seed is required for tests");
}

const storedHero: HomeModuleRow = {
  id: "hero",
  module_index: 2,
  name: "Hero",
  description: "Stored hero",
  status: "draft",
  published_version: 3,
  draft_version: 4,
  fields: heroSeed.fields,
  published_data: {
    ...heroSeed.data,
    titleMainEn: "Published title",
  },
  draft_data: {
    ...heroSeed.data,
    titleMainEn: "Draft title",
  },
  updated_at: "2026-07-23T10:00:00.000Z",
};

test("merges stored rows over the fixed seed registry", () => {
  const modules = mergeHomeModuleRows([storedHero], "published");
  const hero = modules.find((module) => module.id === "hero");

  assert.equal(modules.length, homeModuleSeeds.length);
  assert.equal(modules[0].id, "navbar");
  assert.equal(hero?.description, heroSeed.description);
  assert.equal(hero?.data.titleMainEn, "Published title");
});

test("uses draft data for the admin view without changing published data", () => {
  const draftHero = mergeHomeModuleRows([storedHero], "draft").find(
    (module) => module.id === "hero",
  );
  const publishedHero = mergeHomeModuleRows([storedHero], "published").find(
    (module) => module.id === "hero",
  );

  assert.equal(draftHero?.data.titleMainEn, "Draft title");
  assert.equal(publishedHero?.data.titleMainEn, "Published title");
});

test("serializes seed modules into initial Supabase rows", () => {
  const row = toHomeModuleRow(heroSeed);

  assert.equal(row.id, "hero");
  assert.deepEqual(row.draft_data, heroSeed.data);
  assert.deepEqual(row.published_data, heroSeed.data);
  assert.equal(row.module_index, 2);
});

test("seeds the Hero with one CMS-managed background slide", () => {
  const slides = parseHeroSlides(heroSeed.data);

  assert.ok(heroSeed.fields.some((field) => field.key === HERO_SLIDES_DATA_KEY));
  assert.equal(slides.length, 1);
  assert.equal(slides[0]?.image, "/hero/hero-coast.jpg");
  assert.equal(slides[0]?.enabled, true);
});

test("seeds independent Hero title and subtitle font-size sliders by language", () => {
  const expected = [
    ["titleMainFontSizeEn", 60, 36, 80],
    ["titleMainFontSizeZh", 64, 36, 80],
    ["subtitleFontSizeEn", 26, 18, 40],
    ["subtitleFontSizeZh", 26, 18, 40],
  ] as const;

  for (const [key, defaultValue, min, max] of expected) {
    const field = heroSeed.fields.find((candidate) => candidate.key === key);

    assert.equal(field?.type, "slider");
    assert.equal(field?.defaultValue, defaultValue);
    assert.equal(field?.min, min);
    assert.equal(field?.max, max);
    assert.equal(field?.step, 1);
    assert.equal(heroSeed.data[key], defaultValue);
  }
});

test("seeds Hot Sales as a dedicated module before Featured Tours", () => {
  const hotSalesIndex = homeModuleSeeds.findIndex(
    (module) => module.id === "hotSales",
  );
  const featuredIndex = homeModuleSeeds.findIndex(
    (module) => module.id === "toursSection",
  );
  const hotSales = homeModuleSeeds[hotSalesIndex];

  assert.ok(hotSalesIndex >= 0);
  assert.ok(hotSalesIndex < featuredIndex);
  assert.equal(hotSales?.name, "Hot Sales");
  assert.ok(hotSales?.fields.some((field) => field.key === "promotionsData"));
  assert.equal(hotSales?.data.sectionTitleEn, "Hot Sales");
});

test("seeds an ordered Our Top Picks selection from featured tours", () => {
  const topPicks = homeModuleSeeds.find((module) => module.id === "toursSection");

  assert.ok(topPicks?.fields.some((field) => field.key === TOP_PICKS_DATA_KEY));
  assert.deepEqual(
    parseTopPickSlugs(topPicks?.data ?? {}),
    tours.filter((tour) => tour.featured).map((tour) => tour.slug),
  );
});

test("migrates a stored legacy Hero using its own background image", () => {
  const legacyData = { ...heroSeed.data };
  delete legacyData.slidesData;
  const legacy: HomeModuleRow = {
    ...storedHero,
    published_data: {
      ...legacyData,
      backgroundImage: "/hero/stored-legacy.jpg",
      titleMainEn: "Legacy Hero",
    },
  };

  const hero = mergeHomeModuleRows([legacy], "published").find(
    (module) => module.id === "hero",
  );

  assert.equal(parseHeroSlides(hero?.data ?? {})[0]?.image, "/hero/stored-legacy.jpg");
});

test("allows an empty Hero slide draft but rejects it for publishing", () => {
  const candidate = {
    ...heroSeed,
    data: withHeroSlides(heroSeed.data, []),
  };

  assert.equal(canonicalizeHomeModule(candidate).data.slidesData, "[]");
  assert.throws(
    () => canonicalizeHomeModuleForPublish(candidate),
    /at least one Hero slide/i,
  );
});

test("accepts a Hero publication with an enabled uploaded image", () => {
  assert.doesNotThrow(() => canonicalizeHomeModuleForPublish(heroSeed));
});

test("keeps monthly destination data as one editor-managed field", () => {
  const exploreByMonth = homeModuleSeeds.find(
    (module) => module.id === "exploreByMonth",
  )!;
  const fieldKeys = exploreByMonth.fields.map((field) => field.key);

  assert.ok(fieldKeys.includes("monthsData"));
  assert.ok(!fieldKeys.includes("monthsDataEn"));
  assert.ok(!fieldKeys.includes("monthsDataZh"));
});

test("reads typed values and falls back when stored data has the wrong type", () => {
  const data = {
    title: "Stored title",
    visible: true,
    invalidTitle: false,
    invalidVisible: "yes",
  };

  assert.equal(getStringContent(data, "title", "Fallback"), "Stored title");
  assert.equal(getStringContent(data, "invalidTitle", "Fallback"), "Fallback");
  assert.equal(getBooleanContent(data, "visible", false), true);
  assert.equal(getBooleanContent(data, "invalidVisible", false), false);
});

test("saving a draft preserves the published homepage data", () => {
  const editedModule = {
    ...heroSeed,
    data: {
      ...heroSeed.data,
      titleMainEn: "New draft title",
    },
  };
  const row = createDraftHomeModuleRow(storedHero, editedModule, "2026-07-23T11:00:00.000Z");

  assert.equal(row.status, "draft");
  assert.equal(row.draft_version, 5);
  assert.equal(row.draft_data?.titleMainEn, "New draft title");
  assert.equal(row.published_data.titleMainEn, "Published title");
});

test("publishing promotes the saved draft and increments the published version", () => {
  const row = createPublishedHomeModuleRow(storedHero, "2026-07-23T12:00:00.000Z");

  assert.equal(row.status, "published");
  assert.equal(row.published_version, 4);
  assert.equal(row.draft_version, null);
  assert.equal(row.published_data.titleMainEn, "Draft title");
  assert.equal(row.draft_data?.titleMainEn, "Draft title");
});

test("canonicalizes saved modules against the fixed seed schema", () => {
  const candidate = {
    ...heroSeed,
    name: "Client controlled name",
    fields: [
      ...heroSeed.fields,
      { key: "script", label: "Script", type: "text" as const },
    ],
    data: {
      ...heroSeed.data,
      titleMainEn: "Canonical title",
      script: "alert(1)",
    },
  };
  const canonical = canonicalizeHomeModule(candidate);

  assert.equal(canonical.name, heroSeed.name);
  assert.deepEqual(canonical.fields, heroSeed.fields);
  assert.equal(canonical.data.titleMainEn, "Canonical title");
  assert.equal(canonical.data.script, undefined);
});

test("normalizes legacy homepage copy into its English localization field", () => {
  const canonical = canonicalizeHomeModule({
    ...heroSeed,
    data: { titleMain: "Legacy homepage title" },
  });

  assert.equal(canonical.data.titleMainEn, "Legacy homepage title");
  assert.equal(canonical.data.titleMainZh, "");
  assert.equal(canonical.status, "published");
});

test("includes paired localized fields for the service page sign-off", () => {
  const about = homeModuleSeeds.find((module) => module.id === "aboutSection");

  assert.ok(about?.fields.some((field) => field.key === "servicePageSignOffEn"));
  assert.ok(about?.fields.some((field) => field.key === "servicePageSignOffZh"));
  assert.equal(about?.data.servicePageSignOffEn, "Thanks");
  assert.equal(about?.data.servicePageSignOffZh, "");
});

test("registers independent removable WhatsApp and WeChat QR settings", () => {
  const about = homeModuleSeeds.find((module) => module.id === "aboutSection")!;
  const whatsappQr = about.fields.find(
    (field) => field.key === "whatsappQrImage",
  );
  const wechatQr = about.fields.find((field) => field.key === "wechatQrImage");

  assert.equal(about.data.wechatLabel, "微信扫码咨询");
  assert.equal(about.data.wechatQrImage, "/contact/wechat-qr.jpg");
  assert.equal(whatsappQr?.allowEmpty, true);
  assert.equal(wechatQr?.allowEmpty, true);
});

test("registers removable shared QR image fields on every existing edit surface", () => {
  for (const id of ["aboutSection", "finalCta", "newsletter", "contactPage"] as const) {
    const homeModule = homeModuleSeeds.find((entry) => entry.id === id);
    assert.ok(homeModule);
    for (const key of ["wechatQrImage", "whatsappQrImage"]) {
      const field = homeModule.fields.find((entry) => entry.key === key);
      assert.equal(field?.type, "image", `${id}.${key}`);
      assert.equal(field?.allowEmpty, true, `${id}.${key}`);
    }
  }
});

test("backfills missing legacy WeChat settings but preserves explicit QR removal", () => {
  const about = homeModuleSeeds.find((module) => module.id === "aboutSection")!;
  const legacyData = { ...about.data };
  delete legacyData.wechatLabel;
  delete legacyData.wechatQrImage;

  const legacy = canonicalizeHomeModule({ ...about, data: legacyData });
  const removed = canonicalizeHomeModule({
    ...about,
    data: {
      ...about.data,
      whatsappQrImage: "",
      wechatQrImage: "",
    },
  });

  assert.equal(legacy.data.wechatLabel, "微信扫码咨询");
  assert.equal(legacy.data.wechatQrImage, "/contact/wechat-qr.jpg");
  assert.equal(removed.data.whatsappQrImage, "");
  assert.equal(removed.data.wechatQrImage, "");
});

test("includes editable localized contact-line copy for the quote request module", () => {
  const newsletter = homeModuleSeeds.find((module) => module.id === "newsletter");

  assert.ok(newsletter?.fields.some((field) => field.key === "contactLineEn"));
  assert.ok(newsletter?.fields.some((field) => field.key === "contactLineZh"));
  assert.match(String(newsletter?.data.contactLineEn), /\{\{primaryPhone\}\}/);
  assert.equal(newsletter?.data.contactLineZh, "");
});

test("uses the CMS Chinese Footer defaults when stored legacy fields are blank", () => {
  const footer = homeModuleSeeds.find((module) => module.id === "footer")!;
  const result = mergeHomeModuleRows(
    [
      {
        id: "footer",
        module_index: footer.index,
        name: footer.name,
        description: footer.description,
        status: "published",
        published_version: 1,
        draft_version: null,
        fields: footer.fields,
        published_data: {
          ...footer.data,
          brandTitleZh: "",
          brandDescriptionZh: "",
          copyrightTextZh: "",
        },
        draft_data: null,
        updated_at: "2026-09-24T00:00:00.000Z",
      },
    ],
    "published",
  ).find((module) => module.id === "footer");

  assert.equal(result?.data.brandTitleZh, "中环旅游");
  assert.equal(result?.data.brandDescriptionZh, "一站式旅行服务。TICO 认证成员，以专业服务和具竞争力的价格服务社区。");
  assert.equal(result?.data.copyrightTextZh, "© 2026 中环旅游。版权所有。");
});

test("uses the CMS Chinese Final CTA button default when legacy content is blank", () => {
  const finalCta = homeModuleSeeds.find((module) => module.id === "finalCta")!;
  const result = mergeHomeModuleRows(
    [
      {
        id: "finalCta",
        module_index: finalCta.index,
        name: finalCta.name,
        description: finalCta.description,
        status: "published",
        published_version: 1,
        draft_version: null,
        fields: finalCta.fields,
        published_data: { ...finalCta.data, primaryButtonTextZh: "" },
        draft_data: null,
        updated_at: "2026-09-24T00:00:00.000Z",
      },
    ],
    "published",
  ).find((module) => module.id === "finalCta");

  assert.equal(result?.data.primaryButtonTextZh, "联系我们");
});

test("registers localized booking and contact page modules with independently editable backgrounds", () => {
  const bookingPage = homeModuleSeeds.find((module) => module.id === "bookingPage");
  const contactPage = homeModuleSeeds.find((module) => module.id === "contactPage");

  assert.equal(bookingPage?.fields.find((field) => field.key === "backgroundImage")?.type, "image");
  assert.equal(contactPage?.fields.find((field) => field.key === "backgroundImage")?.type, "image");
  assert.ok(bookingPage?.fields.some((field) => field.key === "bookEn"));
  assert.ok(bookingPage?.fields.some((field) => field.key === "bookZh"));
  assert.ok(contactPage?.fields.some((field) => field.key === "formTitleEn"));
  assert.ok(contactPage?.fields.some((field) => field.key === "formTitleZh"));
  assert.equal(bookingPage?.data.bookZh, "立即预订");
  assert.equal(contactPage?.data.formTitleZh, "申请报价");
});

test("provides editable bilingual payment confirmation email copy", () => {
  const bookingPage = homeModuleSeeds.find((module) => module.id === "bookingPage")!;
  const keys = bookingPage.fields.map((field) => field.key);

  assert.ok(keys.includes("confirmationEmailSubjectEn"));
  assert.ok(keys.includes("confirmationEmailSubjectZh"));
  assert.ok(keys.includes("confirmationEmailHeadingEn"));
  assert.ok(keys.includes("confirmationEmailHeadingZh"));
  assert.ok(keys.includes("confirmationEmailBodyEn"));
  assert.ok(keys.includes("confirmationEmailBodyZh"));
  assert.ok(keys.includes("confirmationEmailClosingEn"));
  assert.ok(keys.includes("confirmationEmailClosingZh"));
  assert.match(String(bookingPage.data.confirmationEmailSubjectEn), /payment/i);
  assert.match(String(bookingPage.data.confirmationEmailSubjectZh), /付款/);
});

test("restores the previous Chinese page copy when persisted booking and contact fields are blank", () => {
  const bookingPage = homeModuleSeeds.find((module) => module.id === "bookingPage")!;
  const contactPage = homeModuleSeeds.find((module) => module.id === "contactPage")!;
  const modules = mergeHomeModuleRows(
    [
      {
        id: "bookingPage",
        module_index: bookingPage.index,
        name: bookingPage.name,
        description: bookingPage.description,
        status: "published",
        published_version: 1,
        draft_version: null,
        fields: bookingPage.fields,
        published_data: { ...bookingPage.data, bookZh: "", noPriceZh: "" },
        draft_data: null,
        updated_at: "2026-09-24T00:00:00.000Z",
      },
      {
        id: "contactPage",
        module_index: contactPage.index,
        name: contactPage.name,
        description: contactPage.description,
        status: "published",
        published_version: 1,
        draft_version: null,
        fields: contactPage.fields,
        published_data: { ...contactPage.data, formTitleZh: "", hoursTextZh: "" },
        draft_data: null,
        updated_at: "2026-09-24T00:00:00.000Z",
      },
    ],
    "published",
  );

  assert.equal(modules.find((module) => module.id === "bookingPage")?.data.bookZh, "立即预订");
  assert.equal(modules.find((module) => module.id === "bookingPage")?.data.noPriceZh, "此行程暂不支持在线支付，请联系我们获取报价。");
  assert.equal(modules.find((module) => module.id === "contactPage")?.data.formTitleZh, "申请报价");
  assert.equal(modules.find((module) => module.id === "contactPage")?.data.hoursTextZh, "周一至周五 10:00-17:00\n周六、周日需预约");
});

test("rejects invalid required, typed, and image values before persistence", () => {
  assert.throws(
    () =>
      canonicalizeHomeModule({
        ...heroSeed,
        data: { ...heroSeed.data, titleMainEn: "" },
      }),
    /Main title is required/,
  );
  assert.throws(
    () =>
      canonicalizeHomeModule({
        ...homeModuleSeeds.find((module) => module.id === "exploreByMonth")!,
        data: {
          ...homeModuleSeeds.find((module) => module.id === "exploreByMonth")!.data,
          isVisible: "yes",
        },
      }),
    /Show on homepage must be a boolean/,
  );
  assert.throws(
    () =>
      canonicalizeHomeModule({
        ...heroSeed,
        data: { ...heroSeed.data, backgroundImage: "javascript:alert(1)" },
      }),
    /Background image must use a supported image URL/,
  );
});
