# Website Revision Requirements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the approved QR, Contact Us, Travel Services, typography, quote-flow, and Bus Tours revisions without creating a new CMS workspace or changing duplicate Tour Type values.

**Architecture:** Keep the four existing CMS modules as the editing surfaces for one synchronized pair of QR image fields. Add pure row-building helpers so draft saves and publishes can persist all linked modules together, then update the existing public components to consume their module-local synchronized values. The remaining visual changes stay inside the existing shared page components and category filter pipeline.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, CSS Modules/global CSS, Supabase REST persistence, Node test runner, PostCSS assertions, ESLint.

**Spec:** `docs/superpowers/specs/2026-12-18-website-revision-requirements-design.md`

## Global Constraints

- Do not create a new QR management workspace, settings page, or database table.
- Synchronize only `wechatQrImage` and `whatsappQrImage`; labels remain module-specific.
- Draft saves must not change public QR values; publishing one linked module updates all four public QR values.
- Keep the existing responsive Travel Services promotional-image frame and show the complete image with `contain`.
- Use the user-supplied YunFeng JingLong XingShu only for “中环旅游” in the homepage Hero. The archive's notice requires the asset owner to confirm commercial-use authorization with the original author.
- Do not rename, merge, migrate, or delete `巴士`, `Bus Tour`, `跟团游`, or `Group Tour` values.
- Preserve unrelated user changes already present in the worktree and stage only files belonging to each task.

---

### Task 1: Shared QR schema and pure synchronization model

**Files:**
- Create: `src/lib/shared-qr-sync.ts`
- Modify: `src/data/cms-seed.ts`
- Modify: `src/lib/home-content.ts`
- Test: `test/shared-qr-sync.test.ts`
- Test: `test/home-content.test.ts`

**Interfaces:**
- Produces: `SHARED_QR_MODULE_IDS`, `isSharedQrModuleId(id)`, `createSharedQrDraftRows(rows, sourceModule, updatedAt)`, and `createSharedQrPublishedRows(rows, sourceId, updatedAt)`.
- Produces CMS fields `wechatQrImage` and `whatsappQrImage` on `aboutSection`, `finalCta`, and `contactPage`, all with `allowEmpty: true`.
- Consumes existing `HomeModuleRow`, canonicalization, `createDraftHomeModuleRow`, and `createPublishedHomeModuleRow` utilities.

- [ ] **Step 1: Write failing schema and synchronization tests**

Add assertions that all three modules expose removable image fields and that draft synchronization changes only `draft_data`, while publish synchronization copies the pair to both `published_data` and `draft_data` without changing unrelated keys:

```ts
assert.deepEqual(SHARED_QR_MODULE_IDS, [
  "aboutSection", "finalCta", "contactPage",
]);
assert.equal(linked.data.unrelatedCopy, original.data.unrelatedCopy);
assert.equal(linked.draft_data?.wechatQrImage, "/new-wechat.jpg");
assert.equal(linked.published_data.wechatQrImage, "/old-wechat.jpg");
```

- [ ] **Step 2: Run the focused tests and confirm RED**

Run: `npm test -- test/shared-qr-sync.test.ts test/home-content.test.ts`

Expected: failure because the helper and Final CTA/Contact Us QR fields do not exist.

- [ ] **Step 3: Add the three-module schema and pure row helpers**

Implement exact shared field extraction:

```ts
export type SharedQrImages = {
  wechatQrImage: string;
  whatsappQrImage: string;
};

export const SHARED_QR_MODULE_IDS = [
  "aboutSection", "finalCta", "contactPage",
] as const;
```

Canonicalize every linked row through the existing seed schema. Draft helpers must call `createDraftHomeModuleRow` for each linked row; publish helpers must patch each canonical draft and call `createPublishedHomeModuleRow`. Preserve non-QR data from each row.

- [ ] **Step 4: Run the focused tests and confirm GREEN**

Run: `npm test -- test/shared-qr-sync.test.ts test/home-content.test.ts`

Expected: all tests pass.

- [ ] **Step 5: Commit Task 1**

```bash
git add src/lib/shared-qr-sync.ts src/data/cms-seed.ts src/lib/home-content.ts test/shared-qr-sync.test.ts test/home-content.test.ts
git commit -m "feat(cms): model synchronized customer QR images"
```

### Task 2: Persist synchronized QR drafts and publishes

