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
  roomSelections?: ReadonlyArray<{
    roomType: "single" | "double" | "triple" | "quad";
    quantity: number;
  }>,
) => TourPackagePrice;

type CalculateTourCheckoutTotal = (
  fares: ReadonlyArray<{ label: string; price: string }>,
  adults: number,
  children: number,
  addOnTotalCents: number,
  roomSelections?: ReadonlyArray<{
    roomType: "single" | "double" | "triple" | "quad";
    quantity: number;
  }>,
) => {
  packagePrice: TourPackagePrice;
  tourTaxCents: number;
  addOnTotalCents: number;
  totalCents: number;
};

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

test("uses total travellers for the direct-pricing tier when room selection is hidden", () => {
  const calculateTourPackagePrice = getTourPackageCalculator();

  assert.equal(typeof calculateTourPackagePrice, "function");
  if (!calculateTourPackagePrice) return;

  const result = calculateTourPackagePrice([
    { label: "Triple", price: "$900" },
    { label: "Quad", price: "$800" },
    { label: "Child", price: "$500" },
  ], 3, 1);

  assert.equal(result.adultFareLabel, "Quad");
  assert.equal(result.adultTotalCents, 240000);
  assert.equal(result.childTotalCents, 50000);
  assert.equal(result.totalCents, 290000);
});

test("prices a selected room by its adult fare while children always use Child", () => {
  const calculateTourPackagePrice = getTourPackageCalculator();

  assert.equal(typeof calculateTourPackagePrice, "function");
  if (!calculateTourPackagePrice) return;

  const result = calculateTourPackagePrice([
    { label: "Single", price: "$1,200" },
    { label: "Triple", price: "$900" },
    { label: "Quad", price: "$800" },
    { label: "Child", price: "$500" },
  ], 3, 1, [{ roomType: "quad", quantity: 1 }]);

  assert.equal(result.adultFareLabel, "Quad");
  assert.equal(result.adultTotalCents, 240000);
  assert.equal(result.childTotalCents, 50000);
  assert.equal(result.totalCents, 290000);
});

test("assigns children to the highest-occupancy selected room first", () => {
  const calculateTourPackagePrice = getTourPackageCalculator();

  assert.equal(typeof calculateTourPackagePrice, "function");
  if (!calculateTourPackagePrice) return;

  const result = calculateTourPackagePrice([
    { label: "Single", price: "$1,200" },
    { label: "Triple", price: "$900" },
    { label: "Child", price: "$500" },
  ], 3, 1, [
    { roomType: "single", quantity: 1 },
    { roomType: "triple", quantity: 1 },
  ]);

  assert.equal(result.adultTotalCents, 300000);
  assert.equal(result.childTotalCents, 50000);
  assert.equal(result.totalCents, 350000);
});

test("requires selected room capacity to equal the travel party", () => {
  const calculateTourPackagePrice = getTourPackageCalculator();

  assert.equal(typeof calculateTourPackagePrice, "function");
  if (!calculateTourPackagePrice) return;

  const fares = [
    { label: "Double", price: "$1,000" },
    { label: "Quad", price: "$800" },
    { label: "Child", price: "$500" },
  ];
  assert.throws(
    () => calculateTourPackagePrice(fares, 4, 0, [{ roomType: "double", quantity: 1 }]),
    /2 of 4 guests assigned.*2 more guests/i,
  );
  assert.throws(
    () => calculateTourPackagePrice(fares, 2, 0, [{ roomType: "quad", quantity: 1 }]),
    /4 of 2 guests assigned.*remove 2 guests/i,
  );
});

test("taxes the room-based package without adding a separate room price", () => {
  const calculateTourCheckoutTotal = getTourCheckoutCalculator();

  assert.equal(typeof calculateTourCheckoutTotal, "function");
  if (!calculateTourCheckoutTotal) return;

  const result = calculateTourCheckoutTotal(
    [
      { label: "Quad", price: "$800" },
      { label: "Child", price: "$500" },
    ],
    3,
    1,
    2000,
    [{ roomType: "quad", quantity: 1 }],
  );

  assert.equal(result.packagePrice.totalCents, 290000);
  assert.equal(result.tourTaxCents, 37700);
  assert.equal(result.addOnTotalCents, 2000);
  assert.equal(result.totalCents, 329700);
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
