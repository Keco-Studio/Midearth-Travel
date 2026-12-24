import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const workspaceSource = readFileSync(
  new URL("../src/components/tours-workspace.tsx", import.meta.url),
  "utf8",
);
const adminCss = readFileSync(
  new URL("../src/app/admin/admin.css", import.meta.url),
  "utf8",
);
const scrollerSource = readFileSync(
  new URL("../src/components/synced-horizontal-scroller.tsx", import.meta.url),
  "utf8",
);

test("Tour Library wraps its wide table with a top horizontal scrollbar", () => {
  assert.match(workspaceSource, /import \{ SyncedHorizontalScroller \}/);
  assert.match(
    workspaceSource,
    /<SyncedHorizontalScroller[\s\S]*?<ProTable<TourRecord>[\s\S]*?<\/SyncedHorizontalScroller>/,
  );
});

test("the top scrollbar synchronizes with the Ant Design table and resizes", () => {
  assert.match(scrollerSource, /\.ant-table-content/);
  assert.match(scrollerSource, /ResizeObserver/);
  assert.match(scrollerSource, /MutationObserver/);
  assert.match(scrollerSource, /scrollLeft/);
  assert.match(scrollerSource, /addEventListener\("scroll"/);
});

test("the mirrored scrollbar is styled as a horizontal overflow control", () => {
  assert.match(
    adminCss,
    /\.cms-synced-horizontal-scrollbar\s*\{[\s\S]*?overflow-x:\s*auto;/,
  );
  assert.match(adminCss, /\.cms-synced-horizontal-scrollbar-shell\[hidden\]/);
});

test("the top scrollbar sits inside the Tour Library card surface", () => {
  assert.match(
    adminCss,
    /\.cms-synced-horizontal-scroll\s*\{[^}]*background:\s*#fff;/,
  );
  assert.match(
    adminCss,
    /\.cms-synced-horizontal-scrollbar-shell\s*\{[^}]*height:\s*36px;[^}]*padding:\s*12px 30px 8px;/,
  );
  assert.match(
    scrollerSource,
    /className="cms-synced-horizontal-scrollbar-shell"[\s\S]*?className="cms-synced-horizontal-scrollbar"/,
  );
});

test("Tour Library retains its controls while paging through tours", () => {
  assert.match(workspaceSource, /current:\s*listPagination\.current/);
  assert.match(workspaceSource, /pageSize:\s*listPagination\.pageSize/);
  assert.match(workspaceSource, /pageSizeOptions:\s*\[10,\s*20,\s*50\]/);
  assert.match(workspaceSource, /showSizeChanger:\s*true/);
  assert.match(workspaceSource, /showTotal:/);
});

test("the sticky table header does not leave a transparent gap when the top scrollbar hides", () => {
  assert.match(scrollerSource, /onOverflowChange\?\.\(hasOverflow\)/);
  assert.match(
    workspaceSource,
    /<SyncedHorizontalScroller\s+onOverflowChange=\{setHasHorizontalScrollbar\}>/,
  );
  assert.match(
    workspaceSource,
    /offsetHeader:\s*getTourListStickyHeaderOffset\(\s*hasHorizontalScrollbar,?\s*\)/,
  );
});

test("the mirrored scroll control remains visible below the CMS top bar", () => {
  assert.match(
    adminCss,
    /\.cms-synced-horizontal-scrollbar-shell\s*\{[^}]*position:\s*sticky;[^}]*top:\s*56px;/,
  );
  assert.match(
    adminCss,
    /\.cms-synced-horizontal-scrollbar-shell\s*\{[^}]*background:\s*#fff;[^}]*border-bottom:/,
  );
  assert.doesNotMatch(
    adminCss,
    /\.cms-synced-horizontal-scrollbar\s*\{[^}]*margin:/,
  );
});
