import assert from "node:assert/strict";
import test from "node:test";
import {
  getTourDepartureOptions,
  isBookableTourDeparture,
  requireBookableTourDeparture,
} from "../src/lib/tour-departure-availability.ts";
import { parseLegacyTourDepartures } from "../src/lib/tour-departures.ts";

const structured = [
  { id: "open", date: "2027-07-03", status: "accepting" as const, statusVisible: true },
  { id: "last", date: "2027-07-17", status: "limited" as const, statusVisible: true, remainingSeats: 4 },
  { id: "sold", date: "2027-07-31", status: "soldOut" as const, statusVisible: true },
  { id: "ask", date: "2027-08-14", status: "inquiry" as const, statusVisible: true },
];

test("maps structured departures to localized booking options", () => {
  const options = getTourDepartureOptions("zh", structured, [], []);

  assert.deepEqual(
    options.map(({ value, statusLabel, bookable, inquiry }) => ({
      value,
      statusLabel,
      bookable,
      inquiry,
    })),
    [
      { value: "2027-07-03", statusLabel: "接受预订", bookable: true, inquiry: false },
      { value: "2027-07-17", statusLabel: "仅剩 4 席", bookable: true, inquiry: false },
      { value: "2027-07-31", statusLabel: "已售罄", bookable: false, inquiry: false },
      { value: "2027-08-14", statusLabel: "接受咨询", bookable: false, inquiry: true },
    ],
  );
});

test("rejects inquiry-only and unavailable structured departures", () => {
  const options = getTourDepartureOptions("en", structured, [], []);

  assert.doesNotThrow(() => requireBookableTourDeparture("2027-07-03", options));
  assert.throws(
    () => requireBookableTourDeparture("2027-07-31", options),
    /available departure/i,
  );
  assert.throws(
    () => requireBookableTourDeparture("2027-08-14", options), /available departure/i,
  );
});

test("marks English and Chinese sold-out departures as unavailable", () => {
  assert.deepEqual(
    getTourDepartureOptions(
      "en",
      undefined,
      ["July 11", "August 1 (Sold Out)", "August 15"],
      ["7 月 11 日", "8 月 1 日（售罄）", "8 月 15 日"],
    ),
    [
      {
        value: "July 11",
        label: "July 11",
        statusLabel: "Accepting bookings",
        bookable: true,
        inquiry: false,
        soldOut: false,
      },
      {
        value: "August 1 (Sold Out)",
        label: "August 1 (Sold Out)",
        statusLabel: "Sold out",
        bookable: false,
        inquiry: false,
        soldOut: true,
      },
      {
        value: "August 15",
        label: "August 15",
        statusLabel: "Accepting bookings",
        bookable: true,
        inquiry: false,
        soldOut: false,
      },
    ],
  );
});

test("propagates a sold-out status across matching localized departures", () => {
  assert.deepEqual(
    getTourDepartureOptions(
      "zh",
      undefined,
      ["July 11", "August 1 (Sold Out)"],
      ["7 月 11 日", "8 月 1 日"],
    ),
    [
      {
        value: "7 月 11 日",
        label: "7 月 11 日",
        statusLabel: "接受预订",
        bookable: true,
        inquiry: false,
        soldOut: false,
      },
      {
        value: "8 月 1 日",
        label: "8 月 1 日（售罄）",
        statusLabel: "已售罄",
        bookable: false,
        inquiry: false,
        soldOut: true,
      },
    ],
  );
});

test("allows only a configured departure that is not sold out", () => {
  const options = getTourDepartureOptions(
    "en",
    undefined,
    ["July 11", "August 1 - SOLD OUT"],
    [],
  );

  assert.equal(isBookableTourDeparture("July 11", options), true);
  assert.equal(isBookableTourDeparture("August 1 - SOLD OUT", options), false);
  assert.equal(isBookableTourDeparture("August 22", options), false);
  assert.equal(isBookableTourDeparture("", options), false);
});

test("rejects a sold-out or unknown departure before booking persistence", () => {
  const options = getTourDepartureOptions(
    "zh",
    undefined,
    ["July 11", "August 1"],
    ["7 月 11 日", "8 月 1 日（售罄）"],
  );

  assert.doesNotThrow(() => requireBookableTourDeparture("7 月 11 日", options));
  assert.throws(
    () => requireBookableTourDeparture("8 月 1 日（售罄）", options),
    /available departure/i,
  );
  assert.throws(
    () => requireBookableTourDeparture("8 月 15 日", options),
    /available departure/i,
  );
});

test("retains every legacy booking option when automatic conversion is incomplete", () => {
  const legacyDepartures = ["July 3, 2027", "August 14"];
  const schedule = parseLegacyTourDepartures(legacyDepartures.join("\n"), "");

  const options = getTourDepartureOptions(
    "en",
    schedule,
    legacyDepartures,
    [],
  );

  assert.deepEqual(
    options.map((option) => option.value),
    legacyDepartures,
  );
});

test("fails closed when duplicate structured dates bypass persistence validation", () => {
  const duplicateSchedule = [
    { id: "open", date: "2027-07-03", status: "accepting" as const, statusVisible: true },
    { id: "sold", date: "2027-07-03", status: "soldOut" as const, statusVisible: true },
  ];

  const options = getTourDepartureOptions("en", duplicateSchedule, [], []);

  assert.deepEqual(options, []);
  assert.equal(isBookableTourDeparture("2027-07-03", options), false);
});
