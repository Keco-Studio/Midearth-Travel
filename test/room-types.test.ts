import assert from "node:assert/strict";
import test from "node:test";
import {
  getAssignedGuestCount,
  getBookingRoomSelections,
  parseRoomSelections,
} from "../src/lib/room-pricing.ts";
import * as roomPricing from "../src/lib/room-pricing.ts";
import * as packagePricing from "../src/lib/tour-package-pricing.ts";

test("builds available room choices from Pricing fares", () => {
  const getAvailableRoomTypesFromFares = (
    packagePricing as typeof packagePricing & {
      getAvailableRoomTypesFromFares?: (
        fares: ReadonlyArray<{ label: string; price: string }>,
        locale: "en" | "zh",
      ) => Array<{ type: string; occupancy: number; priceCents: number }>;
    }
  ).getAvailableRoomTypesFromFares;

  assert.equal(typeof getAvailableRoomTypesFromFares, "function");
  if (!getAvailableRoomTypesFromFares) return;

  assert.deepEqual(
    getAvailableRoomTypesFromFares([
      { label: "Single", price: "$1,200" },
      { label: "Double", price: "$1,000" },
      { label: "Triple", price: "$0" },
      { label: "Quad", price: "$800" },
      { label: "Child", price: "$500" },
    ], "en").map(({ type, occupancy, priceCents }) => ({ type, occupancy, priceCents })),
    [
      { type: "single", occupancy: 1, priceCents: 120000 },
      { type: "double", occupancy: 2, priceCents: 100000 },
      { type: "quad", occupancy: 4, priceCents: 80000 },
    ],
  );
});

test("counts assigned guests from room occupancy and quantity", () => {
  const selections = parseRoomSelections([
    { roomType: "single", quantity: 1 },
    { roomType: "double", quantity: 2 },
    { roomType: "quad", quantity: 3 },
  ]);

  assert.equal(getAssignedGuestCount(selections), 17);
});

test("builds a room assignment message only when guest capacity differs", () => {
  const getRoomAssignmentMessage = (
    roomPricing as typeof roomPricing & {
      getRoomAssignmentMessage?: (
        assignedGuests: number,
        totalGuests: number,
        locale: "en" | "zh",
      ) => string | null;
    }
  ).getRoomAssignmentMessage;

  assert.equal(typeof getRoomAssignmentMessage, "function");
  if (!getRoomAssignmentMessage) return;

  assert.equal(getRoomAssignmentMessage(4, 4, "en"), null);
  assert.equal(
    getRoomAssignmentMessage(2, 4, "en"),
    "2 of 4 guests assigned. Please assign 2 more guests.",
  );
  assert.equal(
    getRoomAssignmentMessage(6, 3, "en"),
    "6 of 3 guests assigned. Please remove 3 guests.",
  );
  assert.equal(
    getRoomAssignmentMessage(2, 3, "zh"),
    "已安排 2/3 位旅客，请再安排 1 位。",
  );
});

test("rejects duplicate and malformed room selections", () => {
  assert.throws(
    () => parseRoomSelections([
      { roomType: "single", quantity: 1 },
      { roomType: "single", quantity: 2 },
    ]),
    /duplicate/i,
  );
  assert.throws(
    () => parseRoomSelections([{ roomType: "suite", quantity: 1 }]),
    /valid room type/i,
  );
  assert.throws(
    () => parseRoomSelections([{ roomType: "double", quantity: 0 }]),
    /positive whole number/i,
  );
});

test("converts a historical room type and count into one canonical selection", () => {
  assert.deepEqual(
    getBookingRoomSelections({ roomType: "double", rooms: 2 }),
    [{ roomType: "double", quantity: 2 }],
  );
  assert.deepEqual(
    getBookingRoomSelections({ rooms: 3 }),
    [{ roomType: "double", quantity: 3 }],
  );
  assert.deepEqual(
    getBookingRoomSelections({
      roomSelections: [{ roomType: "single", quantity: 1 }, { roomType: "quad", quantity: 2 }],
      roomType: "double",
      rooms: 9,
    }),
    [{ roomType: "single", quantity: 1 }, { roomType: "quad", quantity: 2 }],
  );
});
