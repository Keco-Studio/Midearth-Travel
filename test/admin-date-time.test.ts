import assert from "node:assert/strict";
import test from "node:test";

type AdminDateTimeModule = {
  formatAdminDateTime?: (value: string) => string;
};

async function loadAdminDateTimeModule(): Promise<AdminDateTimeModule> {
  try {
    return await import("../src/lib/admin-date-time.ts") as AdminDateTimeModule;
  } catch {
    return {};
  }
}

test("formats winter admin timestamps in New York standard time", async () => {
  const { formatAdminDateTime } = await loadAdminDateTimeModule();
  assert.equal(typeof formatAdminDateTime, "function");
  if (!formatAdminDateTime) return;

  assert.equal(
    formatAdminDateTime("2026-01-15T15:00:00Z"),
    "Jan 15, 2026, 10:00 a.m. EST",
  );
});

test("formats summer admin timestamps in New York daylight time", async () => {
  const { formatAdminDateTime } = await loadAdminDateTimeModule();
  assert.equal(typeof formatAdminDateTime, "function");
  if (!formatAdminDateTime) return;

  assert.equal(
    formatAdminDateTime("2026-07-15T14:00:00Z"),
    "Jul 15, 2026, 10:00 a.m. EDT",
  );
});
