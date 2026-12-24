# Website Change Request Repairs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Repair change requests 02–06 while retaining Hot Sales optimistic concurrency and recoverable legacy data.

**Architecture:** Keep each repair inside its existing domain boundary: itinerary parsing, Tour Library UI state, module image presentation, admin conflict recovery, and Destination Categories presentation. Extend the authenticated home-modules GET response for conflict reloads, and keep all persistence/concurrency rules unchanged.

**Tech Stack:** Next.js 16.2.9 App Router, React 19, TypeScript, Ant Design 5, Node test runner, Supabase REST/RPC.

**Spec:** `docs/superpowers/specs/2026-12-24-website-change-request-repairs-design.md`

## Global Constraints

- Read relevant guides under `node_modules/next/dist/docs/` before changing Next.js APIs.
- Follow RED/GREEN TDD for every behavior change.
- Do not weaken or auto-retry Hot Sales optimistic concurrency.
- Do not delete stored `bus_content` data or add a destructive migration.
- Preserve unrelated working-tree changes.

---

### Task 1: Parse Structurally Separated Itinerary Titles

**Files:**
- Modify: `test/tour-import-mapper.test.ts`
- Modify: `src/lib/tour-itinerary-parser.ts`

**Interfaces:**
- Consumes: `parseItineraryFromRichText(description: string): TourDay[]`
- Produces: structural first-line title parsing for titles beginning with narrative verbs.

- [ ] **Step 1: Write failing AC06 tests**

Add literal cases for paragraph and `<br>` markup whose title is `抵达上海` and whose description begins `抵达上海后，由当地导游于机场迎接`.

- [ ] **Step 2: Verify RED**

Run: `node --experimental-strip-types --test test/tour-import-mapper.test.ts`

Expected: the new cases fail because title and description both contain the full segment.

- [ ] **Step 3: Implement structural-title precedence**

When `bodySource` contains a line boundary, accept a non-empty first line of at most 120 characters as the title without applying the narrative-start rejection. Keep the inline heuristic unchanged.

- [ ] **Step 4: Verify GREEN**

Run the same focused test and confirm all cases pass.

### Task 2: Preserve Tour Library Pagination

**Files:**
- Create: `src/lib/tour-list-pagination.ts`
- Create: `test/tour-list-pagination.test.ts`
- Modify: `src/components/tours-workspace.tsx`

**Interfaces:**
- Produces: `createTourListPagination()` and `updateTourListPagination(page, pageSize)` returning validated `{ current, pageSize }` state.
- Consumes: Ant Design pagination `onChange(page, pageSize)`.

- [ ] **Step 1: Write failing pagination state tests**

Cover default `{ current: 1, pageSize: 20 }`, retaining page 3/size 20, and normalizing invalid values.

- [ ] **Step 2: Verify RED**

Run: `node --experimental-strip-types --test test/tour-list-pagination.test.ts`

Expected: import fails because the module does not exist.

- [ ] **Step 3: Implement and wire controlled pagination**

Create the pure helper, store its result in `ToursWorkspace`, and pass `current`, `pageSize`, and `onChange` to `ProTable.pagination`. Leave scroll restoration intact.

- [ ] **Step 4: Verify GREEN**

Run pagination and scroll-restoration tests together.

### Task 3: Make Image Reset And Removal Honest

**Files:**
- Modify: `test/module-editor.test.ts`
- Modify: `src/lib/module-editor.ts`
- Modify: `src/components/home-module-editor.tsx`

**Interfaces:**
- Produces: `getImageFieldAction(moduleId, definition)` returning `{ kind: "remove" | "reset", value: string }`.
- Consumes: seed module image values and `FieldDefinition.allowEmpty`.

- [ ] **Step 1: Write failing image action tests**

Assert Navbar Logo and Hero icon fields reset to their seed paths while QR fields remove to an empty string.

- [ ] **Step 2: Verify RED**

Run: `node --experimental-strip-types --test test/module-editor.test.ts`

Expected: helper is missing.

- [ ] **Step 3: Implement image action derivation and UI**

Use `Reset Default` for non-empty default images and `Remove Image` for `allowEmpty` fields. Stage the derived value and render helper text explaining Upload → Save Draft → Publish.

- [ ] **Step 4: Verify GREEN**

Run module-editor and home-content tests.

### Task 4: Recover Safely From Hot Sales Conflicts

**Files:**
- Create: `src/lib/admin-api-response.ts`
- Create: `test/admin-api-response.test.ts`
- Modify: `test/admin-state.test.ts`
- Modify: `src/lib/admin-state.ts`
- Modify: `src/app/api/admin/home-modules/route.ts`
- Modify: `src/components/admin-shell.tsx`
- Modify: `src/components/home-module-editor.tsx`
- Modify: `test/hot-sales-persistence.test.ts`

**Interfaces:**
- Produces: `AdminApiError` carrying HTTP status, `readAdminApiResponse<T>(response)`, and `replaceLoadedHomeModule(state, module)` for explicit conflict reload.
- GET `/api/admin/home-modules` returns `{ modules: HomeModuleRecord[], tours: TourRecord[] }` after admin authorization.
- `HomeModuleEditor` consumes conflict state and `onLoadLatestData` to render a warning action.

- [ ] **Step 1: Write failing API error and latest-state tests**

Verify a 409 response throws `AdminApiError` with status 409; explicit replacement installs the server Hot Sales module and clears dirty state; route coverage expects latest tours in the GET payload.

- [ ] **Step 2: Verify RED**

Run the three focused test files and confirm failures are caused by missing behavior.

- [ ] **Step 3: Implement status-aware response handling**

Replace the local response parser with the shared helper. Detect only Hot Sales 409 responses and set a local conflict flag; leave other failures unchanged.

- [ ] **Step 4: Implement confirmed latest-data loading**

Render an Ant Design warning with `Load latest data`. Confirm that unsaved conflicting edits will be discarded, GET fresh modules/tours, atomically install both only after a successful response, clear the conflict flag, and retain stale state when the request fails.

- [ ] **Step 5: Verify GREEN and synchronization coverage**

Run API-response, admin-state, Hot Sales sync, and persistence tests.

### Task 5: Remove The Obsolete Bus Tours Monthly Edit Surface

**Files:**
- Modify: `test/destination-categories.test.ts`
- Modify: `src/components/destination-category-editor.tsx`
- Modify: `src/components/home-module-editor.tsx`
- Delete: `src/components/bus-tours-content-editor.tsx`

**Interfaces:**
- Destination category persistence continues accepting `busContent` unchanged.
- Homepage Explore by Month and the public standard Bus Tours listing remain unchanged.

- [ ] **Step 1: Update the regression expectation**

Add a test asserting the Destination Categories editor no longer imports or renders Bus Tours Content while persistence helpers still round-trip stored Bus content.

- [ ] **Step 2: Verify RED**

Run destination-category tests and confirm the obsolete editor assertion fails.

- [ ] **Step 3: Remove only the edit surface**

Remove the component import/rendering and unused `tours` prop, then delete the unused component file. Do not change Supabase row mapping.

- [ ] **Step 4: Verify GREEN**

Run destination-category and bus-browse tests.

### Task 6: Full Verification

**Files:**
- Verify all modified files.

- [ ] **Step 1: Run focused tests**

Run all test files touched by Tasks 1–5.

- [ ] **Step 2: Run the full test suite**

Run: `npm test`

- [ ] **Step 3: Run static and production checks**

Run: `npm run lint`, `npm run build`, and `git diff --check`.

- [ ] **Step 4: Review the final diff**

Confirm no secrets, generated build artifacts, destructive migrations, or unrelated edits are included.
