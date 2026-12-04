import { parseCadPriceToCents } from "./cad-price.ts";

export type TourPackageFare = {
  label: string;
  price: string;
};

export type AdultFareLabel = "Single" | "Double" | "Triple" | "Quad";

export type TourPackagePrice = {
  adultFareLabel: AdultFareLabel;
  adultUnitCents: number;
  adultTotalCents: number;
  childUnitCents: number;
  childTotalCents: number;
  totalCents: number;
  fareLabel: string;
};

export type TourPackageBreakdownItem = {
  kind: "adult" | "child";
  fareLabel: AdultFareLabel | "Child";
  quantity: number;
  unitCents: number;
  totalCents: number;
};

export type TourCheckoutTotal = {
  packagePrice: TourPackagePrice;
  tourTaxCents: number;
  roomTotalCents: number;
  addOnTotalCents: number;
  totalCents: number;
};

export function calculateTourPackagePrice(
  fares: readonly TourPackageFare[],
  adults: number,
  children: number,
): TourPackagePrice {
  if (!Number.isInteger(adults) || adults < 1) {
    throw new Error("At least one adult is required for package pricing");
  }
  if (!Number.isInteger(children) || children < 0) {
    throw new Error("Children must be zero or more for package pricing");
  }

  const adultFareLabel = getAdultFareLabel(adults);
  const adultUnitCents = requireFareCents(fares, adultFareLabel);
  const childUnitCents = children > 0 ? requireFareCents(fares, "Child") : 0;
  const adultTotalCents = adultUnitCents * adults;
  const childTotalCents = childUnitCents * children;

  return {
    adultFareLabel,
    adultUnitCents,
    adultTotalCents,
    childUnitCents,
    childTotalCents,
    totalCents: adultTotalCents + childTotalCents,
    fareLabel: children > 0 ? `${adultFareLabel} + Child` : adultFareLabel,
  };
}

export function buildTourPackageBreakdown(
  packagePrice: TourPackagePrice,
  adults: number,
  children: number,
): TourPackageBreakdownItem[] {
  const items: TourPackageBreakdownItem[] = [
    {
      kind: "adult",
      fareLabel: packagePrice.adultFareLabel,
      quantity: adults,
      unitCents: packagePrice.adultUnitCents,
      totalCents: packagePrice.adultTotalCents,
    },
  ];

  if (children > 0) {
    items.push({
      kind: "child",
      fareLabel: "Child",
      quantity: children,
      unitCents: packagePrice.childUnitCents,
      totalCents: packagePrice.childTotalCents,
    });
  }

  return items;
}

export function calculateTourCheckoutTotal(
  fares: readonly TourPackageFare[],
  adults: number,
  children: number,
  roomTotalCents: number,
  addOnTotalCents: number,
): TourCheckoutTotal {
  requireNonNegativeCents(roomTotalCents, "Room total");
  requireNonNegativeCents(addOnTotalCents, "Optional-item total");

  const packagePrice = calculateTourPackagePrice(fares, adults, children);
  const tourTaxCents = Math.round(packagePrice.totalCents * 0.13);

  return {
    packagePrice,
    tourTaxCents,
    roomTotalCents,
    addOnTotalCents,
    totalCents:
      packagePrice.totalCents
      + tourTaxCents
      + roomTotalCents
      + addOnTotalCents,
  };
}

function getAdultFareLabel(adults: number): AdultFareLabel {
  if (adults === 1) return "Single";
  if (adults === 2) return "Double";
  if (adults === 3) return "Triple";
  return "Quad";
}

function requireFareCents(
  fares: readonly TourPackageFare[],
  label: AdultFareLabel | "Child",
): number {
  const fare = fares.find(
    (candidate) => candidate.label.trim().toLowerCase() === label.toLowerCase(),
  );
  const cents = fare ? parseCadPriceToCents(fare.price) : null;

  if (cents === null || cents <= 0) {
    throw new Error(`${label} fare is not configured with a valid price`);
  }
  return cents;
}

function requireNonNegativeCents(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${label} must be a non-negative whole number of cents`);
  }
}
