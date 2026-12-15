# Admission Price Table Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an optional bilingual, fixed-age admission-price table that editors can maintain per tour and visitors can compare below the itinerary without affecting booking commerce.

**Architecture:** Introduce a focused admission-price domain module that owns row types, fixed price fields, normalization, validation, form-unit conversion, and display formatting. Persist rows inside the existing `TourRecord` JSON and map them to the public `Tour` shape. Keep editor interactivity in the existing Ant Design client form and render the public comparison through a dedicated presentational component and CSS Module.

**Tech Stack:** Next.js 16.2.9 App Router, React 19.2, TypeScript 5, Ant Design 5 `Form.List`, CSS Modules, Tailwind utilities, Node test runner.

**Spec:** `docs/superpowers/specs/2026-12-16-admission-price-table-design.md`

## Global Constraints

- Preserve `admissions` and `localizedAdmissions`; their policy card remains in the existing sidebar position.
- Fixed public/editor column order is Infant 0–3, Child 4–13, Youth 14–17, Adult 18–64, Senior 65+.
- Store prices as non-negative integer CAD cents; `null` means unavailable and `0` means free.
- Require English and Chinese row names plus at least one entered price per non-empty row.
- `admissionPrices` is informational and must never enter `addOns`, booking selections, inquiry snapshots, totals, checkout, or Stripe.
- Missing legacy `admissionPrices` data normalizes to an empty array.
- The XLSX importer continues to populate only free-form admission notes.
- The public table appears after the complete itinerary-area grid and before the final “Ready for …?” CTA.
- Mobile retains semantic table markup in a keyboard-focusable horizontal scroller with a sticky first column.
- Follow the checked-in Next.js 16.2.9 guidance in `node_modules/next/dist/docs/01-app/01-getting-started/05-server-and-client-components.md`, `11-css.md`, and `03-api-reference/01-directives/use-client.md`.
- Preserve all pre-existing uncommitted work. Before every commit, inspect `git diff` and `git diff --cached`; stage only feature-owned hunks.

---

### Task 1: Admission-price domain model and legacy persistence

**Files:**
- Create: `src/lib/admission-prices.ts`
- Modify: `src/types/cms.ts`
- Modify: `src/data/tours.ts`
- Modify: `src/lib/create-empty-tour.ts`
- Modify: `src/lib/travel-data-mapper.ts`
- Modify: `src/lib/tour-import-mapper.ts`
- Modify: `src/lib/tour-editor-state.ts`
- Modify: `src/lib/tour-content.ts`
- Test: `test/admission-prices.test.ts`
- Test: `test/tour-import-mapper.test.ts`
- Test: `test/tour-editor-state.test.ts`
- Test: `test/tour-content.test.ts`

**Interfaces:**
- Produces: `AdmissionPriceField`, `AdmissionPriceRow`, `ADMISSION_PRICE_FIELDS`, `createAdmissionPriceRow(id)`, `validateAdmissionPriceRows(value)`, `normalizeAdmissionPriceRows(value)`, `toAdmissionPriceFormRows(rows)`, `fromAdmissionPriceFormRows(rows)`, `formatAdmissionPriceCell(cents, lang)`, and `getLocalizedAdmissionPriceName(row, lang)` from `src/lib/admission-prices.ts`.
- Produces: `TourRecord.admissionPrices: AdmissionPriceRow[]` and `Tour.admissionPrices?: AdmissionPriceRow[]`.
- Consumes: existing `formatCadCents` and `Lang` types; no commerce types.

- [ ] **Step 1: Write failing domain tests**

Create `test/admission-prices.test.ts` with concrete row-shape, validation, conversion, clone, localization, and formatting assertions:

