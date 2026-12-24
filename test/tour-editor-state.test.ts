import assert from "node:assert/strict";
import test from "node:test";
import {
  TOUR_EDITOR_STORAGE_KEY,
  applyTourEditorRecords,
  buildTourEditorStorage,
  parseTourEditorRecord,
  parseTourEditorStorage,
  replaceTourEditorRecord,
  validateTourEditorRecord,
} from "../src/lib/tour-editor-state.ts";
import { mapTravelToursToRecords } from "../src/lib/travel-data-mapper.ts";

test("uses isolated versioned tour editor storage", () => {
  assert.equal(TOUR_EDITOR_STORAGE_KEY, "midearth-cms.tour-editor.v1");
});

test("validates and trims editable tour fields", () => {
  const record = mapTravelToursToRecords()[0];
  const validation = validateTourEditorRecord({
    ...record,
    title: "  Updated title  ",
    localizedTitle: "  Local title  ",
    departureCity: "  Ottawa  ",
    admissions: "  Subject to arrangements.  ",
    included: "  Coach transport\nHotels  ",
    essentials: {
      ...record.essentials,
      departureDateText: "  January 2027 – March 2028, departing daily  ",
      localizedDepartureDateText: "  2027年1月至2028年3月，天天出发  ",
      meetingPlace: "  670 Bronson Ave  ",
    },
    fares: { ...record.fares, child: "  $100  " },
    salePrice: "  $89  ",
    hotSaleDescription: "  Last minute departure  ",
    localizedHotSaleDescription: "  即将成团  ",
  });

  assert.equal(validation.ok, true);
  if (validation.ok) {
    assert.equal(validation.value.title, "Updated title");
    assert.equal(validation.value.localizedTitle, "Local title");
    assert.equal(validation.value.departureCity, "Ottawa");
    assert.equal(validation.value.admissions, "Subject to arrangements.");
    assert.equal(validation.value.included, "Coach transport\nHotels");
    assert.equal(
      validation.value.essentials.departureDateText,
      "January 2027 – March 2028, departing daily",
    );
    assert.equal(
      validation.value.essentials.localizedDepartureDateText,
      "2027年1月至2028年3月，天天出发",
    );
    assert.equal(validation.value.essentials.meetingPlace, "670 Bronson Ave");
    assert.equal(validation.value.fares.child, "$100");
    assert.equal(validation.value.salePrice, "$89");
    assert.equal(validation.value.hotSaleDescription, "Last minute departure");
    assert.equal(validation.value.localizedHotSaleDescription, "即将成团");
  }
});

test("keeps legacy essentials compatible when departure date text is absent", () => {
  const record = mapTravelToursToRecords()[0];
  const essentials = { ...record.essentials } as typeof record.essentials & {
    departureDateText?: string;
    localizedDepartureDateText?: string;
  };
  delete essentials.departureDateText;
  delete essentials.localizedDepartureDateText;

  const parsed = parseTourEditorRecord({ ...record, essentials });

  assert.ok(parsed);
  assert.equal(parsed.essentials.departureDateText, "");
  assert.equal(parsed.essentials.localizedDepartureDateText, "");
});

test("rejects non-text departure date content in stored essentials", () => {
  const record = mapTravelToursToRecords()[0];

  const parsed = parseTourEditorRecord({
    ...record,
    essentials: {
      ...record.essentials,
      departureDateText: 2027,
    },
  });

  assert.equal(parsed, null);
});

test("normalizes structured admission prices and keeps legacy records compatible", () => {
  const record = mapTravelToursToRecords()[0];
  const legacy = { ...record } as Partial<typeof record>;
  delete legacy.admissionPrices;
  const legacyResult = validateTourEditorRecord(legacy as typeof record);

  assert.equal(legacyResult.ok, true);
  if (legacyResult.ok) assert.deepEqual(legacyResult.value.admissionPrices, []);

  const result = validateTourEditorRecord({
    ...record,
    admissionPrices: [{
      id: "garden",
      name: "  Garden  ",
      localizedName: "  花园  ",
      infantPriceCents: 0,
      childPriceCents: null,
      youthPriceCents: null,
      adultPriceCents: 2900,
      seniorPriceCents: null,
    }],
  });

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.value.admissionPrices[0].name, "Garden");
    assert.equal(result.value.admissionPrices[0].infantPriceCents, 0);
  }
});