**Files:**
- Modify: `src/lib/supabase-home-content.ts`
- Modify: `src/app/api/admin/home-modules/[id]/route.ts`
- Modify: `src/components/admin-shell.tsx`
- Test: `test/shared-qr-persistence.test.ts`

**Interfaces:**
- Consumes Task 1 row helpers and module-id guard.
- Produces `saveSharedQrModuleDraft(module): Promise<{ module; linkedModules }>`.
- Produces `publishSharedQrModules(id): Promise<{ module; linkedModules }>`.
- API responses retain `module` and return all other synchronized records in `linkedModules`.

- [ ] **Step 1: Write failing persistence and route-contract tests**

Export request-injected variants `saveSharedQrModuleDraftWithRequest` and `publishSharedQrModulesWithRequest`. The fake request records the single `/rest/v1/home_modules?on_conflict=id` upsert body and returns those rows. Verify that one REST upsert contains four module rows, draft save leaves published QR values unchanged, publish updates all four published values, and a source assertion confirms the admin applies returned `linkedModules`.

```ts
assert.equal(saved.home_modules.length, 4);
assert.equal(result.linkedModules.length, 3);
assert.match(routeSource, /saveSharedQrModuleDraft/);
assert.match(routeSource, /publishSharedQrModules/);
```

- [ ] **Step 2: Run the focused test and confirm RED**

Run: `npm test -- test/shared-qr-persistence.test.ts`

Expected: failure because synchronized persistence functions are missing.

- [ ] **Step 3: Add synchronized persistence and route merging**

Load all linked rows, build all four next rows with Task 1 helpers, and send them through one existing `upsertHomeModuleRows` call. Return the selected source module separately and the other three as `linkedModules`. Merge these linked records with existing phone/contact synchronization results by module id so the most recent record wins.

- [ ] **Step 4: Run focused persistence tests and confirm GREEN**

Run: `npm test -- test/shared-qr-persistence.test.ts test/homepage-tour-selection-persistence.test.ts`

Expected: all pass and existing linked-module handling remains intact.

- [ ] **Step 5: Commit Task 2**

```bash
git add src/lib/supabase-home-content.ts src/app/api/admin/home-modules/[id]/route.ts src/components/admin-shell.tsx test/shared-qr-persistence.test.ts
git commit -m "feat(cms): synchronize QR images on save and publish"
```

### Task 3: Simplify homepage quote flow and move QR presentation

**Files:**
- Modify: `src/app/page.tsx`
- Modify: `src/components/hero.tsx`
- Modify: `src/components/final-cta.tsx`
- Modify: `src/app/globals.css`
- Test: `test/quote-contact-flow.test.ts`

**Interfaces:**
- Consumes synchronized `finalCta.wechatQrImage` and `finalCta.whatsappQrImage`.
- Consumes `getContactQuoteHref()` and existing localized QR labels/defaults.
- Produces Final CTA markup classes `final-cta-qr`, `final-cta-qr-item`, and `final-cta-qr-image`.

- [ ] **Step 1: Replace old quote-flow expectations with failing requirements**

Assert Hero imports/calls `getContactQuoteHref`, the homepage omits `<Newsletter`, and Final CTA conditionally renders both QR fields around the primary action.

```ts
assert.match(hero, /getContactQuoteHref\(\)/);
assert.doesNotMatch(home, /<Newsletter/);
assert.match(finalCta, /wechatQrImage/);
assert.match(finalCta, /whatsappQrImage/);
```

- [ ] **Step 2: Run the quote-flow test and confirm RED**

Run: `npm test -- test/quote-contact-flow.test.ts test/hero-slideshow.test.ts`

Expected: old `#contact` and Newsletter render assertions fail.

- [ ] **Step 3: Implement direct links and responsive QR layout**

Remove only the Newsletter import/data/render from `page.tsx`; leave the CMS seed untouched. Use `getContactQuoteHref()` for both buttons. Render each non-empty QR with `next/image`, its module-local label, and responsive desktop/mobile CSS. Avoid a nested `<button>` inside `<Link>` by styling the link itself as the button.

- [ ] **Step 4: Run quote-flow tests and confirm GREEN**

Run: `npm test -- test/quote-contact-flow.test.ts test/hero-slideshow.test.ts test/contact-prefill.test.ts`

Expected: all pass.

