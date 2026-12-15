# Website Revision V1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver the approved CMS and public-tour revisions: structured departure statuses, persistent booking entry points, responsive information layout, sticky/paginated Tour Library controls, and a default All-month filter.

**Architecture:** Keep tour departures inside the existing `tours.data` JSONB boundary as an optional `departureSchedule` collection, with a focused domain module responsible for normalization, localization, legacy fallback, and booking rules. Reuse the current client components and synchronized scroller, extracting departure-status and booking-panel UI into focused tour components so the large detail component does not absorb every new responsibility.

**Tech Stack:** Next.js 16.2.9 App Router, React 19.2.4, TypeScript 5, Ant Design 5.29.3, Ant Design Pro Components 2.8.10, CSS Modules, Supabase JSONB, Node test runner.

**Spec:** `docs/superpowers/specs/2026-12-15-website-revision-v1-design.md`

## Global Constraints

- Read relevant guides in `node_modules/next/dist/docs/` before changing Next.js code; this repository uses Next.js 16.2.9 rather than assumed training-data conventions.
- Keep `TourRecord` persistence inside the existing Supabase `tours.data` JSONB column; do not add a departure table or external real-data integration.
- Do not change the Chinese homepage title font in this revision.
- Render at most one selected sales-status badge per departure; never render all five example badges for one departure.
- Do not add departure-status badges to homepage or tour-listing cards.
- Use a complete ISO `YYYY-MM-DD` value for every new structured departure and generate English/Chinese labels from it.
- Keep legacy departure strings readable until an administrator replaces them with valid structured dates.
- Use test-driven development for every behavior change: observe the focused test fail before writing implementation code.
- Preserve unrelated user changes and commit only files belonging to the current task.

---

## File Structure

### New files

- `src/types/tour-departure.ts` — shared structured departure and status types.
- `src/lib/tour-departures.ts` — normalization, validation, formatting, migration, and booking-rule functions.
- `src/components/tour/departure-status.tsx` — localized status badge and departure/status list.
- `src/components/tour/tour-booking-panel.tsx` — desktop booking selector/panel and mobile booking bar.
- `src/components/tour/departure-status.module.css` — the five approved status treatments and responsive rows.
- `src/components/tour/tour-booking-panel.module.css` — sticky desktop panel and fixed mobile bar.
- `test/tour-departures.test.ts` — domain model, localization, migration, and status-rule tests.
- `test/tour-detail-booking-controls.test.ts` — public detail/status/booking layout contracts.

### Existing files with focused modifications

- `src/types/cms.ts` and `src/data/tours.ts` — expose optional `departureSchedule` on CMS and public tour models.
- `src/lib/create-empty-tour.ts`, `src/lib/tour-editor-state.ts`, and `src/lib/tour-content.ts` — defaults, validation, persistence normalization, legacy preservation, and public mapping.
- `src/components/tour-editor.tsx` and `src/app/admin/admin.css` — structured schedule editor and sticky actions.
- `src/lib/tour-departure-availability.ts`, `src/components/tour/tour-booking-page.tsx`, `src/app/tours/[slug]/book/page.tsx`, and `src/app/api/bookings/route.ts` — structured options, preselection, and server enforcement.
- `src/components/tour/tour-detail.tsx` and `src/components/tour/tour-detail.module.css` — status rows, information order, and responsive included/excluded group.
- `src/components/synced-horizontal-scroller.tsx`, `src/components/tours-workspace.tsx`, and `src/app/admin/admin.css` — sticky horizontal control, sticky table header, and pagination.
- `src/lib/explore-by-month.ts`, `src/components/listing/popular-by-month.tsx`, and `src/lib/localized-content.ts` — synthetic All panel, localization, and deduplication.
- Existing focused tests named in each task — extend source contracts only where DOM-level unit infrastructure is not present.

---

### Task 1: Structured departure domain and public mapping

**Files:**
- Create: `src/types/tour-departure.ts`
- Create: `src/lib/tour-departures.ts`
- Create: `test/tour-departures.test.ts`
- Modify: `src/types/cms.ts`
- Modify: `src/data/tours.ts`
- Modify: `src/lib/create-empty-tour.ts`
- Modify: `src/lib/tour-editor-state.ts`
- Modify: `src/lib/tour-content.ts`
- Test: `test/create-empty-tour.test.ts`
- Test: `test/tour-editor-state.test.ts`
- Test: `test/tour-content.test.ts`