test("rejects invalid structured admission rows", () => {
  const record = mapTravelToursToRecords()[0];
  const result = validateTourEditorRecord({
    ...record,
    admissionPrices: [{
      id: "empty",
      name: "Attraction",
      localizedName: "景点",
      infantPriceCents: null,
      childPriceCents: null,
      youthPriceCents: null,
      adultPriceCents: null,
      seniorPriceCents: null,
    }],
  });

  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.errors.admissionPrices ?? "", /price/i);
});

test("drops legacy room prices while preserving the room-selection switch", () => {
  const record = mapTravelToursToRecords()[0];
  const validation = validateTourEditorRecord({
    ...record,
    hideRoomSelection: true,
    roomPriceCents: 6600,
    roomPrices: { single: 0, double: 6600, triple: 0, quad: 0 },
  } as typeof record & { roomPriceCents: number; roomPrices: object });

  assert.equal(validation.ok, true);
  if (validation.ok) {
    assert.equal(validation.value.hideRoomSelection, true);
    assert.equal("roomPriceCents" in validation.value, false);
    assert.equal("roomPrices" in validation.value, false);
  }
});

test("does not require the legacy Tour Type when categories are assigned", () => {
  const record = mapTravelToursToRecords()[0];

  assert.deepEqual(
    validateTourEditorRecord({
      ...record,
      title: " ",
      slug: " ",
      region: " ",
      duration: " ",
      tourType: " ",
    }),
    {
      ok: false,
      errors: {
        title: "Enter an English title",
        slug: "Enter a slug",
        duration: "Enter an English duration",
      },
    },
  );
});

test("requires a region assignment instead of accepting Bus Tours alone", () => {
  const record = mapTravelToursToRecords()[0];

  const validation = validateTourEditorRecord({
    ...record,
    region: "",
    destinationCategoryIds: ["bus-tours"],
  });

  assert.deepEqual(validation, {
    ok: false,
    errors: { region: "Select a region in Where to Go" },
  });
});

test("keeps readable legacy tours that have a stored region but no Where to Go assignment", () => {
  const record = mapTravelToursToRecords()[0];
  const parsed = parseTourEditorRecord({
    ...record,
    region: "Africa",
    destinationCategoryIds: [],
  });

  assert.equal(parsed?.region, "Africa");
  assert.deepEqual(parsed?.destinationCategoryIds, []);
});

test("parses complete saved records and ignores malformed storage", () => {
  const record = mapTravelToursToRecords()[0];
  const stored = { version: 1 as const, records: [record] };

  assert.deepEqual(parseTourEditorStorage(JSON.stringify(stored)), stored);
  assert.deepEqual(parseTourEditorStorage("{"), { version: 1, records: [] });
  assert.deepEqual(parseTourEditorStorage(JSON.stringify({ version: 2, records: [record] })), {
    version: 1,
    records: [],
  });
  assert.deepEqual(
    parseTourEditorStorage(JSON.stringify({ version: 1, records: [{ slug: "partial" }] })),
    { version: 1, records: [] },
  );
});

test("applies saved records only to known tour slugs", () => {
  const source = mapTravelToursToRecords();
  const edited = { ...source[0], title: "Edited" };
  const unknown = { ...source[0], slug: "unknown", title: "Unknown" };
  const result = applyTourEditorRecords(source, [edited, unknown]);

  assert.equal(result[0].title, "Edited");
  assert.equal(result.length, source.length);
  assert.equal(result.some(({ slug }) => slug === "unknown"), false);
});

test("keeps temporary image previews out of browser storage", () => {
  const source = mapTravelToursToRecords();
  const current = source.map((record, index) =>
    index === 0 ? { ...record, title: "Edited", image: "blob:preview" } : record,
  );
  const stored = buildTourEditorStorage(source, current);

  assert.equal(stored.records[0].title, "Edited");
  assert.equal(stored.records[0].image, source[0].image);
});

