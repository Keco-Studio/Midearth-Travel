import { parseCadPriceToCents } from "./cad-price.ts";
import {
  getAssignedGuestCount,
  getRoomOccupancy,
  getRoomTypeLabel,
  parseRoomSelections,
  ROOM_TYPES,
  type RoomSelection,
  type RoomType,
} from "./room-pricing.ts";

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
  roomType?: RoomType;
  roomQuantity?: number;
  quantity: number;
  unitCents: number;
  totalCents: number;
};

export type TourCheckoutTotal = {
  packagePrice: TourPackagePrice;
  tourTaxCents: number;
  addOnTotalCents: number;
  totalCents: number;
};

export function getAvailableRoomTypesFromFares(
  fares: readonly TourPackageFare[],
  locale: "en" | "zh",
) {
  return ROOM_TYPES.flatMap((type) => {
    const fareLabel = toAdultFareLabel(type);
    const fare = findFareCents(fares, fareLabel);
    if (fare === null || fare <= 0) return [];
    return [{
      type,
      label: getRoomTypeLabel(type, locale),
      occupancy: getRoomOccupancy(type),
      priceCents: fare,
    }];
  });
}

export function calculateTourPackagePrice(
  fares: readonly TourPackageFare[],
  adults: number,
  children: number,
  roomSelections?: readonly RoomSelection[],
): TourPackagePrice {
  if (!Number.isInteger(adults) || adults < 1) {
    throw new Error("At least one adult is required for package pricing");
  }
  if (!Number.isInteger(children) || children < 0) {
    throw new Error("Children must be zero or more for package pricing");
  }

  const breakdown = buildTourPackageBreakdownFromFares(
    fares,
    adults,
    children,
    roomSelections,
  );
  const adultRows = breakdown.filter((item) => item.kind === "adult");
  const childRows = breakdown.filter((item) => item.kind === "child");
  const adultFareLabel = adultRows.at(-1)?.fareLabel as AdultFareLabel;
  const adultUnitCents = adultRows.at(-1)?.unitCents ?? 0;
  const adultTotalCents = adultRows.reduce((total, item) => total + item.totalCents, 0);
  const childUnitCents = childRows[0]?.unitCents ?? 0;
  const childTotalCents = childRows.reduce((total, item) => total + item.totalCents, 0);
  const fareLabels = [...new Set(breakdown.map((item) => item.fareLabel))];

  return {
    adultFareLabel,
    adultUnitCents,
    adultTotalCents,
    childUnitCents,
    childTotalCents,
    totalCents: adultTotalCents + childTotalCents,
    fareLabel: fareLabels.join(" + "),
  };
}

export function buildTourPackageBreakdownFromFares(
  fares: readonly TourPackageFare[],
  adults: number,
  children: number,
  roomSelections?: readonly RoomSelection[],
): TourPackageBreakdownItem[] {
  if (!Number.isInteger(adults) || adults < 1) {
    throw new Error("At least one adult is required for package pricing");
  }
  if (!Number.isInteger(children) || children < 0) {
    throw new Error("Children must be zero or more for package pricing");
  }

  if (roomSelections === undefined) {
    const adultFareLabel = getAdultFareLabel(adults + children);
    const adultUnitCents = requireFareCents(fares, adultFareLabel);
    const result: TourPackageBreakdownItem[] = [{
      kind: "adult",
      fareLabel: adultFareLabel,
      quantity: adults,
      unitCents: adultUnitCents,
      totalCents: adultUnitCents * adults,
    }];
    if (children > 0) {
      const childUnitCents = requireFareCents(fares, "Child");
      result.push({
        kind: "child",
        fareLabel: "Child",
        quantity: children,
        unitCents: childUnitCents,
        totalCents: childUnitCents * children,
      });
    }
    return result;
  }

  const selections = parseRoomSelections(roomSelections);
  const totalGuests = adults + children;
  const assignedGuests = getAssignedGuestCount(selections);
  if (assignedGuests !== totalGuests) {
    const difference = Math.abs(totalGuests - assignedGuests);
    if (assignedGuests < totalGuests) {
      throw new Error(
        `${assignedGuests} of ${totalGuests} guests assigned. Please assign ${difference} more ${difference === 1 ? "guest" : "guests"}.`,
      );
    }
    throw new Error(
      `${assignedGuests} of ${totalGuests} guests assigned. Please remove ${difference} ${difference === 1 ? "guest" : "guests"}.`,
    );
  }

  let childrenRemaining = children;
  const result: TourPackageBreakdownItem[] = [];
  const largestRoomsFirst = [...selections].sort(
    (left, right) => getRoomOccupancy(right.roomType) - getRoomOccupancy(left.roomType),
  );
  for (const selection of largestRoomsFirst) {
    const capacity = getRoomOccupancy(selection.roomType) * selection.quantity;
    const childQuantity = Math.min(childrenRemaining, capacity);
    const adultQuantity = capacity - childQuantity;
    const fareLabel = toAdultFareLabel(selection.roomType);
    const adultUnitCents = requireFareCents(fares, fareLabel);
    if (adultQuantity > 0) {
      result.push({
        kind: "adult",
        fareLabel,
        roomType: selection.roomType,
        roomQuantity: selection.quantity,
        quantity: adultQuantity,
        unitCents: adultUnitCents,
        totalCents: adultUnitCents * adultQuantity,
      });
    }
    if (childQuantity > 0) {
      const childUnitCents = requireFareCents(fares, "Child");
      result.push({
        kind: "child",
        fareLabel: "Child",
        roomType: selection.roomType,
        roomQuantity: selection.quantity,
        quantity: childQuantity,
        unitCents: childUnitCents,
        totalCents: childUnitCents * childQuantity,
      });
      childrenRemaining -= childQuantity;
    }
  }
  return result;
}

export function calculateTourCheckoutTotal(
  fares: readonly TourPackageFare[],
  adults: number,
  children: number,
  addOnTotalCents: number,
  roomSelections?: readonly RoomSelection[],
): TourCheckoutTotal {
  requireNonNegativeCents(addOnTotalCents, "Optional-item total");

  const packagePrice = calculateTourPackagePrice(fares, adults, children, roomSelections);
  const tourTaxCents = Math.round(packagePrice.totalCents * 0.13);

  return {
    packagePrice,
    tourTaxCents,
    addOnTotalCents,
    totalCents:
      packagePrice.totalCents
      + tourTaxCents
      + addOnTotalCents,
  };
}

function getAdultFareLabel(adults: number): AdultFareLabel {
  if (adults === 1) return "Single";
  if (adults === 2) return "Double";
  if (adults === 3) return "Triple";
  return "Quad";
}

function toAdultFareLabel(type: RoomType): AdultFareLabel {
  return `${type[0].toUpperCase()}${type.slice(1)}` as AdultFareLabel;
}

function findFareCents(
  fares: readonly TourPackageFare[],
  label: AdultFareLabel | "Child",
): number | null {
  const fare = fares.find(
    (candidate) => candidate.label.trim().toLowerCase() === label.toLowerCase(),
  );
  return fare ? parseCadPriceToCents(fare.price) : null;
}

function requireFareCents(
  fares: readonly TourPackageFare[],
  label: AdultFareLabel | "Child",
): number {
  const cents = findFareCents(fares, label);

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
