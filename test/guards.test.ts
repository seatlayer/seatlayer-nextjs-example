import { describe, expect, it } from "vitest";
import { clientAddress, createRateLimiter, isHoldId, isOrderId } from "@/lib/guards";

describe("isHoldId", () => {
  it("accepts the ids SeatLayer issues", () => {
    expect(isHoldId("3f1c2b9e-8d4a-4c7b-9e2f-0a1b2c3d4e5f")).toBe(true);
    expect(isHoldId(`shh_${"a1".repeat(20)}`)).toBe(true);
  });

  it.each([
    ["SQL text", "1' OR '1'='1"],
    ["a path", "../../etc/passwd"],
    ["an encoded path", "..%2F..%2Fetc%2Fpasswd"],
    ["a null byte", "3f1c2b9e\u00008d4a"],
    ["an id over 64 characters", "a".repeat(65)],
    ["an id under 8 characters", "abc"],
    ["an empty string", ""],
    ["a number", 12345678],
    ["an object", { $ne: null }],
    ["an array", ["3f1c2b9e-8d4a"]],
    ["null", null],
  ])("refuses %s", (_name, value) => {
    expect(isHoldId(value)).toBe(false);
  });
});

describe("isOrderId", () => {
  it("accepts an order reference and refuses text, objects and long values", () => {
    expect(isOrderId("order_m4x9k2")).toBe(true);
    expect(isOrderId("shop:2026-12-22.0042")).toBe(true);
    expect(isOrderId("x'; DROP TABLE orders;--")).toBe(false);
    expect(isOrderId({})).toBe(false);
    expect(isOrderId("o".repeat(129))).toBe(false);
  });
});

describe("clientAddress", () => {
  const request = (headers: Record<string, string>) => new Request("http://localhost/", { headers });

  it("prefers the address Cloudflare sets", () => {
    expect(clientAddress(request({ "cf-connecting-ip": "198.51.100.4", "x-forwarded-for": "10.0.0.1" }))).toBe(
      "198.51.100.4",
    );
  });

  it("takes the first X-Forwarded-For entry, and a shared key without any header", () => {
    expect(clientAddress(request({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }))).toBe("203.0.113.9");
    expect(clientAddress(request({}))).toBe("unknown");
  });
});

describe("createRateLimiter", () => {
  it("lets `limit` calls through per window, then says how long to wait", () => {
    const wait = createRateLimiter({ limit: 3, windowMs: 60_000 });
    const start = 1_000_000;
    expect([wait("a", start), wait("a", start), wait("a", start)]).toEqual([0, 0, 0]);
    expect(wait("a", start + 15_000)).toBe(45);
    expect(wait("b", start + 15_000)).toBe(0);
    expect(wait("a", start + 60_000)).toBe(0);
  });

  it("stays bounded when many addresses call once", () => {
    const wait = createRateLimiter({ limit: 1, windowMs: 60_000, maxClients: 100 });
    for (let i = 0; i < 1_000; i++) expect(wait(`client-${i}`, 0)).toBe(0);
  });
});
