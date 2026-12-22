import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const editorSource = readFileSync(
  new URL("../src/components/tour-editor.tsx", import.meta.url),
  "utf8",
);
const adminShellSource = readFileSync(
  new URL("../src/components/admin-shell.tsx", import.meta.url),
  "utf8",
);
const toursWorkspaceSource = readFileSync(
  new URL("../src/components/tours-workspace.tsx", import.meta.url),
  "utf8",
);

const sectionTitles = [
  "Tour information",
  "Activities, meals & service fees",
  "Schedule and highlights",
  "Trip essentials",
  "Pricing",
  "Tour descriptions",
  "Policies and exclusions",
  "Media and PDF",
  "Publishing and categories",
];

test("uses Mandatory instead of Required for add-on configuration", () => {
  assert.match(editorSource, /label="Mandatory"/);
  assert.doesNotMatch(editorSource, /label="Required"/);
});

test("tour editor uses Pricing fares for rooms and can hide room selection", () => {
  assert.doesNotMatch(editorSource, /title="Room pricing"/);
  assert.doesNotMatch(editorSource, /RoomPriceField/);
  assert.doesNotMatch(editorSource, /roomPriceCents:\s*tour\.roomPriceCents/);
  assert.match(editorSource, /name="hideRoomSelection"/);
  assert.match(editorSource, /Hide room selection/);
});

test("tour editor preserves its section order and interaction handlers", () => {
  let previousIndex = -1;

  for (const title of sectionTitles) {
    const index = editorSource.indexOf(`title="${title}"`);
    assert.ok(index > previousIndex, `${title} must remain in its existing order`);
    previousIndex = index;
  }

  for (const contract of [
    "onFinish={handleFinish}",
    "void handleImageSelection(file)",
    "onImageUpload",
    "onClick={removeImage}",
    "void handlePdfSelection(file)",
    "onClick={removePdf}",
    "onClick={onCancel}",
    'htmlType="submit"',
  ]) {
    assert.ok(editorSource.includes(contract), `missing interaction contract: ${contract}`);
  }
});

test("tour editor exposes all persisted tour detail fields", () => {
  for (const field of [
    'name="departureCity"',
    'name="localizedDepartureCity"',
    'name={["essentials", "departureTime"]}',
    'name={["essentials", "meetingPlace"]}',
    'name={["essentials", "localizedMeetingPlace"]}',
    'name={["essentials", "hotels"]}',
    'name={["essentials", "localizedHotels"]}',
    'name={["essentials", "escortedCoach"]}',
    'name={["essentials", "localizedEscortedCoach"]}',
    'name="admissions"',
    'name="localizedAdmissions"',
    'name="cancellation"',
    'name="localizedCancellation"',
    'name="importantNotice"',
    'name="localizedImportantNotice"',
    'name="included"',
    'name="localizedIncluded"',
    'name="notIncluded"',
    'name="localizedNotIncluded"',
  ]) {
    assert.ok(editorSource.includes(field), `missing tour detail field: ${field}`);
  }
});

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
  ]) {
    assert.ok(editorSource.includes(label), `missing fixed column ${label}`);
  }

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
  ]) {
    assert.ok(adminCss.includes(selector), `missing ${selector}`);
  }

  assert.match(adminCss, /\.cms-admission-price-scroll\s*\{[\s\S]*?overflow-x:\s*auto;/);
  assert.match(adminCss, /\.cms-admission-price-table\s*\{[\s\S]*?min-width:/);
});

test("tour editor assigns at most one Explore by Month month", () => {
  assert.match(editorSource, /name="exploreMonth"/);
  assert.match(editorSource, /Not shown/);
  assert.match(editorSource, /EXPLORE_MONTH_KEYS\.map/);
  assert.match(editorSource, /EXPLORE_MONTH_LABELS\[value\]/);
  assert.doesNotMatch(editorSource, /ToggleField\s+name="travelNewsPackage"/);
  assert.match(editorSource, /Homepage → Explore by Month/);
});

test("tour editor marks the Chinese title as a Chinese text input", () => {
  assert.match(
    editorSource,
    /name="localizedTitle"[\s\S]{0,180}<Input lang="zh-CN" inputMode="text" className="font-zh" \/>/,
  );
});