- [ ] **Step 5: Commit Task 3**

```bash
git add src/app/page.tsx src/components/hero.tsx src/components/final-cta.tsx src/app/globals.css test/quote-contact-flow.test.ts test/hero-slideshow.test.ts
git commit -m "feat(home): streamline quote actions and relocate QR codes"
```

### Task 4: Add Contact Us map upload and dual QR display

**Files:**
- Modify: `src/data/cms-seed.ts`
- Modify: `src/components/contact/contact-page.tsx`
- Modify: `src/components/contact/contact-page.module.css`
- Test: `test/contact-page-presentation.test.ts`
- Test: `test/home-content.test.ts`

**Interfaces:**
- Consumes `contactPage.mapImage`, synchronized QR images, and localized page-specific QR labels.
- Produces a fallback placeholder when `mapImage` is empty and a complete responsive image when set.

- [ ] **Step 1: Write failing map and dual-QR tests**

Assert `mapImage` is a removable CMS image field, the Google Maps anchor is unchanged, a configured map uses `object-fit: contain`, both QR images are read from content, and empty values suppress individual items.

- [ ] **Step 2: Run focused tests and confirm RED**

Run: `npm test -- test/contact-page-presentation.test.ts test/home-content.test.ts`

Expected: missing map field and hard-coded WhatsApp-only markup fail.

- [ ] **Step 3: Implement CMS map field and Contact Us presentation**

Add `mapImage`, `wechatQrImage`, and `whatsappQrImage` fields with `allowEmpty: true`, plus independent localized labels. Inside the current anchor, render the configured `Image` when present; otherwise render the existing generated map markup. Render a responsive QR list beneath the anchor.

- [ ] **Step 4: Run focused tests and confirm GREEN**

Run: `npm test -- test/contact-page-presentation.test.ts test/home-content.test.ts test/contact-prefill.test.ts`

Expected: all pass.

- [ ] **Step 5: Commit Task 4**

```bash
git add src/data/cms-seed.ts src/components/contact/contact-page.tsx src/components/contact/contact-page.module.css test/contact-page-presentation.test.ts test/home-content.test.ts
git commit -m "feat(contact): manage map image and shared QR contacts"
```

### Task 5: Show complete Travel Services promotional images

**Files:**
- Modify: `src/components/services/service-page.module.css`
- Test: `test/service-page-presentation.test.ts`

**Interfaces:**
- Keeps the existing `.promoImageWrap` `aspect-ratio: 5 / 1` desktop frame and `16 / 7` mobile frame.
- Changes only `.promoImage` fitting from `cover` to `contain` and keeps centered positioning.

- [ ] **Step 1: Write a failing CSS assertion**

```ts
assert.equal(wrap.get("aspect-ratio"), "5 / 1");
assert.equal(image.get("object-fit"), "contain");
assert.equal(image.get("object-position"), "center");
```

- [ ] **Step 2: Run the test and confirm RED**

Run: `npm test -- test/service-page-presentation.test.ts`

Expected: `object-fit` is currently `cover`.

- [ ] **Step 3: Change the shared CSS to complete-image fitting**

Set `object-fit: contain`, keep the current frame, and retain the neutral wrapper background for letterboxing.

- [ ] **Step 4: Run service tests and confirm GREEN**

Run: `npm test -- test/service-page-presentation.test.ts test/service-contact.test.ts`

Expected: all pass.

- [ ] **Step 5: Commit Task 5**

```bash
git add src/components/services/service-page.module.css test/service-page-presentation.test.ts
git commit -m "fix(services): show complete promotional images"
```

### Task 6: Replace the Chinese Hero title font

**Files:**
- Create: `public/fonts/yun-feng-jing-long-xing-shu.ttf`
- Modify: `src/app/globals.css`
- Modify: `src/components/hero.module.css`
- Delete: `public/fonts/stxingkai.ttf`
- Test: `test/hero-chinese-typography.test.ts`

**Interfaces:**
- Produces local font-family name `YunFeng JingLong XingShu` at weight 400.
- Removes all runtime references to `STXingkai`.

- [ ] **Step 1: Update typography test to require YunFeng JingLong XingShu**

Assert the global `@font-face` points to `/fonts/yun-feng-jing-long-xing-shu.ttf`, only the “中环旅游” brand-name segment uses `YunFeng JingLong XingShu`, and no CSS mentions the replaced fonts.

