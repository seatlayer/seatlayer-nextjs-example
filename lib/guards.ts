import { NextResponse } from "next/server";

/**
 * Checks the route handlers run before they call SeatLayer, so a malformed or
 * repeated request is answered here and never spends an API call.
 */

/**
 * A hold id is opaque: letters, digits, `_` and `-`, 8 to 64 characters. That
 * covers every id SeatLayer issues, and refuses text, paths, control
 * characters and oversized values before they reach a URL.
 */
const HOLD_ID = /^[A-Za-z0-9_-]{8,64}$/;

/** Your own order reference: letters, digits and `. _ : -`, 1 to 128 characters. */
const ORDER_ID = /^[A-Za-z0-9._:-]{1,128}$/;

export const isHoldId = (value: unknown): value is string =>
  typeof value === "string" && HOLD_ID.test(value);

export const isOrderId = (value: unknown): value is string =>
  typeof value === "string" && ORDER_ID.test(value);

/**
 * The client's address, from the header the hosting proxy sets:
 * CF-Connecting-IP on Cloudflare, X-Real-IP or X-Forwarded-For elsewhere. A
 * caller can send these headers too, so behind no proxy they are not proof of
 * anything; rely on them only where your host overwrites them.
 */
export function clientAddress(request: Request): string {
  const headers = request.headers;
  return (
    headers.get("cf-connecting-ip") ??
    headers.get("x-real-ip") ??
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

interface Window {
  count: number;
  resetAt: number;
}

/**
 * A fixed window of `limit` requests per client per `windowMs`, kept in this
 * server instance's memory. It stops one client's burst without a database.
 * Each instance counts on its own, so where several instances serve the app
 * the effective ceiling is a multiple of `limit`; for one shared count, add
 * your platform's rate limiting in front.
 *
 * Returns 0 when the request may go ahead, otherwise the seconds to wait.
 */
export function createRateLimiter({
  limit,
  windowMs,
  maxClients = 10_000,
}: {
  limit: number;
  windowMs: number;
  maxClients?: number;
}) {
  const windows = new Map<string, Window>();

  return function wait(client: string, now = Date.now()): number {
    let window = windows.get(client);
    if (!window || window.resetAt <= now) {
      if (windows.size >= maxClients) {
        for (const [key, open] of windows) if (open.resetAt <= now) windows.delete(key);
        // Still full of live windows: start again rather than grow without bound.
        if (windows.size >= maxClients) windows.clear();
      }
      window = { count: 0, resetAt: now + windowMs };
      windows.set(client, window);
    }
    window.count += 1;
    return window.count <= limit ? 0 : Math.ceil((window.resetAt - now) / 1000);
  };
}

export const tooManyRequests = (retryAfterSeconds: number) =>
  NextResponse.json(
    { error: "rate_limited" },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
  );

/**
 * One answer shared by every visitor for a short time. Requests that arrive
 * while it is being read wait for that one read instead of starting their own.
 * `load` decides how long its answer stays.
 */
export function sharedFor<T>(load: () => Promise<{ value: T; keepMs: number }>) {
  let kept: { value: T; until: number } | null = null;
  let reading: Promise<T> | null = null;

  return function read(): Promise<T> {
    if (kept && kept.until > Date.now()) return Promise.resolve(kept.value);
    reading ??= load()
      .then(({ value, keepMs }) => {
        kept = { value, until: Date.now() + keepMs };
        return value;
      })
      .finally(() => {
        reading = null;
      });
    return reading;
  };
}