test("tour library restores a fixed Type selector without duplicating it in details", () => {
  assert.match(
    editorSource,
    /name="slug" label="Slug \(URL identifier\)"[\s\S]{0,120}<Input readOnly \/>/,
  );
  assert.doesNotMatch(editorSource, /name="tourType"/);
  assert.doesNotMatch(editorSource, /name="localizedTourType"/);
  assert.doesNotMatch(editorSource, /TourTypeAutoComplete/);
  assert.match(toursWorkspaceSource, /title: "Type"/);
  assert.match(toursWorkspaceSource, /TOUR_CATEGORY_TYPE_OPTIONS/);
  assert.match(toursWorkspaceSource, /applyTourCategoryType/);
  assert.doesNotMatch(toursWorkspaceSource, /TourTypeAutoComplete/);
});

test("tour editor accepts only local PDF uploads", () => {
  assert.ok(editorSource.includes('accept="application/pdf,.pdf"'));
  assert.ok(editorSource.includes('void handlePdfSelection(file)'));
  assert.ok(editorSource.includes('onClick={removePdf}'));
  assert.doesNotMatch(editorSource, /label="PDF URL"/);
  assert.doesNotMatch(editorSource, /placeholder="https:\/\/\.\.\.\/itinerary\.pdf"/);
});

test("tour editor manages gallery images through local uploads", () => {
  assert.ok(editorSource.includes("handleGallerySelection"));
  assert.ok(editorSource.includes("multiple"));
  assert.ok(editorSource.includes("galleryImages: galleryImages.join"));
  assert.doesNotMatch(editorSource, /name="galleryImages"/);
  assert.doesNotMatch(editorSource, /One image URL per line/);
});

test("tour editor shows a selected PDF while its upload is in progress", () => {
  assert.ok(editorSource.includes('setPdfFileName(file.name)'));
  assert.ok(editorSource.includes('const previousPdfFileName = pdfFileName'));
  assert.ok(editorSource.includes('setPdfFileName(previousPdfFileName)'));
});

test("tour editor exposes only presentational layout hooks", () => {
  for (const className of [
    "cms-tour-editor-form",
    "cms-tour-editor-section-heading",
    "cms-tour-editor-section-marker",
    "cms-tour-editor-section-body",
    "cms-tour-editor-price-grid",
    "cms-tour-editor-media-grid",
    "cms-tour-editor-publishing-grid",
    "cms-tour-editor-publishing-controls",
    "cms-tour-editor-toggle",
  ]) {
    assert.ok(editorSource.includes(className), `missing layout hook: ${className}`);
  }
});

test("tour editor uses structured departure rows and keeps actions available", () => {
  assert.match(editorSource, /<Form\.List name="departureSchedule">/);
  assert.match(editorSource, /type="date"/);
  assert.match(editorSource, /name=\{\[name, "statusVisible"\]\}/);
  assert.match(editorSource, /name=\{\[name, "status"\]\}/);
  assert.match(editorSource, /name=\{\[name, "remainingSeats"\]\}/);
  assert.doesNotMatch(editorSource, /name="localizedDepartures"/);

  const actionsIndex = editorSource.indexOf('className="cms-tour-editor-actions"');
  const firstSectionIndex = editorSource.indexOf('<EditorSection title="Tour information">');
  assert.ok(actionsIndex >= 0 && actionsIndex < firstSectionIndex);
});

test("tour editor watches the departure list through a static form path", () => {
  assert.match(editorSource, /Form\.useWatch\("departureSchedule", form\)/);
  assert.match(editorSource, /status=\{departureSchedule\?\.\[field\.name\]\?\.status\}/);
  assert.doesNotMatch(
    editorSource,
    /Form\.useWatch\(\["departureSchedule",\s*name,\s*"status"\],\s*form\)/,
  );
});

