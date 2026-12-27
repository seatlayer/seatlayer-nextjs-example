import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sdk = vi.hoisted(() => ({ retrieve: vi.fn() }));

vi.mock("@seatlayer/server", () => ({
  SeatLayer: class {
    events = { retrieve: sdk.retrieve };
  },
}));

type Get = (request: Request) => Promise<Response>;
let GET: Get;

const read = (ip = "203.0.113.7") =>
  GET(new Request("http://localhost/api/events", { headers: { "cf-connecting-ip": ip } }));

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-22T10:00:00Z"));
  process.env.NEXT_PUBLIC_SEATLAYER_EVENT_KEY = "ev_one";
  process.env.NEXT_PUBLIC_SEATLAYER_EVENT_KEY_2 = "ev_two";
  process.env.NEXT_PUBLIC_SEATLAYER_EVENT_KEY_3 = "ev_three";
  process.env.SEATLAYER_SECRET_KEY = "sk_test_unit";
  sdk.retrieve.mockImplementation(async (key: string) => ({ meta: { name: `Name of ${key}` } }));
  // A fresh module each time: an empty cache and an empty rate limit window.
  ({ GET } = (await import("@/app/api/events/route")) as unknown as { GET: Get });
});

afterEach(() => {
  vi.useRealTimers();
  delete process.env.SEATLAYER_SECRET_KEY;
});

describe("one read of the event names serves every visitor", () => {
  it("80 quick reads cost one read of each of the 3 events", async () => {
    for (let visitor = 0; visitor < 80; visitor++) {
      const response = await read(`198.51.100.${visitor}`);
      expect(response.status).toBe(200);
      expect((await response.json()).source).toBe("server-sdk");
    }
    expect(sdk.retrieve).toHaveBeenCalledTimes(3);
  });

  it("reads that arrive together share the first one", async () => {
    const answers = await Promise.all(Array.from({ length: 20 }, (_, i) => read(`198.51.100.${i}`)));
    expect(answers.every((answer) => answer.status === 200)).toBe(true);
    expect(sdk.retrieve).toHaveBeenCalledTimes(3);
    expect((await answers[19].json()).events).toEqual([
      { key: "ev_one", name: "Name of ev_one" },
      { key: "ev_two", name: "Name of ev_two" },
      { key: "ev_three", name: "Name of ev_three" },
    ]);
  });

  it("reads the names again after a minute", async () => {
    await read();
    vi.setSystemTime(new Date("2026-12-22T10:00:59Z"));
    await read("198.51.100.1");
    expect(sdk.retrieve).toHaveBeenCalledTimes(3);
    vi.setSystemTime(new Date("2026-12-22T10:01:01Z"));
    await read("198.51.100.2");
    expect(sdk.retrieve).toHaveBeenCalledTimes(6);
  });

  it("after a failed read serves the placeholder names and waits 10 seconds before asking again", async () => {
    sdk.retrieve.mockRejectedValue(new Error("SeatLayer answered 503"));
    const first = await (await read()).json();
    expect(first.source).toBe("static");
    expect(first.events[0]).toEqual({ key: "ev_one", name: "Opening night" });
    const callsAfterFailure = sdk.retrieve.mock.calls.length;

    await read("198.51.100.1");
    expect(sdk.retrieve).toHaveBeenCalledTimes(callsAfterFailure);

    vi.setSystemTime(new Date("2026-12-22T10:00:11Z"));
    sdk.retrieve.mockImplementation(async (key: string) => ({ meta: { name: `Name of ${key}` } }));
    expect((await (await read("198.51.100.2")).json()).source).toBe("server-sdk");
  });
});

describe("each address may read 60 times a minute", () => {
  it("answers 429 from the 61st read, for that address only", async () => {
    for (let call = 1; call <= 60; call++) expect((await read()).status).toBe(200);
    const refused = await read();
    expect(refused.status).toBe(429);
    expect(Number(refused.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await read("198.51.100.20")).status).toBe(200);
  });
});

describe("without a secret key", () => {
  it("serves the placeholder names and never calls SeatLayer", async () => {
    delete process.env.SEATLAYER_SECRET_KEY;
    const answer = await (await read()).json();
    expect(answer.source).toBe("static");
    expect(sdk.retrieve).not.toHaveBeenCalled();
  });
});