**Interfaces:**
- Produces: `TourDepartureStatus`, `TourDeparture`, `TOUR_DEPARTURE_STATUSES` from `src/types/tour-departure.ts`.
- Produces: `createTourDeparture(id: string, date?: string): TourDeparture`.
- Produces: `normalizeTourDepartureSchedule(value: unknown): TourDeparture[]`.
- Produces: `validateTourDepartureSchedule(value: unknown): string | null`.
- Produces: `parseLegacyTourDepartures(english: string, chinese: string): TourDeparture[]`.
- Produces: `formatTourDepartureDate(date: string, lang: "en" | "zh"): string`.
- Produces: `getTourDepartureStatusLabel(departure: TourDeparture, lang: "en" | "zh"): string`.
- Produces: `isTourDepartureBookable(departure: TourDeparture): boolean` and `isTourDepartureInquiry(departure: TourDeparture): boolean`.
- Produces: optional `departureSchedule?: TourDeparture[]` on both `TourRecord` and `Tour`.
- Consumes: existing legacy `departures` and `localizedDepartures` strings for fallback only.

- [ ] **Step 1: Write failing domain tests**

Create `test/tour-departures.test.ts` with explicit cases for chronological sorting, a default limited count, localized labels, all five booking rules, and complete-date-only legacy conversion:

```ts
import assert from "node:assert/strict";
import test from "node:test";
import {
  createTourDeparture,
  formatTourDepartureDate,
  getTourDepartureStatusLabel,
  isTourDepartureBookable,
  isTourDepartureInquiry,
  normalizeTourDepartureSchedule,
  parseLegacyTourDepartures,
  validateTourDepartureSchedule,
} from "../src/lib/tour-departures.ts";

test("normalizes structured departures chronologically", () => {
  const result = normalizeTourDepartureSchedule([
    { id: "aug", date: "2027-08-14", status: "soldOut", statusVisible: true },
    { id: "jul", date: "2027-07-03", status: "limited", statusVisible: true, remainingSeats: 4 },
  ]);
  assert.deepEqual(result.map((entry) => entry.id), ["jul", "aug"]);
});

test("new departures retain ten as the future limited-seat default", () => {
  assert.equal(createTourDeparture("new", "2027-07-03").remainingSeats, 10);
});

test("formats complete dates and limited labels by language", () => {
  const departure = { id: "d1", date: "2027-07-03", status: "limited" as const, statusVisible: true, remainingSeats: 4 };
  assert.equal(formatTourDepartureDate(departure.date, "en"), "July 3, 2027");
  assert.equal(formatTourDepartureDate(departure.date, "zh"), "2027 年 7 月 3 日");
  assert.equal(getTourDepartureStatusLabel(departure, "en"), "Only 4 seats left");
  assert.equal(getTourDepartureStatusLabel(departure, "zh"), "仅剩 4 席");
});

test("applies booking and inquiry rules independently of badge visibility", () => {
  const base = { id: "d1", date: "2027-07-03", statusVisible: false };
  assert.equal(isTourDepartureBookable({ ...base, status: "accepting" }), true);
  assert.equal(isTourDepartureBookable({ ...base, status: "limited", remainingSeats: 10 }), true);
  assert.equal(isTourDepartureBookable({ ...base, status: "soldOut" }), false);
  assert.equal(isTourDepartureBookable({ ...base, status: "upcoming" }), false);
  assert.equal(isTourDepartureInquiry({ ...base, status: "inquiry" }), true);
});

test("converts only complete legacy dates and does not guess missing years", () => {
  assert.deepEqual(
    parseLegacyTourDepartures("July 3, 2027\nAugust 14, 2027 (Sold Out)", ""),
    [
      { id: "legacy-2027-07-03", date: "2027-07-03", status: "accepting", statusVisible: true },
      { id: "legacy-2027-08-14", date: "2027-08-14", status: "soldOut", statusVisible: true },
    ],
  );
  assert.deepEqual(parseLegacyTourDepartures("July 3, July 17", ""), []);
});

test("requires a valid complete date and limited-seat count", () => {
  assert.match(validateTourDepartureSchedule([{ id: "x", date: "", status: "accepting", statusVisible: true }]) ?? "", /complete date/i);
  assert.match(validateTourDepartureSchedule([{ id: "x", date: "2027-07-03", status: "limited", statusVisible: true, remainingSeats: -1 }]) ?? "", /remaining seats/i);
});
```

- [ ] **Step 2: Run the domain test and observe the missing-module failure**

Run: `npm test -- test/tour-departures.test.ts`

Expected: FAIL with `Cannot find module '../src/lib/tour-departures.ts'`.

- [ ] **Step 3: Define the shared departure types**

Create `src/types/tour-departure.ts`:

```ts
export const TOUR_DEPARTURE_STATUSES = [
  "accepting",
  "limited",
  "soldOut",
  "upcoming",
  "inquiry",
] as const;

export type TourDepartureStatus = (typeof TOUR_DEPARTURE_STATUSES)[number];

export type TourDeparture = {
  id: string;
  date: string;
  status: TourDepartureStatus;
  statusVisible: boolean;
  remainingSeats?: number;
};
```

- [ ] **Step 4: Implement the domain functions**

Create `src/lib/tour-departures.ts` with strict `YYYY-MM-DD` validation that round-trips through UTC, immutable chronological sorting, and exact status maps. Use `Intl.DateTimeFormat("en-CA", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })` for English; build Chinese output from the validated UTC parts as `` `${year} 年 ${month} 月 ${day} 日` `` so browser punctuation differences cannot change the approved copy:

```ts
const statusLabels = {
  accepting: { en: "Accepting bookings", zh: "接受预订" },
  soldOut: { en: "Sold out", zh: "已售罄" },
  upcoming: { en: "Coming soon", zh: "即将推出" },
  inquiry: { en: "Inquiries welcome", zh: "接受咨询" },
} as const;

export function createTourDeparture(id: string, date = ""): TourDeparture {
  return { id, date, status: "accepting", statusVisible: true, remainingSeats: 10 };
}

export function isTourDepartureBookable(departure: TourDeparture): boolean {
  return departure.status === "accepting" || departure.status === "limited";
}

export function isTourDepartureInquiry(departure: TourDeparture): boolean {
  return departure.status === "inquiry";
}
```

Use these complete-date recognizers in `parseLegacyTourDepartures`, derive deterministic `legacy-${date}` identifiers, and return an empty array when neither expression finds an unambiguous complete date:

```ts
const ENGLISH_COMPLETE_DATE = /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s*(\d{4})\b/giu;
const CHINESE_COMPLETE_DATE = /\b(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日\b/gu;
const SOLD_OUT_PATTERN = /\bsold\s*out\b|售罄/iu;
```

- [ ] **Step 5: Run the domain test and verify it passes**

Run: `npm test -- test/tour-departures.test.ts`

Expected: PASS, 6 tests and 0 failures.

- [ ] **Step 6: Write failing mapping and editor-state tests**

Extend the three existing tests with these assertions:

```ts
// test/create-empty-tour.test.ts
assert.deepEqual(created.departureSchedule, []);

// test/tour-editor-state.test.ts
assert.deepEqual(validation.ok && validation.value.departureSchedule?.map((entry) => entry.id), ["early", "late"]);

// test/tour-content.test.ts
assert.deepEqual(mapped.departureSchedule, record.departureSchedule);
```

Use an input schedule ordered as `late`, then `early` in the editor-state test so the assertion proves normalization rather than mere preservation.

- [ ] **Step 7: Run focused mapping tests and observe failures**

Run: `npm test -- test/create-empty-tour.test.ts test/tour-editor-state.test.ts test/tour-content.test.ts`

Expected: FAIL because the models and mappers do not yet expose `departureSchedule`.

- [ ] **Step 8: Add the schedule to CMS/public models and normalization**

Import `TourDeparture` into `src/types/cms.ts` and `src/data/tours.ts`, then add:

```ts
departureSchedule?: TourDeparture[];
```

Set `departureSchedule: []` for new tours. In `trimTourRecord`, validate the raw schedule before normalization and return a `departureSchedule` validation error instead of dropping invalid rows. Clone schedule entries in storage helpers. In `normalizeStoredTour`, preserve `undefined` for untouched legacy records. In `mapTourRecordToPublicTour`, use the stored structured schedule when present and otherwise call `parseLegacyTourDepartures(record.departures, record.localizedDepartures)` for public fallback.

When a submitted record contains a defined structured schedule, clear legacy `departures` and `localizedDepartures`; when it remains `undefined`, keep both legacy fields untouched.

- [ ] **Step 9: Run all Task 1 tests**

Run: `npm test -- test/tour-departures.test.ts test/create-empty-tour.test.ts test/tour-editor-state.test.ts test/tour-content.test.ts`

Expected: PASS with 0 failures.

- [ ] **Step 10: Commit Task 1**

```bash
git add src/types/tour-departure.ts src/lib/tour-departures.ts src/types/cms.ts src/data/tours.ts src/lib/create-empty-tour.ts src/lib/tour-editor-state.ts src/lib/tour-content.ts test/tour-departures.test.ts test/create-empty-tour.test.ts test/tour-editor-state.test.ts test/tour-content.test.ts
git commit -m "feat: add structured tour departures"
```

---

### Task 2: CMS structured departure editor and sticky actions

