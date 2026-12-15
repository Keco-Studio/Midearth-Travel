import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import postcss, { type Rule } from "postcss";
import * as paymentDomain from "../src/lib/payment-domain.ts";
import * as tourBookingRequest from "../src/lib/tour-booking-request.ts";
import { buildTourBookingRequest } from "../src/lib/tour-booking-request.ts";

type TourBookingValidator = (value: unknown) => {
  tourSlug: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  departureDate: string;
  adults: number;
  children: number;
  rooms?: number;
  roomType?: "single" | "double" | "triple" | "quad";
  roomSelections?: Array<{
    roomType: "single" | "double" | "triple" | "quad";
    quantity: number;
  }>;
  notes: string;
  locale: "en" | "zh";
};

test("validates the details collected before an online tour payment", () => {
  const validateTourBookingInput = (
    paymentDomain as typeof paymentDomain & {
      validateTourBookingInput?: TourBookingValidator;
    }
  ).validateTourBookingInput;

  assert.equal(typeof validateTourBookingInput, "function");
  if (!validateTourBookingInput) return;

  assert.deepEqual(
    validateTourBookingInput({
      tourSlug: " maple-leaves ",
      customerName: " Ada Lovelace ",
      customerEmail: " ada@example.com ",
      customerPhone: " 613-555-0123 ",
      departureDate: "2026-10-12",
      adults: "2",
      children: "1",
      rooms: "3",
      roomType: "triple",
      notes: " Window seats, please. ",
      locale: "zh",
    }),
    {
      tourSlug: "maple-leaves",
      customerName: "Ada Lovelace",
      customerEmail: "ada@example.com",
      customerPhone: "613-555-0123",
      departureDate: "2026-10-12",
      adults: 2,
      children: 1,
      rooms: 3,
      roomType: "triple",
      notes: "Window seats, please.",
      locale: "zh",
    },
  );

  assert.equal(
    validateTourBookingInput({
      tourSlug: "maple-leaves",
      customerName: "Ada",
      customerEmail: "ada@example.com",
      customerPhone: "613-555-0123",
      departureDate: "July 11",
      adults: 1,
      children: 0,
    }).locale,
    "en",
  );

  assert.equal(
    validateTourBookingInput({
      tourSlug: "maple-leaves",
      customerName: "Ada",
      customerEmail: "ada@example.com",
      customerPhone: "613-555-0123",
      departureDate: "July 11",
      adults: 1,
      children: 0,
      rooms: " ",
    }).rooms,
    undefined,
  );

  for (const rooms of ["0", "-1", "1.5", "two"]) {
    assert.throws(
      () => validateTourBookingInput({
        tourSlug: "maple-leaves",
        customerName: "Ada",
        customerEmail: "ada@example.com",
        customerPhone: "613-555-0123",
        departureDate: "July 11",
        adults: 1,
        children: 0,
        rooms,
      }),
      /rooms/i,
    );
  }

  assert.throws(
    () => validateTourBookingInput({
      tourSlug: "maple-leaves",
      customerName: "Ada",
      customerEmail: "ada@example.com",
      customerPhone: "613-555-0123",
      departureDate: "July 11",
      adults: 1,
      children: 0,
      rooms: "1",
    }),
    /room type/i,
  );
  assert.throws(
    () => validateTourBookingInput({
      tourSlug: "maple-leaves",
      customerName: "Ada",
      customerEmail: "ada@example.com",
      customerPhone: "613-555-0123",
      departureDate: "July 11",
      adults: 1,
      children: 0,
      roomType: "suite",
    }),
    /room type/i,
  );

  assert.throws(
    () =>
      validateTourBookingInput({
        tourSlug: "maple-leaves",
        customerName: "Ada",
        customerEmail: "ada@example.com",
        customerPhone: "613-555-0123",
        departureDate: "July 11",
        adults: 1,
        children: 0,
        locale: "fr",
      }),
    /language/i,
  );

  assert.throws(
    () =>
      validateTourBookingInput({
        tourSlug: "maple-leaves",
        customerName: "Ada",
        customerEmail: "ada@example.com",
        customerPhone: "613-555-0123",
        departureDate: "2026-10-12",
        adults: "0",
        children: "-1",
      }),
    /at least one adult/i,
  );
});

