import assert from "node:assert/strict";
import test from "node:test";
import {
  createTourDeparture,
  formatTourDepartureDate,
  getTourDepartureStatusLabel,
  isTourDepartureBookable,
  isTourDepartureInquiry,
  normalizeTourDepartureSchedule,
  parseLegacyTourDepartures,
  validateTourDepartureSchedule,
} from "../src/lib/tour-departures.ts";

test("normalizes structured departures chronologically", () => {
  const result = normalizeTourDepartureSchedule([
    { id: "aug", date: "2027-08-14", status: "soldOut", statusVisible: true },
    { id: "jul", date: "2027-07-03", status: "limited", statusVisible: true, remainingSeats: 4 },
  ]);

  assert.deepEqual(result.map((entry) => entry.id), ["jul", "aug"]);
});

test("new departures retain ten as the future limited-seat default", () => {
  assert.equal(createTourDeparture("new", "2027-07-03").remainingSeats, 10);
});

test("formats complete dates and limited labels by language", () => {
  const departure = { id: "d1", date: "2027-07-03", status: "limited" as const, statusVisible: true, remainingSeats: 4 };

  assert.equal(formatTourDepartureDate(departure.date, "en"), "July 3, 2027");
  assert.equal(formatTourDepartureDate(departure.date, "zh"), "2027 年 7 月 3 日");
  assert.equal(getTourDepartureStatusLabel(departure, "en"), "Only 4 seats left");
  assert.equal(getTourDepartureStatusLabel(departure, "zh"), "仅剩 4 席");
});

test("applies booking and inquiry rules independently of badge visibility", () => {
  const base = { id: "d1", date: "2027-07-03", statusVisible: false };

  assert.equal(isTourDepartureBookable({ ...base, status: "accepting" }), true);
  assert.equal(isTourDepartureBookable({ ...base, status: "limited", remainingSeats: 10 }), true);
  assert.equal(isTourDepartureBookable({ ...base, status: "soldOut" }), false);
  assert.equal(isTourDepartureBookable({ ...base, status: "upcoming" }), false);
  assert.equal(isTourDepartureInquiry({ ...base, status: "inquiry" }), true);
});

test("converts only complete legacy dates and does not guess missing years", () => {
  assert.deepEqual(
    parseLegacyTourDepartures("July 3, 2027\nAugust 14, 2027 (Sold Out)", ""),
    [
      { id: "legacy-2027-07-03", date: "2027-07-03", status: "accepting", statusVisible: true },
      { id: "legacy-2027-08-14", date: "2027-08-14", status: "soldOut", statusVisible: true },
    ],
  );
  assert.deepEqual(parseLegacyTourDepartures("July 3, July 17", ""), []);
});

test("requires a valid complete date and limited-seat count", () => {
  assert.match(validateTourDepartureSchedule([{ id: "x", date: "", status: "accepting", statusVisible: true }]) ?? "", /complete date/i);
  assert.match(validateTourDepartureSchedule([{ id: "x", date: "2027-07-03", status: "limited", statusVisible: true, remainingSeats: -1 }]) ?? "", /remaining seats/i);
});
