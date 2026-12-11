import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import test from "node:test";

const enabled = process.env.SUPABASE_RPC_HARDENING_INTEGRATION === "1";
const apiUrl = process.env.API_URL;
const anonKey = process.env.ANON_KEY;
const serviceRoleKey = process.env.SERVICE_ROLE_KEY;
const jwtSecret = process.env.JWT_SECRET;

function requireLocalConfig() {
  assert.ok(apiUrl, "API_URL is required");
  assert.ok(anonKey, "ANON_KEY is required");
  assert.ok(serviceRoleKey, "SERVICE_ROLE_KEY is required");
  assert.ok(jwtSecret, "JWT_SECRET is required");
  const parsedApiUrl = new URL(apiUrl);
  assert.equal(
    parsedApiUrl.protocol,
    "http:",
    "RPC hardening integration tests require a local HTTP Supabase URL",
  );
  assert.ok(
    ["127.0.0.1", "localhost", "[::1]"].includes(parsedApiUrl.hostname),
    `Refusing to run RPC hardening integration tests against ${parsedApiUrl.hostname}`,
  );
}

function createAuthenticatedToken() {
  const encode = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "HS256", typ: "JWT" });
  const payload = encode({
    role: "authenticated",
    aud: "authenticated",
    exp: Math.floor(Date.now() / 1000) + 300,
  });
  const signature = createHmac("sha256", jwtSecret)
    .update(`${header}.${payload}`)
    .digest("base64url");

  return `${header}.${payload}.${signature}`;
}

async function callRpc(name, token, body, signal) {
  return fetch(`${apiUrl}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal,
  });
}

async function withHomeModuleFixture(name, callback) {
  const row = {
    id: `_rpc_hardening_${randomUUID()}`,
    module_index: 999,
    name,
    description: "",
    status: "published",
    published_version: 1,
    draft_version: null,
    fields: [],
    published_data: {},
    draft_data: null,
    updated_at: "2026-01-01T00:00:00Z",
  };
  const headers = {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    "Content-Type": "application/json",
  };
  const setupResponse = await fetch(
    `${apiUrl}/rest/v1/home_modules?on_conflict=id`,
    {
      method: "POST",
      headers: { ...headers, Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify(row),
    },
  );
  assert.ok(setupResponse.ok, await setupResponse.text());

  try {
    return await callback(row);
  } finally {
    const cleanupResponse = await fetch(
      `${apiUrl}/rest/v1/home_modules?id=eq.${encodeURIComponent(row.id)}`,
      { method: "DELETE", headers },
    );
    assert.ok(cleanupResponse.ok, await cleanupResponse.text());
  }
}

test(
  "anonymous and authenticated clients cannot execute sensitive RPCs",
  { skip: !enabled },
  async () => {
    requireLocalConfig();
    const authenticatedToken = createAuthenticatedToken();
    const calls = [
      [
        "accept_admin_invitation",
        {
          invitation_id: "00000000-0000-0000-0000-000000000000",
          invited_email: "nobody@example.com",
          password_salt: "test-salt",
          password_hash: "test-hash",
        },
      ],
      [
        "persist_hot_sales_state",
        {
          p_home_module: {},
          p_tours: [],
          p_expected_home_updated_at: null,
        },
      ],
      [
        "persist_linked_homepage_tour_state",
        { p_home_modules: [], p_tours: [] },
      ],
      ["persist_tour_order", { p_order: [] }],
    ];

    for (const [name, body] of calls) {
      const [anonymousResponse, authenticatedResponse] = await Promise.all([
        callRpc(name, anonKey, body),
        callRpc(name, authenticatedToken, body),
      ]);

      assert.ok(
        [401, 403].includes(anonymousResponse.status),
        `${name} allowed anonymous access with HTTP ${anonymousResponse.status}`,
      );
      assert.ok(
        [401, 403].includes(authenticatedResponse.status),
        `${name} allowed authenticated access with HTTP ${authenticatedResponse.status}`,
      );
    }
  },
);

test(
  "the service role can execute every sensitive RPC",
  { skip: !enabled },
  async () => {
    requireLocalConfig();
    const calls = [
      [
        "accept_admin_invitation",
        {
          invitation_id: randomUUID(),
          invited_email: "nobody@example.com",
          password_salt: "test-salt",
          password_hash: "test-hash",
        },
        200,
      ],
      [
        "persist_hot_sales_state",
        {
          p_home_module: { id: `_missing_${randomUUID()}` },
          p_tours: [],
          p_expected_home_updated_at: "2000-01-01T00:00:00Z",
        },
        409,
      ],
      [
        "persist_linked_homepage_tour_state",
        { p_home_modules: [], p_tours: [] },
        200,
      ],
      ["persist_tour_order", { p_order: [] }, 200],
    ];

    for (const [name, body, expectedStatus] of calls) {
      const response = await callRpc(name, serviceRoleKey, body);
      assert.equal(
        response.status,
        expectedStatus,
        `${name} returned HTTP ${response.status} for service_role`,
      );
      if (name === "persist_hot_sales_state") {
        const error = await response.json();
        assert.equal(error.code, "PT409");
        assert.equal(error.message, "HOT_SALES_CONFLICT");
      }
    }
  },
);

test(
  "a stale linked Homepage revision returns one HTTP 409 response",
  { skip: !enabled, timeout: 7_000 },
  async () => {
    requireLocalConfig();
    await withHomeModuleFixture("RPC hardening test", async (row) => {
      const response = await callRpc(
        "persist_linked_homepage_tour_state",
        serviceRoleKey,
        {
          p_home_modules: [
            {
              row: { id: row.id },
              expected_updated_at: "2000-01-01T00:00:00Z",
            },
          ],
          p_tours: [],
        },
        AbortSignal.timeout(5_000),
      );
      const error = await response.json();

      assert.equal(response.status, 409);
      assert.equal(error.code, "PT409");
      assert.equal(error.message, "HOMEPAGE_SELECTION_CONFLICT");
    });
  },
);

test(
  "a stale Hot Sales revision returns one HTTP 409 response",
  { skip: !enabled, timeout: 7_000 },
  async () => {
    requireLocalConfig();
    await withHomeModuleFixture("Hot Sales RPC hardening test", async (row) => {
      const response = await callRpc(
        "persist_hot_sales_state",
        serviceRoleKey,
        {
          p_home_module: row,
          p_tours: [],
          p_expected_home_updated_at: "2000-01-01T00:00:00Z",
        },
        AbortSignal.timeout(5_000),
      );
      const error = await response.json();

      assert.equal(response.status, 409);
      assert.equal(error.code, "PT409");
      assert.equal(error.message, "HOT_SALES_CONFLICT");
    });
  },
);