test("builds a booking request with the active language", () => {
  assert.deepEqual(
    buildTourBookingRequest(
      {
        departureDate: "2026-10-12",
        customerName: "Ada Lovelace",
        customerEmail: "ada@example.com",
        customerPhone: "613-555-0123",
        adults: "2",
        children: "1",
        rooms: "",
        roomType: "",
        notes: "Window seats, please.",
      },
      "maple-leaves",
      "zh",
    ),
    {
      tourSlug: "maple-leaves",
      departureDate: "2026-10-12",
      customerName: "Ada Lovelace",
      customerEmail: "ada@example.com",
      customerPhone: "613-555-0123",
      adults: "2",
      children: "1",
      rooms: "",
      roomType: "",
      notes: "Window seats, please.",
      locale: "zh",
    },
  );
});

test("validates multiple room quantities in one booking request", () => {
  const result = paymentDomain.validateTourBookingInput({
    tourSlug: "maple-leaves",
    customerName: "Ada",
    customerEmail: "ada@example.com",
    customerPhone: "613-555-0123",
    departureDate: "July 11",
    adults: 2,
    children: 0,
    roomSelections: [
      { roomType: "single", quantity: "1" },
      { roomType: "double", quantity: "2" },
    ],
    notes: "",
  });

  assert.deepEqual(result.roomSelections, [
    { roomType: "single", quantity: 1 },
    { roomType: "double", quantity: 2 },
  ]);
  assert.throws(
    () => paymentDomain.validateTourBookingInput({
      tourSlug: "maple-leaves",
      customerName: "Ada",
      customerEmail: "ada@example.com",
      customerPhone: "613-555-0123",
      departureDate: "July 11",
      adults: 2,
      children: 0,
      roomSelections: [{ roomType: "single", quantity: 1 }, { roomType: "single", quantity: 2 }],
    }),
    /duplicate/i,
  );
});

test("loads published CMS copy and the resolved page background for tour booking", () => {
  const route = readFileSync(
    new URL("../src/app/tours/[slug]/book/page.tsx", import.meta.url),
    "utf8",
  );
  const component = readFileSync(
    new URL("../src/components/tour/tour-booking-page.tsx", import.meta.url),
    "utf8",
  );

  assert.match(route, /loadPublishedHomeModules/);
  assert.match(route, /getHomeModule\(modules, "bookingPage"\)/);
  assert.match(route, /getPageBackgroundImage/);
  assert.match(component, /getLocalizedContent/);
  assert.match(component, /content: ContentData/);
  assert.match(component, /backgroundImage/);
});

test("preselects only known bookable structured departures and enforces them on the server", () => {
  const bookingPageSource = readFileSync(
    new URL("../src/components/tour/tour-booking-page.tsx", import.meta.url),
    "utf8",
  );
  const bookingRouteSource = readFileSync(
    new URL("../src/app/tours/[slug]/book/page.tsx", import.meta.url),
    "utf8",
  );
  const apiSource = readFileSync(
    new URL("../src/app/api/bookings/route.ts", import.meta.url),
    "utf8",
  );

  assert.match(bookingPageSource, /initialDeparture\?: string/);
  assert.match(
    bookingRouteSource,
    /searchParams: Promise<\{ departure\?: string \| string\[\] \}>/,
  );
  assert.match(bookingRouteSource, /initialDeparture=\{departure\}/);
  assert.match(apiSource, /tour\.departureSchedule/);
});

