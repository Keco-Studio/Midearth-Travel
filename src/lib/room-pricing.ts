export const ROOM_TYPES = ["single", "double", "triple", "quad"] as const;

export type RoomType = (typeof ROOM_TYPES)[number];

export type RoomSelection = {
  roomType: RoomType;
  quantity: number;
};

export const ROOM_OCCUPANCY: Record<RoomType, number> = {
  single: 1,
  double: 2,
  triple: 3,
  quad: 4,
};

export function isRoomType(value: unknown): value is RoomType {
  return typeof value === "string" && ROOM_TYPES.includes(value as RoomType);
}

export function getRoomTypeLabel(type: RoomType, locale: "en" | "zh"): string {
  const occupancy = ROOM_OCCUPANCY[type];
  return locale === "zh" ? `${occupancy}人间` : `${occupancy}-person room`;
}

export function getRoomOccupancy(type: RoomType): number {
  return ROOM_OCCUPANCY[type];
}

export function getAssignedGuestCount(selections: readonly RoomSelection[]): number {
  return parseRoomSelections(selections).reduce(
    (total, selection) => total + ROOM_OCCUPANCY[selection.roomType] * selection.quantity,
    0,
  );
}

export function getRoomAssignmentMessage(
  assignedGuests: number,
  totalGuests: number,
  locale: "en" | "zh",
): string | null {
  if (assignedGuests === totalGuests) return null;

  const difference = Math.abs(totalGuests - assignedGuests);
  if (locale === "zh") {
    return assignedGuests < totalGuests
      ? `已安排 ${assignedGuests}/${totalGuests} 位旅客，请再安排 ${difference} 位。`
      : `已安排 ${assignedGuests}/${totalGuests} 位旅客，请减少 ${difference} 位。`;
  }

  return assignedGuests < totalGuests
    ? `${assignedGuests} of ${totalGuests} guests assigned. Please assign ${difference} more ${difference === 1 ? "guest" : "guests"}.`
    : `${assignedGuests} of ${totalGuests} guests assigned. Please remove ${difference} ${difference === 1 ? "guest" : "guests"}.`;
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
