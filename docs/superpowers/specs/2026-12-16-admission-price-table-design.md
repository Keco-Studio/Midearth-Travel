# Admission Price Table Design

## Goal

Replace the hard-to-scan admission-price prose with an optional structured table while preserving the existing bilingual admission notes. Editors can add and remove attraction or activity rows, and the public tour page presents consistent age categories from youngest to oldest.

This table is informational content only. It must remain separate from the existing sellable add-ons used by booking and checkout.

## Existing Behavior

Each tour stores `admissions` and `localizedAdmissions` as free-form text. The public tour page maps that content to the Admissions policy card in the right sidebar. Long lists of attraction prices wrap into dense prose and are difficult to compare.

The application also has `addOns`, but those records represent purchasable items and feed booking, order, and Stripe calculations. Admission reference prices must not reuse or modify that commerce flow.

## Content Model

Add an optional `admissionPrices` collection to each `TourRecord`. A row contains:

- a stable row id;
- an English attraction or activity name;
- a Chinese attraction or activity name;
- an infant price for ages 0–3;
- a child price for ages 4–13;
- a youth price for ages 14–17;
- an adult price for ages 18–64;
- a senior price for ages 65 and over.

Each price is either a non-negative CAD amount in cents or `null` when that category is unavailable or does not apply. A stored value of zero means free admission. Currency is fixed to CAD and is not configurable per row.

The five age categories and their order are application-defined. Editors can add and remove attraction rows but cannot add, remove, rename, or reorder age columns.

The existing `admissions` and `localizedAdmissions` fields remain unchanged. The new collection has no relationship to `addOns` and never participates in booking selections, inquiries, totals, checkout, or Stripe line items.

## CMS Editing Experience

The tour editor retains the existing English and Chinese Admissions text fields in their current section. A new Admission price table editor appears directly below them.

The editor uses a table-shaped dynamic list with fixed column headings in ascending age order:

1. Infant (0–3)
2. Child (4–13)
3. Youth (14–17)
4. Adult (18–64)
5. Senior (65+)

Each row provides paired English and Chinese attraction-name inputs, five non-negative CAD price inputs, and a delete action. An “Add attraction / activity” action appends a blank row. Empty lists are valid.

A non-empty row requires both localized names and at least one entered price. Zero is a valid entered price and must not be treated as missing. Existing form validation prevents saving malformed rows and identifies the affected field or row in the editor.

## Public Presentation

The existing Admissions policy card and its free-form text stay in their current right-sidebar position.

When at least one structured admission-price row exists, render a separate full-width section after all itinerary-area content and before the final “Ready for …?” call-to-action. It sits inside the tour page’s established maximum-width content container and does not become another sidebar card.

The section heading is localized as:

- English: `Admission prices`
- Chinese: `门票及游览项目`

The semantic table uses a wide first column for the localized attraction or activity name, followed by the five fixed age columns from youngest to oldest. Each age heading includes both the category and its range. English pages display the English row name; Chinese pages display the Chinese row name.

Price cells render as follows:

- `null`: an em dash (`—`);
- `0`: `Free` in English or `免费` in Chinese;
- positive values: the existing CAD money format, such as `CAD $29.00`.

The section is omitted when there are no rows. The free-form admission text is not repeated inside or beneath the table.

On desktop, the section displays the complete horizontal table with a visually dominant item-name column and evenly sized age columns. On narrow screens, it remains a semantic table inside a horizontal scroll region. The first column stays fixed while the price columns scroll so row identity remains visible. The section provides an accessible label, visible keyboard focus for the scroll region, and no information is conveyed by color alone.

Visually, the table follows the current tour-detail surface: warm page background, light content card, restrained border and radius, high-contrast header, and compact row dividers. The table itself is the organizing device; it does not add decorative icons or unrelated motion.

## Data Flow and Compatibility

Tour records are already persisted as JSON content, so the new collection does not require a database table or SQL schema migration.

Normalization treats a missing `admissionPrices` field as an empty collection, preserving all existing stored tours. Clone, merge, editor-state, and public mapping paths copy and normalize the rows so drafts and published records retain independent values.

The normalizer trims names, retains only valid non-negative integer-cent prices or `null`, and preserves zero. New records begin with an empty collection.

The existing spreadsheet importer continues to populate only the free-form admission fields. It does not attempt to infer structured prices from prose because the source formats and age ranges are inconsistent. Editors populate the structured table manually.

## Error Handling

- Reject a row that lacks either its English or Chinese name.
- Reject a row with no entered price in any age category.
- Reject negative, fractional-cent, or otherwise invalid prices.
- Treat omitted collections from legacy records as empty rather than invalidating the tour.
- Do not render an empty public table shell.

## Verification

Automated coverage will verify:

- legacy tour records without the new field continue to parse, merge, edit, and publish;
- new and cloned records preserve independent admission rows;
- row normalization trims names and distinguishes `null` from zero;
- validation rejects missing bilingual names, price-less rows, and invalid amounts;
- the tour editor exposes fixed age headings plus add and delete controls;
- public mapping carries the structured rows without exposing them to add-on commerce;
- English and Chinese pages select the correct row names and free-admission labels;
- unavailable, free, and positive prices render as `—`, localized free text, and formatted CAD respectively;
- the table is hidden when empty;
- source structure places the table after the itinerary-area content and before the final CTA;
- responsive styles provide a full desktop table and a horizontally scrollable mobile table with a fixed first column.

Run the relevant focused tests, the full test suite, lint, and the production build. Finally, inspect desktop and mobile screenshots of a populated bilingual tour page to confirm hierarchy, table readability, horizontal scrolling, sticky first-column behavior, and the exact placement above the final CTA.

## Success Criteria

Editors can maintain a variable number of bilingual attraction rows without changing the fixed age taxonomy. Existing admission notes remain exactly where users already find them. Tours with structured prices show a readable full-width comparison table below the itinerary content and above the final CTA, while legacy and empty tours remain unchanged. Admission reference prices never affect booking or payment behavior.
