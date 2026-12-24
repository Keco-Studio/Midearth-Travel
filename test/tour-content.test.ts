import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import postcss, { type Rule } from "postcss";
import { tourSeeds } from "../src/data/cms-seed.ts";
import { defaultTourNotIncluded, getTourNotIncluded, tours } from "../src/data/tours.ts";
import {
  mapTourRecordToPublicTour,
  mapPublishedTourRecords,
  mergeTourRows,
  toTourRow,
  type TourRow,
} from "../src/lib/tour-content.ts";
import { getTourDepartureOptions } from "../src/lib/tour-departure-availability.ts";
import { mapTravelToursToRecords } from "../src/lib/travel-data-mapper.ts";

const seed = tourSeeds[0];

test("uses the default exclusion list only when a static tour has no list", () => {
  assert.deepEqual(getTourNotIncluded(tours[0]), defaultTourNotIncluded);
  assert.deepEqual(getTourNotIncluded({ ...tours[0], notIncluded: [] }), []);
});

test("merges stored tour records over seeds and keeps new records", () => {
  const stored: TourRow = {
    ...toTourRow(seed),
    data: { ...seed, title: "Stored title" },
    updated_at: "2026-07-23T14:00:00Z",
  };
  const extra: TourRow = {
    ...stored,
    slug: "new-tour",
    data: { ...seed, slug: "new-tour", title: "New tour" },
  };
  const records = mergeTourRows([stored, extra]);

  assert.equal(records.find((record) => record.slug === seed.slug)?.title, "Stored title");
  assert.equal(records.find((record) => record.slug === "new-tour")?.title, "New tour");
});

test("keeps a custom stored tour with a legacy region while it awaits category migration", () => {
  const custom: TourRow = {
    ...toTourRow(seed),
    slug: "africa-custom-tour",
    data: {
      ...seed,
      slug: "africa-custom-tour",
      title: "Africa custom tour",
      region: "Africa",
      destinationCategoryIds: [],
    },
  };

  const stored = mergeTourRows([custom]).find(
    (record) => record.slug === "africa-custom-tour",
  );

  assert.equal(stored?.title, "Africa custom tour");
  assert.equal(stored?.region, "Africa");
});

test("merges stored tours in their configured display order", () => {
  const firstSeed = tourSeeds[0];
  const secondSeed = tourSeeds[1];
  const records = mergeTourRows([
    {
      ...toTourRow(firstSeed),
      data: { ...firstSeed, displayOrder: 1 },
    },
    {
      ...toTourRow(secondSeed),
      data: { ...secondSeed, displayOrder: 0 },
    },
  ]);

  assert.ok(
    records.findIndex(({ slug }) => slug === secondSeed.slug) <
      records.findIndex(({ slug }) => slug === firstSeed.slug),
  );
});

test("normalizes legacy rows that predate tour detail CMS fields", () => {
  const legacyKeys = new Set([
    "departureCity",
    "localizedDepartureCity",
    "admissions",
    "localizedAdmissions",
    "cancellation",
    "localizedCancellation",
    "importantNotice",
    "localizedImportantNotice",
    "included",
    "localizedIncluded",
    "notIncluded",
    "localizedNotIncluded",
    "essentials",
  ]);
  const legacyData = Object.fromEntries(
    Object.entries(seed).filter(([key]) => !legacyKeys.has(key)),
  );
  const legacyRow: TourRow = {
    slug: "legacy-import",
    status: "published",
    data: { ...legacyData, slug: "legacy-import" } as TourRow["data"],
    updated_at: "2026-07-20T10:00:00Z",
  };

  const merged = mergeTourRows([legacyRow]);
  const imported = merged.find((record) => record.slug === "legacy-import")!;

  assert.equal(imported.departureCity, "");
  assert.equal(imported.admissions, "");
  assert.equal(imported.included, "");
  assert.equal(imported.notIncluded, "");
  assert.deepEqual(imported.essentials, {
    departureTime: "",
    departureDateText: "",
    localizedDepartureDateText: "",
    meetingPlace: "",
    localizedMeetingPlace: "",
    hotels: "",
    localizedHotels: "",
    escortedCoach: "",
    localizedEscortedCoach: "",
  });
});

test("deep merges partial stored essentials over seed defaults", () => {
  const stored: TourRow = {
    ...toTourRow(seed),
    data: {
      ...seed,
      essentials: {
        departureTime: "7:30 AM",
      } as TourRow["data"]["essentials"],
    },
  };

  const merged = mergeTourRows([stored]).find((record) => record.slug === seed.slug)!;

  assert.equal(merged.essentials.departureTime, "7:30 AM");
  assert.equal(merged.essentials.meetingPlace, seed.essentials.meetingPlace);
  assert.equal(merged.essentials.hotels, seed.essentials.hotels);
});

