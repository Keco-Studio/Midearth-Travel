export type TourAddOnCategory = "activity" | "meal" | "service_fee";
export type TourAddOnTicketType = { id: string; label: string; localizedLabel: string; priceCents: number };
export type TourAddOn = {
  id: string; name: string; localizedName: string; category: TourAddOnCategory;
  description?: string; localizedDescription?: string;
  icon: string; required: boolean; ticketTypes: TourAddOnTicketType[];
};
export type TourAddOnSelection = { addOnId: string; ticketTypeId: string; quantity: number };
export type TourParty = { adults: number; children: number };

type PartyTicketKind = keyof TourParty;

function getPartyTicketKind(ticket: TourAddOnTicketType): PartyTicketKind | null {
  const value = `${ticket.id} ${ticket.label}`.trim().toLocaleLowerCase("en");
  if (/\badult(?:s)?\b/.test(value)) return "adults";
  if (/\bchild(?:ren)?\b/.test(value)) return "children";
  return null;
}

function getPartyCount(party: TourParty, kind: PartyTicketKind): number {
  const value = party[kind];
  return Number.isInteger(value) && value >= 0 ? value : 0;
}

export function normalizeTourAddOns(value: unknown): TourAddOn[] {
  if (!Array.isArray(value)) return [];

  return value.map((item) => {
    const addOn = item as TourAddOn;
    return {
      ...addOn,
      description: typeof addOn.description === "string" ? addOn.description.trim() : "",
      localizedDescription:
        typeof addOn.localizedDescription === "string"
          ? addOn.localizedDescription.trim()
          : "",
      ticketTypes: Array.isArray(addOn.ticketTypes)
        ? addOn.ticketTypes.map((ticket) => ({ ...ticket }))
        : [],
    };
  });
}

export function getTourAddOnDescription(
  addOn: TourAddOn,
  lang: "en" | "zh",
): string {
  const english = addOn.description?.trim() ?? "";
  if (lang === "zh") return addOn.localizedDescription?.trim() || english;
  return english;
}

export function defaultAddOnSelections(addOns: readonly TourAddOn[]): TourAddOnSelection[] {
  return addOns.filter((item) => item.required).map((item) => ({
    addOnId: item.id, ticketTypeId: item.ticketTypes[0]?.id ?? "", quantity: 1,
  })).filter((selection) => selection.ticketTypeId);
}

export function syncMandatoryAddOnSelections(
  addOns: readonly TourAddOn[],
  selections: readonly TourAddOnSelection[],
  party: TourParty,
): TourAddOnSelection[] {
  const requiredIds = new Set(
    addOns.filter((item) => item.required).map((item) => item.id),
  );
  const next = selections.filter((selection) => !requiredIds.has(selection.addOnId));

  for (const item of addOns) {
    if (!item.required) continue;

    const partyTickets = item.ticketTypes.flatMap((ticket) => {
      const kind = getPartyTicketKind(ticket);
      if (!kind) return [];
      const quantity = getPartyCount(party, kind);
      return quantity > 0
        ? [{ addOnId: item.id, ticketTypeId: ticket.id, quantity }]
        : [];
    });
    const hasPartyTickets = item.ticketTypes.some(
      (ticket) => getPartyTicketKind(ticket) !== null,
    );

    if (hasPartyTickets) {
      next.push(...partyTickets);
      for (const selection of selections) {
        if (selection.addOnId !== item.id) continue;
        const ticket = item.ticketTypes.find(
          (candidate) => candidate.id === selection.ticketTypeId,
        );
        if (ticket && getPartyTicketKind(ticket) === null) next.push(selection);
      }
      continue;
    }

    const existing = selections.filter((selection) => selection.addOnId === item.id);
    if (existing.length > 0) {
      next.push(...existing);
    } else if (item.ticketTypes[0]) {
      next.push({
        addOnId: item.id,
        ticketTypeId: item.ticketTypes[0].id,
        quantity: 1,
      });
    }
  }

  return next;
}

export function getMandatoryAddOnSelectionError(
  addOns: readonly TourAddOn[],
  selections: readonly TourAddOnSelection[],
  party: TourParty,
): string | null {
  for (const item of addOns) {
    if (!item.required) continue;

    const itemSelections = selections.filter(
      (selection) => selection.addOnId === item.id,
    );
    const partyTickets = item.ticketTypes.flatMap((ticket) => {
      const kind = getPartyTicketKind(ticket);
      return kind ? [{ ticket, kind }] : [];
    });

    if (partyTickets.length === 0) {
      if (itemSelections.length === 0) {
        return `Mandatory add-on is missing: ${item.name}`;
      }
      continue;
    }

    for (const { ticket, kind } of partyTickets) {
      const expected = getPartyCount(party, kind);
      const actual = itemSelections
        .filter((selection) => selection.ticketTypeId === ticket.id)
        .reduce((total, selection) => total + selection.quantity, 0);
      if (actual !== expected) {
        return `Mandatory add-on tickets must match the travel party: ${item.name} — ${ticket.label}`;
      }
    }
  }
  return null;
}

export function validateMandatoryAddOnSelections(
  addOns: readonly TourAddOn[],
  selections: readonly TourAddOnSelection[],
  party: TourParty,
): void {
  const error = getMandatoryAddOnSelectionError(addOns, selections, party);
  if (error) throw new Error(error);
}

export function validateAddOnSelections(addOns: readonly TourAddOn[], selections: readonly TourAddOnSelection[]): TourAddOnSelection[] {
  const byId = new Map(addOns.map((item) => [item.id, item]));
  const seen = new Set<string>();
  const normalized = selections.map((selection) => {
    const item = byId.get(selection.addOnId);
    if (!item) throw new Error("Unknown add-on");
    const selectionKey = `${item.id}:${selection.ticketTypeId}`;
    if (seen.has(selectionKey)) throw new Error("Duplicate ticket type");
    seen.add(selectionKey);
    const ticket = item.ticketTypes.find((candidate) => candidate.id === selection.ticketTypeId);
    if (!ticket) throw new Error("Unknown ticket type");
    if (!Number.isInteger(selection.quantity) || selection.quantity < 1 || selection.quantity > 99) throw new Error("Quantity must be between 1 and 99");
    return { addOnId: item.id, ticketTypeId: ticket.id, quantity: selection.quantity };
  });
  for (const item of addOns) if (item.required && !normalized.some((selection) => selection.addOnId === item.id)) throw new Error("Required add-on is missing");
  return normalized;
}

export function calculateAddOnTotal(addOns: readonly TourAddOn[], selections: readonly TourAddOnSelection[]): number {
  const byId = new Map(addOns.map((item) => [item.id, item]));
  return selections.reduce((total, selection) => {
    const item = byId.get(selection.addOnId);
    const ticket = item?.ticketTypes.find((candidate) => candidate.id === selection.ticketTypeId);
    return total + (ticket?.priceCents ?? 0) * selection.quantity;
  }, 0);
}