```ts
import assert from "node:assert/strict";
import test from "node:test";
import {
  ADMISSION_PRICE_FIELDS,
  createAdmissionPriceRow,
  formatAdmissionPriceCell,
  fromAdmissionPriceFormRows,
  getLocalizedAdmissionPriceName,
  normalizeAdmissionPriceRows,
  toAdmissionPriceFormRows,
  validateAdmissionPriceRows,
} from "../src/lib/admission-prices.ts";

const row = {
  id: "reford-gardens",
  name: "  Reford Gardens  ",
  localizedName: "  梅蒂斯花园  ",
  infantPriceCents: 0,
  childPriceCents: 500,
  youthPriceCents: 1400,
  adultPriceCents: 2900,
  seniorPriceCents: null,
};

test("defines fixed admission columns from youngest to oldest", () => {
  assert.deepEqual(ADMISSION_PRICE_FIELDS, [
    "infantPriceCents",
    "childPriceCents",
    "youthPriceCents",
    "adultPriceCents",
    "seniorPriceCents",
  ]);
});

test("normalizes names without losing free or unavailable prices", () => {
  assert.deepEqual(normalizeAdmissionPriceRows([row]), [{
    ...row,
    name: "Reford Gardens",
    localizedName: "梅蒂斯花园",
  }]);
});

test("validates bilingual names, at least one price, and integer cents", () => {
  assert.equal(validateAdmissionPriceRows([row]), null);
  assert.match(validateAdmissionPriceRows([{ ...row, localizedName: " " }]) ?? "", /Chinese/i);
  assert.match(validateAdmissionPriceRows([{
    ...row,
    infantPriceCents: null,
    childPriceCents: null,
    youthPriceCents: null,
    adultPriceCents: null,
    seniorPriceCents: null,
  }]) ?? "", /price/i);
  assert.match(validateAdmissionPriceRows([{ ...row, adultPriceCents: 29.5 }]) ?? "", /cents/i);
});

test("converts stored cents to editor CAD amounts and back", () => {
  const formRows = toAdmissionPriceFormRows([row]);
  assert.equal(formRows[0].adultPriceCents, 29);
  assert.equal(formRows[0].infantPriceCents, 0);
  assert.equal(formRows[0].seniorPriceCents, null);
  assert.deepEqual(fromAdmissionPriceFormRows(formRows), normalizeAdmissionPriceRows([row]));
});

test("creates empty rows and localizes public values", () => {
  assert.deepEqual(createAdmissionPriceRow("new-row"), {
    id: "new-row",
    name: "",
    localizedName: "",
    infantPriceCents: null,
    childPriceCents: null,
    youthPriceCents: null,
    adultPriceCents: null,
    seniorPriceCents: null,
  });
  assert.equal(getLocalizedAdmissionPriceName(row, "en"), "Reford Gardens");
  assert.equal(getLocalizedAdmissionPriceName(row, "zh"), "梅蒂斯花园");
  assert.equal(formatAdmissionPriceCell(null, "en"), "—");
  assert.equal(formatAdmissionPriceCell(0, "en"), "Free");
  assert.equal(formatAdmissionPriceCell(0, "zh"), "免费");
  assert.equal(formatAdmissionPriceCell(2900, "en"), "CAD $29.00");
});
```

- [ ] **Step 2: Run the domain test to verify RED**

Run: `node --experimental-strip-types --test test/admission-prices.test.ts`

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `src/lib/admission-prices.ts`.

- [ ] **Step 3: Implement the focused domain module**

Create `src/lib/admission-prices.ts` with this public shape and strict validation rules:

```ts
import type { Lang } from "../context/lang-context.tsx";
import { formatCadCents } from "./cad-price.ts";

export const ADMISSION_PRICE_FIELDS = [
  "infantPriceCents",
  "childPriceCents",
  "youthPriceCents",
  "adultPriceCents",
  "seniorPriceCents",
] as const;

export type AdmissionPriceField = (typeof ADMISSION_PRICE_FIELDS)[number];
export type AdmissionPriceRow = {
  id: string;
  name: string;
  localizedName: string;
} & Record<AdmissionPriceField, number | null>;

export function createAdmissionPriceRow(id: string): AdmissionPriceRow {
  return {
    id,
    name: "",
    localizedName: "",
    infantPriceCents: null,
    childPriceCents: null,
    youthPriceCents: null,
    adultPriceCents: null,
    seniorPriceCents: null,
  };
}
```

Implement the remaining named exports so that:

- validation accepts `undefined` as legacy empty data but otherwise requires an array;
- every row has a non-blank string id, English name, and Chinese name;
- every price is `null` or a non-negative safe integer;
- every row has at least one non-null price;
- normalization returns new row objects with trimmed strings and never shares row references;
- form conversion divides/multiplies only non-null values by 100 and preserves zero;
- conversion from major units rounds only values with no more than two decimal places, leaving invalid values for validation rather than silently accepting them;
- public formatting returns `—`, localized free copy, or `formatCadCents(cents)`.

