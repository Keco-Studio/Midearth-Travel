import assert from "node:assert/strict";
import test from "node:test";
import { services } from "../src/data/services.ts";
import { testimonials } from "../src/data/testimonials.ts";
import {
  mergeServiceRows,
  mergeTestimonialRows,
  serviceToRow,
  type ServiceRow,
  type TestimonialRow,
} from "../src/lib/home-collections.ts";

test("uses stored service rows including custom cards and page content", () => {
  const rows: ServiceRow[] = [
    {
      id: "flights",
      slug: "air-fares",
      title: "Air Fares",
      summary: "Updated summary",
      image: "https://example.com/flights.jpg",
      page_content: {
        title: "AIR FARES",
        intro: "Updated intro",
        disclaimer: "Tax not included",
        quoteLabel: "Air Fares",
        deals: [
          {
            id: "d1",
            route: "Ottawa - Tokyo",
            priceLabel: "from $999",
          },
        ],
      },
      sort_order: 1,
      updated_at: "2026-07-23T14:00:00Z",
    },
    {
      id: "custom-1",
      slug: "cruises",
      title: "Cruises",
      summary: "Ocean sailings",
      image: "https://example.com/cruise.jpg",
      page_content: {},
      sort_order: 2,
      updated_at: "2026-07-23T14:00:00Z",
    },
  ];

  const result = mergeServiceRows(rows);

  assert.equal(result.length, 2);
  assert.equal(result[0].title, "Flights & Hotels");
  assert.equal(result[0].slug, "flights-hotels");
  assert.equal(result[0].page.title, "FLIGHTS & HOTELS");
  assert.equal(result[0].page.intro, "Updated intro");
  assert.equal(result[0].page.deals[0]?.route, "Ottawa - Tokyo");
  assert.equal(result[1].title, "Cruises");
  assert.equal(result[1].page.quoteLabel, "Cruises");
});

test("falls back to seeded services when no rows exist", () => {
  const result = mergeServiceRows([]);
  assert.equal(result.length, services.length);
  assert.equal(result[0].id, "flights-hotels");
  assert.ok(result[0].page.intro.length > 0);
});

test("serializes empty localized service fields as database-safe empty strings", () => {
  const row = serviceToRow(
    {
      id: "flights-hotels",
      slug: "flights-hotels",
      title: "Flights & Hotels",
      titleZh: "",
      summary: "Competitive global fares.",
      summaryZh: "",
      image: "/flights.jpg",
      page: {
        ...services[0]!.page,
        promoImage: "/services/detail.jpg",
      },
    },
    0,
  );

  assert.equal(row.title_zh, "");
  assert.equal(row.summary_zh, "");
  assert.equal(
    (row.page_content as { promoImage?: string }).promoImage,
    "/services/detail.jpg",
  );
  assert.equal(row.image, "/flights.jpg");
});

test("keeps custom reviews beyond seed slots", () => {
  const rows: TestimonialRow[] = [
    {
      id: "r1",
      name: "Updated reviewer",
      source: "Website",
      rating: 9,
      text: "Updated review",
      text_zh: "更新后的评价",
      sort_order: 1,
      updated_at: "2026-07-23T14:00:00Z",
    },
    {
      id: "custom-1",
      name: "New guest",
      source: "TripAdvisor",
      rating: 4,
      text: "Great trip",
      sort_order: 2,
      updated_at: "2026-07-23T14:00:00Z",
    },
  ];
  const result = mergeTestimonialRows(rows);

  assert.equal(result.length, 2);
  assert.equal(result[0].name, "Updated reviewer");
  assert.equal(result[0].rating, 5);
  assert.equal(result[0].localizedText, "更新后的评价");
  assert.equal(result[1].id, "custom-1");
});

test("falls back to seeded reviews when no rows exist", () => {
  const result = mergeTestimonialRows([]);
  assert.equal(result.length, testimonials.length);
});
