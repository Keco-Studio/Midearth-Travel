# Website Revision V1 Design

**Date:** 2026-12-15

## Objective

Implement the approved website revision items across the CMS and public tour experience while preserving existing published tour data and the current Next.js 16 App Router architecture.

The Chinese homepage title font change is explicitly deferred. All other confirmed items are in scope.

## Scope

1. Keep `Cancel` and `Update` visible while editing a tour in the CMS.
2. Make the Tour Library horizontal scrollbar and table header sticky, and add pagination.
3. Add a default `All / 全部` option to the public month filter.
4. Replace free-text tour departures with structured departure records and editable sales statuses.
5. Add persistent desktop and mobile booking entry points to the tour detail page.
6. Place included and excluded items side by side on desktop and stack them on mobile.
7. Move Trip Essentials immediately after the booking panel in the detail-page information hierarchy.

## Deferred Scope

- Do not replace the Chinese homepage title font in this revision.
- Do not integrate an external source of real data in this revision.
- Do not display five sales statuses at the same time for one departure.
- Do not display departure status badges on homepage or tour-listing cards.

## Existing Architecture

The application uses Next.js 16.2.9 with the App Router. Public pages load published tours on the server and pass serializable data into interactive client components. The CMS edits `TourRecord` objects, which are persisted inside the existing Supabase `tours.data` JSONB column. This design retains that storage boundary instead of adding a new relational table before the future real-data contract is known.

## Structured Departures

### Data model

Add a `departureSchedule: TourDeparture[]` collection to each tour record. Each departure contains:

- A stable identifier used by form rows and React keys.
- A complete ISO calendar date in `YYYY-MM-DD` form.
- A status-visibility flag.
- Exactly one sales status.
- An optional remaining-seat count, used only by the limited-seats status.

The supported status values are:

- `accepting`: accepting bookings.
- `limited`: accepting bookings with a manually maintained remaining-seat count.
- `soldOut`: sold out.
- `upcoming`: coming soon.
- `inquiry`: accepting inquiries instead of bookings.

The limited-seats count defaults to `10`, must be a non-negative integer, and remains manually editable in the current revision. A later real-data integration may replace the manual count without changing the public component contract.

The public `Tour` model receives the normalized structured departures so that the detail page, booking page, and booking API use the same source of truth.

### CMS editor

Replace the English and Chinese departure text areas in the existing Schedule and Highlights section with a structured list editor. Each row provides:

- A date picker for a complete date.
- A switch controlling whether a status badge is shown.
- A single status selector.
- A remaining-seat number input shown only for `limited`.
- A delete action.

The editor can add and remove rows. Saved departures are sorted chronologically. Display labels are generated from the stored ISO date, so administrators do not enter separate English and Chinese date strings.

### Localization

Dates are formatted from the ISO value according to the active website language:

- English example: `July 3, 2027`.
- Chinese example: `2027 年 7 月 3 日`.

Status labels are localized in code:

| Status | English | Chinese |
| --- | --- | --- |
| `accepting` | Accepting bookings | 接受预订 |
| `limited` | Only X seats left | 仅剩 X 席 |
| `soldOut` | Sold out | 已售罄 |
| `upcoming` | Coming soon | 即将推出 |
| `inquiry` | Inquiries welcome | 接受咨询 |

Each status uses the distinct color treatment shown in the approved reference image. Only the selected status for a departure is rendered.

### Booking rules

- `accepting` and `limited` departures are bookable.
- `soldOut` and `upcoming` departures are visible but disabled for booking.
- `inquiry` departures route the visitor to the contact flow instead of the booking flow.
- A hidden status badge does not remove its booking rule; hiding affects presentation only.
- The booking API validates the selected structured departure and its current status before persisting a booking.

### Legacy compatibility

Existing stored tours may contain `departures` and `localizedDepartures` strings. The normalization layer performs a best-effort conversion into structured departure records only when it can identify a complete calendar date without guessing. It recognizes existing sold-out markers when assigning an initial status.

Legacy values that omit a year, combine several dates ambiguously, or otherwise cannot be converted reliably remain in the legacy fields. The editor shows those values in a read-only migration notice and asks the administrator to create complete structured rows with the date picker; it does not restore free-text date editing. Saving unrelated tour changes keeps unresolved legacy values intact. Once valid structured departures are saved, `departureSchedule` becomes authoritative and the resolved legacy fields can be cleared. Public rendering falls back to the legacy values until a structured schedule exists, so existing published tours remain readable during the transition.

## Tour Detail Experience

### Departure-status presentation

Immediately below the tour hero, keep the primary booking call to action and add a responsive departure-status list. Each row pairs one formatted departure date with one status badge. Multiple departures therefore cannot imply that the entire tour is sold out when only one date is unavailable.

