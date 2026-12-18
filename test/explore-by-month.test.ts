import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  assignTourToExploreMonth,
  combineExploreMonthDestinations,
  createEmptyDestination,
  findExploreMonthForTour,
  parseMonthEntries,
  resolveExploreByMonthEntries,
  selectTourForExploreDestination,
  serializeMonthEntries,
} from "../src/lib/explore-by-month.ts";
import * as exploreByMonthModule from "../src/lib/explore-by-month.ts";

test("keeps a newly added destination row while its tour is unselected", () => {
  const destination = createEmptyDestination();
  const months = parseMonthEntries(
    serializeMonthEntries([
      {
        month: "Jan",
        label: "January",
        destinations: [destination],
      },
    ]),
  );

  assert.equal(months[0]?.destinations.length, 1);
  assert.equal(months[0]?.destinations[0]?.id, destination.id);
  assert.equal(months[0]?.destinations[0]?.tourSlug, "");
});

test("discards empty destination data without a valid id", () => {
  for (const id of [undefined, "   "]) {
    const months = parseMonthEntries(
      serializeMonthEntries([
        {
          month: "Jan",
          label: "January",
          destinations: [
            {
              id,
              tourSlug: "",
              name: "",
              region: "",
              tag: "",
              desc: "",
              localizedDesc: "",
              image: "",
              href: "",
            },
          ],
        },
      ]),
    );

    assert.equal(months[0]?.destinations.length, 0);
  }
});

test("keeps an unselected editor row out of public destinations", () => {
  const destination = createEmptyDestination();
  const months = parseMonthEntries(
    serializeMonthEntries([
      {
        month: "Jan",
        label: "January",
        destinations: [destination],
      },
    ]),
  );
  const resolved = resolveExploreByMonthEntries(months, []);

  assert.equal(resolved[0]?.destinations.length, 0);
});

test("combines all months in stable order and deduplicates linked tours", () => {
  const destinations = combineExploreMonthDestinations([
    {
      month: "Jan",
      label: "January",
      destinations: [
        {
          id: "jan-a",
          tourSlug: "a",
          name: "A",
          region: "",
          tag: "",
          desc: "",
          image: "",
        },
      ],
    },
    {
      month: "Feb",
      label: "February",
      destinations: [
        {
          id: "feb-a",
          tourSlug: "a",
          name: "A again",
          region: "",
          tag: "",
          desc: "",
          image: "",
        },
        {
          id: "feb-b",
          tourSlug: "b",
          name: "B",
          region: "",
          tag: "",
          desc: "",
          image: "",
        },
      ],
    },
  ]);

  assert.deepEqual(destinations.map((entry) => entry.tourSlug), ["a", "b"]);
});

test("keeps the all-month panel first and selected by default when enabled", () => {
  const popularSource = readFileSync(
    new URL("../src/components/listing/popular-by-month.tsx", import.meta.url),
    "utf8",
  );

  assert.match(popularSource, /showAllMonths\s*\?\s*"all"/);
  assert.match(popularSource, /month:\s*"all"/);
  assert.match(popularSource, /getLocalizedStaticText\(lang,\s*"allMonths"\)/);
  assert.ok(popularSource.indexOf('month: "all"') < popularSource.indexOf("...source"));
});

test("uses localized labels for the all-month and real-month tabs", () => {
  const popularSource = readFileSync(
    new URL("../src/components/listing/popular-by-month.tsx", import.meta.url),
    "utf8",
  );

  assert.match(
    popularSource,
    /item\.month === "all" \? item\.label : getExploreMonthTabLabel\(item\.month, lang\)/,
  );
});

