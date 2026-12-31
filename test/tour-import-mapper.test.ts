import assert from "node:assert/strict";
import test from "node:test";
import { mapTourRecordToPublicTour } from "../src/lib/tour-content.ts";
import {
  mapExcelRowToTourRecord,
  mapExcelRowsToTourRecords,
  resolveTourSlug,
  slugifyTourTitle,
} from "../src/lib/tour-import-mapper.ts";
import { parseItineraryFromRichText } from "../src/lib/tour-itinerary-parser.ts";

test("slugifyTourTitle converts titles to URL slugs", () => {
  assert.equal(slugifyTourTitle("Maritime Provinces & Gaspe"), "maritime-provinces-and-gaspe");
  assert.equal(slugifyTourTitle("A Taste of Cathay"), "a-taste-of-cathay");
});

test("resolveTourSlug keeps known product codes on existing slugs", () => {
  const used = new Set<string>();
  assert.equal(resolveTourSlug("NE07", "Maritime Provinces & Gaspe", used), "maritime-provinces-and-gaspe");
  assert.equal(resolveTourSlug("EU01", "Southern France and Italy", used), "southern-france-italy");
});

test("mapExcelRowToTourRecord maps workbook columns to TourRecord", () => {
  const used = new Set<string>();
  const record = mapExcelRowToTourRecord(
    {
      "code(required)": "AC02",
      "status（Option）": "published",
      "title(required)": "A Taste of Cathay",
      ChineseTourType: "团队旅行",
      "image(required)": "https://example.com/tour.jpg",
      "region(required)": "Asia",
      "duration(required)": "8 days, 7 nights",
      "departureCity(required)": "Toronto",
      "departures(required)": "May 1, Jun 2",
      "highlights(required)": "Beijing, Shanghai",
      "description(required)":
        "<p><strong>Day 1: Canada - Beijing</strong><br />Flight to Beijing.</p>",
      "admissions(required)": "Included",
      "cancellation(required)": "30-day policy",
      "importantNotice(required)": "Prices subject to change",
      "INCLUDED(required)": "Hotels",
      "NOT INCLUDED(required)": "Insurance",
      "essentials.departureTime(required)": "8:00 AM",
      "essentials.meetingPlace(required)": "Airport",
      "essentials.hotels(required)": "4-star hotels",
      "essentials.escortedCoach(required)": "Coach included",
      "fares.quad(required)": "999",
      "fares.triple(required)": "0",
      "fares.double(required)": "1099",
      "fares.single(required)": "1299",
      "fares.child(required)": "799",
      "Our Top Picks(required)": true,
      "Sun Destinations(required)": false,
      "Bus Tours(required)": false,
      "vacationPackage(required)": true,
      "Explore by Month(required)": false,
    },
    used,
    "2026-09-01T00:00:00.000Z",
  );

  assert.ok(record);
  assert.equal(record?.code, "AC02");
  assert.equal(record?.slug, "a-taste-of-cathay");
  assert.equal(record?.tourType, "Group Tour");
  assert.equal(record?.localizedTourType, "团队旅行");
  assert.equal(record?.fares.quad, "$999");
  assert.equal(record?.fares.triple, "$0");
  assert.equal(record?.specialOffer, true);
  assert.equal(record?.vacationPackage, true);
  assert.equal(record?.exploreMonth, "");
  assert.equal(record?.travelNewsPackage, false);
  assert.deepEqual(record?.admissionPrices, []);
});

test("parseItineraryFromRichText extracts day-by-day content", () => {
  const itinerary = parseItineraryFromRichText(
    "<p><strong>Day 1: Toronto - Montreal</strong><br />Morning departure.</p><p><strong>Day 2: Montreal</strong><br />City tour.</p>",
  );

  assert.deepEqual(itinerary, [
    { day: 1, title: "Toronto - Montreal", description: "Morning departure." },
    { day: 2, title: "Montreal", description: "City tour." },
  ]);
});

test("parseItineraryFromRichText extracts Chinese day-by-day content", () => {
  const itinerary = parseItineraryFromRichText(
    "<p><strong>第 1 天：渥太华 - 里维耶尔迪卢普</strong> 清晨从渥太华出发，前往魁北克。</p><p><strong>第 2 天：坎贝尔顿 - 佩尔塞</strong> 早餐后继续沿海旅行。</p>",
  );

  assert.deepEqual(itinerary, [
    {
      day: 1,
      title: "渥太华 - 里维耶尔迪卢普",
      description: "清晨从渥太华出发，前往魁北克。",
    },
    {
      day: 2,
      title: "坎贝尔顿 - 佩尔塞",
      description: "早餐后继续沿海旅行。",
    },
  ]);
});