test("keeps room selection rows free of a card shell", () => {
  const css = readFileSync(
    new URL(
      "../src/components/tour/tour-booking-page.module.css",
      import.meta.url,
    ),
    "utf8",
  );
  const root = postcss.parse(css);
  const roomSelectionRow = root.nodes.find(
    (node): node is Rule =>
      node.type === "rule" && node.selector === ".roomSelectionRow",
  );

  assert.ok(roomSelectionRow, "expected .roomSelectionRow CSS rule");

  const declarations = new Map(
    roomSelectionRow.nodes
      .filter((node) => node.type === "decl")
      .map((node) => [node.prop, node.value]),
  );

  assert.equal(declarations.has("background"), false);
  assert.equal(declarations.has("border"), false);
  assert.equal(declarations.has("border-radius"), false);
  assert.equal(declarations.has("padding"), false);
});

test("routes Stripe checkout through the payment result flow", () => {
  const route = readFileSync(
    new URL("../src/app/api/checkout/route.ts", import.meta.url),
    "utf8",
  );

  assert.match(route, /createCheckoutReturnUrls\(\{/);
  assert.match(route, /success_url:\s*returnUrls\.successUrl/);
  assert.match(route, /cancel_url:\s*returnUrls\.cancelUrl/);
});

test("uses Pricing fares without adding a separate room price", () => {
  const component = readFileSync(
    new URL("../src/components/tour/tour-booking-page.tsx", import.meta.url),
    "utf8",
  );
  const route = readFileSync(
    new URL("../src/app/api/checkout/route.ts", import.meta.url),
    "utf8",
  );

  assert.match(component, /getAvailableRoomTypesFromFares/);
  assert.doesNotMatch(component, /roomTotalCents/);
  assert.doesNotMatch(component, /Room price/);
  assert.match(route, /loadBookingById/);
  assert.doesNotMatch(route, /calculateRoomSelectionsTotal/);
});

test("shows the child age hint and defers room assignment errors until submit", () => {
  const component = readFileSync(
    new URL("../src/components/tour/tour-booking-page.tsx", import.meta.url),
    "utf8",
  );

  assert.match(component, /12 years old and under/);
  assert.match(component, /12岁及以下/);
  assert.match(component, /hideRoomSelection/);
  assert.doesNotMatch(component, /styles\.roomAssignmentError/);
});

test("allows a review attempt for a room mismatch but blocks matched rooms without pricing", () => {
  const getTourBookingReviewGate = (
    tourBookingRequest as typeof tourBookingRequest & {
      getTourBookingReviewGate?: (input: {
        departureIsBookable: boolean;
        checkoutAvailable: boolean;
        roomChoicesAvailable: boolean;
        roomAssignmentMessage: string | null;
      }) => { canContinue: boolean; submissionError: string | null };
    }
  ).getTourBookingReviewGate;

  assert.equal(typeof getTourBookingReviewGate, "function");
  if (!getTourBookingReviewGate) return;

  assert.deepEqual(
    getTourBookingReviewGate({
      departureIsBookable: true,
      checkoutAvailable: false,
      roomChoicesAvailable: true,
      roomAssignmentMessage: "2 of 4 guests assigned. Please assign 2 more guests.",
    }),
    {
      canContinue: true,
      submissionError: "2 of 4 guests assigned. Please assign 2 more guests.",
    },
  );
  assert.deepEqual(
    getTourBookingReviewGate({
      departureIsBookable: true,
      checkoutAvailable: false,
      roomChoicesAvailable: true,
      roomAssignmentMessage: null,
    }),
    { canContinue: false, submissionError: null },
  );
  assert.deepEqual(
    getTourBookingReviewGate({
      departureIsBookable: true,
      checkoutAvailable: true,
      roomChoicesAvailable: true,
      roomAssignmentMessage: null,
    }),
    { canContinue: true, submissionError: null },
  );
  assert.deepEqual(
    getTourBookingReviewGate({
      departureIsBookable: false,
      checkoutAvailable: true,
      roomChoicesAvailable: true,
      roomAssignmentMessage: "room mismatch",
    }),
    { canContinue: false, submissionError: null },
  );
  assert.deepEqual(
    getTourBookingReviewGate({
      departureIsBookable: true,
      checkoutAvailable: false,
      roomChoicesAvailable: false,
      roomAssignmentMessage: "0 of 2 guests assigned. Please assign 2 more guests.",
    }),
    { canContinue: false, submissionError: null },
  );
});

test("keeps room subtotals out of the room selection rows", () => {
  const component = readFileSync(
    new URL("../src/components/tour/tour-booking-page.tsx", import.meta.url),
    "utf8",
  );

  assert.doesNotMatch(component, /roomSubtotals/);
  assert.doesNotMatch(component, /Room subtotal/);
  assert.doesNotMatch(component, /房型小计/);
});

test("keeps the Rooms field compact without a per-room helper line", () => {
  const component = readFileSync(
    new URL("../src/components/tour/tour-booking-page.tsx", import.meta.url),
    "utf8",
  );

  assert.doesNotMatch(component, /styles\.fieldHint/);
});

test("keeps mandatory add-ons visible and validates them before checkout", () => {
  const component = readFileSync(
    new URL("../src/components/tour/tour-booking-page.tsx", import.meta.url),
    "utf8",
  );
  const checkoutRoute = readFileSync(
    new URL("../src/app/api/checkout/route.ts", import.meta.url),
    "utf8",
  );

  assert.match(component, /item\.required \|\| selected\.length > 0/);
  assert.match(component, /syncMandatoryAddOnSelections/);
  assert.match(component, /getMandatoryAddOnSelectionError/);
  assert.match(checkoutRoute, /validateMandatoryAddOnSelections/);
  assert.match(checkoutRoute, /saveBookingAddOnSelections/);
});

test("only add-on checkboxes toggle item and ticket selections", () => {
  const component = readFileSync(
    new URL("../src/components/tour/tour-booking-page.tsx", import.meta.url),
    "utf8",
  );

  assert.match(
    component,
    /className=\{styles\.addOnCheck\}><input type="checkbox"/,
  );
  assert.match(
    component,
    /className=\{styles\.addOnTicketLabel\}><input type="checkbox"/,
  );
  assert.doesNotMatch(
    component,
    /<label className=\{styles\.addOnCheck\}>/,
  );
  assert.doesNotMatch(
    component,
    /<label><input type="checkbox" checked=\{Boolean\(choice\)\}/,
  );
});

test("keeps add-on quantity and total columns inside the booking card", () => {
  const css = readFileSync(
    new URL(
      "../src/components/tour/tour-booking-page.module.css",
      import.meta.url,
    ),
    "utf8",
  );
  const root = postcss.parse(css);
  let ticketRow: Rule | undefined;
  let mobileTicketRow: Rule | undefined;

  root.walkRules(".addOnTicketRow", (rule) => {
    if (rule.parent?.type === "atrule") mobileTicketRow = rule;
    else ticketRow = rule;
  });

  assert.ok(ticketRow, "expected desktop add-on ticket row styles");
  assert.equal(
    ticketRow.nodes.find(
      (node) => node.type === "decl" && node.prop === "grid-template-columns",
    )?.value,
    "minmax(130px, 1fr) 64px max-content",
  );
  assert.ok(mobileTicketRow, "expected a stacked mobile add-on ticket row");
  assert.equal(
    mobileTicketRow.nodes.find(
      (node) => node.type === "decl" && node.prop === "grid-template-columns",
    )?.value,
    "minmax(0, 1fr) 64px",
  );
});

test("shows an independent quantity for every configured room type", () => {
  const component = readFileSync(
    new URL("../src/components/tour/tour-booking-page.tsx", import.meta.url),
    "utf8",
  );
  const bookingRoute = readFileSync(
    new URL("../src/app/api/bookings/route.ts", import.meta.url),
    "utf8",
  );
  const checkoutRoute = readFileSync(
    new URL("../src/app/api/checkout/route.ts", import.meta.url),
    "utf8",
  );

  assert.match(component, /getAvailableRoomTypes/);
  assert.match(component, /roomQuantities/);
  assert.match(bookingRoute, /calculateTourPackagePrice/);
  assert.match(checkoutRoute, /calculateTourCheckoutTotal[\s\S]*roomSelections/);
});
