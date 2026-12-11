import assert from "node:assert/strict";
import test from "node:test";
import {
  loadPublishedHomeModulesStrictWithRequest,
  loadPublishedPublicToursWithRequest,
  loadPublishedToursStrictWithRequest,
  type PublishedContentRequest,
} from "../src/lib/published-content-loaders.ts";
import { homeModuleSeeds, tourSeeds } from "../src/data/cms-seed.ts";
import { toHomeModuleRow } from "../src/lib/home-content.ts";
import { toTourRow } from "../src/lib/tour-content.ts";

function returning<TValue>(value: TValue): PublishedContentRequest {
  return async <T>() => value as unknown as T;
}

test("public homepage module loading performs one read-only request", async () => {
  const loaders = await import("../src/lib/published-content-loaders.ts") as
    Record<string, unknown>;
  const loadPublicHomeModulesWithRequest = loaders.loadPublicHomeModulesWithRequest;

  assert.equal(typeof loadPublicHomeModulesWithRequest, "function");
  if (typeof loadPublicHomeModulesWithRequest !== "function") return;

  const toursSection = homeModuleSeeds.find(
    (module) => module.id === "toursSection",
  );
  assert.ok(toursSection);
  const row = toHomeModuleRow(toursSection);
  const requests: Array<{ path: string; method: string }> = [];

  const modules = await loadPublicHomeModulesWithRequest(
    async <T>(path: string, init?: RequestInit) => {
      requests.push({ path, method: init?.method ?? "GET" });
      return [{
        ...row,
        published_data: {
          ...row.published_data,
          selectedToursData: '["stored-tour"]',
        },
      }] as T;
    },
  );

  assert.deepEqual(requests, [{
    path: "/rest/v1/home_modules?select=*&order=module_index.asc",
    method: "GET",
  }]);
  assert.equal(
    modules.find((module: { id: string }) => module.id === "toursSection")
      ?.data.selectedToursData,
    '["stored-tour"]',
  );
});

test("strict published home content loading propagates failures without logging", async () => {
  const failure = new Error("Home content unavailable");
  const originalConsoleError = console.error;
  let logs = 0;
  console.error = () => { logs += 1; };
  try {
    await assert.rejects(
      () => loadPublishedHomeModulesStrictWithRequest(async () => {
        throw failure;
      }),
      (error: Error) => {
        assert.equal(error.message, "Unable to load published homepage content");
        assert.equal(error.cause, failure);
        assert.doesNotMatch(error.message, /Home content unavailable/);
        return true;
      },
    );
  } finally {
    console.error = originalConsoleError;
  }
  assert.equal(logs, 0);
});

test("strict published tour loading propagates failures without logging", async () => {
  const failure = new Error("Tours unavailable");
  const originalConsoleError = console.error;
  let logs = 0;
  console.error = () => { logs += 1; };
  try {
    await assert.rejects(
      () => loadPublishedToursStrictWithRequest(async () => {
        throw failure;
      }),
      (error: Error) => {
        assert.equal(error.message, "Unable to load published tours");
        assert.equal(error.cause, failure);
        assert.doesNotMatch(error.message, /Tours unavailable/);
        return true;
      },
    );
  } finally {
    console.error = originalConsoleError;
  }
  assert.equal(logs, 0);
});

test("strict published home content rejects an empty successful response", async () => {
  await assert.rejects(
    () => loadPublishedHomeModulesStrictWithRequest(returning([])),
    { message: "Unable to load published homepage content" },
  );
});

test("strict published home content rejects missing or blank confirmation copy", async (t) => {
  const bookingPage = homeModuleSeeds.find((module) => module.id === "bookingPage");
  assert.ok(bookingPage);
  const completeRow = toHomeModuleRow(bookingPage);

  for (const [name, publishedData] of [
    [
      "missing key",
      Object.fromEntries(
        Object.entries(completeRow.published_data)
          .filter(([key]) => key !== "confirmationEmailSubjectEn"),
      ),
    ],
    [
      "blank key",
      { ...completeRow.published_data, confirmationEmailBodyZh: "   " },
    ],
    [
      "invalid key type",
      { ...completeRow.published_data, confirmationEmailClosingEn: false },
    ],
  ] as const) {
    await t.test(name, async () => {
      await assert.rejects(
        () => loadPublishedHomeModulesStrictWithRequest(returning([
          { ...completeRow, published_data: publishedData },
        ])),
        { message: "Unable to load published homepage content" },
      );
    });
  }
});