**Files:**
- Modify: `src/components/tour-editor.tsx`
- Modify: `src/app/admin/admin.css`
- Modify: `test/tour-editor-layout.test.ts`

**Interfaces:**
- Consumes: `TourRecord.departureSchedule`, `TOUR_DEPARTURE_STATUSES`, `createTourDeparture`, and `validateTourDepartureSchedule` from Task 1.
- Produces: a `Form.List name="departureSchedule"` editor using native complete-date selection and single-status selection.
- Produces: `.cms-tour-editor-actions` as the one sticky submit/cancel action bar.

- [ ] **Step 1: Write failing editor layout contracts**

Extend `test/tour-editor-layout.test.ts`:

```ts
assert.match(editorSource, /<Form\.List name="departureSchedule">/);
assert.match(editorSource, /type="date"/);
assert.match(editorSource, /name=\{\[name, "statusVisible"\]\}/);
assert.match(editorSource, /name=\{\[name, "status"\]\}/);
assert.match(editorSource, /name=\{\[name, "remainingSeats"\]\}/);
assert.doesNotMatch(editorSource, /name="localizedDepartures"/);
assert.match(adminCss, /\.cms-tour-editor \.cms-tour-editor-actions\s*\{[^}]*position:\s*sticky;/);

const actionsIndex = editorSource.indexOf('className="cms-tour-editor-actions"');
const firstSectionIndex = editorSource.indexOf('<EditorSection title="Tour information">');
assert.ok(actionsIndex >= 0 && actionsIndex < firstSectionIndex);
```

- [ ] **Step 2: Run the layout test and observe failures**

Run: `npm test -- test/tour-editor-layout.test.ts`

Expected: FAIL because the old text areas remain and the actions are at the bottom.

- [ ] **Step 3: Replace departure text areas with a structured form list**

Add status options with exact English admin labels and render each row with Ant Design controls:

```tsx
<Form.List name="departureSchedule">
  {(fields, { add, remove }) => (
    <div className="cms-tour-departure-list">
      {fields.map((field) => (
        <DepartureEditorRow
          field={field}
          form={form}
          key={field.key}
          onRemove={() => remove(field.name)}
        />
      ))}
      <Button type="dashed" onClick={() => add(createTourDeparture(`departure-${Date.now()}`))}>Add departure</Button>
    </div>
  )}
</Form.List>
```

Define the extracted row with `field: { key: number; name: number }`, `form: FormInstance<TourRecord>`, and `onRemove: () => void`. Call `Form.useWatch(["departureSchedule", field.name, "status"], form)` once at the top level of `DepartureEditorRow`, then render the hidden id, date input, visibility switch, status select, conditional remaining-seat `InputNumber`, and remove button shown in the failing source contracts. Show unresolved legacy strings in a read-only `Alert` above the list when `tour.departureSchedule === undefined` and either legacy field is non-empty.

- [ ] **Step 4: Move and style the single sticky action bar**

Move the existing actions immediately after the opening `<Form>` and before the first `EditorSection`. Use `position: sticky`, `top: 56px`, `z-index: 9`, an opaque background, bottom border, and mobile full-width buttons. Add grid styles for `.cms-tour-departure-list` and `.cms-tour-departure-row`; collapse each row to one column below 768px.

- [ ] **Step 5: Run the editor tests**

Run: `npm test -- test/tour-editor-layout.test.ts test/tour-editor-state.test.ts`

Expected: PASS with 0 failures.

- [ ] **Step 6: Lint the editor files**

Run: `npx eslint src/components/tour-editor.tsx src/lib/tour-editor-state.ts test/tour-editor-layout.test.ts`

Expected: exit 0 with no lint errors, including no hooks-in-loop error.

- [ ] **Step 7: Commit Task 2**

```bash
git add src/components/tour-editor.tsx src/app/admin/admin.css test/tour-editor-layout.test.ts
git commit -m "feat: edit tour departure statuses in cms"
```

---

### Task 3: Structured booking availability, preselection, and API enforcement

**Files:**
- Modify: `src/lib/tour-departure-availability.ts`
- Modify: `test/tour-departure-availability.test.ts`
- Modify: `src/components/tour/tour-booking-page.tsx`
- Modify: `src/app/tours/[slug]/book/page.tsx`
- Modify: `src/app/api/bookings/route.ts`
- Modify: `test/tour-booking.test.ts`