test("maps editable tour fields to public tours while retaining rich static details", () => {
  const base = tours.find((tour) => tour.slug === seed.slug)!;
  const record = {
    ...seed,
    title: "Updated public title",
    localizedTourType: "巴士旅行团",
    image: "https://example.supabase.co/storage/tour.jpg",
    departures: "Aug 1, Sep 2",
    highlights: "Coast, Mountains",
    departureCity: "Montreal",
    admissions: "Included as listed.",
    admissionPrices: [{
      id: "garden",
      name: "Garden",
      localizedName: "花园",
      infantPriceCents: 0,
      childPriceCents: 500,
      youthPriceCents: null,
      adultPriceCents: 2900,
      seniorPriceCents: null,
    }],
    cancellation: "30-day policy.",
    importantNotice: "Schedule may change.",
    included: "Coach transport\nHotels",
    notIncluded: "Flights\nInsurance",
    essentials: {
      ...seed.essentials,
      departureTime: "7:30 AM",
      meetingPlace: "Central Station",
      hotels: "4-star hotels",
      escortedCoach: "Guide and driver",
    },
    fares: { ...seed.fares, double: "$999" },
    hideRoomSelection: true,
    roomPriceCents: 7200,
    roomPrices: { single: 8900, double: 7200, triple: 0, quad: 11900 },
    specialOffer: false,
    salePrice: "$799",
    hotSaleDescription: "Last minute departure",
    localizedHotSaleDescription: "即将成团",
  };
  const mapped = mapTourRecordToPublicTour(record);

  assert.equal(mapped.title, "Updated public title");
  assert.equal(mapped.localizedTourType, "巴士旅行团");
  assert.equal(mapped.image, record.image);
  assert.deepEqual(mapped.departures, ["Aug 1", "Sep 2"]);
  assert.deepEqual(mapped.highlights, ["Coast", "Mountains"]);
  assert.equal(mapped.departureCity, "Montreal");
  assert.deepEqual(mapped.included, ["Coach transport", "Hotels"]);
  assert.deepEqual(mapped.notIncluded, ["Flights", "Insurance"]);
  assert.deepEqual(mapped.essentials, {
    departureTime: "7:30 AM",
    meetingPlace: "Central Station",
    hotels: "4-star hotels",
    escortedCoach: "Guide and driver",
  });
  assert.deepEqual(mapped.policies, [
    { title: "Admissions", content: "Included as listed.", icon: "ticket" },
    { title: "Cancellation", content: "30-day policy.", icon: "shield" },
    {
      title: "Important notice",
      content: "Schedule may change.",
      icon: "info",
      wide: true,
    },
  ]);
  assert.deepEqual(mapped.admissionPrices, record.admissionPrices);
  assert.equal(mapped.fares?.find((fare) => fare.label === "Double")?.price, "$999");
  assert.equal(mapped.hideRoomSelection, true);
  assert.equal("roomPriceCents" in mapped, false);
  assert.equal("roomPrices" in mapped, false);
  assert.equal(mapped.featured, false);
  assert.equal(mapped.hotSalePrice, "$799");
  assert.equal(mapped.hotSaleDescription, "Last minute departure");
  assert.equal(mapped.localizedHotSaleDescription, "即将成团");
  assert.deepEqual(mapped.itinerary, base.itinerary);
});

test("maps the structured departure schedule to public tours", () => {
  const record = {
    ...seed,
    departureSchedule: [
      { id: "d1", date: "2027-07-03", status: "limited" as const, statusVisible: true, remainingSeats: 4 },
    ],
  };

  const mapped = mapTourRecordToPublicTour(record);

  assert.deepEqual(mapped.departureSchedule, record.departureSchedule);
});

test("maps independent localized departure date text into trip essentials", () => {
  const mapped = mapTourRecordToPublicTour({
    ...seed,
    essentials: {
      ...seed.essentials,
      departureDateText: "January 2027 – March 2028, departing daily",
      localizedDepartureDateText: "2027年1月至2028年3月，天天出发",
    },
  });

  assert.equal(
    mapped.essentials?.departureDateText,
    "January 2027 – March 2028, departing daily",
  );
  assert.equal(
    mapped.essentials?.localizedDepartureDateText,
    "2027年1月至2028年3月，天天出发",
  );
});

