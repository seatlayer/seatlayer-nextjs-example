import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sdk = vi.hoisted(() => ({
  created: vi.fn(),
  retrieveHold: vi.fn(),
  book: vi.fn(),
}));

vi.mock("@seatlayer/server", () => {
  class SeatLayerError extends Error {
    constructor(readonly status: number) {
      super(`SeatLayer answered ${status}`);
    }
  }
  class SeatLayerNotFoundError extends SeatLayerError {}
  class SeatLayerConflictError extends SeatLayerError {}
  class SeatLayerValidationError extends SeatLayerError {}
  class SeatLayer {
    inventory = { retrieveHold: sdk.retrieveHold, book: sdk.book };
    constructor(secretKey: string) {
      sdk.created(secretKey);
    }
  }
  return { SeatLayer, SeatLayerError, SeatLayerNotFoundError, SeatLayerConflictError, SeatLayerValidationError };
});

const HOLD = "3f1c2b9e-8d4a-4c7b-9e2f-0a1b2c3d4e5f";
const activeHold = {
  status: "active",
  expiresAt: "2026-12-22T12:00:00.000Z",
  items: [{ label: "A-1", categoryKey: "stalls", tierId: null, unitPrice: 40, currency: "EUR" }],
};

type Post = (request: Request) => Promise<Response>;
let POST: Post;

function post(body: unknown, ip = "203.0.113.7", raw?: string) {
  return POST(
    new Request("http://localhost/api/hold", {
      method: "POST",
      headers: { "content-type": "application/json", "cf-connecting-ip": ip },
      body: raw ?? JSON.stringify(body),
    }),
  );
}

const apiCalls = () => sdk.created.mock.calls.length + sdk.retrieveHold.mock.calls.length + sdk.book.mock.calls.length;

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  process.env.NEXT_PUBLIC_SEATLAYER_EVENT_KEY = "ev_demo";
  process.env.SEATLAYER_SECRET_KEY = "sk_test_unit";
  // A fresh module each time, so every test starts with an empty rate limit window.
  ({ POST } = (await import("@/app/api/hold/route")) as unknown as { POST: Post });
});

afterEach(() => {
  vi.useRealTimers();
  delete process.env.SEATLAYER_SECRET_KEY;
});

describe("a malformed hold id is refused without an API call", () => {
  // The shapes sent to the live demo on 21 December, 22:43 to 22:50 UTC.
  it.each([
    ["SQL text", "1' OR '1'='1"],
    ["SQL with a comment", "' UNION SELECT * FROM holds--"],
    ["a path", "../../etc/passwd"],
    ["an encoded path", "..%2F..%2Fetc%2Fpasswd"],
    ["a null byte", "3f1c2b9e\u00008d4a-4c7b"],
    ["a long id", "a".repeat(500)],
    ["a number", 12345678],
    ["an object", { $ne: null }],
    ["an empty id", ""],
  ])("%s answers 400", async (_name, holdId) => {
    const response = await post({ holdId });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_hold_id" });
    expect(apiCalls()).toBe(0);
  });

  it("a missing id or a body that is not JSON answers 400", async () => {
    expect((await post({})).status).toBe(400);
    expect((await post(null, undefined, "holdId=1")).status).toBe(400);
    expect(apiCalls()).toBe(0);
  });

  it("a body over 2 KB answers 413", async () => {
    const response = await post({ holdId: "a".repeat(10_000) });
    expect(response.status).toBe(413);
    expect(apiCalls()).toBe(0);
  });

  it("a malformed order id answers 400 before the hold is read", async () => {
    const response = await post({ holdId: HOLD, orderId: "x'; DROP TABLE orders;--" });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_order_id" });
    expect((await post({ holdId: HOLD, orderId: { $gt: "" } })).status).toBe(400);
    expect(apiCalls()).toBe(0);
  });
});

describe("a well formed hold id still reaches SeatLayer", () => {
  it("reads the hold and answers its seats and prices", async () => {
    sdk.retrieveHold.mockResolvedValue(activeHold);
    const response = await post({ holdId: HOLD });
    expect(response.status).toBe(200);
    expect(sdk.retrieveHold).toHaveBeenCalledWith("ev_demo", HOLD);
    expect((await response.json()).items[0]).toMatchObject({ label: "A-1", unitPrice: 40 });
  });

  it("books it with the order id", async () => {
    sdk.retrieveHold.mockResolvedValue(activeHold);
    sdk.book.mockResolvedValue({ booked: ["A-1"], bookingRef: "order_m4x9k2" });
    const response = await post({ holdId: HOLD, orderId: "order_m4x9k2" });
    expect(response.status).toBe(200);
    expect(sdk.book).toHaveBeenCalledWith("ev_demo", { holdId: HOLD, labels: ["A-1"], bookingRef: "order_m4x9k2" });
  });

  it("answers 404 for a hold SeatLayer does not know", async () => {
    const { SeatLayerNotFoundError } = await import("@seatlayer/server");
    sdk.retrieveHold.mockRejectedValue(new (SeatLayerNotFoundError as unknown as new (s: number) => Error)(404));
    expect((await post({ holdId: HOLD })).status).toBe(404);
  });

  it("answers 400, not 502, when SeatLayer refuses the request as invalid", async () => {
    const { SeatLayerValidationError } = await import("@seatlayer/server");
    sdk.retrieveHold.mockRejectedValue(new (SeatLayerValidationError as unknown as new (s: number) => Error)(422));
    expect((await post({ holdId: HOLD })).status).toBe(400);
  });

  it("keeps 502 for SeatLayer being unreachable", async () => {
    sdk.retrieveHold.mockRejectedValue(new Error("fetch failed"));
    expect((await post({ holdId: HOLD })).status).toBe(502);
  });
});

describe("each address may call the route 30 times a minute", () => {
  it("answers 429 with Retry-After from the 31st call, for that address only", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-22T10:00:00Z"));
    sdk.retrieveHold.mockResolvedValue(activeHold);

    for (let call = 1; call <= 30; call++) expect((await post({ holdId: HOLD })).status).toBe(200);

    const refused = await post({ holdId: HOLD });
    expect(refused.status).toBe(429);
    expect(Number(refused.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(Number(refused.headers.get("retry-after"))).toBeLessThanOrEqual(60);
    expect(sdk.retrieveHold).toHaveBeenCalledTimes(30);

    // Another visitor is not affected.
    expect((await post({ holdId: HOLD }, "198.51.100.20")).status).toBe(200);

    // The same address may call again once the minute is over.
    vi.setSystemTime(new Date("2026-12-22T10:01:00Z"));
    expect((await post({ holdId: HOLD })).status).toBe(200);
  });

  it("a real buyer's read and booking stay far below it", async () => {
    sdk.retrieveHold.mockResolvedValue(activeHold);
    sdk.book.mockResolvedValue({ booked: ["A-1"], bookingRef: "order_m4x9k2" });
    for (let checkout = 0; checkout < 10; checkout++) {
      expect((await post({ holdId: HOLD })).status).toBe(200);
      expect((await post({ holdId: HOLD, orderId: `order_${checkout}` })).status).toBe(200);
    }
  });
});

describe("without a secret key", () => {
  it("still refuses a malformed id and answers a well formed one without SeatLayer", async () => {
    delete process.env.SEATLAYER_SECRET_KEY;
    expect((await post({ holdId: "../../etc/passwd" })).status).toBe(400);
    const response = await post({ holdId: HOLD });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ inspected: false });
    expect(apiCalls()).toBe(0);
  });
});
