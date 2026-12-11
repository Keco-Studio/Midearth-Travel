import assert from "node:assert/strict";
import test from "node:test";
import {
  filterToursBySearch,
  filterToursForCategory,
  getTourPriceLabel,
  getTourSearchQuery,
} from "../src/data/tour-filters.ts";
import { getTourDisplayPrice, type Tour } from "../src/data/tours.ts";

const sampleTours = [
  {
    slug: "maritime",
    title: "Maritime",
    region: "North America",
    duration: "7 days",
    description: "Coast",
    image: "/a.jpg",
    tags: [],
    tourType: "Bus Tour",
  },
  {
    slug: "paris",
    title: "Paris",
    region: "Europe",
    duration: "7 days",
    description: "City",
    image: "/b.jpg",
    tags: [],
    tourType: "Bus Tour",
  },
  {
    slug: "sun",
    title: "Cruise",
    region: "Sun Destinations",
    duration: "5 days",
    description: "Beach",
    image: "/c.jpg",
    tags: [],
    tourType: "Sun Destinations",
  },
] as Tour[];

test("filters North America tours by imported region label", () => {
  const result = filterToursForCategory(sampleTours, "north-america");
  assert.deepEqual(
    result.map((tour) => tour.slug),
    ["maritime"],
  );
});

test("filters Sun Destinations tours by region label", () => {
  const result = filterToursForCategory(sampleTours, "sun-destinations");
  assert.deepEqual(
    result.map((tour) => tour.slug),
    ["sun"],
  );
});

test("searches only the English tour copy on the English site", () => {
  const tours = [
    {
      ...sampleTours[0],
      title: "Maple Coast",
      localizedTitle: "枫叶海岸",
      description: "Lighthouses and ocean views",
      localizedDescription: "灯塔和海景",
      highlights: ["Peggy's Cove"],
      localizedHighlights: ["佩姬湾"],
    },
    {
      ...sampleTours[1],
      title: "Alpine Lakes",
      localizedTitle: "高山湖泊",
      description: "Mountain scenery",
      localizedDescription: "壮丽山景",
      highlights: ["Lake Louise"],
      localizedHighlights: ["露易丝湖"],
    },
  ] as Tour[];

  const result = filterToursBySearch(tours, "lighthouse", "en");

  assert.deepEqual(result.map((tour) => tour.slug), ["maritime"]);
  assert.deepEqual(filterToursBySearch(tours, "灯塔", "en"), []);
});

test("searches only the Chinese tour copy on the Chinese site", () => {
  const tours = [
    {
      ...sampleTours[0],
      title: "Maple Coast",
      localizedTitle: "枫叶海岸",
      description: "Lighthouses and ocean views",
      localizedDescription: "灯塔和海景",
      highlights: ["Peggy's Cove"],
      localizedHighlights: ["佩姬湾"],
    },
  ] as Tour[];

  assert.deepEqual(
    filterToursBySearch(tours, "灯塔", "zh").map((tour) => tour.slug),
    ["maritime"],
  );
  assert.deepEqual(
    filterToursBySearch(tours, "lighthouse", "zh").map((tour) => tour.slug),
    [],
  );
});

test("normalizes the first URL search value before filtering", () => {
  assert.equal(getTourSearchQuery(["  Japan  ", "ignored"]), "Japan");
  assert.equal(getTourSearchQuery(undefined), "");
});

test("counts bus and vacation packages from explicit package flags", () => {
  const tours = [
    {
      ...sampleTours[0],
      slug: "bus-only",
      busTourPackage: true,
      vacationPackage: false,
      tourType: "Bus Tour",
    },
    {
      ...sampleTours[1],
      slug: "both",
      busTourPackage: true,
      vacationPackage: true,
      tourType: "Bus Tour",
    },
    {
      ...sampleTours[2],
      slug: "vacation-only",
      region: "Europe",
      busTourPackage: false,
      vacationPackage: true,
      tourType: "Group Tour",
    },
  ] as Tour[];

  assert.deepEqual(
    filterToursForCategory(tours, "bus-tours").map((tour) => tour.slug),
    ["bus-only", "both"],
  );
  assert.deepEqual(
    filterToursForCategory(tours, "vacation-packages").map((tour) => tour.slug),
    ["both", "vacation-only"],
  );
});

test("labels the lowest public tour fare as Canadian dollars", () => {
  const tour = {
    ...sampleTours[0],
    fares: [
      { label: "Single", price: "$1,699" },
      { label: "Double", price: "$969" },
    ],
  };

  assert.equal(getTourPriceLabel(tour), "from CAD $969.00");
  assert.equal(getTourDisplayPrice(tour), "from CAD $969.00");
});