- [ ] **Step 4: Run the domain test to verify GREEN**

Run: `node --experimental-strip-types --test test/admission-prices.test.ts`

Expected: PASS, 5 tests.

- [ ] **Step 5: Write failing persistence and public-mapping tests**

Add to `test/tour-editor-state.test.ts`:

```ts
test("normalizes structured admission prices and keeps legacy records compatible", () => {
  const record = mapTravelToursToRecords()[0];
  const legacy = { ...record } as Partial<typeof record>;
  delete legacy.admissionPrices;
  const legacyResult = validateTourEditorRecord(legacy as typeof record);
  assert.equal(legacyResult.ok, true);
  if (legacyResult.ok) assert.deepEqual(legacyResult.value.admissionPrices, []);

  const result = validateTourEditorRecord({
    ...record,
    admissionPrices: [{
      id: "garden",
      name: "  Garden  ",
      localizedName: "  花园  ",
      infantPriceCents: 0,
      childPriceCents: null,
      youthPriceCents: null,
      adultPriceCents: 2900,
      seniorPriceCents: null,
    }],
  });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.value.admissionPrices[0].name, "Garden");
    assert.equal(result.value.admissionPrices[0].infantPriceCents, 0);
  }
});

test("rejects invalid structured admission rows", () => {
  const record = mapTravelToursToRecords()[0];
  const result = validateTourEditorRecord({
    ...record,
    admissionPrices: [{
      id: "empty",
      name: "Attraction",
      localizedName: "景点",
      infantPriceCents: null,
      childPriceCents: null,
      youthPriceCents: null,
      adultPriceCents: null,
      seniorPriceCents: null,
    }],
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.errors.admissionPrices ?? "", /price/i);
});
```

Extend the public mapping case in `test/tour-content.test.ts` with one normalized admission row and assert `mapped.admissionPrices` deeply equals it. Add a legacy merge assertion that a row without the field becomes `[]` in `TourRecord` and maps to `undefined` in public `Tour`.

- [ ] **Step 6: Run focused state and mapping tests to verify RED**

Run: `node --experimental-strip-types --test test/tour-editor-state.test.ts test/tour-content.test.ts`

Expected: FAIL because the record types, validation error key, defaults, clone paths, and public mapping do not yet expose `admissionPrices`.

- [ ] **Step 7: Wire the domain through record and public types**

Make these exact changes:

- import `AdmissionPriceRow` into `src/types/cms.ts` and add required `admissionPrices: AdmissionPriceRow[]` beside the existing admission fields;
- import the type into `src/data/tours.ts` and add optional `admissionPrices?: AdmissionPriceRow[]` beside `policies`;
- initialize `admissionPrices: []` in `createEmptyTourRecord`;
- map `tour.admissionPrices ?? []` in `mapTravelToursToRecords` so static public-tour sources remain compatible;
- initialize `admissionPrices: []` in `mapExcelRowToTourRecord`, and add `assert.deepEqual(imported.admissionPrices, [])` to the importer default-field test;
- add `admissionPrices` to `TourEditorErrorField` and validate the raw value before normalization in `validateTourEditorRecord`;
- normalize rows in `trimTourRecord`, treat missing rows as empty in `isTourRecord`, and deep-copy rows in browser-storage cloning;
- add `admissionPrices: []` to `emptyTourDetailFields`, deep-normalize it in `normalizeStoredTour` and `cloneTourRecord`, and map non-empty rows to public `Tour.admissionPrices` while mapping empty rows to `undefined`;
- do not touch `src/lib/tour-add-ons.ts`, booking APIs, or checkout APIs.

- [ ] **Step 8: Run all domain/state/mapping tests to verify GREEN**

Run: `node --experimental-strip-types --test test/admission-prices.test.ts test/tour-editor-state.test.ts test/tour-content.test.ts test/create-empty-tour.test.ts test/tour-import-mapper.test.ts test/travel-data-mapper.test.ts`

Expected: PASS.

- [ ] **Step 9: Commit the domain slice**

Inspect: `git diff -- src/lib/admission-prices.ts src/types/cms.ts src/data/tours.ts src/lib/create-empty-tour.ts src/lib/travel-data-mapper.ts src/lib/tour-import-mapper.ts src/lib/tour-editor-state.ts src/lib/tour-content.ts test/admission-prices.test.ts test/tour-import-mapper.test.ts test/tour-editor-state.test.ts test/tour-content.test.ts`