test("parseItineraryFromRichText keeps bold itinerary labels and values on the same line", () => {
  const itinerary = parseItineraryFromRichText(
    "<h3>第二天：乌鲁木齐 - S21沙漠公路 - 阿勒泰</h3>" +
      "<p><strong>车程：</strong>约550公里 / 7小时</p>" +
      "<p><strong>餐食：</strong>早餐、午餐（晚餐自理）</p>" +
      "<p><strong>住宿：</strong>阿勒泰锦江国际酒店或同级</p>",
  );

  assert.deepEqual(itinerary, [
    {
      day: 2,
      title: "乌鲁木齐 - S21沙漠公路 - 阿勒泰",
      description:
        "车程：约550公里 / 7小时\n餐食：早餐、午餐（晚餐自理）\n住宿：阿勒泰锦江国际酒店或同级",
      descriptionHtml:
        "<p><strong>车程：</strong>约550公里 / 7小时</p>" +
        "<p><strong>餐食：</strong>早餐、午餐（晚餐自理）</p>" +
        "<p><strong>住宿：</strong>阿勒泰锦江国际酒店或同级</p>",
    },
  ]);
});

test("parseItineraryFromRichText does not break English narrative after inline bold text", () => {
  const itinerary = parseItineraryFromRichText(
    "<p><strong>Day 1: Ottawa</strong>Depart after <strong>breakfast</strong> and visit the city.</p>" +
      "<p><strong>Meals:</strong> Breakfast and lunch</p>" +
      "<p><strong>Hotel:</strong> City hotel or similar</p>",
  );

  assert.deepEqual(itinerary, [
    {
      day: 1,
      title: "Ottawa",
      description:
        "Depart after breakfast and visit the city.\nMeals: Breakfast and lunch\nHotel: City hotel or similar",
      descriptionHtml:
        "<p>Depart after <strong>breakfast</strong> and visit the city.</p>" +
        "<p><strong>Meals:</strong> Breakfast and lunch</p>" +
        "<p><strong>Hotel:</strong> City hotel or similar</p>",
    },
  ]);
});

test("parseItineraryFromRichText preserves manual line breaks after bold labels", () => {
  const itinerary = parseItineraryFromRichText(
    "<h3>第一天：抵达乌鲁木齐</h3>" +
      "<p><strong>餐食：</strong><br>不含餐</p>" +
      "<p><strong>住宿：</strong>乌鲁木齐中建福朋喜来登酒店<br>或同级</p>",
  );

  assert.deepEqual(itinerary, [
    {
      day: 1,
      title: "抵达乌鲁木齐",
      description: "餐食：\n不含餐\n住宿：乌鲁木齐中建福朋喜来登酒店\n或同级",
      descriptionHtml:
        "<p><strong>餐食：</strong><br />不含餐</p>" +
        "<p><strong>住宿：</strong>乌鲁木齐中建福朋喜来登酒店<br />或同级</p>",
    },
  ]);
});

test("parseItineraryFromRichText accepts Chinese numeral day headings", () => {
  const itinerary = parseItineraryFromRichText(
    "<p><strong>第一天：加拿大 - 上海</strong></p><p>搭乘国际航班前往上海。</p><p><strong>第十天：上海 - 加拿大</strong></p><p>搭乘国际航班返回加拿大。</p><p><strong>第二十一天：返程</strong></p><p>结束行程。</p>",
  );

  assert.deepEqual(itinerary, [
    { day: 1, title: "加拿大 - 上海", description: "搭乘国际航班前往上海。" },
    { day: 10, title: "上海 - 加拿大", description: "搭乘国际航班返回加拿大。" },
    { day: 21, title: "返程", description: "结束行程。" },
  ]);
});

test("parseItineraryFromRichText separates an inline Chinese narrative from its location title", () => {
  const itinerary = parseItineraryFromRichText(
    "第 2 天：上海 我们抵达上海，近代中国的经济中心。我们到机场迎接我们的当地导游，让我们去宾馆的路上。",
  );

  assert.deepEqual(itinerary, [
    {
      day: 2,
      title: "上海",
      description: "我们抵达上海，近代中国的经济中心。我们到机场迎接我们的当地导游，让我们去宾馆的路上。",
    },
  ]);
});

test("parseItineraryFromRichText keeps an arrival verb in a structurally separated Chinese title", () => {
  const descriptions = [
    "<p><strong>第2天：抵达上海</strong></p><p>抵达上海后，由当地导游于机场迎接，随后乘车前往酒店办理入住。</p>",
    "<p><strong>第2天：抵达上海</strong><br />抵达上海后，由当地导游于机场迎接，随后乘车前往酒店办理入住。</p>",
  ];

  for (const description of descriptions) {
    assert.deepEqual(parseItineraryFromRichText(description), [
      {
        day: 2,
        title: "抵达上海",
        description: "抵达上海后，由当地导游于机场迎接，随后乘车前往酒店办理入住。",
      },
    ]);
  }
});

