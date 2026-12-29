/**
 * Acceptance test for the origins map's interaction contract:
 *  - with nothing open, the page is the map: no list, legend or prose on it;
 *  - a deep link opens its script, and the list reaches every record;
 *  - search, Enter on a result, "All origins" and Escape keep focus sensible;
 *  - "Origins by year" is a native slider whose value is announced in words;
 *  - ancestry is drawn on the map only on request;
 *  - a cluster zooms to its region in one action, and World view resets it;
 *  - the key and corridor list live in "How to read this map", and corridor
 *    filtering closes an annotation that is no longer eligible.
 */
import { chromium } from "playwright-core";

// ATLAS_URL is the origin plus base path the app is served from, without a
// trailing slash (dev: http://localhost:3000; preview: http://127.0.0.1:4173/writing).
const ATLAS_URL = (process.env.ATLAS_URL ?? "http://localhost:3000").replace(/\/$/, "");
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium",
  // CHROMIUM_ARGS adds space-separated flags, e.g. macOS keychain switches.
  args: ["--no-sandbox", "--disable-gpu", ...(process.env.CHROMIUM_ARGS ?? "").split(/\s+/).filter(Boolean)],
});

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const messages = [];
  page.on("pageerror", (error) => messages.push(error.message));

  // Deep link.
  await page.goto(`${ATLAS_URL}/origins?script=cuneiform`, { waitUntil: "networkidle" });
  await page.locator('[data-glyphs-ready="true"]').waitFor({ timeout: 20_000 });
  await page.getByRole("heading", { level: 2, name: "Cuneiform" }).waitFor();

  // "All origins" goes back to the list and focuses the script's row.
  await page.getByRole("button", { name: "All origins" }).click();
  await page.waitForTimeout(100);
  const rowFocus = await page.evaluate(() => document.activeElement?.getAttribute("data-row"));
  assert(rowFocus === "cuneiform", `All origins should return focus to the list row, got ${rowFocus}`);

  // Every script is reachable from the list: 160 pinned + 4 unpinned.
  const rows = await page.locator("[data-row]").count();
  assert(rows === 164, `Expected 164 list rows, found ${rows}`);
  await page.getByRole("heading", { name: /Unpinned · 4/ }).waitFor();

  // Escape closes the panel, hands focus to the rail, and leaves only the map.
  await page.keyboard.press("Escape");
  await page.waitForTimeout(100);
  const railFocus = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
  assert(railFocus === "Search scripts", `Escape should return focus to Search scripts, got ${railFocus}`);
  assert((await page.locator("[data-row]").count()) === 0, "The list stayed on the page after closing.");
  const visibleText = await page.evaluate(() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let text = "";
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      // The shared header is the same on every page and is not part of the map.
      if (!el || el.closest("header, .sr-only, [aria-hidden='true'] svg, script, style")) continue;
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height || getComputedStyle(el).visibility === "hidden") continue;
      text += node.textContent.trim() + " ";
    }
    return text.replace(/\s+/g, " ").trim();
  });
  assert(visibleText.length < 160, `Under the header only the year axis and marks should show on the map; found: ${visibleText}`);

  // "/" opens search with the field focused.
  await page.keyboard.press("/");
  await page.waitForTimeout(100);
  assert((await page.evaluate(() => document.activeElement?.id)) === "origin-search", "/ should focus the search field");

  // Search, then Enter on the first result opens it and focuses the panel.
  await page.getByLabel("Find a script, place or language").fill("devanagari");
  await page.getByText("1 of 164 scripts match").waitFor();
  await page.locator('[data-row="devanagari"]').focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(150);
  const heading = await page.evaluate(() => document.activeElement?.id);
  assert(heading === "origin-detail-title", `Enter should move focus to the detail heading, got ${heading}`);
  assert(new URL(page.url()).searchParams.get("script") === "devanagari", "Selecting should write ?script= to the URL");

  // Ancestry appears on the map only on request.
  assert((await page.getByText("Script ancestry · travel paths unknown").count()) === 0, "Ancestry overlay shown by default");
  await page.getByRole("button", { name: "Show ancestry on map" }).click();
  await page.getByText("Script ancestry · travel paths unknown").waitFor();
  assert((await page.getByRole("button", { name: "Hide ancestry on map" }).getAttribute("aria-pressed")) === "true", "Ancestry toggle state");

  // The year slider: native range input with spoken values.
  const slider = page.getByRole("slider", { name: "Origins by year" });
  assert((await slider.getAttribute("aria-valuetext")) === "today", "Default year should read as today");
  await slider.fill("-500");
  assert((await slider.getAttribute("aria-valuetext")) === "500 BCE", "Slider value should read 500 BCE");
  await page.waitForFunction(() => /origins by 500 BCE, \d+ still in use, \d+ unpinned/.test(document.querySelector("[aria-live]")?.textContent ?? ""), null, { timeout: 4000 });
  await slider.fill("2025");
  await page.getByRole("button", { name: "Hide ancestry on map" }).click();
  await page.getByRole("button", { name: "All origins" }).click();
  await page.getByLabel("Find a script, place or language").fill("");

  // World view, then a cluster zooms into its region in one action.
  await page.getByRole("button", { name: "World view" }).click();
  await page.waitForFunction(() => document.querySelector(".origin-map")?.getAttribute("data-zoom") === "1.00", null, { timeout: 4000 });
  const cluster = page.locator('[data-mark-key^="cl:"]').first();
  await cluster.waitFor({ state: "attached" });
  await cluster.focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => Number(document.querySelector(".origin-map")?.getAttribute("data-zoom")) > 1.5, null, { timeout: 4000 });
  await page.getByRole("button", { name: "World view" }).click();
  await page.waitForFunction(() => document.querySelector(".origin-map")?.getAttribute("data-zoom") === "1.00", null, { timeout: 4000 });

  // Corridors: the list lives in the help dialog; opening one closes it.
  await page.getByRole("button", { name: "How to read this map" }).click();
  await page.getByRole("dialog", { name: "How to read this map" }).waitFor();
  await page.getByRole("button", { name: "Aramaic–Brahmi proposal" }).click();
  await page.getByRole("heading", { name: "Aramaic–Brahmi proposal" }).waitFor();
  assert((await page.getByRole("dialog").count()) === 0, "The help dialog stayed open over the corridor note.");
  await page.keyboard.press("?");
  await page.getByRole("dialog", { name: "How to read this map" }).waitFor();
  await page.getByRole("button", { name: "Proposed" }).click();
  await page.waitForTimeout(80);
  assert((await page.getByRole("button", { name: "Aramaic–Brahmi proposal" }).count()) === 0, "The filtered corridor stayed in the list.");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(80);
  assert((await page.getByRole("heading", { name: "Aramaic–Brahmi proposal" }).count()) === 0, "The filtered corridor note remained open.");
  await page.keyboard.press("?");
  await page.getByRole("button", { name: "Mediterranean alphabet corridor" }).click();
  await page.getByRole("heading", { name: "Mediterranean alphabet corridor" }).waitFor();

  assert(!messages.length, messages.join("\n"));
  console.log("PASS: map-only page, deep link, list reach, search and focus, ancestry on request, year slider, cluster zoom and reset, corridor list and filtering.");
} finally {
  await browser.close();
}