test("keeps comma-separated travel record departures as separate booking options", () => {
  const record = mapTravelToursToRecords().find(
    ({ slug }) => slug === "maritime-provinces-and-gaspe",
  );
  assert.ok(record);

  const mapped = mapTourRecordToPublicTour(record);
  const options = getTourDepartureOptions(
    "en",
    mapped.departureSchedule,
    mapped.departures ?? [],
    mapped.localizedDepartures ?? [],
  );

  assert.deepEqual(
    options.map((option) => option.value),
    ["July 11", "August 1", "August 15"],
  );
});

test("preserves line-separated legacy departure values when conversion is incomplete", () => {
  const mapped = mapTourRecordToPublicTour({
    ...seed,
    departures: "July 3, 2027\nAugust 14",
    localizedDepartures: "2027 年 7 月 3 日\n8 月 14 日",
  });

  assert.deepEqual(mapped.departureSchedule, []);
  const englishOptions = getTourDepartureOptions(
    "en",
    mapped.departureSchedule,
    mapped.departures ?? [],
    mapped.localizedDepartures ?? [],
  );
  const chineseOptions = getTourDepartureOptions(
    "zh",
    mapped.departureSchedule,
    mapped.departures ?? [],
    mapped.localizedDepartures ?? [],
  );

  assert.deepEqual(
    englishOptions.map((option) => option.value),
    ["July 3, 2027", "August 14"],
  );
  assert.deepEqual(
    chineseOptions.map((option) => option.value),
    ["2027 年 7 月 3 日", "8 月 14 日"],
  );
});

test("splits same-line complete English dates without separating their years", () => {
  const mapped = mapTourRecordToPublicTour({
    ...seed,
    departures: "July 3, 2027, August 14, 2027",
    localizedDepartures: "",
  });
  const options = getTourDepartureOptions(
    "en",
    mapped.departureSchedule,
    mapped.departures ?? [],
    mapped.localizedDepartures ?? [],
  );

  assert.deepEqual(
    options.map((option) => option.value),
    ["July 3, 2027", "August 14, 2027"],
  );
});

test("normalizes every line ending without splitting a comma before a year", () => {
  const mapped = mapTourRecordToPublicTour({
    ...seed,
    departures:
      "  July 3, 2027  \r\n\r\nAugust 14\r September 5 \n October 10 ",
    localizedDepartures: "",
  });

  assert.deepEqual(mapped.departures, [
    "July 3, 2027",
    "August 14",
    "September 5",
    "October 10",
  ]);
});

test("ignores legacy room price fields in public tour data", () => {
  const legacy = {
    ...seed,
    roomPriceCents: 7200,
    roomPrices: { single: 0, double: 7200, triple: 0, quad: 0 },
  };
  const mapped = mapTourRecordToPublicTour(legacy);

  assert.equal("roomPriceCents" in mapped, false);
  assert.equal("roomPrices" in mapped, false);
});

test("omits policy and exclusion sections cleared in the CMS", () => {
  const mapped = mapTourRecordToPublicTour({
    ...seed,
    admissions: "",
    cancellation: "",
    importantNotice: "",
    included: "",
    notIncluded: "",
    departureCity: "",
  });

  assert.equal(mapped.departureCity, undefined);
  assert.equal(mapped.policies, undefined);
  assert.deepEqual(mapped.included, []);
  assert.deepEqual(mapped.notIncluded, []);
});

test("keeps legacy admission records compatible without rendering an empty table", () => {
  const legacy = { ...seed } as Partial<typeof seed>;
  delete legacy.admissionPrices;

  const row = toTourRow(legacy as typeof seed);
  const normalized = mergeTourRows([row]).find((record) => record.slug === seed.slug)!;
  const mapped = mapTourRecordToPublicTour(normalized);

  assert.deepEqual(normalized.admissionPrices, []);
  assert.equal(mapped.admissionPrices, undefined);
});

test("hides the Included card when its editable list is empty", () => {
  const detailSource = readFileSync(
    new URL("../src/components/tour/tour-detail.tsx", import.meta.url),
    "utf8",
  );

  assert.ok(detailSource.includes("{included.length > 0 && ("));
});

test("routes the tour contact CTA to the contact page with the selected tour", () => {
  const detailSource = readFileSync(
    new URL("../src/components/tour/tour-detail.tsx", import.meta.url),
    "utf8",
  );

  assert.ok(detailSource.includes('href={getContactQuoteHref(displayTitle)}'));
});