Stage only admission-table hunks, confirm with `git diff --cached`, then commit:

```bash
git commit -m "feat: add structured admission price data"
```

---

### Task 2: Dynamic admission table editor

**Files:**
- Modify: `src/components/tour-editor.tsx`
- Modify: `src/app/admin/admin.css`
- Test: `test/tour-editor-layout.test.ts`
- Test: `test/admission-prices.test.ts`

**Interfaces:**
- Consumes: `ADMISSION_PRICE_FIELDS`, `createAdmissionPriceRow`, `toAdmissionPriceFormRows`, and `fromAdmissionPriceFormRows` from Task 1.
- Produces: a fixed-column Ant Design `Form.List` named `admissionPrices`, with `.cms-admission-price-editor`, `.cms-admission-price-table`, and `.cms-admission-price-scroll` layout hooks.

- [ ] **Step 1: Write failing editor contract tests**

Add to `test/tour-editor-layout.test.ts`:

```ts
test("tour editor maintains a fixed-age admission price table below admission notes", () => {
  const englishNotes = editorSource.indexOf('name="admissions"');
  const chineseNotes = editorSource.indexOf('name="localizedAdmissions"');
  const table = editorSource.indexOf('<Form.List name="admissionPrices"');
  assert.ok(englishNotes >= 0 && chineseNotes > englishNotes && table > chineseNotes);

  for (const label of [
    "Infant (0–3)",
    "Child (4–13)",
    "Youth (14–17)",
    "Adult (18–64)",
    "Senior (65+)",
  ]) assert.ok(editorSource.includes(label), `missing fixed column ${label}`);

  assert.match(editorSource, /Add attraction \/ activity/);
  assert.match(editorSource, /createAdmissionPriceRow/);
  assert.match(editorSource, /admissionPriceOps\.remove/);
  assert.doesNotMatch(editorSource, /Add age category/);
});

test("admission price editor is horizontally usable at narrow widths", () => {
  for (const selector of [
    ".cms-admission-price-editor",
    ".cms-admission-price-scroll",
    ".cms-admission-price-table",
  ]) assert.ok(adminCss.includes(selector), `missing ${selector}`);
  assert.match(adminCss, /\.cms-admission-price-scroll\s*\{[^}]*overflow-x:\s*auto;/s);
  assert.match(adminCss, /\.cms-admission-price-table\s*\{[^}]*min-width:/s);
});
```

- [ ] **Step 2: Run the editor contract tests to verify RED**

Run: `node --experimental-strip-types --test test/tour-editor-layout.test.ts`

Expected: FAIL because the admission list and CSS hooks are absent.

- [ ] **Step 3: Add form hydration and submission conversion**

In `src/components/tour-editor.tsx`:

- import the four Task 1 helpers;
- set `admissionPrices: toAdmissionPriceFormRows(tour.admissionPrices ?? [])` in `initialValues`;
- set `admissionPrices: fromAdmissionPriceFormRows(values.admissionPrices ?? [])` in `handleFinish` before `onUpdate`;
- preserve all existing add-on conversion and the current uncommitted booking-panel-related work.

Add a round-trip assertion to `test/admission-prices.test.ts` using decimal values `29.99`, `0`, and `null` and expect `2999`, `0`, and `null`. Run that test before and after adjusting the conversion helper so fractional CAD values store exact cents.

- [ ] **Step 4: Build the fixed-column Ant Design editor**

Directly below the two existing Admission note fields, render:

```tsx
const admissionPriceColumns = [
  { field: "infantPriceCents", label: "Infant (0–3)" },
  { field: "childPriceCents", label: "Child (4–13)" },
  { field: "youthPriceCents", label: "Youth (14–17)" },
  { field: "adultPriceCents", label: "Adult (18–64)" },
  { field: "seniorPriceCents", label: "Senior (65+)" },
] as const;

<Form.List
  name="admissionPrices"
  rules={[{
    validator: async (_, rows = []) => {
      const hasEmptyPriceRow = rows.some((row: Record<string, unknown>) =>
        !ADMISSION_PRICE_FIELDS.some((field) => row?.[field] !== null && row?.[field] !== undefined),
      );
      if (hasEmptyPriceRow) throw new Error("Enter at least one price for every attraction or activity");
    },
  }]}
>
  {(fields, admissionPriceOps, { errors }) => (
    <div className="cms-admission-price-editor">
      <div className="cms-admission-price-scroll" tabIndex={0}>
        <table className="cms-admission-price-table">
          <thead>
            <tr>
              <th scope="col">Name (English)</th>
              <th scope="col">Name (Chinese)</th>
              {admissionPriceColumns.map((column) => <th scope="col" key={column.field}>{column.label}</th>)}
              <th scope="col"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {fields.map(({ key, name }) => (
              <tr key={key}>
                <td><Form.Item name={[name, "name"]} rules={[{ required: true, whitespace: true, message: "Enter an English name" }]}><Input aria-label="Attraction name (English)" /></Form.Item></td>
                <td><Form.Item name={[name, "localizedName"]} rules={[{ required: true, whitespace: true, message: "Enter a Chinese name" }]}><Input aria-label="Attraction name (Chinese)" lang="zh-CN" /></Form.Item></td>
                {admissionPriceColumns.map((column) => (
                  <td key={column.field}>
                    <Form.Item name={[name, column.field]}>
                      <InputNumber aria-label={`${column.label} price in CAD`} min={0} precision={2} step={0.01} />
                    </Form.Item>
                  </td>
                ))}
                <td><Button danger aria-label="Remove admission item" icon={<DeleteOutlined />} onClick={() => admissionPriceOps.remove(name)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Form.ErrorList errors={errors} />
      <Button
        type="dashed"
        onClick={() => admissionPriceOps.add(createAdmissionPriceRow(`admission-${Date.now()}`))}
      >
        Add attraction / activity
      </Button>
    </div>
  )}
</Form.List>
```

Fill the table body with:

- required `name` and `localizedName` inputs, labeled accessibly as English and Chinese attraction names;
- five `InputNumber` cells bound to the exact `AdmissionPriceField` properties, with `min={0}`, `precision={2}`, `step={0.01}`, and `addonBefore="CAD $"` where space permits;
- a danger delete button with `DeleteOutlined`, an accessible name, and `admissionPriceOps.remove(name)`;
- fixed visible headers in the approved youngest-to-oldest order;
- no UI for adding, removing, renaming, or reordering columns.

- [ ] **Step 5: Add scoped responsive editor styles**

In `src/app/admin/admin.css`, add scoped styles that:

- give the editor a quiet bordered surface consistent with existing CMS sections;
- use `overflow-x: auto` on `.cms-admission-price-scroll`;
- set `.cms-admission-price-table` to a minimum width large enough for seven data columns and the delete action;
- make name columns wider than price columns;
- use compact header typography and row dividers;
- preserve a visible `:focus-visible` outline on the scroller;
- reduce padding under the existing `@media (max-width: 575px)` rule without stacking the age columns.

- [ ] **Step 6: Run editor and domain tests to verify GREEN**

Run: `node --experimental-strip-types --test test/tour-editor-layout.test.ts test/admission-prices.test.ts test/tour-editor-state.test.ts`

Expected: PASS.

- [ ] **Step 7: Commit the editor slice**

Inspect and stage only feature-owned hunks from the four task files, verify the cached diff, then commit:

```bash
git commit -m "feat: edit tour admission price tables"
```

---

### Task 3: Localized public admission-price table

**Files:**
- Create: `src/components/tour/admission-price-table.tsx`
- Create: `src/components/tour/admission-price-table.module.css`
- Modify: `src/components/tour/tour-detail.tsx`
- Modify: `src/lib/localized-content.ts`
- Test: `test/admission-price-table.test.ts`
- Test: `test/localized-content.test.ts`
- Test: `test/tour-content.test.ts`

**Interfaces:**
- Consumes: `Tour.admissionPrices`, `AdmissionPriceRow`, `formatAdmissionPriceCell`, `getLocalizedAdmissionPriceName`, `getLocalizedStaticText`, and the existing `lang` value from `TourDetail`.
- Produces: `AdmissionPriceTable({ rows, lang })`, returning `null` for an empty list.

- [ ] **Step 1: Write failing localization and placement tests**

Add static-text assertions to `test/localized-content.test.ts`:

```ts
assert.equal(getLocalizedStaticText("en", "admissionPrices"), "Admission prices");
assert.equal(getLocalizedStaticText("zh", "admissionPrices"), "门票及游览项目");
assert.equal(getLocalizedStaticText("en", "admissionItem"), "Attraction / activity");
assert.equal(getLocalizedStaticText("zh", "admissionItem"), "景点 / 项目");
assert.equal(getLocalizedStaticText("en", "admissionInfant"), "Infant (0–3 years)");
assert.equal(getLocalizedStaticText("zh", "admissionSenior"), "长者（65 岁以上）");
```

Create `test/admission-price-table.test.ts`:

```ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const component = readFileSync(new URL("../src/components/tour/admission-price-table.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/components/tour/admission-price-table.module.css", import.meta.url), "utf8");
const detail = readFileSync(new URL("../src/components/tour/tour-detail.tsx", import.meta.url), "utf8");

test("renders a semantic fixed-age admission table", () => {
  assert.match(component, /<table/);
  assert.match(component, /scope="col"/);
  assert.match(component, /scope="row"/);
  assert.match(component, /formatAdmissionPriceCell/);
  assert.match(component, /getLocalizedAdmissionPriceName/);
  assert.match(component, /rows\.length === 0/);
});

test("places the admission table after tour content and before the final CTA", () => {
  const overview = detail.indexOf("styles.overviewBlock");
  const table = detail.indexOf("<AdmissionPriceTable");
  const finalCta = detail.indexOf('id="book-cta"');
  assert.ok(overview >= 0 && table > overview && finalCta > table);
});

test("keeps the mobile table scrollable with a sticky first column", () => {
  assert.match(component, /tabIndex=\{0\}/);
  assert.match(css, /overflow-x:\s*auto/);
  assert.match(css, /position:\s*sticky/);
  assert.match(css, /font-variant-numeric:\s*tabular-nums/);
});
```

- [ ] **Step 2: Run localization and component tests to verify RED**

Run: `node --experimental-strip-types --test test/localized-content.test.ts test/admission-price-table.test.ts`

Expected: FAIL because the copy keys and component files do not exist.

- [ ] **Step 3: Add localized table copy**

Add these exact key pairs to both branches of `src/lib/localized-content.ts`:

```ts
// English
admissionPrices: "Admission prices",
admissionItem: "Attraction / activity",
admissionInfant: "Infant (0–3 years)",
admissionChild: "Child (4–13 years)",
admissionYouth: "Youth (14–17 years)",
admissionAdult: "Adult (18–64 years)",
admissionSenior: "Senior (65 years and over)",

// Chinese
admissionPrices: "门票及游览项目",
admissionItem: "景点 / 项目",
admissionInfant: "婴幼儿（0–3 岁）",
admissionChild: "儿童（4–13 岁）",
admissionYouth: "青年（14–17 岁）",
admissionAdult: "成人（18–64 岁）",
admissionSenior: "长者（65 岁以上）",
```

Merge these keys into the file without removing or reordering the pre-existing booking-panel copy currently present in the worktree.

- [ ] **Step 4: Implement the presentational component**

Create `src/components/tour/admission-price-table.tsx` as a non-interactive component. Define a local constant pairing each fixed price property with its localized heading key, return `null` for zero rows, and render:

```tsx
const columns = [
  { field: "infantPriceCents", labelKey: "admissionInfant" },
  { field: "childPriceCents", labelKey: "admissionChild" },
  { field: "youthPriceCents", labelKey: "admissionYouth" },
  { field: "adultPriceCents", labelKey: "admissionAdult" },
  { field: "seniorPriceCents", labelKey: "admissionSenior" },
] as const;

if (rows.length === 0) return null;

<section className={styles.section} aria-labelledby="admission-price-heading">
  <h2 id="admission-price-heading">{getLocalizedStaticText(lang, "admissionPrices")}</h2>
  <div
    className={styles.scroller}
    tabIndex={0}
    role="region"
    aria-label={getLocalizedStaticText(lang, "admissionPrices")}
  >
    <table className={styles.table}>
      <thead>
        <tr>
          <th scope="col">{getLocalizedStaticText(lang, "admissionItem")}</th>
          {columns.map((column) => (
            <th scope="col" key={column.field}>{getLocalizedStaticText(lang, column.labelKey)}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            <th scope="row">{getLocalizedAdmissionPriceName(row, lang)}</th>
            {columns.map((column) => (
              <td key={column.field}>{formatAdmissionPriceCell(row[column.field], lang)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
</section>
```

