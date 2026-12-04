import test from "node:test";
import assert from "node:assert/strict";
import {
  getFareAmountInCents,
  getPaymentStatusForCheckoutEvent,
  normalizeCurrency,
  validateCheckoutInput,
} from "../src/lib/payment-domain.ts";
import * as paymentDomain from "../src/lib/payment-domain.ts";

type TourPackagePrice = {
  adultFareLabel: "Single" | "Double" | "Triple" | "Quad";
  adultUnitCents: number;
  adultTotalCents: number;
  childUnitCents: number;
  childTotalCents: number;
  totalCents: number;
  fareLabel: string;
};

type CalculateTourPackagePrice = (
  fares: ReadonlyArray<{ label: string; price: string }>,
  adults: number,
  children: number,
) => TourPackagePrice;

type CalculateTourCheckoutTotal = (
  fares: ReadonlyArray<{ label: string; price: string }>,
  adults: number,
  children: number,
  roomTotalCents: number,
  addOnTotalCents: number,
) => {
  packagePrice: TourPackagePrice;
  tourTaxCents: number;
  roomTotalCents: number;
  addOnTotalCents: number;
  totalCents: number;
};

type TourPackageBreakdown = Array<{
  kind: "adult" | "child";
  fareLabel: "Single" | "Double" | "Triple" | "Quad" | "Child";
  quantity: number;
  unitCents: number;
  totalCents: number;
}>;

type BuildTourPackageBreakdown = (
  packagePrice: TourPackagePrice,
  adults: number,
  children: number,
) => TourPackageBreakdown;

function getTourPackageCalculator(): CalculateTourPackagePrice | undefined {
  return (
    paymentDomain as typeof paymentDomain & {
      calculateTourPackagePrice?: CalculateTourPackagePrice;
    }
  ).calculateTourPackagePrice;
}

function getTourCheckoutCalculator(): CalculateTourCheckoutTotal | undefined {
  return (
    paymentDomain as typeof paymentDomain & {
      calculateTourCheckoutTotal?: CalculateTourCheckoutTotal;
    }
  ).calculateTourCheckoutTotal;
}

function getTourPackageBreakdownBuilder(): BuildTourPackageBreakdown | undefined {
  return (
    paymentDomain as typeof paymentDomain & {
      buildTourPackageBreakdown?: BuildTourPackageBreakdown;
    }
  ).buildTourPackageBreakdown;
}

test("parses a CAD fare into cents and normalizes its currency", () => {
  assert.equal(getFareAmountInCents("$1,699"), 169900);
  assert.equal(normalizeCurrency("CAD"), "cad");
});

test("rejects malformed or non-positive fare values", () => {
  assert.throws(() => getFareAmountInCents("Call for quote"), /valid fare/i);
  assert.throws(() => getFareAmountInCents("$0"), /greater than zero/i);
});

test("prices adults by the Single, Double, Triple, and Quad party tiers", () => {
  const calculateTourPackagePrice = getTourPackageCalculator();

  assert.equal(typeof calculateTourPackagePrice, "function");
  if (!calculateTourPackagePrice) return;

  const fares = [
    { label: "Single", price: "$1,200" },
    { label: "Double", price: "$1,000" },
    { label: "Triple", price: "$900" },
    { label: "Quad", price: "$800" },
    { label: "Child", price: "$500" },
  ];
  const cases = [
    { adults: 1, wantLabel: "Single", wantUnit: 120000, wantTotal: 120000 },
    { adults: 2, wantLabel: "Double", wantUnit: 100000, wantTotal: 200000 },
    { adults: 3, wantLabel: "Triple", wantUnit: 90000, wantTotal: 270000 },
    { adults: 4, wantLabel: "Quad", wantUnit: 80000, wantTotal: 320000 },
    { adults: 5, wantLabel: "Quad", wantUnit: 80000, wantTotal: 400000 },
  ] as const;

  for (const testCase of cases) {
    const result = calculateTourPackagePrice(fares, testCase.adults, 0);

    assert.equal(result.adultFareLabel, testCase.wantLabel);
    assert.equal(result.adultUnitCents, testCase.wantUnit);
    assert.equal(result.adultTotalCents, testCase.wantTotal);
    assert.equal(result.totalCents, testCase.wantTotal);
  }
});

