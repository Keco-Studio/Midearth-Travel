import assert from "node:assert/strict";
import test from "node:test";
import {
  AdminApiError,
  readAdminApiResponse,
} from "../src/lib/admin-api-response.ts";

test("returns a successful admin API payload", async () => {
  const payload = await readAdminApiResponse<{ value: string }>(
    Response.json({ value: "latest" }),
  );

  assert.deepEqual(payload, { value: "latest" });
});

test("preserves a conflict response status for recovery UI", async () => {
  await assert.rejects(
    () =>
      readAdminApiResponse(
        Response.json(
          { error: "Hot Sales was changed by another editor" },
          { status: 409 },
        ),
      ),
    (error: unknown) => {
      assert.ok(error instanceof AdminApiError);
      assert.equal(error.status, 409);
      assert.equal(error.message, "Hot Sales was changed by another editor");
      return true;
    },
  );
});
