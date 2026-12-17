# Website Revision V2 Design

**Date:** 2026-12-17

## Objective

Implement the three approved revisions from `Midearth_Website_Revision_2026-12-16_V2(1).docx`: improve homepage hero readability with soft light glows, add independently managed promotional images to all four Service detail pages, and show independently managed WhatsApp or WeChat contact details according to the active website language.

This revision extends the existing CMS and public components without adding database tables. Existing published content remains readable throughout the change.

## Scope

1. Add a soft, broad light glow behind the homepage title area and a weaker glow behind each of the four functional feature cards.
2. Add a separately managed promotional image to each of the four Service detail pages:
   - Flights & Hotels
   - Charters
   - Travel Insurance
   - Visa Application
3. Keep WhatsApp on English Service pages and use WeChat on Chinese Service pages. Give each platform its own CMS label and QR image configuration.

## Out of Scope

- Do not add CMS controls for homepage title or subtitle font sizes.
- Do not change the existing responsive title or subtitle typography.
- Do not couple a Service detail-page promotional image to its homepage card image.
- Do not create a new Corporate service. The document reference to Corporate applies to the existing Charters Service page.
- Do not add new database tables or a separate media configuration subsystem.
- Do not change QR behavior on the homepage newsletter or Contact Us page.

## Existing Architecture

The application uses Next.js 16.2.9 with the App Router and React 19. Homepage hero presentation lives in `src/components/hero.tsx` and `src/components/hero.module.css`. Service records are loaded from the existing `homepage_services` storage boundary, where each record contains homepage card fields and a `page_content` JSON object for its detail page. Shared Service-page content and contact settings live in the `aboutSection` home module. Public Service pages load both sources and render through one shared `ServiceDetailPage` component.

The CMS already supports inline image upload, preview, and removal. This revision reuses those patterns and the existing Supabase `homepage-media` storage flow.

## Homepage Hero Glow

### Title area

Add a decorative, non-interactive light layer behind the hero headline group. Use one or more broad radial gradients with low opacity and soft falloff so the title, subtitle, and broadcast text remain readable over dark or visually busy slides. The glow must blend into the active background rather than appear as a solid panel.

The glow does not alter CMS content, title sizing, subtitle sizing, slideshow behavior, or link interaction. Decorative layers use `pointer-events: none` and stay below the text.

### Feature cards

Add a weaker, localized light glow behind each of the four feature cards. Preserve the current glass treatment, hover and focus states, card links, icon presentation, and responsive two-column mobile layout. The glow must not introduce a large shared white rectangle behind the card group.

Both glow treatments adapt at existing tablet and mobile breakpoints so they improve contrast without obscuring the hero image or overflowing the viewport.

## Service Detail Promotional Images

### Data model

Extend `ServicePageFields` with an optional `promoImage` string. This value belongs to the Service detail page and is independent from `Service.image`, which continues to drive the homepage card.

No database migration is required because the existing Service `page_content` JSON object can store the field. Missing or empty `promoImage` values are valid and mean that the Service detail page has no promotional image.

### CMS behavior

In each Service editor block, add a `Detail page promotional image` control inside the destination-page content area. It provides:

- Current-image preview.
- Image upload.
- Image removal.
- An upload-in-progress state.
- A visible error message when upload fails.

Use the existing Service upload endpoint and storage conventions. A successful upload changes only `page.promoImage`. An upload failure leaves the previous value and preview intact. Removing the image stores an explicit empty value and does not alter the homepage card image.

### Public presentation

Render the promotional image after the localized Service title and before the localized introductory text. Use a wide responsive frame with rounded corners and `object-fit: cover`, matching the approved reference composition. On small screens the image fills the content width without horizontal overflow.

All four Service pages use the same component behavior but retain independent stored image values. When a page has no promotional image, the image frame is omitted and the existing content spacing remains intentional.

## Language-Specific Service Contact QR Codes

### CMS fields

Keep the existing English WhatsApp fields and add two independent fields to the Travel Services (`aboutSection`) module:

