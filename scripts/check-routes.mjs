/**
 * Loads every route in a real browser and fails on an HTTP error, an uncaught
 * exception or a console error. Each route is also loaded with ?embed=1, where
 * the header must be hidden. Every route needs a title of its own, and on a
 * phone the row of demos must show the one you are on.
 *
 *   BASE_URL=http://localhost:3000 node scripts/check-routes.mjs
 *
 * CI runs it against `npm start` when the demo keys are available.
 */
import { chromium } from "playwright";

const baseUrl = process.env.BASE_URL ?? "http://localhost:3000";

// Set BASE_PATH when the app was built with SEATLAYER_BASE_PATH.
const basePath = process.env.BASE_PATH ?? "";

const routes = [
  "/",
  "/seat-picker",
  "/best-available",
  "/season-tickets",
  "/multiple-events",
  "/checkout-handoff",
  "/control-room",
  "/html",
];

const browser = await chromium.launch();
const failures = [];
const titles = new Map();

for (const route of routes) {
  for (const path of [route, `${route}?embed=1`]) {
    const page = await browser.newPage();
    const problems = [];
    page.on("pageerror", (error) => problems.push(`uncaught: ${error.message}`));
    page.on("console", (message) => {
      if (message.type() === "error") problems.push(`console: ${message.text()}`);
    });

    const response = await page.goto(baseUrl + basePath + path, { waitUntil: "load" });
    if (!response || !response.ok()) {
      problems.push(`HTTP ${response ? response.status() : "no response"}`);
    }

    // Give the seat map time to fetch its chart and render.
    await page.waitForTimeout(4000);

    if (path.endsWith("?embed=1") && route !== "/html" && (await page.locator(".dh").isVisible())) {
      problems.push("header is visible in embed mode");
    }

    const title = await page.title();
    if (titles.has(title) && titles.get(title) !== route) {
      problems.push(`same title as ${titles.get(title)}: ${title}`);
    }
    titles.set(title, route);

    const current = page.locator('.sw-tile[aria-current="page"]');
    if (await current.isVisible()) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.reload({ waitUntil: "load" });
      await page.waitForTimeout(1000);
      const box = await current.boundingBox();
      if (!box || box.x < 0 || box.x + box.width > 390) {
        problems.push("the current demo is outside the row on a phone");
      }
    }

    console.log(`${problems.length ? "FAIL" : "ok  "} ${path}`);
    for (const problem of problems) console.log(`     ${problem}`);
    if (problems.length) failures.push(path);
    await page.close();
  }
}

await browser.close();

if (failures.length) {
  console.error(`\n${failures.length} route(s) failed.`);
  process.exit(1);
}
