export const SUPABASE_REQUEST_TIMEOUT_MS = 15_000;

export function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = SUPABASE_REQUEST_TIMEOUT_MS,
): Promise<Response> {
  const method = (init.method ?? "GET").toUpperCase();
  const signal = init.signal ??
    (method === "GET" || method === "HEAD"
      ? AbortSignal.timeout(timeoutMs)
      : undefined);

  return fetch(input, {
    ...init,
    signal,
  });
}