- `wechatLabel`: editable Chinese WeChat label.
- `wechatQrImage`: WeChat QR image with preview, upload, and removal.

The CMS presents WhatsApp and WeChat as separate platform groups so administrators can see which language experience each group controls. Both groups provide label input, current-image preview, upload, and removal. Updating or removing one platform never mutates the other platform's fields.

### Public selection

`ServiceDetailPage` resolves one platform from the active language:

| Website language | Platform | Label source | Image source |
| --- | --- | --- | --- |
| English | WhatsApp | `whatsappLabel` | `whatsappQrImage` |
| Chinese | WeChat | `wechatLabel` | `wechatQrImage` |

The rendered image receives platform-appropriate alternative text. The phone numbers and email remain visible in both languages and continue to come from Global Settings.

### Missing values and explicit removal

Legacy published module data may not contain the new WeChat keys. A missing `wechatLabel` uses a default Chinese WeChat label, and a missing `wechatQrImage` uses the existing `/contact/wechat-qr.jpg` asset.

An explicitly empty value is different from a missing key. When an administrator removes the QR image, the public page omits that platform's QR image and label while retaining phone and email details. It does not silently restore the bundled default. This distinction makes the CMS removal action durable while keeping older published data compatible.

## Data Flow

1. An administrator edits a Service promotional image inside the existing Service collection editor.
2. Upload uses the existing authenticated Service image endpoint and returns a public media URL.
3. The editor stores that URL in `service.page.promoImage`; publishing persists it in the Service `page_content` JSON.
4. The public Service route loads the published Service and passes its page content to `ServiceDetailPage`.
5. The shared component renders the selected Service promotional image and chooses WhatsApp or WeChat from the active language.

WhatsApp and WeChat values continue to flow through the published `aboutSection` module. No public component reads CMS draft values.

## Error Handling and Validation

- Preserve the existing Service image type, size, authentication, and storage validation rules.
- Do not clear a previous promotional image when an upload fails.
- Treat malformed or unsafe media URLs according to the existing content sanitization and image validation paths.
- Allow an empty promotional-image value and empty QR-image values because removal is supported.
- Keep platform settings independent during editor updates, canonicalization, publishing, and public rendering.
- Preserve the existing Service fallback behavior when Supabase is unavailable.

## Testing and Verification

Use test-driven development for implementation changes. Add or extend focused tests for:

- The homepage title glow and four localized card glows, including decorative layering and responsive rules.
- `promoImage` normalization, cloning, storage mapping, validation, and legacy compatibility.
- Independent homepage card and Service detail image values.
- CMS promotional-image preview, upload, successful replacement, failed-upload preservation, and removal.
- Promotional-image placement between the Service title and intro.
- English WhatsApp and Chinese WeChat selection after a runtime language switch.
- Independent WhatsApp and WeChat label and image updates.
- Missing legacy WeChat keys versus explicitly empty, removed values.
- Platform-appropriate image alternative text.
- Responsive promotional-image and contact layouts.

Before completion, run the focused tests, the complete test suite, ESLint, and a production build. Read the relevant Next.js 16 guides in `node_modules/next/dist/docs/` before changing framework-facing code.

## Acceptance Criteria

1. The homepage title, subtitle, and broadcast remain readable over dark slides because of a subtle, broad light glow.
2. Each of the four feature cards has a weaker individual backlight without losing its existing glass, hover, focus, or link behavior.
3. Administrators can independently preview, upload, replace, and remove a promotional image for each of the four Service detail pages.
4. A Service detail promotional image appears below the title and above the intro, and never changes the homepage card image.
5. English Service pages display the configured WhatsApp label and QR image.
6. Chinese Service pages display the configured Chinese WeChat label and QR image.
7. Changing or deleting WeChat configuration does not change WhatsApp configuration, and the reverse is also true.
8. Removing the selected language's QR image hides its QR image and platform label while preserving phone and email details.
9. Existing published data without WeChat fields continues to render with the bundled WeChat defaults.
10. The implementation passes focused tests, the complete test suite, ESLint, and a production build.
