# Website Revision V2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add homepage readability glows, independently managed promotional images for all four Service detail pages, and language-specific WhatsApp/WeChat contact blocks.

**Architecture:** Keep the change inside the existing hero CSS, Service `page_content` JSON, and `aboutSection` module data. Add one pure contact resolver so missing-versus-explicitly-empty QR behavior is independently testable, reuse existing authenticated image upload paths, and render all Service variants through the shared `ServiceDetailPage` component.

**Tech Stack:** Next.js 16.2.9 App Router, React 19.2.4, TypeScript 5, Ant Design 5.29.3, CSS Modules, PostCSS test parsing, Supabase JSON storage, Node test runner.

**Spec:** `docs/superpowers/specs/2026-12-17-website-revision-v2-design.md`

## Global Constraints

- Read the relevant guides in `node_modules/next/dist/docs/` before changing Next.js component or image code.
- Keep the existing responsive hero title and subtitle sizes; do not add font-size CMS controls.
- Keep `Service.image` for the homepage card and `ServicePageFields.promoImage` for the detail page; neither field may mutate the other.
- English Service pages use WhatsApp; Chinese Service pages use WeChat.
- Missing legacy WeChat keys use bundled defaults; an explicitly empty QR value remains empty and hides that platform's QR and label.
- Keep WhatsApp and WeChat fields independent through editing, canonicalization, publishing, and rendering.
- Do not add database tables or change QR behavior on Newsletter or Contact Us.
- Preserve unrelated worktree changes in `src/app/admin/admin.css`, `src/components/admin-shell.tsx`, and `test/home-module-global-actions.test.ts`.
- Use test-driven development: run each focused test and observe the expected failure before changing implementation.

---

## File Structure

### New files

- `src/lib/service-contact.ts` — pure language-to-platform contact resolution, including missing and explicit-empty semantics.
- `test/hero-contrast-glow.test.ts` — CSS contracts for the title and per-card glow layers.
- `test/service-promo-image.test.ts` — CMS and public presentation source contracts for detail-page promotional images.
- `test/service-contact.test.ts` — pure contact resolver and missing/empty behavior.
- `test/service-contact-layout.test.ts` — public component contracts for conditional QR rendering and platform-specific alternative text.

### Existing files with focused modifications

- `src/components/hero.module.css` — title-area and feature-card glow layers.
- `src/data/services.ts` — optional `promoImage` detail-page field and seed/default values.
- `src/lib/home-collections.ts` — normalize and preserve `promoImage` in stored Service page content.
- `src/components/home-collection-editors.tsx` — independent detail-page image preview, upload, replacement, and removal.
- `src/components/services/service-detail-page.tsx` — promotional image placement and active-language contact rendering.
- `src/components/services/service-page.module.css` — responsive promotional-image frame and platform-neutral contact styling.
- `src/types/cms.ts` — `FieldDefinition.allowEmpty` for image fields whose deliberate removal must persist.
- `src/data/cms-seed.ts` — separate WhatsApp and Chinese WeChat CMS fields and defaults.
- `src/lib/home-content.ts` — preserve explicit empty values for `allowEmpty` images while backfilling missing legacy keys.
- `src/lib/module-editor.ts` — English WhatsApp and Chinese WeChat CMS section headings.
- `src/data/service-pages.ts` — bundled WeChat constants.
- `src/app/services/[slug]/page.tsx` — pass shared module content without preselecting WhatsApp on the server.
- `test/home-collections.test.ts`, `test/service-localization.test.ts`, `test/home-content.test.ts`, and `test/module-editor.test.ts` — focused domain compatibility coverage.

---

### Task 1: Homepage title and feature-card glows

**Files:**
- Create: `test/hero-contrast-glow.test.ts`
- Modify: `src/components/hero.module.css`

**Interfaces:**
- Consumes: existing `.headline` and `.card` elements from `src/components/hero.tsx`.
- Produces: decorative `.headline::before` and `.card::before` radial glow layers with no pointer interaction.

- [ ] **Step 1: Write the failing CSS contract test**

Create `test/hero-contrast-glow.test.ts`:

```ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import postcss, { type Rule } from "postcss";

const css = readFileSync(
  new URL("../src/components/hero.module.css", import.meta.url),
  "utf8",
);
const root = postcss.parse(css);

function declarationsFor(selector: string): Map<string, string> {
  const rule = root.nodes.find(
    (node): node is Rule => node.type === "rule" && node.selector === selector,
  );
  assert.ok(rule, `expected ${selector} CSS rule`);
  return new Map(
    rule.nodes.flatMap((node) =>
      node.type === "decl" ? [[node.prop, node.value] as const] : [],
    ),
  );
}

test("adds a broad non-interactive radial glow behind the headline", () => {
  const headline = declarationsFor(".headline");
  const glow = declarationsFor(".headline::before");

  assert.equal(headline.get("position"), "relative");
  assert.equal(headline.get("isolation"), "isolate");
  assert.match(glow.get("background") ?? "", /radial-gradient/);
  assert.equal(glow.get("pointer-events"), "none");
  assert.equal(glow.get("position"), "absolute");
});

test("adds a separate weaker glow behind every feature card", () => {
  const card = declarationsFor(".card");
  const glow = declarationsFor(".card::before");

  assert.equal(card.get("position"), "relative");
  assert.equal(card.get("isolation"), "isolate");
  assert.match(glow.get("background") ?? "", /radial-gradient/);
  assert.equal(glow.get("pointer-events"), "none");
  assert.match(glow.get("opacity") ?? "", /^0\.[1-6]/);
});
```

- [ ] **Step 2: Run the test and observe the missing pseudo-element rules**

Run: `npm test -- test/hero-contrast-glow.test.ts`

Expected: FAIL because `.headline::before` and `.card::before` do not exist.

- [ ] **Step 3: Add the minimal decorative glow layers**

In `src/components/hero.module.css`, make `.headline` and `.card` isolated positioned stacking contexts. Add broad, low-opacity radial gradients using pseudo-elements:

```css
.headline {
  position: relative;
  isolation: isolate;
}

.headline::before {
  position: absolute;
  inset: -42% -18%;
  z-index: -1;
  pointer-events: none;
  content: "";
  background: radial-gradient(ellipse at center, rgba(255, 252, 240, 0.72) 0%, rgba(255, 252, 240, 0.34) 42%, transparent 74%);
  filter: blur(18px);
}

.card {
  position: relative;
  isolation: isolate;
}

.card::before {
  position: absolute;
  inset: -14px;
  z-index: -1;
  pointer-events: none;
  content: "";
  background: radial-gradient(ellipse at center, rgba(255, 252, 240, 0.58), transparent 72%);
  filter: blur(13px);
  opacity: 0.42;
}
```

Keep the existing tablet/mobile media blocks unchanged: the hero already clips overflow at the section boundary. Do not change `.titleMain` or `.subtitle` font sizes.

- [ ] **Step 4: Run focused hero tests**

Run: `npm test -- test/hero-contrast-glow.test.ts test/hero-chinese-typography.test.ts test/hero-stats-background.test.ts test/hero-slideshow.test.ts`

Expected: PASS with zero failures.

- [ ] **Step 5: Commit the hero change**

```bash
git add src/components/hero.module.css test/hero-contrast-glow.test.ts
git commit -m "feat: improve homepage hero contrast"
```

---

### Task 2: Independent Service detail promotional images

**Files:**
- Modify: `src/data/services.ts`
- Modify: `src/lib/home-collections.ts`
- Modify: `src/components/home-collection-editors.tsx`
- Modify: `src/components/services/service-detail-page.tsx`
- Modify: `src/components/services/service-page.module.css`
- Modify: `test/home-collections.test.ts`
- Modify: `test/service-localization.test.ts`
- Create: `test/service-promo-image.test.ts`

**Interfaces:**
- Produces: optional `ServicePageFields.promoImage?: string`.
- Produces: normalized empty-string default for new and legacy Service page content.
- Consumes: existing `POST /api/admin/services/upload` response `{ url: string }`.
- Preserves: `Service.image` as the homepage-card-only image.

- [ ] **Step 1: Write failing domain tests for persistence and localization**

Extend `test/service-localization.test.ts`:

```ts
test("normalizes and localizes the independent detail promotional image", () => {
  const page = normalizePageFields({
    ...englishPage,
    promoImage: "/services/flights-detail.jpg",
  }, englishPage, "Flights");

  assert.equal(page.promoImage, "/services/flights-detail.jpg");
  assert.equal(
    getLocalizedServicePage(page, "zh").promoImage,
    "/services/flights-detail.jpg",
  );
});
```

Extend `test/home-collections.test.ts` so `serviceToRow` receives a page with `promoImage: "/services/detail.jpg"` and asserts:

```ts
assert.equal(
  (row.page_content as { promoImage?: string }).promoImage,
  "/services/detail.jpg",
);
assert.equal(row.image, "/flights.jpg");
```

- [ ] **Step 2: Write the failing CMS and public-layout source contract**

Create `test/service-promo-image.test.ts`:

```ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const editor = readFileSync(
  new URL("../src/components/home-collection-editors.tsx", import.meta.url),
  "utf8",
);
const page = readFileSync(
  new URL("../src/components/services/service-detail-page.tsx", import.meta.url),
  "utf8",
);
const css = readFileSync(
  new URL("../src/components/services/service-page.module.css", import.meta.url),
  "utf8",
);

test("edits the detail promotional image independently from the homepage card", () => {
  assert.match(editor, /Detail page promotional image/);
  assert.match(editor, /record\.page\.promoImage/);
  assert.match(editor, /updatePage\(record\.id, \{ promoImage: payload\.url \}\)/);
  assert.match(editor, /onUpdatePage\(\{ promoImage: "" \}\)/);
  assert.match(editor, /updateCard\(record\.id, \{ image: payload\.url \}\)/);
});

test("renders the detail image between the localized title and intro", () => {
  const title = page.indexOf("styles.title");
  const promo = page.indexOf("styles.promoImage");
  const intro = page.indexOf("styles.intro");
  assert.ok(title >= 0 && promo > title && intro > promo);
  assert.match(page, /localizedContent\.promoImage\?\.trim\(\)/);
  assert.match(css, /\.promoImageWrap\s*\{[\s\S]*aspect-ratio:/);
  assert.match(css, /\.promoImage\s*\{[\s\S]*object-fit:\s*cover;/);
});
```

- [ ] **Step 3: Run the promotional-image tests and observe failures**

Run: `npm test -- test/service-localization.test.ts test/home-collections.test.ts test/service-promo-image.test.ts`

Expected: FAIL because `promoImage` is not normalized, editable, or rendered.

- [ ] **Step 4: Add `promoImage` to the Service page model and normalization**

In `src/data/services.ts` add `promoImage?: string` to `ServicePageFields`, set `promoImage: ""` in `createEmptyServicePage`, and add `promoImage: ""` to each of the four Service page seeds.

In `src/lib/home-collections.ts`, preserve explicit strings and default missing values:

```ts
promoImage: stringOr(raw.promoImage, base.promoImage ?? ""),
```

Keep `clonePage` and `getLocalizedServicePage` spreading the page object so the same promotional image is used in both languages.

- [ ] **Step 5: Add the independent CMS control**

In `ServiceCardsEditor`, track upload state by both Service id and target:

```ts
const [uploadingKey, setUploadingKey] = useState<string | null>(null);
```

Keep homepage upload success on:

```ts
updateCard(record.id, { image: payload.url });
```

Add `uploadPromoImage(record, file)` using the same endpoint and update only:

```ts
updatePage(record.id, { promoImage: payload.url });
```

Pass promotional upload state and callback into `ServicePageEditor`. Before the page title fields, render `AssetPreview`, the current URL, an Upload button, and:

```tsx
<Button
  disabled={!record.page.promoImage || promoUploading}
  icon={<DeleteOutlined />}
  onClick={() => onUpdatePage({ promoImage: "" })}
>
  Remove Image
</Button>
```

An upload error must call `message.error(...)` without changing the current page value.

- [ ] **Step 6: Render and style the promotional image**

In `ServiceDetailPage`, immediately after the `<h1>` render:

```tsx
{localizedContent.promoImage?.trim() ? (
  <div className={styles.promoImageWrap}>
    <Image
      src={localizedContent.promoImage}
      alt={localizedContent.title}
      fill
      unoptimized
      sizes="(max-width: 900px) 100vw, 850px"
      className={styles.promoImage}
    />
  </div>
) : null}
```