test("localizes every month tab when the public language changes", () => {
  const getExploreMonthTabLabel = (
    exploreByMonthModule as unknown as {
      getExploreMonthTabLabel?: (month: string, lang: "en" | "zh") => string;
    }
  ).getExploreMonthTabLabel;

  assert.equal(typeof getExploreMonthTabLabel, "function");
  if (!getExploreMonthTabLabel) return;

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  assert.deepEqual(months.map((month) => getExploreMonthTabLabel(month, "en")), months);
  assert.deepEqual(
    months.map((month) => getExploreMonthTabLabel(month, "zh")),
    ["一月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "十一月", "十二月"],
  );
});

test("homepage starts from January without an all-month tab", () => {
  const homepageSource = readFileSync(
    new URL("../src/components/explore-by-month-section.tsx", import.meta.url),
    "utf8",
  );
  const popularSource = readFileSync(
    new URL("../src/components/listing/popular-by-month.tsx", import.meta.url),
    "utf8",
  );

  assert.match(homepageSource, /showAllMonths=\{false\}/);
  assert.match(popularSource, /showAllMonths\s*=\s*true/);
  assert.match(popularSource, /showAllMonths\s*\?\s*\[/);
});

test("retains a Chinese monthly destination description", () => {
  const months = parseMonthEntries(
    serializeMonthEntries([
      {
        month: "Jan",
        label: "January",
        destinations: [
          {
            id: "japan",
            name: "Japan",
            region: "East Asia",
            tag: "Culture",
            desc: "English description",
            localizedDesc: "中文简介",
            image: "/japan.jpg",
          },
        ],
      },
    ]),
  );

  assert.equal(months[0]?.destinations[0]?.localizedDesc, "中文简介");
});

const linkedMonths = parseMonthEntries(
  serializeMonthEntries([
    {
      month: "Jun",
      label: "June",
      destinations: [
        {
          id: "coast-june",
          tourSlug: "coast",
          name: "",
          region: "",
          tag: "",
          desc: "June coast description",
          localizedDesc: "六月海岸说明",
          image: "",
          href: "",
        },
      ],
    },
    {
      month: "Jul",
      label: "July",
      destinations: [],
    },
  ]),
  { completeMonths: true },
);

test("moves one linked tour to a single month and clears its old descriptions", () => {
  const moved = assignTourToExploreMonth(linkedMonths, "coast", "Jul");
  const assignments = moved
    .flatMap((entry) => entry.destinations)
    .filter((destination) => destination.tourSlug === "coast");

  assert.equal(findExploreMonthForTour(moved, "coast"), "Jul");
  assert.equal(assignments.length, 1);
  assert.equal(assignments[0]?.desc, "");
  assert.equal(assignments[0]?.localizedDesc, "");
});

test("keeps descriptions when a linked tour remains in the same month", () => {
  const unchanged = assignTourToExploreMonth(linkedMonths, "coast", "Jun");
  const assignment = unchanged
    .find((entry) => entry.month === "Jun")
    ?.destinations.find((destination) => destination.tourSlug === "coast");

  assert.equal(assignment?.desc, "June coast description");
  assert.equal(assignment?.localizedDesc, "六月海岸说明");
});

test("removes a linked tour when its month is cleared", () => {
  const removed = assignTourToExploreMonth(linkedMonths, "coast", "");

  assert.equal(findExploreMonthForTour(removed, "coast"), "");
  assert.equal(
    removed.flatMap((entry) => entry.destinations).some(
      (destination) => destination.tourSlug === "coast",
    ),
    false,
  );
});

test("selecting an assigned tour in another month moves it into the target row", () => {
  const withTargetRow = linkedMonths.map((entry) =>
    entry.month === "Jul"
      ? {
          ...entry,
          destinations: [
            {
              id: "july-target",
              tourSlug: "",
              name: "",
              region: "",
              tag: "",
              desc: "Placeholder copy",
              localizedDesc: "占位说明",
              image: "",
              href: "",
            },
          ],
        }
      : entry,
  );
  const moved = selectTourForExploreDestination(
    withTargetRow,
    "Jul",
    "july-target",
    "coast",
  );
  const assignments = moved
    .flatMap((entry) => entry.destinations)
    .filter((destination) => destination.tourSlug === "coast");

  assert.equal(findExploreMonthForTour(moved, "coast"), "Jul");
  assert.equal(assignments.length, 1);
  assert.equal(assignments[0]?.id, "july-target");
  assert.equal(assignments[0]?.desc, "");
  assert.equal(assignments[0]?.localizedDesc, "");
});

test("reselecting the same tour in the same row preserves its descriptions", () => {
  const unchanged = selectTourForExploreDestination(
    linkedMonths,
    "Jun",
    "coast-june",
    "coast",
  );
  const assignment = unchanged
    .find((entry) => entry.month === "Jun")
    ?.destinations.find((destination) => destination.id === "coast-june");

  assert.equal(assignment?.desc, "June coast description");
  assert.equal(assignment?.localizedDesc, "六月海岸说明");
});
