import assert from "node:assert/strict";
import test from "node:test";
import { existsSync, readFileSync } from "node:fs";
import {
  destinationCategorySeeds,
  mergeDestinationCategoryRows,
  toDestinationCategoryRow,
  type DestinationCategoryRow,
} from "../src/lib/destination-categories.ts";
import {
  applyDestinationCategoryAssignments,
  applyTourCategoryType,
  getTourCategoryType,
  TOUR_CATEGORY_TYPE_OPTIONS,
} from "../src/lib/tour-destination-categories.ts";
import { mapTravelToursToRecords } from "../src/lib/travel-data-mapper.ts";
import { getDestinationCategoryTitle } from "../src/lib/destination-category-title.ts";
import {
  createDefaultBusToursContent,
  getBusToursContent,
} from "../src/lib/bus-tours-content.ts";

test("keeps fixed destination slots while applying stored bilingual names", () => {
  const row: DestinationCategoryRow = {
    id: "asia",
    title_en: "East Asia",
    title_zh: "东亚",
    sort_order: 2,
    updated_at: "2026-07-23T14:00:00Z",
  };
  const categories = mergeDestinationCategoryRows([row]);

  assert.equal(categories.length, destinationCategorySeeds.length);
  assert.equal(categories[1].id, "asia");
  assert.equal(categories[1].titleEn, "East Asia");
  assert.equal(categories[1].titleZh, "东亚");
  assert.equal(categories[1].image, "/highlights-japan-mt-fuji.jpg");
});

test("ignores unknown rows instead of creating unsupported layout slots", () => {
  const categories = mergeDestinationCategoryRows([
    {
      id: "unknown",
      title_en: "Unknown",
      title_zh: "未知",
      sort_order: 99,
      updated_at: "2026-07-23T14:00:00Z",
    },
  ]);

  assert.equal(categories.length, 6);
  assert.equal(categories.some((category) => category.id === "unknown"), false);
});

test("uses only the four fixed tour category types", () => {
  assert.deepEqual(TOUR_CATEGORY_TYPE_OPTIONS, [
    "Bus Tour",
    "Vacation Package",
    "Caribbean",
    "Region",
  ]);
});

test("derives the fixed tour category type from Where to Go assignments", () => {
  const record = mapTravelToursToRecords()[0];
  const cases = [
    { ids: ["north-america", "bus-tours"], expected: "Bus Tour" },
    { ids: ["asia", "vacation-packages"], expected: "Vacation Package" },
    { ids: ["sun-destinations"], expected: "Caribbean" },
    { ids: ["europe"], expected: "Region" },
  ];

  for (const { ids, expected } of cases) {
    const updated = applyDestinationCategoryAssignments(
      {
        ...record,
        tourType: "Legacy custom value",
        destinationCategoryIds: ids,
      },
      destinationCategorySeeds,
    );

    assert.equal(updated.tourType, expected, ids.join(" + "));
    assert.equal(getTourCategoryType(updated, destinationCategorySeeds), expected);
  }
});

test("Bus Tour keeps the region selected in tour details and joins Bus Tours", () => {
  const record = mapTravelToursToRecords()[0];
  const updated = applyTourCategoryType(
    {
      ...record,
      tourType: "Region",
      destinationCategoryIds: ["asia", "vacation-packages"],
    },
    "Bus Tour",
    destinationCategorySeeds,
  );

  assert.deepEqual(updated.destinationCategoryIds, ["asia", "bus-tours"]);
  assert.equal(updated.region, "Asia");
  assert.equal(updated.tourType, "Bus Tour");
  assert.equal(updated.busTourPackage, true);
  assert.equal(updated.vacationPackage, false);

  assert.throws(
    () => applyTourCategoryType(
      { ...record, destinationCategoryIds: ["bus-tours"] },
      "Bus Tour",
      destinationCategorySeeds,
    ),
    /Select a region in tour details first/,
  );
});

test("Vacation Package keeps the region selected in tour details and joins Vacation Packages", () => {
  const record = mapTravelToursToRecords()[0];
  const updated = applyTourCategoryType(
    {
      ...record,
      tourType: "Bus Tour",
      destinationCategoryIds: ["asia", "bus-tours"],
    },
    "Vacation Package",
    destinationCategorySeeds,
  );

  assert.deepEqual(updated.destinationCategoryIds, ["asia", "vacation-packages"]);
  assert.equal(updated.region, "Asia");
  assert.equal(updated.tourType, "Vacation Package");
  assert.equal(updated.busTourPackage, false);
  assert.equal(updated.vacationPackage, true);

  assert.throws(
    () => applyTourCategoryType(
      { ...record, destinationCategoryIds: ["vacation-packages"] },
      "Vacation Package",
      destinationCategorySeeds,
    ),
    /Select a region in tour details first/,
  );
});

test("Caribbean selects its Where to Go region without retaining another region", () => {
  const record = mapTravelToursToRecords()[0];
  const updated = applyTourCategoryType(
    {
      ...record,
      tourType: "Bus Tour",
      destinationCategoryIds: ["north-america", "bus-tours", "vacation-packages"],
    },
    "Caribbean",
    destinationCategorySeeds,
  );

  assert.deepEqual(updated.destinationCategoryIds, ["sun-destinations"]);
  assert.equal(updated.region, "Sun Destinations");
  assert.equal(updated.tourType, "Caribbean");
  assert.equal(updated.busTourPackage, false);
  assert.equal(updated.vacationPackage, false);
});