Add a wide rounded desktop frame (approximately `aspect-ratio: 5 / 1`) and a taller mobile ratio in `service-page.module.css`. Use `overflow: hidden`, `position: relative`, and `object-fit: cover`.

- [ ] **Step 7: Run focused tests and lint**

Run: `npm test -- test/service-localization.test.ts test/home-collections.test.ts test/service-editor-localization.test.ts test/service-promo-image.test.ts`

Run: `npx eslint src/data/services.ts src/lib/home-collections.ts src/components/home-collection-editors.tsx src/components/services/service-detail-page.tsx test/service-promo-image.test.ts`

Expected: both commands exit zero.

- [ ] **Step 8: Commit the Service promotional-image change**

```bash
git add src/data/services.ts src/lib/home-collections.ts src/components/home-collection-editors.tsx src/components/services/service-detail-page.tsx src/components/services/service-page.module.css test/home-collections.test.ts test/service-localization.test.ts test/service-promo-image.test.ts
git commit -m "feat: manage service detail promotional images"
```

---

### Task 3: Independent English WhatsApp and Chinese WeChat contact settings

**Files:**
- Create: `src/lib/service-contact.ts`
- Create: `test/service-contact.test.ts`
- Create: `test/service-contact-layout.test.ts`
- Modify: `src/types/cms.ts`
- Modify: `src/data/cms-seed.ts`
- Modify: `src/lib/home-content.ts`
- Modify: `src/lib/module-editor.ts`
- Modify: `src/data/service-pages.ts`
- Modify: `src/components/services/service-detail-page.tsx`
- Modify: `src/components/services/service-page.module.css`
- Modify: `src/app/services/[slug]/page.tsx`
- Modify: `test/home-content.test.ts`
- Modify: `test/module-editor.test.ts`

**Interfaces:**
- Produces: `resolveServiceContact(content: ContentData, lang: "en" | "zh"): ServiceContact`.
- Produces: `ServiceContact` with `platform`, `label`, `qrImage`, and `alt`.
- Produces: optional `FieldDefinition.allowEmpty?: boolean`.
- Consumes: `whatsappLabel`, `whatsappQrImage`, `wechatLabel`, and `wechatQrImage` from published `aboutSection` data.

- [ ] **Step 1: Write the failing pure resolver tests**

Create `test/service-contact.test.ts`:

```ts
import assert from "node:assert/strict";
import test from "node:test";
import { resolveServiceContact } from "../src/lib/service-contact.ts";

const content = {
  whatsappLabel: "WhatsApp English",
  whatsappQrImage: "/contact/wa-custom.jpg",
  wechatLabel: "微信扫码咨询",
  wechatQrImage: "/contact/wx-custom.jpg",
};

test("selects WhatsApp for English and WeChat for Chinese", () => {
  assert.deepEqual(resolveServiceContact(content, "en"), {
    platform: "WhatsApp",
    label: "WhatsApp English",
    qrImage: "/contact/wa-custom.jpg",
    alt: "WhatsApp QR code",
  });
  assert.deepEqual(resolveServiceContact(content, "zh"), {
    platform: "WeChat",
    label: "微信扫码咨询",
    qrImage: "/contact/wx-custom.jpg",
    alt: "WeChat QR code",
  });
});

test("uses bundled defaults only when legacy keys are missing", () => {
  assert.equal(resolveServiceContact({}, "zh").qrImage, "/contact/wechat-qr.jpg");
  assert.equal(resolveServiceContact({ wechatQrImage: "" }, "zh").qrImage, "");
  assert.equal(resolveServiceContact({ whatsappQrImage: "" }, "en").qrImage, "");
});

test("does not let one platform configuration change the other", () => {
  assert.equal(
    resolveServiceContact({ ...content, wechatQrImage: "/new-wechat.jpg" }, "en").qrImage,
    "/contact/wa-custom.jpg",
  );
});
```

- [ ] **Step 2: Write failing CMS canonicalization and grouping tests**

Extend `test/home-content.test.ts` to assert that `aboutSection` exposes `wechatLabel` and `wechatQrImage`, both QR field definitions have `allowEmpty: true`, missing legacy WeChat keys receive seed defaults, and canonicalization retains `""` for both QR fields.

