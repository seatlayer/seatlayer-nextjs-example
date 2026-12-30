# Next.js seat booking example

A Next.js app with a seat map. Buyers pick and hold seats, your server takes the
payment and books them.

**[Try it live](https://seatlayer.io/demo/sdk/seat-picker)** ·
[Deploy with Vercel](https://vercel.com/new/clone?repository-url=https://github.com/seatlayer/seatlayer-nextjs-example) ·
[npm package](https://www.npmjs.com/package/@seatlayer/react) ·
[React version](https://github.com/seatlayer/seatlayer-react-example)

![Next.js seat booking page with a theatre seat map, ticket prices and a button that finds the best seats together](./docs/nextjs-seat-booking.jpg)

Built with the App Router, TypeScript and
[`@seatlayer/react`](https://www.npmjs.com/package/@seatlayer/react). The code is
open source (MIT).

## Add seat booking to your Next.js app

```sh
npm install @seatlayer/react
```

The seat map runs in the browser, so start its file with `"use client"`:

```tsx
"use client";
import { SeatPicker } from "@seatlayer/react";

<SeatPicker
  event="<YOUR_EVENT_KEY>"
  publicKey="pk_test_..."
  currency="EUR"
  style={{ width: "100%", height: 740 }}
  onCheckout={(_hold, _seats, handoff) => startCheckout({ holdId: handoff.holdId })}
/>;
```

Send only the `holdId` to your server. Your server reads the seats and prices
back from SeatLayer with your secret key, charges through your own payment
gateway, and books the hold with your own order id as the booking reference.
[`app/api/hold/route.ts`](./app/api/hold/route.ts) shows these steps. Repeating
a request with the same order id cannot sell twice.

## What is in this app

Each route is one example:

| Route | What it shows | Live demo |
| --- | --- | --- |
| `/seat-picker` | The complete `SeatPicker` buyer flow and what its `onCheckout` handoff gives your checkout | [Seat picker](https://seatlayer.io/demo/sdk/seat-picker) |
| `/best-available` | `bestAvailable()`: the best seats together for a party size, held in one call | [Best available](https://seatlayer.io/demo/sdk/best-available) |
| `/season-tickets` | `SeasonPicker`: one seat choice held for every performance in a season | [Season tickets](https://seatlayer.io/demo/sdk/season-tickets) |
| `/multiple-events` | Several events on one page with one `SeatingChart`, from your own event list | [Multiple events](https://seatlayer.io/demo/sdk/multiple-events) |
| `/checkout-handoff` | Your own cart, then your server reads the hold back and books it (`app/api/hold/route.ts`) | [Checkout handoff](https://seatlayer.io/demo/sdk/checkout-handoff) |

Two more routes are not in the menu: `/control-room` shows `SeatManager`, the
staff board, behind an event-scoped `mse_` token, and `/html` serves the seat
picker as a plain HTML page with the script tag install
(`app/html/index.html`). Add `?embed=1` to any route to show only the example,
for use inside an iframe.

## Run it locally

```sh
npm install
cp .env.example .env.local   # add your keys
npm run dev
```

Then open http://localhost:3000.

| Variable | Needed for |
| --- | --- |
| `NEXT_PUBLIC_SEATLAYER_EVENT_KEY` | Every SDK route |
| `NEXT_PUBLIC_SEATLAYER_PUBLIC_KEY` | Every SDK route |
| `NEXT_PUBLIC_SEATLAYER_EVENT_KEY_2`, `_3` | More events on `/multiple-events` (optional) |
| `NEXT_PUBLIC_SEATLAYER_SEASON_KEY` | `/season-tickets` |
| `NEXT_PUBLIC_SEATLAYER_CURRENCY` | Prices before a hold, for example `EUR` (defaults to `EUR`) |
| `SEATLAYER_SECRET_KEY` | The server steps on `/checkout-handoff` and real event names (optional, server only) |
| `SEATLAYER_BASE_PATH` | Serve the app under a sub-path such as `/demos` (optional, set at build and start) |

Every route shows a setup notice instead of a chart until its keys are present,
so the app runs the moment it is cloned. `npm run build` and `npm start` give
you a production build on any Node host.

## Where to find your keys

Sign in at [app.seatlayer.io](https://app.seatlayer.io). Test mode is free and
needs no card.

| Key | Where | Looks like | Used for |
| --- | --- | --- | --- |
| Publishable key | Dashboard → Developer | `pk_test_...` | Browser code (SDK) |
| Secret key | Dashboard → Developer | `sk_test_...` | Your server only. Never in browser code |
| Event key | The top of the event's page | `ev_...` or your own slug | Hosted tag and SDK |
| Season key | The season's Sell tab, in its booking link | `sea_...` | Season tickets |
| Workspace id | In your dashboard address (`/w/ws_.../`) and in the multiple events code on an event's publish page | `ws_...` | The hosted collection |

The event key is not the `pk_` key. If the seat map says the event was not
found, check that you pasted the event key into the event field.

## Questions

### `SeatPicker` or `SeatingChart`?

`SeatPicker` is the whole purchase step: map, prices, chosen seats, hold timer
and checkout button. `SeatingChart` is only the map, for a cart of your own. This
app loads both with `next/dynamic` and `ssr: false`. Give either one a height,
because the map fills its box. See `components/PickerWidget.tsx` and
`components/SeatMap.tsx`.

### How do I stop two buyers taking the same seat?

Hold the seats. SeatLayer gives each seat to one hold only, so two buyers cannot
both hold it, and `hold()` resolves to null when the seats were taken in between
so you can ask the buyer to choose again. The hold carries an absolute
`expiresAt` to count down from. See `components/SeatSelection.tsx` and
`components/HoldCountdown.tsx`.

### How do I sell season tickets?

Use `SeasonPicker` with a published season key. The buyer keeps the same seats
for every performance, and the hold covers all of them or none. The handoff
carries no price: your server prices the package. Returning holders renew from
an offer your server issued with `createRenewalIntent(offerId)`, which records
intent only. See `components/SeasonFlow.tsx`.

### How do I offer best available seats for a group?

Call `bestAvailable(quantity, categoryKey?)` on the chart handle. It finds the
best block of seats together and holds it in the same call, or resolves to null
when no block of that size is free, which is not the same as sold out. See
`components/BestAvailableFlow.tsx`.

### Can I use this with Vue or Angular?

Yes. The same seat map ships as `@seatlayer/vue`, `@seatlayer/angular` and the
framework-free `@seatlayer/js`, and the server boundary is the same. The
options differ by package; check each package's guide. The Vue and Angular guides are listed under Documentation.

## No app of your own? Use one tag

This repository also has the hosted version: SeatLayer runs the seat map, the
checkout and the tickets, and the money is paid into your own payment account.
The whole integration is one block of HTML. Replace `<YOUR_EVENT_KEY>` with the
key from your event's page in the dashboard.

```html
<div
  data-seatlayer-event="<YOUR_EVENT_KEY>"
  data-layout="picker"
  data-checkout="hosted"
  data-height="740px"
  data-fallback-url="https://app.seatlayer.io/e/<YOUR_EVENT_KEY>">
  <a href="https://app.seatlayer.io/e/<YOUR_EVENT_KEY>">Book tickets on SeatLayer</a>
</div>
<script src="https://app.seatlayer.io/sl-event-widget@0.js" defer></script>
```

It works on WordPress, Wix, Squarespace, Webflow and any HTML page. Copy-paste
versions are in [`examples/hosted/`](./examples/hosted), and React components
that render the same tags are in [`hosted/`](./hosted):

| What you want | HTML | React | Live demo |
| --- | --- | --- | --- |
| A seat map for one event | [`event.html`](./examples/hosted/event.html) | [`SeatLayerEvent`](./hosted/SeatLayerEvent.tsx) | [Paid event](https://seatlayer.io/demo/hosted/paid-event/), [Free event](https://seatlayer.io/demo/hosted/free-event/), [Standing + tables](https://seatlayer.io/demo/hosted/standing-and-tables/), [3D view](https://seatlayer.io/demo/hosted/3d-view/) |
| Every upcoming date, then seats | [`collection.html`](./examples/hosted/collection.html) | [`SeatLayerCollection`](./hosted/SeatLayerCollection.tsx) | [Multi-date](https://seatlayer.io/demo/hosted/multi-date/) |
| A season ticket | [`season-card.html`](./examples/hosted/season-card.html) | [`BookingCard`](./hosted/BookingCard.tsx) | [Season ticket](https://seatlayer.io/demo/hosted/season-ticket/) |
| A run of shows | [`performance-card.html`](./examples/hosted/performance-card.html) | [`BookingCard`](./hosted/BookingCard.tsx) | [Performance groups](https://seatlayer.io/demo/hosted/performance-groups/) |

```tsx
import { SeatLayerEvent } from "./hosted/SeatLayerEvent";

<SeatLayerEvent
  eventKey="<YOUR_EVENT_KEY>"
  fallbackUrl="https://app.seatlayer.io/e/<YOUR_EVENT_KEY>"
/>;
```

The React components load each script once per page and render again after a
client-side route change.

To bring buyers back to your page after a payment that redirects, such as
Stripe, add `data-return-url="page"` to the tag (or pass `returnToPage` to the
React components) and list your site under Embed domains in the dashboard.
Without that, buyers finish on the SeatLayer event page.

## Documentation

- [Install the Buyer SDK](https://docs.seatlayer.io/buyer-sdk/install/)
- [Add a seat map to a React app](https://docs.seatlayer.io/buyer-sdk/react-seating-chart/)
- [Vue seat map guide](https://docs.seatlayer.io/buyer-sdk/vue/)
- [Angular seat map guide](https://docs.seatlayer.io/buyer-sdk/angular/)
- [SeatPicker reference](https://docs.seatlayer.io/buyer-sdk/seat-picker/)
- [Season picker](https://docs.seatlayer.io/buyer-sdk/seasons/)
- [Holds and checkout handoff](https://docs.seatlayer.io/buyer-sdk/holds-and-checkout/)
- [Best available seats](https://docs.seatlayer.io/buyer-sdk/best-available/)
- [Stadium demo](https://app.seatlayer.io/demo/play/century-stadium-200k)
- [Performance method and run files](https://github.com/seatlayer/seatlayer-performance)
- [Node server SDK](https://docs.seatlayer.io/server-sdk/node/)
- [Pricing](https://seatlayer.io/pricing/)

## License

MIT. See [LICENSE](./LICENSE).
