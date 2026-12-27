import { NextResponse } from "next/server";
import { configuredEvents } from "@/lib/config";
import { clientAddress, createRateLimiter, sharedFor, tooManyRequests } from "@/lib/guards";

export const dynamic = "force-dynamic";

export interface EventOption {
  key: string;
  name: string;
}

/**
 * The event list for the multiple events page.
 *
 * The route shows only the events you configure, never your whole account.
 * Without a secret key it serves them with their placeholder names (lib/config.ts). When
 * SEATLAYER_SECRET_KEY is present it reads each event's real name with the
 * Node server SDK. A secret key only ever exists in a route handler like this
 * one: it is never sent to the browser, never logged, and never put in a
 * response.
 *
 * The names are the same for every visitor, so one read serves everyone for
 * NAMES_KEEP_MS, and each address may call the route EVENT_READS_PER_MINUTE
 * times a minute.
 *
 * Events API: https://docs.seatlayer.io/server-api/events/
 * Node server SDK: https://docs.seatlayer.io/server-sdk/node/
 */
const staticEvents: EventOption[] = configuredEvents;

/** A page load reads this route once. */
const EVENT_READS_PER_MINUTE = 60;
const NAMES_KEEP_MS = 60_000;
/** After a failed read the placeholder names are kept briefly, so a failing API is not asked again at once. */
const FALLBACK_KEEP_MS = 10_000;

const limit = createRateLimiter({ limit: EVENT_READS_PER_MINUTE, windowMs: 60_000 });

const readEvents = sharedFor(async () => {
  try {
    const { SeatLayer } = await import("@seatlayer/server");
    const seatlayer = new SeatLayer(process.env.SEATLAYER_SECRET_KEY!);

    // Each configured key once, named as it is in SeatLayer.
    const keys = [...new Set(staticEvents.map((event) => event.key))];
    const events: EventOption[] = await Promise.all(
      keys.map(async (key) => {
        const event = await seatlayer.events.retrieve(key);
        return { key, name: event.meta.name };
      }),
    );
    return { value: { events, source: "server-sdk" }, keepMs: NAMES_KEEP_MS };
  } catch {
    // The key is never included in the message a browser can read.
    return { value: { events: staticEvents, source: "static" }, keepMs: FALLBACK_KEEP_MS };
  }
});

export async function GET(request: Request) {
  const wait = limit(clientAddress(request));
  if (wait) return tooManyRequests(wait);

  if (!process.env.SEATLAYER_SECRET_KEY) {
    return NextResponse.json({ events: staticEvents, source: "static" });
  }

  return NextResponse.json(await readEvents());
}