test("adds one Child fare for every child in the travel party", () => {
  const calculateTourPackagePrice = getTourPackageCalculator();

  assert.equal(typeof calculateTourPackagePrice, "function");
  if (!calculateTourPackagePrice) return;

  const fares = [
    { label: "Quad", price: "$800" },
    { label: "Child", price: "$500" },
  ];

  assert.deepEqual(calculateTourPackagePrice(fares, 5, 2), {
    adultFareLabel: "Quad",
    adultUnitCents: 80000,
    adultTotalCents: 400000,
    childUnitCents: 50000,
    childTotalCents: 100000,
    totalCents: 500000,
    fareLabel: "Quad + Child",
  });
  assert.throws(
    () => calculateTourPackagePrice([{ label: "Quad", price: "$800" }], 5, 1),
    /child.*not configured/i,
  );
});

test("builds adult and child rows for the package price breakdown", () => {
  const buildTourPackageBreakdown = getTourPackageBreakdownBuilder();

  assert.equal(typeof buildTourPackageBreakdown, "function");
  if (!buildTourPackageBreakdown) return;

  const packagePrice: TourPackagePrice = {
    adultFareLabel: "Quad",
    adultUnitCents: 98500,
    adultTotalCents: 492500,
    childUnitCents: 50000,
    childTotalCents: 100000,
    totalCents: 592500,
    fareLabel: "Quad + Child",
  };

  assert.deepEqual(buildTourPackageBreakdown(packagePrice, 5, 2), [
    {
      kind: "adult",
      fareLabel: "Quad",
      quantity: 5,
      unitCents: 98500,
      totalCents: 492500,
    },
    {
      kind: "child",
      fareLabel: "Child",
      quantity: 2,
      unitCents: 50000,
      totalCents: 100000,
    },
  ]);
  assert.deepEqual(buildTourPackageBreakdown(packagePrice, 5, 0), [
    {
      kind: "adult",
      fareLabel: "Quad",
      quantity: 5,
      unitCents: 98500,
      totalCents: 492500,
    },
  ]);
});

test("taxes the party package before adding room and optional-item totals", () => {
  const calculateTourCheckoutTotal = getTourCheckoutCalculator();

  assert.equal(typeof calculateTourCheckoutTotal, "function");
  if (!calculateTourCheckoutTotal) return;

  const result = calculateTourCheckoutTotal(
    [
      { label: "Quad", price: "$800" },
      { label: "Child", price: "$500" },
    ],
    5,
    2,
    16600,
    2000,
  );

  assert.equal(result.packagePrice.totalCents, 500000);
  assert.equal(result.tourTaxCents, 65000);
  assert.equal(result.roomTotalCents, 16600);
  assert.equal(result.addOnTotalCents, 2000);
  assert.equal(result.totalCents, 583600);
});

test("adds the configured room price once for every requested room", () => {
  const calculateRoomPriceTotal = (
    paymentDomain as typeof paymentDomain & {
      calculateRoomPriceTotal?: (roomPriceCents: number, rooms?: number) => number;
    }
  ).calculateRoomPriceTotal;

  assert.equal(typeof calculateRoomPriceTotal, "function");
  if (!calculateRoomPriceTotal) return;

  assert.equal(calculateRoomPriceTotal(6600, 2), 13200);
  assert.equal(calculateRoomPriceTotal(6600, undefined), 0);
  assert.throws(() => calculateRoomPriceTotal(6600, 1.5), /rooms/i);
});