test("parseItineraryFromRichText accepts common Chinese day heading separators", () => {
  const separators = ["：", ":", "｜", "|", "—", "–", "-", "、", ".", "．"];

  for (const separator of separators) {
    const itinerary = parseItineraryFromRichText(
      `<p><strong>第1天 ${separator} 渥太华 - 魁北克城</strong><br />早上从渥太华出发。</p>`,
    );

    assert.deepEqual(itinerary, [
      {
        day: 1,
        title: "渥太华 - 魁北克城",
        description: "早上从渥太华出发。",
      },
    ]);
  }
});

test("parseItineraryFromRichText accepts common English day heading separators", () => {
  const separators = ["：", ":", "｜", "|", "—", "–", "-", "、", ".", "．"];

  for (const separator of separators) {
    const itinerary = parseItineraryFromRichText(
      `<p><strong>Day 1 ${separator} Ottawa - Quebec City</strong><br />Depart Ottawa at 7:00 AM.</p>`,
    );

    assert.deepEqual(itinerary, [
      {
        day: 1,
        title: "Ottawa - Quebec City",
        description: "Depart Ottawa at 7:00 AM.",
      },
    ]);
  }
});

test("parseItineraryFromRichText splits route titles when Day N has no inline title", () => {
  const itinerary = parseItineraryFromRichText(
    "<p><strong>Day 1:</strong><br />Ottawa – Rivière-du-Loup – Campbellton Depart Ottawa in the morning and travel east.</p><p><strong>Day 2:</strong><br />Campbellton – Bathurst Visit Bathurst and continue along the coast.</p>",
  );

  assert.equal(itinerary.length, 2);
  assert.equal(itinerary[0]?.title, "Ottawa – Rivière-du-Loup – Campbellton");
  assert.match(itinerary[0]?.description ?? "", /^Depart Ottawa/);
  assert.equal(itinerary[1]?.title, "Campbellton – Bathurst");
  assert.match(itinerary[1]?.description ?? "", /^Visit Bathurst/);
});

test("parseItineraryFromRichText keeps Day 1 when weekday notes appear before the colon", () => {
  const itinerary = parseItineraryFromRichText(
    "<p><strong>Day 1 (Monday or Wednesday): Tokyo Arrival</strong><br />Upon arrival, meet by English-speaking assistant.</p><p><strong>Day 2: Tokyo (B)</strong><br />After breakfast, city tour.</p>",
  );

  assert.equal(itinerary.length, 2);
  assert.equal(itinerary[0]?.day, 1);
  assert.equal(itinerary[0]?.title, "Tokyo Arrival");
  assert.equal(itinerary[0]?.note, "Monday or Wednesday");
  assert.match(itinerary[0]?.description ?? "", /^Upon arrival/);
  assert.equal(itinerary[1]?.day, 2);
  assert.equal(itinerary[1]?.title, "Tokyo (B)");
});

test("mapTourRecordToPublicTour uses imported itinerary when static data is missing", () => {
  const record = mapExcelRowsToTourRecords([
    {
      "code(required)": "AC02",
      "title(required)": "A Taste of Cathay",
      "image(required)": "https://example.com/tour.jpg",
      "region(required)": "Asia",
      "duration(required)": "8 days, 7 nights",
      "departureCity(required)": "Toronto",
      "departures(required)": "May 1",
      "highlights(required)": "Beijing",
      "description(required)":
        "<p><strong>Day 1: Toronto - Beijing</strong><br />Overnight flight.</p>",
      ChineseDescription:
        "<p><strong>第1天｜多伦多 - 北京</strong><br />搭乘夜间航班前往北京。</p>",
      "admissions(required)": "Included",
      "cancellation(required)": "Policy",
      "importantNotice(required)": "Notice",
      "INCLUDED(required)": "Hotels",
      "NOT INCLUDED(required)": "Insurance",
      "essentials.departureTime(required)": "8:00 AM",
      "essentials.meetingPlace(required)": "Airport",
      "essentials.hotels(required)": "Hotels",
      "essentials.escortedCoach(required)": "Coach",
      "fares.quad(required)": "0",
      "fares.triple(required)": "0",
      "fares.double(required)": "0",
      "fares.single(required)": "0",
      "fares.child(required)": "0",
      "Our Top Picks(required)": false,
      "Sun Destinations(required)": false,
      "Bus Tours(required)": false,
      "vacationPackage(required)": true,
      "Explore by Month(required)": false,
    },
  ])[0];

  const publicTour = mapTourRecordToPublicTour(record);

  assert.equal(publicTour.slug, "a-taste-of-cathay");
  assert.deepEqual(publicTour.itinerary, [
    { day: 1, title: "Toronto - Beijing", description: "Overnight flight." },
  ]);
  assert.deepEqual(publicTour.localizedItinerary, [
    { day: 1, title: "多伦多 - 北京", description: "搭乘夜间航班前往北京。" },
  ]);
});
