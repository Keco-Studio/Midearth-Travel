import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const persistence = readFileSync(
  new URL("../src/lib/supabase-home-content.ts", import.meta.url),
  "utf8",
);
const route = readFileSync(
  new URL("../src/app/api/admin/home-modules/[id]/route.ts", import.meta.url),
  "utf8",
);
const shell = readFileSync(
  new URL("../src/components/admin-shell.tsx", import.meta.url),
  "utf8",
);

test("shared QR saves and publishes use one linked multi-row persistence operation", () => {
  assert.match(persistence, /export async function saveSharedQrModuleDraft/);
  assert.match(persistence, /createSharedQrDraftRows/);
  assert.match(persistence, /export async function publishSharedQrModules/);
  assert.match(persistence, /createSharedQrPublishedRows/);
  assert.match(persistence, /upsertHomeModuleRows\(nextRows\)/);
});

test("the module route returns synchronized QR modules to the existing admin merge path", () => {
  assert.match(route, /isSharedQrModuleId/);
  assert.match(route, /saveSharedQrModuleDraft/);
  assert.match(route, /publishSharedQrModules/);
  assert.match(route, /linkedModules/);
  assert.match(shell, /for \(const linked of payload\.linkedModules \?\? \[\]\)/);
});