Use stable row ids as React keys. Use `<th scope="row">` for item names and `<th scope="col">` for all headings. Do not add buttons, price-selection state, commerce links, or a new `"use client"` directive; this component is imported inside the existing client component boundary and receives serializable data.

- [ ] **Step 5: Implement the responsive CSS Module**

Create `src/components/tour/admission-price-table.module.css` with:

- a warm light card matching the existing tour detail surfaces;
- a restrained border, 20px maximum radius, and the existing content spacing scale;
- a high-contrast header without decorative icons;
- `min-width` on the table and `overflow-x: auto` plus visible focus on the scroller;
- a wider first column and equal age columns;
- tabular numerals, nowrap price values, compact row dividers, and accessible contrast;
- sticky first-column header/body cells using matching header/body backgrounds and a subtle right divider;
- mobile padding reductions, but no card-per-row transformation.

- [ ] **Step 6: Place the full-width table in the tour detail page**

Import `AdmissionPriceTable` into `src/components/tour/tour-detail.tsx`. Inside the existing max-width tour-body container, render:

```tsx
<AdmissionPriceTable rows={tour.admissionPrices ?? []} lang={lang} />
```

Place it after the closing tag of `styles.overviewBlock`—which contains the main itinerary and sidebar—and before the max-width container closes. This keeps the original Admissions policy card untouched and puts the new table above the separate final CTA section. Merge around the current uncommitted `TourFarePanel` and inclusion-card relocation without reversing either change.

- [ ] **Step 7: Run public table tests to verify GREEN**

Run: `node --experimental-strip-types --test test/admission-price-table.test.ts test/localized-content.test.ts test/tour-content.test.ts test/admission-prices.test.ts`

Expected: PASS.

- [ ] **Step 8: Commit the public table slice**

Inspect the complete and cached diffs carefully because `tour-detail.tsx` and `localized-content.ts` contain pre-existing work. Stage only admission-table hunks, then commit:

```bash
git commit -m "feat: display admission price comparison table"
```

---

### Task 4: Full verification and visual review

**Files:**
- Modify only if verification exposes an admission-table defect.
- Test: all files under `test/`.

**Interfaces:**
- Consumes the complete feature from Tasks 1–3.
- Produces evidence that domain behavior, CMS editing, public layout, existing behavior, lint, and production compilation all pass.

- [ ] **Step 1: Run the focused admission feature suite**

Run:

```bash
node --experimental-strip-types --test \
  test/admission-prices.test.ts \
  test/admission-price-table.test.ts \
  test/tour-editor-state.test.ts \
  test/tour-editor-layout.test.ts \
  test/tour-content.test.ts \
  test/localized-content.test.ts
```

Expected: PASS with zero failures.

- [ ] **Step 2: Run the complete regression suite**

Run: `npm test`

Expected: all tests pass. If an unrelated pre-existing failure occurs, record its exact test name and verify it also fails without admission-table hunks before classifying it as unrelated.

- [ ] **Step 3: Run static checks and production compilation**

Run: `npm run lint`

Expected: exit 0 with no admission-feature errors.

Run: `npm run build`

Expected: Next.js 16.2.9 production build completes successfully with TypeScript validation.

- [ ] **Step 4: Inspect real desktop and mobile rendering**

Use a temporary local fixture containing at least three bilingual rows and the three cell states—positive price, zero/free, and null/unavailable—without committing fixture content. Start the app with `npm run dev`, then inspect:

- English desktop around 1440px: complete table, correct order, right-sidebar note unchanged, table above final CTA;
- Chinese desktop around 1440px: localized project names, headings, and `免费`;
- mobile around 390px: horizontal scroll, visible focus, sticky project-name column, no clipped final row, and no layout overflow outside the scroller.

Remove only the temporary fixture hunk with `apply_patch`, then re-run the focused suite. Do not use `git checkout`, `git reset`, or any command that could discard pre-existing work.

- [ ] **Step 5: Review final diff and status**

Run:

```bash
git diff --check
git status --short
git log -4 --oneline
```

Expected: no whitespace errors; only known pre-existing uncommitted files remain; the admission feature is represented by the task commits.