test("strict published home content returns only the stored Booking Page", async () => {
  const bookingPage = homeModuleSeeds.find((module) => module.id === "bookingPage");
  assert.ok(bookingPage);
  const storedEmailData = {
    confirmationEmailSubjectEn: "Stored English subject",
    confirmationEmailHeadingEn: "Stored English heading",
    confirmationEmailBodyEn: "Stored English body",
    confirmationEmailClosingEn: "Stored English closing",
    confirmationEmailSubjectZh: "Stored Chinese subject",
    confirmationEmailHeadingZh: "Stored Chinese heading",
    confirmationEmailBodyZh: "Stored Chinese body",
    confirmationEmailClosingZh: "Stored Chinese closing",
  };
  const storedFields = [{
    key: "confirmationEmailSubjectEn",
    label: "Stored subject field",
    type: "text" as const,
  }];
  const storedRow = {
    ...toHomeModuleRow(bookingPage),
    module_index: 77,
    name: "Stored Booking Page",
    description: "Stored metadata only",
    status: "draft" as const,
    published_version: 9,
    draft_version: 10,
    fields: storedFields,
    published_data: storedEmailData,
    updated_at: "2026-11-05T20:00:00.000Z",
  };
  const modules = await loadPublishedHomeModulesStrictWithRequest(
    returning([storedRow]),
  );
  assert.deepEqual(modules, [{
    id: "bookingPage",
    index: 77,
    name: "Stored Booking Page",
    description: "Stored metadata only",
    status: "draft",
    publishedVersion: 9,
    draftVersion: 10,
    updatedAt: "2026-11-05T20:00:00.000Z",
    fields: storedFields,
    data: storedEmailData,
  }]);
  assert.equal("book" in modules[0].data, false);
});

test("strict published tours reject empty and partial successful responses", async (t) => {
  await t.test("empty rows", async () => {
    await assert.rejects(
      () => loadPublishedToursStrictWithRequest(returning([])),
      { message: "Unable to load published tours" },
    );
  });

  await t.test("partial stored row", async () => {
    const seed = tourSeeds[0];
    assert.ok(seed);
    const row = toTourRow(seed);
    const partialData = { ...row.data } as Partial<typeof row.data>;
    delete partialData.title;
    await assert.rejects(
      () => loadPublishedToursStrictWithRequest(returning([
        { ...row, data: partialData },
      ])),
      { message: "Unable to load published tours" },
    );
  });

  await t.test("invalid stored row", async () => {
    const seed = tourSeeds[0];
    assert.ok(seed);
    const row = toTourRow(seed);
    await assert.rejects(
      () => loadPublishedToursStrictWithRequest(returning([
        { ...row, data: { ...row.data, duration: "" } },
      ])),
      { message: "Unable to load published tours" },
    );
  });
});

test("strict published tours ignore malformed unpublished rows", async () => {
  const seed = tourSeeds[0];
  assert.ok(seed);
  const tours = await loadPublishedToursStrictWithRequest(
    returning([
      toTourRow(seed),
      {
        slug: "legacy-draft",
        status: "draft",
        data: {},
        updated_at: "2026-11-05T20:00:00.000Z",
      },
    ]),
  );

  assert.equal(tours.length, 1);
  assert.equal(tours[0]?.slug, seed.slug);
});

test("strict published tours return only rows actually stored in Supabase", async () => {
  const seed = tourSeeds[0];
  assert.ok(seed);
  const storedRecord = {
    ...seed,
    code: "DB99",
    title: "Stored title, not static",
    localizedTitle: "Stored localized title",
    duration: "Stored duration",
    localizedDuration: "Stored localized duration",
    departureCity: "Stored departure city",
    localizedDepartureCity: "Stored localized departure city",
    essentials: {
      ...seed.essentials,
      meetingPlace: "Stored meeting place",
      localizedMeetingPlace: "Stored localized meeting place",
    },
    galleryImages: "/stored-only-gallery.jpg",
  };
  const tours = await loadPublishedToursStrictWithRequest(
    returning([toTourRow(storedRecord)]),
  );
  assert.deepEqual(tours, [{
    slug: seed.slug,
    code: "DB99",
    title: "Stored title, not static",
    localizedTitle: "Stored localized title",
    duration: "Stored duration",
    localizedDuration: "Stored localized duration",
    departureCity: "Stored departure city",
    localizedDepartureCity: "Stored localized departure city",
    essentials: {
      meetingPlace: "Stored meeting place",
      localizedMeetingPlace: "Stored localized meeting place",
    },
  }]);
  assert.equal("gallery" in tours[0], false);
  assert.equal("itinerary" in tours[0], false);
});