### Desktop booking panel

The right column begins with a sticky booking panel that remains visible while the visitor reads the itinerary. It contains:

- The lowest available starting price or the existing call-for-quote fallback.
- A structured departure selector.
- A booking or inquiry action appropriate to the selected departure.
- The configured telephone number.

Selecting a bookable departure and continuing opens the existing booking page with that departure preselected. Selecting an inquiry-only departure changes the primary action to the existing contact flow. Unavailable departures remain readable but cannot be submitted.

Trip Essentials follows the booking panel in the right-column information hierarchy. Policy cards follow the essentials content.

### Mobile booking bar

On mobile, render a fixed bottom bar containing the starting price, telephone action, and booking entry point. The page reserves bottom space, including the safe-area inset, so the bar does not cover content. Detailed departure selection remains available in the normal page content and booking flow.

### Included and excluded items

Move Included and Not Included into one responsive content group:

- Two columns on desktop and tablet widths where space permits.
- One vertical column on mobile.

The existing localized lists and empty-section behavior remain unchanged.

## CMS Tour Library

### Sticky horizontal scrollbar and header

Extend the existing synchronized horizontal scrollbar rather than introducing a second table implementation. While the Tour Library table is visible:

- The mirrored horizontal scrollbar sticks below the CMS workspace top bar.
- It remains synchronized bidirectionally with the table body.
- The table header sticks immediately below the scrollbar.
- Sticky elements do not cover table rows or CMS navigation.
- The scrollbar hides when the table does not overflow horizontally.

### Pagination

Enable client-side Tour Library pagination with:

- Page-size choices of 10, 20, and 50.
- A default page size of 20.
- Page-size switching and a total-count indicator.

Pagination operates on the current table data and preserves active table sorting and filters. Changing pages does not break the synchronized horizontal scroll behavior.

## CMS Tour Editor Actions

Place `Cancel` and `Update` inside a sticky action bar at the top of the tour editor content, below the CMS workspace top bar. The bar remains visible throughout vertical scrolling and provides an opaque background, border, and stacking context so form fields never show through it. On small screens, both actions remain comfortably tappable without obscuring form controls.

The existing form validation and submission behavior remain authoritative. There is still a single update submission path.

## Explore by Month: All Option

Add a virtual `All / 全部` tab before January and select it by default. It does not become a persisted CMS month value.

When selected:

- Combine destinations from all configured months.
- Deduplicate linked tours by tour slug, retaining stable month order.
- Preserve upstream filters, including the current region filter on browse pages.
- Use the same empty-state behavior when no tours match.

Selecting a month shows that month's destinations. Visitors can return to All at any time. The tab label follows the active language, and its selected state uses the existing active-month styling.

## Error Handling and Validation

- Reject malformed or incomplete structured departure dates during CMS save.
- Reject invalid or negative remaining-seat counts.
- Require a remaining-seat count for `limited`, defaulting a newly selected limited status to 10.
- Prevent booking submissions for unknown, sold-out, upcoming, or inquiry-only departures.
- Preserve current API authentication, validation, and error-response patterns.
- Do not silently remove unconverted legacy departure text.

## Testing and Verification

Use the repository's Node test suite and existing source-contract tests, adding focused behavior tests for:

- Structured-departure parsing, normalization, sorting, and legacy conversion.
- Localized date and status presentation.
- The five status styles and single-status-per-departure rule.
- Remaining-seat defaults, validation, and manual updates.
- Booking availability enforcement in both client helpers and the booking API path.
- Detail-page departure rows, sticky desktop booking panel, mobile booking bar, and information ordering.
- Responsive Included and Not Included layout.
- Default All-month selection, localization, deduplication, and filter preservation.
- Sticky CMS actions, synchronized sticky scrolling, fixed header, and pagination settings.

Before completion, run the focused tests, the complete test suite, ESLint, and a production build.

## Acceptance Criteria

1. Administrators manage complete departure dates without English or Chinese free-text date fields.
2. Every departure has at most one visible status badge, with independently editable status and limited-seat count.
3. The public detail page shows each departure with its own status and applies the approved booking rules.
4. Desktop and mobile visitors always have a non-obscuring booking entry point while reading the itinerary.
5. Trip Essentials follows the booking panel, and Included/Not Included are side by side on desktop and stacked on mobile.
6. The Tour Library provides a sticky synchronized scrollbar, sticky header, and 10/20/50 pagination with 20 as the default.
7. Month browsing defaults to All and supports returning to All without resetting other filters.
8. Existing published tours remain readable throughout legacy departure conversion.
9. The homepage Chinese title font remains unchanged in this revision.