test("Region removes special types and requires a region from tour details", () => {
  const record = mapTravelToursToRecords()[0];
  const updated = applyTourCategoryType(
    {
      ...record,
      destinationCategoryIds: ["europe", "bus-tours", "vacation-packages"],
    },
    "Region",
    destinationCategorySeeds,
  );

  assert.deepEqual(updated.destinationCategoryIds, ["europe"]);
  assert.equal(updated.region, "Europe");
  assert.equal(updated.tourType, "Region");
  assert.equal(updated.busTourPackage, false);
  assert.equal(updated.vacationPackage, false);

  assert.throws(
    () => applyTourCategoryType(
      { ...record, destinationCategoryIds: ["bus-tours"] },
      "Region",
      destinationCategorySeeds,
    ),
    /Select a region in tour details first/,
  );
});

test("selects the configured category title for the active public language", () => {
  const categories = mergeDestinationCategoryRows([
    {
      id: "asia",
      title_en: "East Asia",
      title_zh: "东亚精选",
      sort_order: 2,
      updated_at: "2026-09-22T12:00:00Z",
    },
  ]);

  assert.equal(getDestinationCategoryTitle("asia", categories, "en"), "East Asia");
  assert.equal(getDestinationCategoryTitle("asia", categories, "zh"), "东亚精选");
});

test("uses a stored Chinese summary while retaining English fallback", () => {
  const categories = mergeDestinationCategoryRows([
    {
      id: "asia",
      title_en: "Asia",
      title_zh: "亚洲",
      summary: "English summary",
      summary_zh: "中文简介",
      sort_order: 2,
      updated_at: "2026-09-22T12:00:00Z",
    },
  ]);

  assert.equal(categories[1].summary, "English summary");
  assert.equal(categories[1].summaryZh, "中文简介");
});

test("keeps Bus Tours browse content with the Bus Tours destination category", () => {
  const content = createDefaultBusToursContent();
  const categories = mergeDestinationCategoryRows([
    {
      id: "bus-tours",
      title_en: "Bus Tours",
      title_zh: "巴士旅行团",
      bus_content: JSON.stringify({
        ...content,
        monthTitleZh: "按月份选择巴士旅行",
      }),
      sort_order: 5,
      updated_at: "2026-09-24T12:00:00Z",
    },
  ]);

  const busTours = categories.find((category) => category.id === "bus-tours");
  assert.equal(getBusToursContent(busTours?.busContent).monthTitleZh, "按月份选择巴士旅行");
});

test("provides Chinese Bus Tours browsing headings by default", () => {
  const content = createDefaultBusToursContent();
  assert.equal(content.monthTitleZh, "按月份选择热门目的地");
  assert.equal(content.regionTitleZh, "按地区浏览目的地");
});

test("Destination names editor no longer exposes the obsolete Bus Tours content editor", () => {
  const source = readFileSync(
    new URL("../src/components/destination-category-editor.tsx", import.meta.url),
    "utf8",
  );
  const retiredEditorUrl = new URL(
    "../src/components/bus-tours-content-editor.tsx",
    import.meta.url,
  );

  assert.doesNotMatch(source, /BusToursContentEditor|getBusToursContent|busContent/);
  assert.equal(existsSync(retiredEditorUrl), false);
});

test("Destination names editor offers image upload for each category row", () => {
  const destinationEditorSource = readFileSync(
    new URL("../src/components/destination-category-editor.tsx", import.meta.url),
    "utf8",
  );
  const homeEditorSource = readFileSync(
    new URL("../src/components/home-module-editor.tsx", import.meta.url),
    "utf8",
  );

  assert.match(destinationEditorSource, /<Upload/);
  assert.match(destinationEditorSource, /<Button icon=\{<UploadOutlined \/>\}/);
  assert.match(destinationEditorSource, />\s*Upload Image\s*<\/Button>/);
  assert.match(
    destinationEditorSource,
    /void uploadCategoryImage\(record, file\)/,
  );
  assert.match(
    destinationEditorSource,
    /const url = await onImageUpload\(category\.id, file\);\s*updateField\(category\.id, "image", url\);/,
  );
  assert.match(
    homeEditorSource,
    /onImageUpload=\{\(categoryId, file\) =>\s*onImageUpload\(`destination-\$\{categoryId\}`, file\)\s*\}/,
  );
});

test("homepage tour cards pass the active language to region badges", () => {
  const source = readFileSync(
    new URL("../src/components/tour-card.tsx", import.meta.url),
    "utf8",
  );

  assert.match(source, /getTourRegionBadge\(tour, destinationCategories, lang\)/);
});

test("stored Bus Tours content still round-trips through destination persistence", () => {
  const busTours = mergeDestinationCategoryRows([
    {
      id: "bus-tours",
      title_en: "Bus Tours",
      title_zh: "巴士旅行团",
      bus_content: { ...createDefaultBusToursContent(), monthTitleEn: "Stored title" },
      sort_order: 5,
      updated_at: "2026-12-24T12:00:00Z",
    },
  ]).find((category) => category.id === "bus-tours")!;

  const row = toDestinationCategoryRow(busTours, 4);
  assert.equal(getBusToursContent(row.bus_content).monthTitleEn, "Stored title");
});
