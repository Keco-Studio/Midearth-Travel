export const DEFAULT_ROOM_PRICE_CENTS = 6600;

export const ROOM_TYPES = ["single", "double", "triple", "quad"] as const;

export type RoomType = (typeof ROOM_TYPES)[number];

export type RoomPrices = Record<RoomType, number>;

export type RoomSelection = {
  roomType: RoomType;
  quantity: number;
};

const roomOccupancy: Record<RoomType, number> = {
  single: 1,
  double: 2,
  triple: 3,
  quad: 4,
};

export function isRoomType(value: unknown): value is RoomType {
  return typeof value === "string" && ROOM_TYPES.includes(value as RoomType);
}

export function normalizeRoomPrices(
  value: unknown,
  legacyRoomPriceCents = DEFAULT_ROOM_PRICE_CENTS,
): RoomPrices {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {
      single: 0,
      double: normalizeRoomPriceCents(legacyRoomPriceCents),
      triple: 0,
      quad: 0,
    };
  }

  const prices = value as Partial<Record<RoomType, unknown>>;
  return Object.fromEntries(
    ROOM_TYPES.map((type) => {
      const price = prices[type];
      return [type, typeof price === "number" && Number.isSafeInteger(price) && price >= 0 ? price : 0];
    }),
  ) as RoomPrices;
}

export function getAvailableRoomTypes(prices: RoomPrices, locale: "en" | "zh") {
  return ROOM_TYPES.flatMap((type) => {
    const priceCents = prices[type];
    if (priceCents <= 0) return [];
    const occupancy = roomOccupancy[type];
    return [{
      type,
      label: getRoomTypeLabel(type, locale),
      occupancy,
      priceCents,
    }];
  });
}

export function getRoomTypeLabel(type: RoomType, locale: "en" | "zh"): string {
  const occupancy = roomOccupancy[type];
  return locale === "zh" ? `${occupancy}人间` : `${occupancy}-person room`;
}

export function getRoomTypePriceCents(prices: RoomPrices, value: unknown): number {
  if (!isRoomType(value) || prices[value] <= 0) {
    throw new Error("The selected room type is not available");
  }
  return prices[value];
}

export function parseRoomSelections(value: unknown): RoomSelection[] {
  if (!Array.isArray(value)) {
    throw new Error("Room selections must be an array");
  }

  const seen = new Set<RoomType>();
  return value.map((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      throw new Error("Each room selection must include a valid room type and quantity");
    }
    const candidate = entry as Record<string, unknown>;
    if (!isRoomType(candidate.roomType)) {
      throw new Error("Each room selection must include a valid room type");
    }
    if (seen.has(candidate.roomType)) {
      throw new Error("Duplicate room types are not allowed");
    }
    const quantity = Number(candidate.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new Error("Room quantity must be a positive whole number");
    }
    seen.add(candidate.roomType);
    return { roomType: candidate.roomType, quantity };
  });
}

export function requireAvailableRoomSelections(
  prices: RoomPrices,
  value: unknown,
): RoomSelection[] {
  const hasAvailableRooms = ROOM_TYPES.some((type) => prices[type] > 0);
  if (!hasAvailableRooms) {
    if (value === undefined || (Array.isArray(value) && value.length === 0)) return [];
    throw new Error("The selected room type is not available");
  }

  if (value === undefined) throw new Error("At least one room is required");
  const selections = parseRoomSelections(value);
  if (selections.length === 0) throw new Error("At least one room is required");
  for (const selection of selections) {
    getRoomTypePriceCents(prices, selection.roomType);
  }
  return selections;
}

export function getBookingRoomSelections(input: {
  roomSelections?: RoomSelection[];
  roomType?: RoomType;
  rooms?: number;
}): RoomSelection[] {
  if (input.roomSelections !== undefined) {
    return parseRoomSelections(input.roomSelections);
  }
  if (input.roomType !== undefined && input.rooms !== undefined) {
    return parseRoomSelections([{ roomType: input.roomType, quantity: input.rooms }]);
  }
  if (input.rooms !== undefined) {
    return parseRoomSelections([{ roomType: "double", quantity: input.rooms }]);
  }
  return [];
}

export function calculateRoomSelectionsTotal(
  prices: RoomPrices,
  selections: RoomSelection[],
): number {
  return parseRoomSelections(selections).reduce(
    (total, selection) => total + getRoomTypePriceCents(prices, selection.roomType) * selection.quantity,
    0,
  );
}

export function requireAvailableRoomSelection(
  prices: RoomPrices,
  selection: { roomType?: unknown; rooms?: number },
): number | undefined {
  const hasAvailableRooms = ROOM_TYPES.some((type) => prices[type] > 0);
  if (!hasAvailableRooms) {
    if (selection.roomType !== undefined || selection.rooms !== undefined) {
      throw new Error("The selected room type is not available");
    }
    return undefined;
  }

  if (selection.roomType === undefined || selection.rooms === undefined) {
    throw new Error("Room type and room count are required");
  }
  if (!Number.isInteger(selection.rooms) || selection.rooms < 1) {
    throw new Error("Rooms must be a positive whole number");
  }
  return getRoomTypePriceCents(prices, selection.roomType);
}

export function normalizeRoomPriceCents(value: unknown): number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
    ? value
    : DEFAULT_ROOM_PRICE_CENTS;
}

export function calculateRoomPriceTotal(
  roomPriceCents: number,
  rooms?: number,
): number {
  if (!Number.isSafeInteger(roomPriceCents) || roomPriceCents < 0) {
    throw new Error("Room price must be a non-negative whole number of cents");
  }
  if (rooms === undefined) return 0;
  if (!Number.isInteger(rooms) || rooms < 1) {
    throw new Error("Rooms must be a positive whole number");
  }

  return roomPriceCents * rooms;
}