test("strict published tour loading requests only the selected tour", async () => {
  const seed = tourSeeds[0];
  assert.ok(seed);
  let requestedPath = "";

  const tours = await loadPublishedToursStrictWithRequest(
    async <T>(path: string) => {
      requestedPath = path;
      return [toTourRow(seed)] as T;
    },
    seed.slug,
  );

  assert.match(requestedPath, new RegExp(`slug=eq\\.${encodeURIComponent(seed.slug)}`));
  assert.equal(tours[0]?.slug, seed.slug);
});

test("public tour loading retries one transient request failure", async () => {
  const seed = tourSeeds[0];
  assert.ok(seed);
  let attempts = 0;

  const tours = await loadPublishedPublicToursWithRequest(async <T>() => {
    attempts += 1;
    if (attempts === 1) throw new Error("temporary Supabase failure");
    return [toTourRow({ ...seed, title: "Stored title after retry" })] as T;
  });

  assert.equal(attempts, 2);
  assert.equal(tours.length, 1);
  assert.equal(
    tours.find((tour) => tour.slug === seed.slug)?.title,
    "Stored title after retry",
  );
});

test("public tour loading does not retry an expired request budget", async () => {
  const timeout = new Error("The operation was aborted due to timeout");
  timeout.name = "TimeoutError";
  let attempts = 0;

  await assert.rejects(
    () => loadPublishedPublicToursWithRequest(async () => {
      attempts += 1;
      throw timeout;
    }),
    (error: Error) => {
      assert.equal(error.message, "Unable to load published tours");
      assert.equal(error.cause, timeout);
      return true;
    },
  );
  assert.equal(attempts, 1);
});

test("public tour loading propagates repeated failures instead of returning seed data", async () => {
  const firstFailure = new Error("first Supabase failure");
  const finalFailure = new Error("second Supabase failure");
  let attempts = 0;

  await assert.rejects(
    () => loadPublishedPublicToursWithRequest(async () => {
      attempts += 1;
      throw attempts === 1 ? firstFailure : finalFailure;
    }),
    (error: Error) => {
      assert.equal(error.message, "Unable to load published tours");
      assert.equal(error.cause, finalFailure);
      return true;
    },
  );
  assert.equal(attempts, 2);
});

test("homepage tour loading logs the upstream failure before returning no tours", async () => {
  const loaders = await import("../src/lib/published-content-loaders.ts") as
    Record<string, unknown>;
  const loadHomepagePublicToursWithRequest =
    loaders.loadHomepagePublicToursWithRequest;

  assert.equal(typeof loadHomepagePublicToursWithRequest, "function");
  if (typeof loadHomepagePublicToursWithRequest !== "function") return;

  let attempts = 0;
  const failure = new Error("PostgREST unavailable");
  const logCalls: unknown[][] = [];
  const originalConsoleError = console.error;
  console.error = (...args: unknown[]) => logCalls.push(args);
  let tours: unknown;

  try {
    tours = await loadHomepagePublicToursWithRequest(async () => {
      attempts += 1;
      throw failure;
    });
  } finally {
    console.error = originalConsoleError;
  }

  assert.deepEqual(tours, []);
  assert.equal(attempts, 2);
  assert.equal(logCalls.length, 1);
  assert.equal(logCalls[0]?.[0], "Unable to load homepage tours");
  assert.ok(logCalls[0]?.[1] instanceof Error);
  assert.equal(logCalls[0][1].message, "Unable to load published tours");
  assert.equal(logCalls[0][1].cause, failure);
});

test("public tour loading rejects malformed stored data instead of replacing it with a seed", async () => {
  const seed = tourSeeds[0];
  assert.ok(seed);
  const row = toTourRow(seed);
  const partialData = { ...row.data } as Partial<typeof row.data>;
  delete partialData.title;

  await assert.rejects(
    () => loadPublishedPublicToursWithRequest(returning([
      { ...row, data: partialData },
    ])),
    { message: "Unable to load published tours" },
  );
});

test("public tour loading normalizes legacy rows without adding seed tours", async () => {
  const seed = tourSeeds[0];
  assert.ok(seed);
  const row = toTourRow(seed);
  const legacyData = { ...row.data } as Partial<typeof row.data>;
  delete legacyData.departureCity;
  delete legacyData.essentials;

  const tours = await loadPublishedPublicToursWithRequest(returning([
    { ...row, data: legacyData },
  ]));

  assert.equal(tours.length, 1);
  assert.equal(tours[0]?.slug, seed.slug);
  assert.equal(tours[0]?.departureCity, undefined);
});
