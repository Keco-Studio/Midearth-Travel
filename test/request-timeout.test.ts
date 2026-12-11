import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";

test("allows a slow public-content read to finish within the response budget", async () => {
  const { fetchWithTimeout } = await import("../src/lib/request-timeout.ts");
  const server = createServer((_request, response) => {
    setTimeout(() => {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end('{"rows":49}');
    }, 5_250);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address === "object");

  try {
    const response = await fetchWithTimeout(
      `http://127.0.0.1:${address.port}`,
    );

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { rows: 49 });
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
      server.closeAllConnections();
    });
  }
});

test("aborts a stalled upstream request when its response budget expires", async () => {
  const requestTimeout = await import("../src/lib/request-timeout.ts").catch(
    () => ({}),
  ) as Record<string, unknown>;
  const fetchWithTimeout = requestTimeout.fetchWithTimeout;

  assert.equal(typeof fetchWithTimeout, "function");
  if (typeof fetchWithTimeout !== "function") return;

  const server = createServer(() => {
    // Intentionally never respond: this models an unavailable PostgREST pool.
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address === "object");

  try {
    await assert.rejects(
      () => fetchWithTimeout(
        `http://127.0.0.1:${address.port}`,
        {},
        25,
      ),
      (error: Error) => error.name === "TimeoutError",
    );
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
      server.closeAllConnections();
    });
  }
});

test("does not impose the read timeout on a mutation request", async () => {
  const { fetchWithTimeout } = await import("../src/lib/request-timeout.ts");
  const server = createServer((_request, response) => {
    setTimeout(() => {
      response.writeHead(204);
      response.end();
    }, 40);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address === "object");

  try {
    const response = await fetchWithTimeout(
      `http://127.0.0.1:${address.port}`,
      { method: "POST" },
      5,
    );
    assert.equal(response.status, 204);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
      server.closeAllConnections();
    });
  }
});
