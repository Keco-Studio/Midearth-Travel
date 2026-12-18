# Website Revision Requirements Design

**Date:** 2026-12-18

## Goal

Implement the six revision groups from `Midearth_网站修改需求_20261217.docx`, incorporating the approved clarifications:

- Keep QR upload controls inside the existing CMS modules and synchronize the two QR images across them.
- Keep the existing responsive Travel Services promotional-image frame and show the complete uploaded image inside it with proportional scaling and no cropping.
- Replace the Chinese homepage brand-name font with the user-supplied YunFeng JingLong XingShu font.
- Do not merge, rename, or migrate the duplicate Chinese and English Tour Type values in this revision.

## Scope

The revision covers:

1. Shared WeChat and WhatsApp QR images.
2. A replaceable Contact Us map/street image.
3. Complete promotional-image display on Travel Services detail pages.
4. Homepage Chinese title font replacement and current-font confirmation.
5. Homepage quote-flow simplification.
6. Bus Tours listing simplification.

The revision does not create a new QR management workspace, alter unrelated CMS content, or normalize the `巴士`/`Bus Tour` and `跟团游`/`Group Tour` values.

## 1. Shared QR Images

### CMS surface

Retain or add WeChat and WhatsApp image fields in these existing modules:

- Travel Services (`aboutSection`)
- Final CTA (`finalCta`)
- Contact Us (`contactPage`)

No new sidebar item, workspace, settings page, or database table is introduced. Labels remain module-specific because each page needs different surrounding copy; only the image values are synchronized.

### Draft and publish behavior

Saving any of the three modules copies its `wechatQrImage` and `whatsappQrImage` values into the draft data of all three modules. The live website is not changed by a draft save.

Publishing any of the three modules publishes the same synchronized image pair for all three modules. Therefore one Publish action updates every public QR location together. The implementation uses the existing homepage-module persistence model and performs each draft or publish synchronization as one multi-module persistence operation where the current storage API permits it.

Removing one QR image synchronizes an empty value. Public components hide that QR item while leaving the other platform unaffected. QR image fields allow an intentional empty value and do not silently restore seed images after deletion.

### Public rendering

- Final CTA displays both QR images around the primary gold button on desktop. On mobile the button comes first and the QR items flow beneath it, wrapping if required.
- Contact Us displays both QR images beneath the map image.
- Travel Services retains its language-specific behavior: English selects the synchronized WhatsApp image; Chinese selects the synchronized WeChat image.
- Quote Request is retired from the CMS registry and public render tree. Existing database rows are left untouched but are no longer loaded or editable.

## 2. Contact Us Map Image

Add a `mapImage` image field to the existing Contact Us CMS module. It supports upload, preview, replacement, and intentional removal.

When `mapImage` is present, render it responsively inside the existing clickable map link without stretching. The entire image is visible. Clicking it continues to open the existing Google Maps directions target in a new tab and retains the localized accessibility label.

When `mapImage` is empty, retain the current generated map placeholder so legacy content does not regress.

## 3. Travel Services Promotional Image

Keep the existing wide promotional-image frame, dimensions, border, radius, and surrounding layout. Change image fitting from cropping (`cover`) to full-image display (`contain`).

The uploaded image is centered, never stretched, and never cropped. When its aspect ratio differs from the fixed frame, the unused area uses a neutral light background that matches the current page.

This applies to all Travel Services detail pages using the shared component and their existing independently managed promotional images.

## 4. Chinese Typography

Use the user-supplied `YunFengJingLongXingShu-2.ttf` for the four-character Chinese homepage brand name, “中环旅游”. Host the provided TTF locally. The archive's download notice says the distributor does not own the copyright and commercial use requires authorization from the original author; authorization remains the asset owner's responsibility. English copy and all other typography remain unchanged.

Current implementation confirmation: the site does not use Source Han Sans globally. Body copy primarily uses Inter and system sans-serif fallbacks, while selected Chinese headings use ZCOOL XiaoWei. This revision does not perform a site-wide font migration.

## 5. Homepage Quote Flow

- Change the Hero `Request Quote` link from the footer anchor to `/contact?quote=1`.
- Keep the Final CTA primary button and ensure it uses the same `/contact?quote=1` destination.
- Remove the standalone Quote Request (`Newsletter`) component from the homepage render tree, including its email form.
- Move its WeChat and WhatsApp QR presentation into Final CTA using the shared image values described above.
- Remove Quote Request from the CMS registry and synchronization lists. Keep any historical database row in place to avoid destructive data removal.

The Contact Us route continues to prefill the generic quote-request text when `quote=1` is present.

## 6. Bus Tours

Both existing homepage Bus Tours entry points continue to target `/tours/category/bus-tours`.

The Bus Tours page uses the same standard list experience as the All Tours page:

- Search
- Region filter
- Duration filter
- Sort control
- Trip count
- Standard tour cards and empty state

Remove the Bus Tours-only Popular Destinations/by-month and by-region presentation sections. Do not remove the region dropdown from the standard filter bar.

For this page, inclusion is controlled by the Tour Library's exact English `Tour Type` value `Bus Tour`. Existing category assignments and legacy bus-package flags do not independently add a tour to this list. The duplicate-value cleanup requested as a question in the source document is explicitly deferred; no values are renamed, merged, or migrated.

The Bus Tours summary remains CMS-controlled and should describe the offering as multi-day coach tours from Ottawa.

## Compatibility and Error Handling

- Legacy module records missing newly added fields receive safe seed defaults through the existing canonicalization path.
- Missing Contact Us map image falls back to the current placeholder.
- Missing individual QR images hide only the affected public QR item.
- Existing uploaded image URLs continue to render through the current unoptimized-image policy.
- Synchronization preserves unrelated draft and published fields in every linked module.
- Synchronization failures return an error without reporting a successful save or publish to the administrator.

## Verification

Automated coverage will verify:

- Hero and Final CTA quote links both target `/contact?quote=1`.
- The homepage no longer renders Newsletter.
- Final CTA and Contact Us render both synchronized QR fields and handle an empty image safely.
- Saving synchronizes only linked QR draft fields; publishing synchronizes their live values without overwriting unrelated content.
- Contact Us exposes and renders the uploaded map image while retaining its Google Maps link and fallback.
- Travel Services retains the fixed frame and uses `contain` rather than `cover`.
- Only “中环旅游” uses YunFeng JingLong XingShu; English and other Chinese copy keep their existing fonts.
- Bus Tours uses the standard list UI and only includes exact `Bus Tour` Tour Types.
- Other categories retain their current category-selection behavior.

Run the targeted tests first, followed by the complete Node test suite, ESLint, and the Next.js production build. Perform responsive browser checks for the homepage Final CTA, Contact Us, a Travel Services detail page, and Bus Tours in both language modes where relevant.