test("replaces only the edited tour record", () => {
  const source = mapTravelToursToRecords();
  const edited = { ...source[0], title: "Edited" };
  const result = replaceTourEditorRecord(source, edited);

  assert.equal(result[0].title, "Edited");
  assert.equal(result[1], source[1]);
});

test("normalizes tour descriptions before an editor update is saved", () => {
  const record = mapTravelToursToRecords()[0];
  const validation = validateTourEditorRecord({
    ...record,
    description: "Day 1\nVisit Ottawa",
    localizedDescription: "<p><br></p>",
  });

  assert.equal(validation.ok, true);
  if (validation.ok) {
    assert.equal(validation.value.description, "<p>Day 1<br />Visit Ottawa</p>");
    assert.equal(validation.value.localizedDescription, "");
  }
});

test("keeps legacy tour records compatible with empty Hot Sales details", () => {
  const record = mapTravelToursToRecords()[0];
  const legacy = { ...record } as Partial<typeof record>;
  delete legacy.salePrice;
  delete legacy.hotSaleDescription;
  delete legacy.localizedHotSaleDescription;

  const validation = validateTourEditorRecord(legacy as typeof record);
  assert.equal(validation.ok, true);
  if (validation.ok) {
    assert.equal(validation.value.salePrice, "");
    assert.equal(validation.value.hotSaleDescription, "");
    assert.equal(validation.value.localizedHotSaleDescription, "");
  }
});

test("normalizes legacy and invalid Explore by Month values", () => {
  const record = mapTravelToursToRecords()[0];
  const legacy = { ...record } as Partial<typeof record>;
  delete legacy.exploreMonth;

  const legacyValidation = validateTourEditorRecord(legacy as typeof record);
  assert.equal(legacyValidation.ok, true);
  if (legacyValidation.ok) {
    assert.equal(legacyValidation.value.exploreMonth, "");
    assert.equal(legacyValidation.value.travelNewsPackage, false);
  }

  const assignedValidation = validateTourEditorRecord({
    ...record,
    exploreMonth: "Sep",
    travelNewsPackage: false,
  });
  assert.equal(assignedValidation.ok, true);
  if (assignedValidation.ok) {
    assert.equal(assignedValidation.value.exploreMonth, "Sep");
    assert.equal(assignedValidation.value.travelNewsPackage, true);
  }

  const invalidValidation = validateTourEditorRecord({
    ...record,
    exploreMonth: "Smarch" as "Sep",
    travelNewsPackage: true,
  });
  assert.equal(invalidValidation.ok, true);
  if (invalidValidation.ok) {
    assert.equal(invalidValidation.value.exploreMonth, "");
    assert.equal(invalidValidation.value.travelNewsPackage, false);
  }
});

test("normalizes structured departures before an editor update is saved", () => {
  const record = mapTravelToursToRecords()[0];
  const validation = validateTourEditorRecord({
    ...record,
    departureSchedule: [
      { id: "late", date: "2027-08-14", status: "accepting", statusVisible: true },
      { id: "early", date: "2027-07-03", status: "limited", statusVisible: true, remainingSeats: 4 },
    ],
  });

  assert.deepEqual(
    validation.ok && validation.value.departureSchedule?.map((entry) => entry.id),
    ["early", "late"],
  );
});

test("rejects duplicate departure dates before an editor update is saved", () => {
  const record = mapTravelToursToRecords()[0];
  const validation = validateTourEditorRecord({
    ...record,
    departureSchedule: [
      { id: "open", date: "2027-07-03", status: "accepting", statusVisible: true },
      { id: "sold", date: "2027-07-03", status: "soldOut", statusVisible: true },
    ],
  });

  assert.equal(validation.ok, false);
  if (!validation.ok) {
    assert.match(
      validation.errors.departureSchedule ?? "",
      /duplicate departure date.*2027-07-03/i,
    );
  }
});