test("wraps standalone tour introductions in a content card", () => {
  const detailSource = readFileSync(
    new URL("../src/components/tour/tour-detail.tsx", import.meta.url),
    "utf8",
  );

  assert.match(detailSource, /className=\{styles\.descriptionCard\}/);
});

test("places the additional booking CTA beside the PDF row and before the itinerary", () => {
  const detailSource = readFileSync(
    new URL("../src/components/tour/tour-detail.tsx", import.meta.url),
    "utf8",
  );
  const ctaIndex = detailSource.indexOf("styles.itineraryBookingCta");
  const pdfIndex = detailSource.indexOf("styles.pdfDownloadSlot");
  const mainIndex = detailSource.indexOf("styles.overviewMain");
  const itineraryIndex = detailSource.indexOf("styles.dayByDaySection");

  assert.ok(ctaIndex >= 0, "missing the itinerary booking CTA");
  assert.ok(ctaIndex < pdfIndex, "booking CTA and PDF must occupy the top grid row");
  assert.ok(ctaIndex < mainIndex, "booking CTA must not offset the itinerary content");
  assert.ok(ctaIndex < itineraryIndex, "booking CTA must appear before Day by day");
  assert.match(detailSource.slice(ctaIndex, itineraryIndex), /bookThisTour/);
  assert.doesNotMatch(detailSource.slice(ctaIndex, itineraryIndex), /phoneHref/);

  const css = readFileSync(
    new URL("../src/components/tour/tour-detail.module.css", import.meta.url),
    "utf8",
  );
  const root = postcss.parse(css);
  let desktopCta: Rule | undefined;
  root.walkRules(".itineraryBookingCta", (rule) => {
    if (rule.parent?.type === "atrule") desktopCta = rule;
  });

  assert.ok(desktopCta, "expected desktop CTA grid placement");
  const declarations = new Map(
    desktopCta.nodes
      .filter((node) => node.type === "decl")
      .map((node) => [node.prop, node.value]),
  );
  assert.equal(declarations.get("grid-column"), "1");
  assert.equal(declarations.get("grid-row"), "1");
});

test("does not invent an introduction when CMS description is a day-by-day itinerary", () => {
  const mapped = mapTourRecordToPublicTour({
    ...seed,
    description: "Day 4: Halifax – Peggy's Cove\nDrive to Peggy's Cove...",
  });

  assert.equal(mapped.description, "");
  assert.equal(mapped.descriptionHtml, undefined);
});

test("maps Chinese CMS day-by-day content to a localized itinerary", () => {
  const mapped = mapTourRecordToPublicTour({
    ...seed,
    localizedDescription:
      "<p><strong>第一天：渥太华 - 里维耶尔迪卢普</strong> 清晨从渥太华出发。</p><p><strong>第二天：坎贝尔顿 - 佩尔塞</strong> 早餐后继续沿海旅行。</p>",
  });

  assert.deepEqual(mapped.localizedItinerary, [
    { day: 1, title: "渥太华 - 里维耶尔迪卢普", description: "清晨从渥太华出发。" },
    { day: 2, title: "坎贝尔顿 - 佩尔塞", description: "早餐后继续沿海旅行。" },
  ]);
});

test("preserves sanitized description markup for the tour detail view", () => {
  const mapped = mapTourRecordToPublicTour({
    ...seed,
    description: "<h2>Highlights</h2><p>Visit <strong>Kyoto</strong>.</p>",
  });

  assert.equal(mapped.description, "Highlights\nVisit Kyoto.");
  assert.equal(
    mapped.descriptionHtml,
    "<h2>Highlights</h2><p>Visit <strong>Kyoto</strong>.</p>",
  );
});

test("excludes non-published records from the public mapping", () => {
  const publicTours = mergeTourRows([
    { ...toTourRow(seed), status: "draft", data: { ...seed, status: "draft" } },
  ])
    .filter((record) => record.status === "published")
    .map(mapTourRecordToPublicTour);

  assert.equal(publicTours.some((tour) => tour.slug === seed.slug), false);
});

test("derives the published audit collection from the current edited tour records", () => {
  const edited = {
    ...seed,
    description: "Current edited description",
    status: "published" as const,
  };

  const result = mapPublishedTourRecords([
    edited,
    { ...seed, slug: "draft-tour", status: "draft" as const },
  ]);

  assert.equal(result.length, 1);
  assert.equal(result[0]?.description, "Current edited description");
  assert.equal(result.some((tour) => tour.slug === "draft-tour"), false);
});