- [ ] **Step 2: Run the typography test and confirm RED**

Run: `npm test -- test/hero-chinese-typography.test.ts`

Expected: current font remains STXingkai.

- [ ] **Step 3: Add the supplied font asset and update CSS**

Extract `YunFengJingLongXingShu-2.ttf` from the user-supplied archive, verify the font metadata and non-empty file, change the font face and Hero selector, and remove the old bundled font. Record that the archive's notice requires commercial-use authorization from the original author.

- [ ] **Step 4: Run typography tests and confirm GREEN**

Run: `npm test -- test/hero-chinese-typography.test.ts`

Expected: pass with no STXingkai reference.

- [ ] **Step 5: Commit Task 6**

```bash
git add public/fonts/yun-feng-jing-long-xing-shu.ttf src/app/globals.css src/components/hero.module.css test/hero-chinese-typography.test.ts
git add -u public/fonts/stxingkai.ttf
git commit -m "feat(typography): replace Chinese hero title font"
```

### Task 7: Simplify Bus Tours to the standard filtered list

**Files:**
- Modify: `src/data/tour-filters.ts`
- Modify: `src/app/tours/category/[slug]/page.tsx`
- Test: `test/tour-filters.test.ts`
- Modify: `test/bus-browse-and-booking.test.ts`

**Interfaces:**
- `filterToursForCategory(tours, "bus-tours")` includes only `tour.tourType === "Bus Tour"`.
- `TourCategoryPage` no longer enables or supplies Bus Tours browse sections.
- Existing `TourListing` standard filters remain unchanged and therefore match All Tours.

- [ ] **Step 1: Write failing exact-type and standard-list tests**

Add tours whose category ids/legacy flags claim Bus Tours but whose type is not `Bus Tour`, and assert exclusion. Replace browse-section source assertions with assertions that `showBrowseSections` and Bus content props are absent from the category page.

```ts
assert.deepEqual(
  filterToursForCategory(input, "bus-tours").map(({ slug }) => slug),
  ["exact-bus-tour"],
);
assert.doesNotMatch(categoryPage, /showBrowseSections/);
```

- [ ] **Step 2: Run focused Bus Tours tests and confirm RED**

Run: `npm test -- test/tour-filters.test.ts test/bus-browse-and-booking.test.ts`

Expected: category-id-first filtering and browse-section props fail the new assertions.

- [ ] **Step 3: Use exact Tour Type and remove browse-only props from the route**

Handle `bus-tours` before the generic `destinationCategoryIds` branch and return `tour.tourType === "Bus Tour"`. Stop importing Bus Tours browse helpers in the category route and let `TourListing` use its default standard list. Do not touch Tour Library editor type values or migration code.

- [ ] **Step 4: Run category tests and confirm GREEN**

Run: `npm test -- test/tour-filters.test.ts test/bus-browse-and-booking.test.ts test/destination-categories.test.ts test/public-tour-entry-points.test.ts`

Expected: all pass.

- [ ] **Step 5: Commit Task 7**

```bash
git add src/data/tour-filters.ts src/app/tours/category/[slug]/page.tsx test/tour-filters.test.ts test/bus-browse-and-booking.test.ts
git commit -m "feat(bus-tours): use standard Tour Type listing"
```

### Task 8: Full verification and delivery

**Files:**
- Modify only files required by failures directly caused by Tasks 1-7.

**Interfaces:**
- Consumes all preceding deliverables.
- Produces a verified production build with no regression in existing tests.

- [ ] **Step 1: Run the complete automated suite**

Run: `npm test`

Expected: all tests pass.

- [ ] **Step 2: Run lint**

Run: `npm run lint`

Expected: exit code 0 with no errors.

- [ ] **Step 3: Run homepage integration verification**

Run: `npm run verify:homepage`

Expected: exit code 0.

- [ ] **Step 4: Run the production build**

Run: `npm run build`

Expected: Next.js 16 production build succeeds.

- [ ] **Step 5: Inspect final scope and commit any verification-only fixes**

Run `git diff --check`, `git status --short`, and `git diff --stat`. Confirm existing unrelated Tour Type editor files remain un-staged and unmodified by this implementation. If verification required scoped fixes, stage each explicitly identified implementation/test file (never `git add .`) and commit them:

```bash
git commit -m "fix: resolve website revision verification issues"
```