**Interfaces:**
- Consumes: `Tour.departureSchedule`, `formatTourDepartureDate`, `getTourDepartureStatusLabel`, `isTourDepartureBookable`, and `isTourDepartureInquiry` from Task 1.
- Produces: `getTourDepartureOptions(lang, schedule, legacyDepartures, legacyLocalizedDepartures): TourDepartureOption[]`.
- Produces: `TourDepartureOption` with `value`, `label`, `statusLabel`, `bookable`, `inquiry`, and `soldOut` compatibility fields.
- Produces: `initialDeparture?: string` on `TourBookingPage` and `?departure=YYYY-MM-DD` preselection support.

- [ ] **Step 1: Replace availability tests with structured and legacy cases**

Add assertions to `test/tour-departure-availability.test.ts`:

```ts
const structured = [
  { id: "open", date: "2027-07-03", status: "accepting" as const, statusVisible: true },
  { id: "last", date: "2027-07-17", status: "limited" as const, statusVisible: true, remainingSeats: 4 },
  { id: "sold", date: "2027-07-31", status: "soldOut" as const, statusVisible: true },
  { id: "ask", date: "2027-08-14", status: "inquiry" as const, statusVisible: true },
];

test("maps structured departures to localized booking options", () => {
  const options = getTourDepartureOptions("zh", structured, [], []);
  assert.deepEqual(options.map(({ value, statusLabel, bookable, inquiry }) => ({ value, statusLabel, bookable, inquiry })), [
    { value: "2027-07-03", statusLabel: "接受预订", bookable: true, inquiry: false },
    { value: "2027-07-17", statusLabel: "仅剩 4 席", bookable: true, inquiry: false },
    { value: "2027-07-31", statusLabel: "已售罄", bookable: false, inquiry: false },
    { value: "2027-08-14", statusLabel: "接受咨询", bookable: false, inquiry: true },
  ]);
});

test("rejects inquiry-only and unavailable structured departures", () => {
  const options = getTourDepartureOptions("en", structured, [], []);
  assert.doesNotThrow(() => requireBookableTourDeparture("2027-07-03", options));
  assert.throws(() => requireBookableTourDeparture("2027-07-31", options), /available departure/i);
  assert.throws(() => requireBookableTourDeparture("2027-08-14", options), /available departure/i);
});
```

Retain one existing legacy sold-out-marker test to prove backward compatibility.

- [ ] **Step 2: Run availability tests and observe signature/behavior failures**

Run: `npm test -- test/tour-departure-availability.test.ts`

Expected: FAIL because the helper does not accept structured schedules.

- [ ] **Step 3: Implement structured-first option generation**

Update the helper signature and option type. If `schedule` is defined and non-empty, map its ISO values and domain rules. Otherwise execute the existing legacy logic. Preserve `soldOut: !bookable && !inquiry` only for existing consumers while migrating the booking page to `bookable`.

- [ ] **Step 4: Add failing booking-page/API source contracts**

Extend `test/tour-booking.test.ts` to assert:

```ts
assert.match(bookingPageSource, /initialDeparture\?: string/);
assert.match(bookingRouteSource, /searchParams: Promise<\{ departure\?: string \| string\[\] \}>/);
assert.match(bookingRouteSource, /initialDeparture=\{departure\}/);
assert.match(apiSource, /tour\.departureSchedule/);
```

- [ ] **Step 5: Run booking tests and observe failures**

Run: `npm test -- test/tour-booking.test.ts`

Expected: FAIL because route preselection and structured API validation are absent.

- [ ] **Step 6: Pass structured schedules through every booking boundary**

Update all `getTourDepartureOptions` calls to pass `tour.departureSchedule`. Add `searchParams` to the booking route using the Next.js 16 promise form already used elsewhere:

```ts
type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ departure?: string | string[] }>;
};
```

Resolve `params` and `searchParams` together, normalize `departure` with `Array.isArray(departure) ? departure[0] : departure`, pass the result as `initialDeparture`, and initialize the client form only when the requested option exists and is bookable. Use `bookable` to disable options. Keep inquiry-only options out of booking submission even if a visitor manually edits the URL or request body.

- [ ] **Step 7: Run Task 3 tests**

Run: `npm test -- test/tour-departure-availability.test.ts test/tour-booking.test.ts`

Expected: PASS with 0 failures.

- [ ] **Step 8: Commit Task 3**

```bash
git add src/lib/tour-departure-availability.ts test/tour-departure-availability.test.ts src/components/tour/tour-booking-page.tsx src/app/tours/[slug]/book/page.tsx src/app/api/bookings/route.ts test/tour-booking.test.ts
git commit -m "feat: enforce departure sales status in booking"
```

---

### Task 4: Public status rows, sticky booking panel, mobile bar, and information layout