test("legacy departure migration notice renders both stored values read-only", () => {
  const noticeStart = editorSource.indexOf(
    '<Alert\n              className="cms-tour-editor-legacy-departures"',
  );
  const noticeEnd = editorSource.indexOf("/>", noticeStart);
  assert.ok(noticeStart >= 0 && noticeEnd > noticeStart);

  const noticeSource = editorSource.slice(noticeStart, noticeEnd);
  assert.match(noticeSource, /The existing dates remain published/);
  assert.match(
    noticeSource,
    /<pre[^>]*>\{tour\.departures\}<\/pre>/,
  );
  assert.match(
    noticeSource,
    /<pre[^>]*>\{tour\.localizedDepartures\}<\/pre>/,
  );
  assert.doesNotMatch(noticeSource, /dangerouslySetInnerHTML/);
});

const adminCss = readFileSync(
  new URL("../src/app/admin/admin.css", import.meta.url),
  "utf8",
);

test("tour editor styles are scoped and responsive", () => {
  for (const selector of [
    ".cms-tour-editor-form",
    ".cms-tour-editor-section-heading",
    ".cms-tour-editor-section-marker",
    ".cms-tour-editor-price-grid",
    ".cms-tour-editor-toggle",
    ".cms-tour-editor-publishing-controls",
  ]) {
    assert.ok(adminCss.includes(selector), `missing editor selector: ${selector}`);
  }

  assert.match(adminCss, /@media \(min-width: 1200px\)/);
  assert.match(adminCss, /@media \(max-width: 575px\)/);
  assert.match(adminCss, /grid-template-columns:\s*repeat\(5, minmax\(0, 1fr\)\)/);
  assert.match(adminCss, /background:\s*#c8953f/);
});

test("tour editor actions share the page-title row without wrapping", () => {
  assert.match(adminShellSource, /<PageHeaderActionsTarget\s*\/>/);
  assert.match(
    editorSource,
    /<PageHeaderActionsPortal>[\s\S]*?Cancel[\s\S]*?Update[\s\S]*?<\/PageHeaderActionsPortal>/,
  );
  assert.match(editorSource, /<Form<TourRecord>[\s\S]*?id=\{TOUR_EDITOR_FORM_ID\}/);
  assert.match(
    editorSource,
    /htmlType="submit"[\s\S]*?form=\{TOUR_EDITOR_FORM_ID\}/,
  );
  assert.match(
    adminCss,
    /\.cms-page-header-actions,[\s\S]*?\.cms-page-header-workspace-actions,[\s\S]*?\.cms-tour-editor-actions\s*\{[^}]*flex-wrap:\s*nowrap;/,
  );
  assert.match(
    adminCss,
    /\.cms-page-header-actions,[\s\S]*?\.cms-page-header-workspace-actions,[\s\S]*?\.cms-tour-editor-actions\s*\{[^}]*white-space:\s*nowrap;/,
  );
  assert.doesNotMatch(adminCss, /\.cms-tour-editor \.cms-tour-editor-actions\s*\{[^}]*position:\s*sticky;/);
});

test("tour editor page header remains fixed below the CMS top bar", () => {
  const fixedHeaderRule = adminCss.match(
    /\.ant-pro-page-container-warp-page-header:has\([\s\S]*?\.cms-page-header-workspace-actions:not\(:empty\)[\s\S]*?\)\s*\{[^}]*\}/,
  )?.[0];

  assert.ok(fixedHeaderRule);
  assert.match(fixedHeaderRule, /position:\s*sticky;/);
  assert.match(fixedHeaderRule, /top:\s*56px;/);
  assert.match(fixedHeaderRule, /z-index:\s*9;/);
  assert.match(fixedHeaderRule, /padding-block:\s*4px 8px(?: !important)?;/);
  assert.match(fixedHeaderRule, /background:\s*#f4f1ea;/);
  assert.match(fixedHeaderRule, /border-bottom:\s*1px solid #e4ded1;/);
  assert.doesNotMatch(fixedHeaderRule, /box-shadow:/);
  assert.match(
    adminCss,
    /\.ant-pro-page-container-warp-page-header-heading:has\([\s\S]*?\.cms-page-header-workspace-actions:not\(:empty\)[\s\S]*?\)\s*\{[^}]*padding-block-start:\s*0(?: !important)?;/,
  );
});
