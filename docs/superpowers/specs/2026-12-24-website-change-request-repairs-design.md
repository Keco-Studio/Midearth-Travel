# Website Change Request Repairs Design

## Goal

Resolve change requests 02 through 06 from `Midearth_Website_Change_Requests_Updated.docx` without weakening concurrency safety or deleting recoverable stored content.

## Scope

This change covers five existing workflows:

1. Chinese day-by-day itinerary parsing.
2. Tour Library list context restoration after editing.
3. Homepage Logo and feature-card image replacement controls.
4. Hot Sales synchronization and stale-editor recovery.
5. Removal of the obsolete Bus Tours monthly-content editor.

The work does not redesign the public site, change tour pricing semantics, remove the Hot Sales optimistic lock, or delete legacy Bus Tours content from Supabase.

## Itinerary Title And Body Parsing

Rich-text structure is authoritative when a day heading is followed by a distinct line or paragraph. A compact first line such as `抵达上海` remains the day title even though it begins with a word such as `抵达` that can also introduce narrative text. Remaining lines become the description.

For unstructured inline text, the existing narrative-boundary heuristic remains in place. The parser must continue handling English and Chinese headings, Chinese numerals, supported separators, weekday notes, and route-only titles.

The AC06 regression case must produce:

- title: `抵达上海`
- description beginning: `抵达上海后，由当地导游于机场迎接`

It must never repeat the complete description in the title.

## Tour Library Context Restoration

The Tour Library owns controlled pagination state containing the current page and page size. Opening a tour editor must not discard that state. Saving or cancelling returns to the same page and restores the captured vertical scroll position after the list renders.

Changing the page size resets the current page according to the table's reported pagination state. Creating a new tour follows the same return behavior as editing an existing tour.

This state remains local to the mounted CMS workspace. It does not need URL persistence or restoration after a full browser reload.

## Logo And Feature-Card Image Controls

Existing Logo and Hero feature-card defaults are bundled public assets. Newly uploaded replacements are stored in the Supabase `homepage-media` bucket. Uploading only stages the returned URL in the current CMS draft; the editor must still select Save Draft and then Publish before the public site changes.

Image fields with a configured default and `allowEmpty !== true` use a `Reset Default` action instead of `Remove Image`. Resetting immediately stages the seed asset path. The helper copy explains the Upload, Save Draft, and Publish sequence.

Fields with `allowEmpty === true` retain `Remove Image` and may persist an empty value. No default Logo or feature-card field becomes nullable as part of this change.

## Hot Sales Synchronization And Conflict Recovery

Tour Library remains a valid Hot Sales edit surface. Saving a tour with Hot sale enabled synchronizes that tour into both the published and draft Hot Sales projections in the existing atomic transaction. Disabling Hot sale removes only that tour. Unrelated promotions and Homepage draft copy remain unchanged.

Homepage Hot Sales saves continue using optimistic revision checks. The application must never automatically retry or overwrite a newer server revision.

When a Hot Sales Save Draft or Publish request returns the existing HTTP 409 conflict:

1. Keep the stale editor visible so the user can see what they had entered.
2. Show a clear conflict notice with a `Load latest data` action.
3. Selecting the action opens a confirmation explaining that conflicting unsaved Hot Sales edits will be discarded.
4. After confirmation, fetch the latest Hot Sales draft and relevant tours from the server.
5. Replace the stale local Hot Sales module and tour data, clear its dirty state, and keep the user in the Hot Sales workspace.
6. If loading fails, retain the stale local editor and show the error; do not partially replace state.

Other validation or network failures continue using the existing error presentation and do not offer this recovery action.

The server needs a read-only authenticated path that returns the latest admin module data required for recovery. It must use the existing admin authorization and must not expose service credentials or permit writes.

## Obsolete Bus Tours Monthly Editor

The Bus Tours category route intentionally uses the standard filtered tour list and no longer consumes `busContent.monthsData` or its monthly headings. The CMS must stop presenting `Bus Tours Content` and `Monthly destinations` under Destination Categories because those controls have no public effect.

Existing `bus_content` values remain stored and accepted by persistence code for backward compatibility and rollback. This change removes only the edit surface and unused client component wiring; it does not run a destructive migration.

Homepage `Explore by Month` remains unchanged and continues to control the homepage monthly section.

## Error Handling

- Itinerary parsing falls back to existing behavior when no structural title boundary exists.
- Pagination restoration ignores invalid page values and uses page 1 with the configured default page size.
- Image upload failures leave the previous field value intact.
- Hot Sales conflict recovery requires explicit confirmation before replacing local state.
- Failed latest-data requests leave all current local data intact.

## Testing

Implementation follows test-driven development.

Focused regression coverage must verify:

- AC06 titles beginning with `抵达` are separated from their descriptions for paragraph and line-break markup.
- Existing itinerary parser cases continue to pass.
- Tour Library pagination is controlled and survives the editor/list transition alongside scroll restoration.
- Default image fields expose Reset Default, removable fields expose Remove Image, and resetting stages the seed path.
- Tour Library Hot sale enable, update, and disable synchronize without changing unrelated promotions.
- A stale Hot Sales save still returns 409 and never overwrites newer data.
- Conflict recovery loads and installs the latest module only after confirmation; request failure preserves stale local state.
- Destination Categories no longer renders the Bus Tours Content editor.
- The Bus Tours public category remains the standard filtered listing.

Before completion, run the focused tests, the full Node test suite, ESLint, the production Next.js build, and `git diff --check`.

## Success Criteria

- AC06 Chinese itinerary titles contain only the intended title.
- Tour editors return to the same Tour Library page and scroll position after save or cancel.
- Logo and feature-card image actions accurately describe whether they reset or remove an image.
- Tour Library Hot Sales changes appear in the Homepage module without manual duplicate entry.
- Stale Hot Sales editors cannot overwrite newer data and can explicitly load the latest state.
- CMS no longer exposes Bus Tours monthly settings that have no public effect.
- No stored legacy Bus Tours data is deleted.