**Files:**
- Create: `src/components/tour/departure-status.tsx`
- Create: `src/components/tour/departure-status.module.css`
- Create: `src/components/tour/tour-booking-panel.tsx`
- Create: `src/components/tour/tour-booking-panel.module.css`
- Create: `test/tour-detail-booking-controls.test.ts`
- Modify: `src/components/tour/tour-detail.tsx`
- Modify: `src/components/tour/tour-detail.module.css`
- Modify: `src/lib/localized-content.ts`
- Test: `test/tour-content.test.ts`

**Interfaces:**
- Consumes: Task 1 status/date formatters and Task 3 `TourDepartureOption` generation.
- Produces: `DepartureStatusBadge({ departure, lang })` and `DepartureStatusList({ departures, lang })`.
- Produces: `TourBookingPanel({ tour, promotion, phoneHref, phoneLabel, displayTitle })` with desktop and mobile variants.
- Produces: `?departure=<ISO date>` links for bookable departures and the existing contact-prefill link for inquiry departures.

- [ ] **Step 1: Invoke `frontend-design` and write failing public UI contracts**

Read `/home/ltt/.codex/skills/frontend-design/SKILL.md` before choosing final spacing, hierarchy, and breakpoint details. Then create `test/tour-detail-booking-controls.test.ts`:

```ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const detail = readFileSync(new URL("../src/components/tour/tour-detail.tsx", import.meta.url), "utf8");
const detailCss = readFileSync(new URL("../src/components/tour/tour-detail.module.css", import.meta.url), "utf8");
const panelCss = readFileSync(new URL("../src/components/tour/tour-booking-panel.module.css", import.meta.url), "utf8");
const statusCss = readFileSync(new URL("../src/components/tour/departure-status.module.css", import.meta.url), "utf8");

test("detail renders one status list and persistent booking controls", () => {
  assert.match(detail, /<DepartureStatusList/);
  assert.match(detail, /<TourBookingPanel/);
  assert.match(panelCss, /position:\s*sticky/);
  assert.match(panelCss, /position:\s*fixed/);
  assert.match(panelCss, /env\(safe-area-inset-bottom/);
});

test("defines all five approved status treatments", () => {
  for (const name of ["accepting", "limited", "soldOut", "upcoming", "inquiry"]) {
    assert.match(statusCss, new RegExp(`\\.${name}\\s*\\{`));
  }
});

test("places booking before essentials and groups inclusions responsively", () => {
  assert.ok(detail.indexOf("<TourBookingPanel") < detail.indexOf("tripEssentials"));
  assert.match(detail, /className=\{styles\.inclusionGrid\}/);
  assert.match(detailCss, /\.inclusionGrid\s*\{[^}]*grid-template-columns:\s*repeat\(2,/);
  assert.match(detailCss, /@media \(max-width:\s*767px\)[\s\S]*\.inclusionGrid\s*\{[^}]*grid-template-columns:\s*1fr;/);
});
```

- [ ] **Step 2: Run the new UI test and observe missing-file failures**

Run: `npm test -- test/tour-detail-booking-controls.test.ts`

Expected: FAIL because the new components and styles do not exist.

- [ ] **Step 3: Implement localized departure status components**

Build semantic rows with `<time dateTime={departure.date}>` and render `DepartureStatusBadge` only when `statusVisible` is true. Map status names directly to CSS Module keys so exactly one class is selected for each departure.

- [ ] **Step 4: Extract the booking card into `TourBookingPanel`**

Begin `tour-booking-panel.tsx` with `"use client";` because it owns the selected-departure state. Move the current fares, promotion, book button, and phone button into the new component without dropping hot-sale presentation. Add a departure `<select>` sourced from Task 3. Use these exact action rules:

```ts
const selected = options.find((option) => option.value === selectedValue);
const bookingHref = selected?.bookable
  ? `/tours/${tour.slug}/book?departure=${encodeURIComponent(selected.value)}`
  : `/tours/${tour.slug}/book`;
const primaryHref = selected?.inquiry
  ? getContactQuoteHref(displayTitle)
  : bookingHref;
const primaryDisabled = Boolean(selected && !selected.bookable && !selected.inquiry);
```

Render the fixed mobile bar from the same component with starting price, `tel:` link, and booking entry point. Give the page a mobile-only bottom padding equal to the bar height plus `env(safe-area-inset-bottom)`.

- [ ] **Step 5: Reorder detail content and add the responsive inclusion group**

Render the departure/status list next to the existing hero-adjacent booking CTA. In the right column, render the booking panel first, Trip Essentials second, and policy cards third. Move Included and Not Included into one `inclusionGrid` in the main content after the itinerary; preserve the current conditional rendering for empty lists.

Make only the booking card sticky on desktop. Do not keep the entire information column sticky, because a tall sidebar must remain scrollable.

- [ ] **Step 6: Add public localization keys**

Add exact English/Chinese strings for departure selection and mobile actions to `src/lib/localized-content.ts`, including `selectDeparture`, `startingPrice`, and the status labels not already produced by the domain helper.

- [ ] **Step 7: Run public detail tests**

Run: `npm test -- test/tour-detail-booking-controls.test.ts test/tour-content.test.ts test/tour-departure-availability.test.ts`

Expected: PASS with 0 failures.

- [ ] **Step 8: Lint public detail components**

Run: `npx eslint src/components/tour/departure-status.tsx src/components/tour/tour-booking-panel.tsx src/components/tour/tour-detail.tsx src/lib/localized-content.ts test/tour-detail-booking-controls.test.ts`

Expected: exit 0.

- [ ] **Step 9: Commit Task 4**

```bash
git add src/components/tour/departure-status.tsx src/components/tour/departure-status.module.css src/components/tour/tour-booking-panel.tsx src/components/tour/tour-booking-panel.module.css src/components/tour/tour-detail.tsx src/components/tour/tour-detail.module.css src/lib/localized-content.ts test/tour-detail-booking-controls.test.ts test/tour-content.test.ts
git commit -m "feat: add persistent tour booking controls"
```

---

### Task 5: Sticky Tour Library scrolling, fixed header, and pagination

**Files:**
- Modify: `src/components/synced-horizontal-scroller.tsx`
- Modify: `src/components/tours-workspace.tsx`
- Modify: `src/app/admin/admin.css`
- Modify: `test/tour-library-horizontal-scroll.test.ts`

**Interfaces:**
- Consumes: existing `SyncedHorizontalScroller` target discovery and bidirectional scroll synchronization.
- Produces: a sticky `.cms-synced-horizontal-scrollbar` below the 56px CMS top bar.
- Produces: Ant Design table sticky header offset below both top bar and mirrored scrollbar.
- Produces: 10/20/50 page sizes with 20 as the default.

- [ ] **Step 1: Extend failing Tour Library contracts**

Add to `test/tour-library-horizontal-scroll.test.ts`:

```ts
assert.match(workspaceSource, /defaultPageSize:\s*20/);
assert.match(workspaceSource, /pageSizeOptions:\s*\[10,\s*20,\s*50\]/);
assert.match(workspaceSource, /showSizeChanger:\s*true/);
assert.match(workspaceSource, /sticky=\{\{\s*offsetHeader:\s*92\s*\}\}/);
assert.match(adminCss, /\.cms-synced-horizontal-scrollbar\s*\{[^}]*position:\s*sticky;[^}]*top:\s*56px;/);
```

- [ ] **Step 2: Run the focused test and observe failures**

Run: `npm test -- test/tour-library-horizontal-scroll.test.ts`

Expected: FAIL because pagination is disabled and the scrollbar is not sticky.

- [ ] **Step 3: Configure pagination and the sticky table header**

Replace `pagination={false}` with:

```tsx
pagination={{
  defaultPageSize: 20,
  pageSizeOptions: [10, 20, 50],
  showSizeChanger: true,
  showTotal: (total, range) => `${range[0]}-${range[1]} of ${total}`,
}}
sticky={{ offsetHeader: 92 }}
```

Keep pagination uncontrolled so ProTable retains its own sort/filter/page state and reacts normally when page size changes.

- [ ] **Step 4: Make the mirrored scrollbar sticky without changing synchronization**

Add `position: sticky`, `top: 56px`, `z-index: 8`, and an opaque background to the scrollbar. Preserve its current hidden-overflow behavior and width measurement. Add `scrollbar-gutter: stable` and a subtle bottom border so the table header never visually overlaps it.

- [ ] **Step 5: Run Tour Library tests**

Run: `npm test -- test/tour-library-horizontal-scroll.test.ts test/admin-scroll-restoration.test.ts`

Expected: PASS with 0 failures.

- [ ] **Step 6: Commit Task 5**

```bash
git add src/components/synced-horizontal-scroller.tsx src/components/tours-workspace.tsx src/app/admin/admin.css test/tour-library-horizontal-scroll.test.ts
git commit -m "feat: improve tour library navigation"
```

---

### Task 6: Default All-month filter with deduplication

**Files:**
- Modify: `src/lib/explore-by-month.ts`
- Modify: `src/components/listing/popular-by-month.tsx`
- Modify: `src/lib/localized-content.ts`
- Modify: `test/explore-by-month.test.ts`

**Interfaces:**
- Produces: `combineExploreMonthDestinations(entries: readonly MonthEntry[]): MonthDestination[]`.
- Consumes: already resolved/region-filtered month entries, so upstream filters remain effective.
- Produces: virtual `all` panel selected by default; it is never persisted as an `ExploreMonthKey`.

- [ ] **Step 1: Write failing deduplication tests**

Extend `test/explore-by-month.test.ts`:

```ts
import { readFileSync } from "node:fs";
import { combineExploreMonthDestinations } from "../src/lib/explore-by-month.ts";

test("combines all months in stable order and deduplicates linked tours", () => {
  const destinations = combineExploreMonthDestinations([
    { month: "Jan", label: "January", destinations: [
      { id: "jan-a", tourSlug: "a", name: "A", region: "", tag: "", desc: "", image: "" },
    ] },
    { month: "Feb", label: "February", destinations: [
      { id: "feb-a", tourSlug: "a", name: "A again", region: "", tag: "", desc: "", image: "" },
      { id: "feb-b", tourSlug: "b", name: "B", region: "", tag: "", desc: "", image: "" },
    ] },
  ]);
  assert.deepEqual(destinations.map((entry) => entry.tourSlug), ["a", "b"]);
});
```

Add source assertions that `PopularByMonth` initializes `selectedMonth` to `"all"`, constructs the synthetic panel before the real source, and gets its label from `getLocalizedStaticText(lang, "allMonths")`:

```ts
const popularSource = readFileSync(
  new URL("../src/components/listing/popular-by-month.tsx", import.meta.url),
  "utf8",
);
assert.match(popularSource, /useState\("all"\)/);
assert.match(popularSource, /month:\s*"all"/);
assert.match(popularSource, /getLocalizedStaticText\(lang,\s*"allMonths"\)/);
assert.ok(popularSource.indexOf('month: "all"') < popularSource.indexOf("...source"));
```

- [ ] **Step 2: Run month tests and observe failures**

Run: `npm test -- test/explore-by-month.test.ts`

Expected: FAIL because the combining helper and All tab do not exist.

- [ ] **Step 3: Implement stable month aggregation**

Flatten entries in their current order. Deduplicate using trimmed `tourSlug` when present, otherwise `id`, otherwise a stable composite of `name` and `href`. Return cloned destinations so callers cannot mutate CMS content.

- [ ] **Step 4: Add the virtual localized All panel**

In `PopularByMonth`, resolve/filter real months first, then construct:

```ts
const panels = [
  {
    month: "all",
    label: getLocalizedStaticText(lang, "allMonths"),
    destinations: combineExploreMonthDestinations(source),
  },
  ...source,
];
const [selectedMonth, setSelectedMonth] = useState("all");
```

Render `panels.map` so All is the first tab. Add `allMonths: "All"` and `allMonths: "全部"` to the localized static text maps. Keep the existing empty state and active styles.

- [ ] **Step 5: Run month and listing tests**

Run: `npm test -- test/explore-by-month.test.ts test/tour-filters.test.ts test/bus-browse-and-booking.test.ts`

Expected: PASS with 0 failures.

- [ ] **Step 6: Commit Task 6**

```bash
git add src/lib/explore-by-month.ts src/components/listing/popular-by-month.tsx src/lib/localized-content.ts test/explore-by-month.test.ts
git commit -m "feat: add all-month tour browsing"
```

---

### Task 7: Full regression verification and handoff

**Files:**
- Modify only files required to fix failures introduced by Tasks 1-6.
- Do not weaken existing assertions or remove unrelated behavior to make verification pass.

**Interfaces:**
- Consumes: all deliverables from Tasks 1-6.
- Produces: a lint-clean, test-clean, production-build-clean revision.

- [ ] **Step 1: Run every automated test**

Run: `npm test`

Expected: exit 0, 0 failed tests.

- [ ] **Step 2: Run ESLint across the repository**

Run: `npm run lint`

Expected: exit 0 with no errors.

- [ ] **Step 3: Run the Next.js 16 production build**

Run: `npm run build`

Expected: exit 0 and successful route compilation.

- [ ] **Step 4: Inspect the final change set**

Run:

```bash
git status --short
git diff --check
git log --oneline --decorate -8
```

Expected: no whitespace errors; only the planned files are modified or committed; the task commits are present in order.

- [ ] **Step 5: Commit verification-only fixes if needed**

If Steps 1-3 required a scoped code correction, stage exactly those correction files and commit:

```bash
git commit -m "fix: resolve website revision regressions"
```

If no correction was required, do not create an empty commit.

- [ ] **Step 6: Report verification evidence**

Report the exact test count, lint exit status, build exit status, commit list, and any remaining external prerequisite. Do not claim completion from code inspection alone.
