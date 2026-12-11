import test from "node:test";
import assert from "node:assert/strict";
import * as tourAddOns from "../src/lib/tour-add-ons.ts";
import {
  defaultAddOnSelections,
  calculateAddOnTotal,
  getMandatoryAddOnSelectionError,
  syncMandatoryAddOnSelections,
  validateAddOnSelections,
  validateMandatoryAddOnSelections,
  type TourAddOn,
} from "../src/lib/tour-add-ons.ts";

const addOns: TourAddOn[] = [{
  id: "cruise", name: "River Cruise", localizedName: "河流游船", category: "activity", icon: "ticket", required: false,
  ticketTypes: [{ id: "adult", label: "Adult", localizedLabel: "成人", priceCents: 3000 }],
}, {
  id: "fee", name: "Service Fee", localizedName: "服务费", category: "service_fee", icon: "fee", required: true,
  ticketTypes: [{ id: "adult", label: "Adult", localizedLabel: "成人", priceCents: 1000 }],
}];

test("defaults required add-ons selected and optional add-ons unchecked", () => {
  assert.deepEqual(defaultAddOnSelections(addOns), [{ addOnId: "fee", ticketTypeId: "adult", quantity: 1 }]);
});

test("validates selections and calculates configured tax-inclusive total", () => {
  const selections = [{ addOnId: "cruise", ticketTypeId: "adult", quantity: 2 }, { addOnId: "fee", ticketTypeId: "adult", quantity: 1 }];
  assert.deepEqual(validateAddOnSelections(addOns, selections), selections);
  assert.equal(calculateAddOnTotal(addOns, selections), 7000);
});

test("rejects unknown ticket types and omitted required add-ons", () => {
  assert.throws(() => validateAddOnSelections(addOns, [{ addOnId: "cruise", ticketTypeId: "bad", quantity: 1 }]), /ticket type|required/i);
});

test("normalizes legacy add-ons with empty localized detail fields", () => {
  const normalizeTourAddOns = (
    tourAddOns as typeof tourAddOns & {
      normalizeTourAddOns?: (value: unknown) => TourAddOn[];
    }
  ).normalizeTourAddOns;
  assert.equal(typeof normalizeTourAddOns, "function");
  if (!normalizeTourAddOns) return;

  assert.deepEqual(normalizeTourAddOns([addOns[0]]), [{
    ...addOns[0],
    description: "",
    localizedDescription: "",
  }]);
});

test("selects an add-on detail for the active language with English fallback", () => {
  const getTourAddOnDescription = (
    tourAddOns as typeof tourAddOns & {
      getTourAddOnDescription?: (addOn: TourAddOn, lang: "en" | "zh") => string;
    }
  ).getTourAddOnDescription;
  assert.equal(typeof getTourAddOnDescription, "function");
  if (!getTourAddOnDescription) return;

  const addOn = {
    ...addOns[0],
    description: "Tips included",
    localizedDescription: "已含小费",
  };
  assert.equal(getTourAddOnDescription(addOn, "en"), "Tips included");
  assert.equal(getTourAddOnDescription(addOn, "zh"), "已含小费");
  assert.equal(
    getTourAddOnDescription({ ...addOn, localizedDescription: " " }, "zh"),
    "Tips included",
  );
});

const partyAddOns: TourAddOn[] = [{
  id: "gaspe-ticket",
  name: "Gaspé Ticket",
  localizedName: "加斯佩门票",
  category: "activity",
  icon: "ticket",
  required: true,
  ticketTypes: [
    { id: "adult", label: "Adult", localizedLabel: "成人", priceCents: 8900 },
    { id: "child", label: "Child", localizedLabel: "儿童", priceCents: 4900 },
  ],
}, {
  id: "cruise",
  name: "River Cruise",
  localizedName: "河流游船",
  category: "activity",
  icon: "ticket",
  required: false,
  ticketTypes: [
    { id: "adult", label: "Adult", localizedLabel: "成人", priceCents: 3000 },
  ],
}];

test("syncs mandatory adult and child tickets to an all-adult travel party", () => {
  const selections = syncMandatoryAddOnSelections(
    partyAddOns,
    [],
    { adults: 2, children: 0 },
  );
  assert.deepEqual(
    selections,
    [{ addOnId: "gaspe-ticket", ticketTypeId: "adult", quantity: 2 }],
  );
  assert.equal(calculateAddOnTotal(partyAddOns, selections), 17800);
});

test("syncs mandatory ticket quantities after the adult and child counts change", () => {
  const current = [
    { addOnId: "gaspe-ticket", ticketTypeId: "adult", quantity: 1 },
    { addOnId: "cruise", ticketTypeId: "adult", quantity: 3 },
  ];

  const selections = syncMandatoryAddOnSelections(
    partyAddOns,
    current,
    { adults: 2, children: 1 },
  );
  assert.deepEqual(
    selections,
    [
      { addOnId: "cruise", ticketTypeId: "adult", quantity: 3 },
      { addOnId: "gaspe-ticket", ticketTypeId: "adult", quantity: 2 },
      { addOnId: "gaspe-ticket", ticketTypeId: "child", quantity: 1 },
    ],
  );
  assert.equal(
    calculateAddOnTotal(
      partyAddOns,
      selections.filter((selection) => selection.addOnId === "gaspe-ticket"),
    ),
    22700,
  );
  assert.equal(calculateAddOnTotal(partyAddOns, selections), 31700);
});

test("blocks payment when a mandatory ticket is missing or its quantity differs from the party", () => {
  const matching = [
    { addOnId: "gaspe-ticket", ticketTypeId: "adult", quantity: 2 },
    { addOnId: "gaspe-ticket", ticketTypeId: "child", quantity: 1 },
  ];
  assert.equal(
    getMandatoryAddOnSelectionError(partyAddOns, matching, { adults: 2, children: 1 }),
    null,
  );
  assert.doesNotThrow(() =>
    validateMandatoryAddOnSelections(partyAddOns, matching, { adults: 2, children: 1 }),
  );

  for (const selections of [
    matching.filter((selection) => selection.ticketTypeId !== "child"),
    matching.map((selection) => selection.ticketTypeId === "child"
      ? { ...selection, quantity: 2 }
      : selection),
  ]) {
    assert.match(
      getMandatoryAddOnSelectionError(partyAddOns, selections, { adults: 2, children: 1 }) ?? "",
      /mandatory.*travel party/i,
    );
    assert.throws(
      () => validateMandatoryAddOnSelections(
        partyAddOns,
        selections,
        { adults: 2, children: 1 },
      ),
      /mandatory.*travel party/i,
    );
  }
});
