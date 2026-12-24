import assert from "node:assert/strict";
import test from "node:test";
import {
  createTourListPagination,
  updateTourListPagination,
} from "../src/lib/tour-list-pagination.ts";
import * as tourListLayout from "../src/lib/tour-list-pagination.ts";

test("starts the Tour Library on page one with twenty tours", () => {
  assert.deepEqual(createTourListPagination(), {
    current: 1,
    pageSize: 20,
  });
});

test("keeps the page and page size reported by the Tour Library table", () => {
  assert.deepEqual(updateTourListPagination(3, 50), {
    current: 3,
    pageSize: 50,
  });
});

test("normalizes invalid Tour Library pagination values", () => {
  assert.deepEqual(updateTourListPagination(0, Number.NaN), {
    current: 1,
    pageSize: 20,
  });
});

test("places the sticky table header directly below the visible fixed controls", () => {
  const getStickyHeaderOffset = (
    tourListLayout as typeof tourListLayout & {
      getTourListStickyHeaderOffset?: (hasHorizontalScrollbar: boolean) => number;
    }
  ).getTourListStickyHeaderOffset;

  assert.equal(typeof getStickyHeaderOffset, "function");
  assert.equal(getStickyHeaderOffset?.(false), 56);
  assert.equal(getStickyHeaderOffset?.(true), 92);
});
