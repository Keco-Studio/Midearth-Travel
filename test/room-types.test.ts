import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateRoomSelectionsTotal,
  getBookingRoomSelections,
  getAvailableRoomTypes,
  getRoomTypePriceCents,
  normalizeRoomPrices,
  requireAvailableRoomSelection,
  requireAvailableRoomSelections,
} from "../src/lib/room-pricing.ts";

test("migrates the legacy room price to a two-person room", () => {
  assert.deepEqual(normalizeRoomPrices(undefined, 6600), {
    single: 0,
    double: 6600,
    triple: 0,
    quad: 0,
  });
});

test("only exposes room types with a positive configured price", () => {
  const prices = normalizeRoomPrices({
    single: 9900,
    double: 0,
    triple: 12900,
    quad: 0,
  });

  assert.deepEqual(getAvailableRoomTypes(prices, "zh"), [
    { type: "single", label: "1人间", occupancy: 1, priceCents: 9900 },
    { type: "triple", label: "3人间", occupancy: 3, priceCents: 12900 },
  ]);
});

test("rejects a room type whose configured price is zero", () => {
  const prices = normalizeRoomPrices({
    single: 9900,
    double: 0,
    triple: 0,
    quad: 0,
  });

  assert.equal(getRoomTypePriceCents(prices, "single"), 9900);
  assert.throws(() => getRoomTypePriceCents(prices, "double"), /room type/i);
  assert.throws(() => getRoomTypePriceCents(prices, "suite"), /room type/i);
});

test("requires room type and count when a tour offers rooms", () => {
  const prices = normalizeRoomPrices({
    single: 9900,
    double: 6600,
    triple: 0,
    quad: 0,
  });

  assert.equal(
    requireAvailableRoomSelection(prices, { roomType: "double", rooms: 2 }),
    6600,
  );
  assert.throws(
    () => requireAvailableRoomSelection(prices, {}),
    /room type and room count/i,
  );
});

test("allows no room selection when every configured room price is zero", () => {
  const prices = normalizeRoomPrices({ single: 0, double: 0, triple: 0, quad: 0 });

  assert.equal(requireAvailableRoomSelection(prices, {}), undefined);
});

test("validates several available room types and totals every quantity", () => {
  const prices = normalizeRoomPrices({
    single: 10000,
    double: 6600,
    triple: 5000,
    quad: 4000,
  });
  const selections = [
    { roomType: "single", quantity: 1 },
    { roomType: "double", quantity: 2 },
    { roomType: "quad", quantity: 3 },
  ];

  assert.deepEqual(requireAvailableRoomSelections(prices, selections), selections);
  assert.equal(calculateRoomSelectionsTotal(prices, selections), 35200);
});

test("rejects empty, duplicate, malformed, and unavailable room selections", () => {
  const prices = normalizeRoomPrices({ single: 10000, double: 6600, triple: 0, quad: 0 });

  assert.throws(() => requireAvailableRoomSelections(prices, []), /at least one room/i);
  assert.throws(
    () => requireAvailableRoomSelections(prices, [
      { roomType: "single", quantity: 1 },
      { roomType: "single", quantity: 2 },
    ]),
    /duplicate/i,
  );
  assert.throws(
    () => requireAvailableRoomSelections(prices, [{ roomType: "triple", quantity: 1 }]),
    /not available/i,
  );
  assert.throws(
    () => requireAvailableRoomSelections(prices, [{ roomType: "double", quantity: 0 }]),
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