Use this explicit-empty assertion:

```ts
const about = homeModuleSeeds.find((module) => module.id === "aboutSection")!;
const canonical = canonicalizeHomeModule({
  ...about,
  data: { ...about.data, whatsappQrImage: "", wechatQrImage: "" },
});
assert.equal(canonical.data.whatsappQrImage, "");
assert.equal(canonical.data.wechatQrImage, "");
```

Extend `test/module-editor.test.ts`:

```ts
assert.equal(
  getFieldSectionHeader("aboutSection", "whatsappLabel"),
  "English Service pages — WhatsApp",
);
assert.equal(
  getFieldSectionHeader("aboutSection", "wechatLabel"),
  "Chinese Service pages — WeChat",
);
```

- [ ] **Step 3: Write the failing public rendering contract**

Create `test/service-contact-layout.test.ts`:

```ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const component = readFileSync(
  new URL("../src/components/services/service-detail-page.tsx", import.meta.url),
  "utf8",
);
const route = readFileSync(
  new URL("../src/app/services/[slug]/page.tsx", import.meta.url),
  "utf8",
);

test("resolves the contact platform after the client language is known", () => {
  assert.match(component, /resolveServiceContact\(servicePageContent \?\? \{\}, lang\)/);
  assert.match(component, /contact\.qrImage\.trim\(\)/);
  assert.match(component, /alt=\{contact\.alt\}/);
  assert.match(component, /\{contact\.label\}/);
  assert.doesNotMatch(route, /whatsappLabel=/);
  assert.doesNotMatch(route, /whatsappQrImage=/);
});
```

- [ ] **Step 4: Run the contact tests and observe failures**

Run: `npm test -- test/service-contact.test.ts test/service-contact-layout.test.ts test/home-content.test.ts test/module-editor.test.ts`

Expected: FAIL because the resolver, WeChat fields, `allowEmpty`, and language-specific rendering do not exist.

- [ ] **Step 5: Implement missing-versus-empty CMS semantics**

Add to `FieldDefinition` in `src/types/cms.ts`:

```ts
allowEmpty?: boolean;
```

In `canonicalizeHomeModule`, only restore a non-empty seed image when the field does not allow deliberate emptiness:

```ts
if (
  field.type === "image" &&
  !field.allowEmpty &&
  typeof value === "string" &&
  !value.trim() &&
  typeof seedValue === "string" &&
  seedValue.trim()
) {
  value = seedValue;
}
```

Missing keys still use `storedValue ?? seedValue`, so old rows receive defaults.

- [ ] **Step 6: Register independent CMS fields and groups**

In `src/data/cms-seed.ts`, add `wechatLabel` to `sharedHomeFieldKeys` so it remains one Chinese-only field rather than generating English/Chinese pairs. Mark both QR images `allowEmpty: true` and add:

```ts
{
  key: "wechatLabel",
  label: "Chinese WeChat label",
  type: "text",
  maxLength: 60,
  helper: "Label next to the WeChat QR on Chinese Service pages.",
},
{
  key: "wechatQrImage",
  label: "WeChat QR image",
  type: "image",
  allowEmpty: true,
  helper: "QR image shown on Chinese Service detail pages.",
},
```

Set defaults to `"微信扫码咨询"` and `"/contact/wechat-qr.jpg"`. Update WhatsApp helper copy to state that it controls English Service pages.

In `getFieldSectionHeader`, return the two platform headings shown in Step 2. The generic image control already supplies preview, upload, and removal.

- [ ] **Step 7: Add the pure contact resolver**

In `src/data/service-pages.ts`, export:

```ts
export const SERVICE_WECHAT_QR = "/contact/wechat-qr.jpg";
export const SERVICE_WECHAT_LABEL = "微信扫码咨询";
```

Create `src/lib/service-contact.ts`:

```ts
import {
  SERVICE_WECHAT_LABEL,
  SERVICE_WECHAT_QR,
  SERVICE_WHATSAPP_LABEL,
  SERVICE_WHATSAPP_QR,
} from "../data/service-pages.ts";
import { getStringContent, type ContentData } from "./content-values.ts";

export type ServiceContact = {
  platform: "WhatsApp" | "WeChat";
  label: string;
  qrImage: string;
  alt: string;
};

export function resolveServiceContact(
  content: ContentData,
  lang: "en" | "zh",
): ServiceContact {
  if (lang === "zh") {
    return {
      platform: "WeChat",
      label: getStringContent(content, "wechatLabel", SERVICE_WECHAT_LABEL),
      qrImage: getStringContent(content, "wechatQrImage", SERVICE_WECHAT_QR),
      alt: "WeChat QR code",
    };
  }

  return {
    platform: "WhatsApp",
    label: getStringContent(content, "whatsappLabel", SERVICE_WHATSAPP_LABEL),
    qrImage: getStringContent(content, "whatsappQrImage", SERVICE_WHATSAPP_QR),
    alt: "WhatsApp QR code",
  };
}
```

- [ ] **Step 8: Render only the active language's platform**

In `ServiceDetailPage`, remove `whatsappLabel` and `whatsappQrImage` props and compute:

```ts
const contact = resolveServiceContact(servicePageContent ?? {}, lang);
```

Render QR wrapper and platform label only when `contact.qrImage.trim()` is non-empty. Always render the phone and email block. Rename `.whatsappHint` to `.platformHint` in TSX and CSS.

In `src/app/services/[slug]/page.tsx`, remove the two WhatsApp-specific prop calculations and unused imports. Continue passing `servicePageContent={aboutSection as ContentData}` and the existing background image.

- [ ] **Step 9: Run focused tests and lint**

Run: `npm test -- test/service-contact.test.ts test/service-contact-layout.test.ts test/home-content.test.ts test/module-editor.test.ts test/service-localization.test.ts`

Run: `npx eslint src/types/cms.ts src/data/cms-seed.ts src/lib/home-content.ts src/lib/module-editor.ts src/data/service-pages.ts src/lib/service-contact.ts src/components/services/service-detail-page.tsx src/app/services/'[slug]'/page.tsx test/service-contact.test.ts test/service-contact-layout.test.ts`

Expected: both commands exit zero.

- [ ] **Step 10: Commit the language-specific contact change**

```bash
git add src/types/cms.ts src/data/cms-seed.ts src/lib/home-content.ts src/lib/module-editor.ts src/data/service-pages.ts src/lib/service-contact.ts src/components/services/service-detail-page.tsx src/components/services/service-page.module.css src/app/services/'[slug]'/page.tsx test/home-content.test.ts test/module-editor.test.ts test/service-contact.test.ts test/service-contact-layout.test.ts
git commit -m "feat: localize service contact qr codes"
```

---

### Task 4: Full verification and regression repair

**Files:**
- Modify only files implicated by a failing check.

**Interfaces:**
- Consumes: completed Tasks 1–3.
- Produces: verified V2 behavior with no known test, lint, or build regression.

- [ ] **Step 1: Run all V2-focused tests together**

Run:

```bash
npm test -- test/hero-contrast-glow.test.ts test/hero-chinese-typography.test.ts test/hero-stats-background.test.ts test/hero-slideshow.test.ts test/home-collections.test.ts test/service-localization.test.ts test/service-editor-localization.test.ts test/service-promo-image.test.ts test/service-contact.test.ts test/service-contact-layout.test.ts test/home-content.test.ts test/module-editor.test.ts
```

Expected: PASS with zero failures.

- [ ] **Step 2: Run the complete test suite**

Run: `npm test`

Expected: PASS with zero failures.

- [ ] **Step 3: Run repository lint**

Run: `npm run lint`

Expected: exit zero.

- [ ] **Step 4: Run the production build**

Run: `npm run build`

Expected: Next.js production build exits zero.

- [ ] **Step 5: Review the final diff and worktree boundaries**

Run:

```bash
git diff --check
git status --short
git log -5 --oneline
```

Confirm that unrelated edits to `src/app/admin/admin.css`, `src/components/admin-shell.tsx`, and `test/home-module-global-actions.test.ts` remain untouched and outside V2 commits.

- [ ] **Step 6: Commit any verification-only repairs**

If Steps 1–4 required a repair, stage only the implicated V2 files and commit:

```bash
git commit -m "fix: complete website revision v2 verification"
```

If no repair was needed, do not create an empty commit.
