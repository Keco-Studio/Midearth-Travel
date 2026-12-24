import assert from "node:assert/strict";
import test from "node:test";
import {
  getLocalizedContent,
  getLocalizedStaticText,
  getLocalizedTourList,
  getLocalizedTourValue,
  resolveStoredLanguage,
} from "../src/lib/localized-content.ts";

test("uses the selected Chinese CMS value and falls back to English", () => {
  assert.equal(
    getLocalizedContent({ titleEn: "Where to Go", titleZh: "目的地" }, "title", "zh", "Fallback"),
    "目的地",
  );
  assert.equal(
    getLocalizedContent({ titleEn: "Where to Go", titleZh: "" }, "title", "zh", "Fallback"),
    "Where to Go",
  );
});

test("uses English CMS values and supplied fallback when the selected value is absent", () => {
  assert.equal(
    getLocalizedContent({ titleEn: "Where to Go", titleZh: "目的地" }, "title", "en", "Fallback"),
    "Where to Go",
  );
  assert.equal(getLocalizedContent({}, "title", "zh", "Fallback"), "Fallback");
});

test("resolves static UI labels from the selected language", () => {
  assert.equal(getLocalizedStaticText("en", "bookNow"), "Book Now");
  assert.equal(getLocalizedStaticText("zh", "bookNow"), "立即预订");
});

test("resolves listing card and tour detail labels from the selected language", () => {
  assert.equal(getLocalizedStaticText("en", "tripCount", { count: 1 }), "1 trip");
  assert.equal(getLocalizedStaticText("en", "tripCount", { count: 2 }), "2 trips");
  assert.equal(getLocalizedStaticText("zh", "tripCount", { count: 2 }), "2 个行程");
  assert.equal(getLocalizedStaticText("zh", "viewTour"), "查看");
  assert.equal(getLocalizedStaticText("zh", "from"), "起价");
  assert.equal(getLocalizedStaticText("zh", "dayByDay"), "每日行程");
  assert.equal(getLocalizedStaticText("zh", "tourFares"), "行程价格");
  assert.equal(getLocalizedStaticText("en", "selectDeparture"), "Select a departure");
  assert.equal(getLocalizedStaticText("zh", "selectDeparture"), "选择出发日期");
  assert.equal(getLocalizedStaticText("en", "startingPrice"), "Starting price");
  assert.equal(getLocalizedStaticText("zh", "startingPrice"), "起价");
  assert.equal(getLocalizedStaticText("en", "perPersonFrom"), "Per person from");
  assert.equal(getLocalizedStaticText("zh", "perPersonFrom"), "每人起");
  assert.equal(getLocalizedStaticText("zh", "callForQuote"), "请联系我们获取报价。价格因季节和房型而异。");
  assert.equal(getLocalizedStaticText("zh", "hotSales"), "热门优惠");
  assert.equal(getLocalizedStaticText("en", "admissionPrices"), "Admission prices");
  assert.equal(getLocalizedStaticText("zh", "admissionPrices"), "门票及游览项目");
  assert.equal(getLocalizedStaticText("en", "admissionItem"), "Attraction / activity");
  assert.equal(getLocalizedStaticText("zh", "admissionItem"), "景点 / 项目");
  assert.equal(getLocalizedStaticText("en", "admissionInfant"), "Infant (0–3 years)");
  assert.equal(getLocalizedStaticText("zh", "admissionSenior"), "长者（65 岁以上）");
  assert.equal(getLocalizedStaticText("zh", "category"), "分类");
  assert.equal(getLocalizedStaticText("zh", "regionHeader"), "地区");
  assert.equal(
    getLocalizedStaticText("en", "noToursThisMonth"),
    "No tours are available for this month.",
  );
  assert.equal(
    getLocalizedStaticText("zh", "noToursThisMonth"),
    "本月暂无可用行程。",
  );
});

test("resolves persisted language before the provider exposes localized UI", () => {
  assert.equal(resolveStoredLanguage("zh"), "zh");
  assert.equal(resolveStoredLanguage("en"), "en");
  assert.equal(resolveStoredLanguage(null), "en");
  assert.equal(resolveStoredLanguage("unsupported"), "en");
});

test("interpolates an optional tour code into the localized booking CTA", () => {
  assert.equal(
    getLocalizedStaticText("en", "bookingCtaDescription", { tourCode: " for tour EH-12" }),
    "Contact us for a quote or help planning your trip for tour EH-12.",
  );
  assert.equal(
    getLocalizedStaticText("zh", "bookingCtaDescription", { tourCode: "（行程编号 EH-12）" }),
    "联系我们获取报价或协助规划行程（行程编号 EH-12）。",
  );
});

test("uses populated Chinese tour values and lists, otherwise English", () => {
  assert.equal(getLocalizedTourValue("zh", "九天", "9 days"), "九天");
  assert.equal(getLocalizedTourValue("zh", "", "9 days"), "9 days");
  assert.deepEqual(
    getLocalizedTourList("zh", ["蒙特利尔", "渥太华"], ["Montreal", "Ottawa"]),
    ["蒙特利尔", "渥太华"],
  );
  assert.deepEqual(
    getLocalizedTourList("zh", [], ["Montreal", "Ottawa"]),
    ["Montreal", "Ottawa"],
  );
});

test("uses only the current language departure text and otherwise its contact prompt", async () => {
  const localizedContent = await import("../src/lib/localized-content.ts") as Record<
    string,
    unknown
  >;
  const resolveDepartureText = localizedContent.getLocalizedDepartureDateText;

  assert.equal(typeof resolveDepartureText, "function");
  if (typeof resolveDepartureText !== "function") return;

  const resolve = resolveDepartureText as (
    lang: "en" | "zh",
    departureDateText?: string,
    localizedDepartureDateText?: string,
  ) => string;

  assert.equal(
    resolve("en", "January 2027 – March 2028, departing daily", "中文团期"),
    "January 2027 – March 2028, departing daily",
  );
  assert.equal(
    resolve("zh", "English dates", "2027年1月至2028年3月，天天出发"),
    "2027年1月至2028年3月，天天出发",
  );
  assert.equal(resolve("en", "", "中文团期"), "Contact for dates");
  assert.equal(resolve("zh", "English dates", ""), "联系我们了解日期");
});