test("maps Stripe Checkout outcomes to internal payment states", () => {
  assert.equal(getPaymentStatusForCheckoutEvent("checkout.session.completed", "paid"), "paid");
  assert.equal(getPaymentStatusForCheckoutEvent("checkout.session.completed", "unpaid"), null);
  assert.equal(getPaymentStatusForCheckoutEvent("checkout.session.completed", "no_payment_required"), null);
  assert.equal(getPaymentStatusForCheckoutEvent("checkout.session.async_payment_failed"), "failed");
  assert.equal(getPaymentStatusForCheckoutEvent("checkout.session.expired"), "failed");
  assert.equal(getPaymentStatusForCheckoutEvent("customer.created"), null);
});

test("validates checkout input without accepting arbitrary values", () => {
  assert.deepEqual(
    validateCheckoutInput({
      tourSlug: "tour",
      fareLabel: "Adult",
      paymentType: "full",
      customerEmail: "traveler@example.com",
      bookingId: "booking-123",
    }),
    { tourSlug: "tour", fareLabel: "Adult", paymentType: "full", customerEmail: "traveler@example.com", bookingId: "booking-123" },
  );
  assert.throws(() => validateCheckoutInput({ tourSlug: "tour", fareLabel: "Adult", paymentType: "full", customerEmail: "bad" }), /valid customer email/i);
  assert.throws(
    () => validateCheckoutInput({ tourSlug: "tour", fareLabel: "Adult", paymentType: "full", customerEmail: "traveler@example.com" }),
    /booking/i,
  );
});

test("uses the checkout request origin for Stripe return URLs", () => {
  const resolveCheckoutSiteUrl = (
    paymentDomain as typeof paymentDomain & {
      resolveCheckoutSiteUrl?: (requestUrl: string) => string;
    }
  ).resolveCheckoutSiteUrl;

  assert.equal(typeof resolveCheckoutSiteUrl, "function");
  if (!resolveCheckoutSiteUrl) return;

  assert.equal(
    resolveCheckoutSiteUrl("https://midearth-travel-zeta.vercel.app/api/checkout"),
    "https://midearth-travel-zeta.vercel.app",
  );
  assert.equal(
    resolveCheckoutSiteUrl("http://localhost:3000/api/checkout"),
    "http://localhost:3000",
  );
});

test("routes a completed Stripe checkout through the success page", () => {
  const createCheckoutReturnUrls = (
    paymentDomain as typeof paymentDomain & {
      createCheckoutReturnUrls?: (input: {
        requestUrl: string;
        tourSlug: string;
        paymentId: string;
      }) => { successUrl: string; cancelUrl: string };
    }
  ).createCheckoutReturnUrls;

  assert.equal(typeof createCheckoutReturnUrls, "function");
  if (!createCheckoutReturnUrls) return;

  assert.deepEqual(
    createCheckoutReturnUrls({
      requestUrl: "https://midearth-travel-zeta.vercel.app/api/checkout",
      tourSlug: "northern lights",
      paymentId: "pay_123",
    }),
    {
      successUrl:
        "https://midearth-travel-zeta.vercel.app/payment/success?tour=northern%20lights&session_id={CHECKOUT_SESSION_ID}",
      cancelUrl:
        "https://midearth-travel-zeta.vercel.app/tours/northern%20lights?payment=cancelled&payment_id=pay_123",
    },
  );
});

test("returns from the payment result to the original tour", () => {
  const getPaymentReturnHref = (
    paymentDomain as typeof paymentDomain & {
      getPaymentReturnHref?: (tourSlug: string | string[] | undefined) => string;
    }
  ).getPaymentReturnHref;

  assert.equal(typeof getPaymentReturnHref, "function");
  if (!getPaymentReturnHref) return;

  assert.equal(getPaymentReturnHref("northern lights"), "/tours/northern%20lights");
  assert.equal(getPaymentReturnHref(undefined), "/tours");
  assert.equal(getPaymentReturnHref(["tour-one", "tour-two"]), "/tours");
});
