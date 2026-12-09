/**
 * Font coverage check: render every endonym and sample in the browser with the
 * record's own font stack and report each character that Chrome can only draw
 * with its last-resort font (a box). Characters drawn by an installed system
 * font rather than a webfont are listed separately, because other devices may
 * lack that font.
 *
 * Run against a served build (see the README's verification notes):
 *   ATLAS_URL=http://127.0.0.1:4173/writing node --import tsx scripts/test-font-coverage.mjs
 */
import { chromium } from "playwright-core";
import { allScripts } from "../client/src/data/index.ts";

const ATLAS_URL = (process.env.ATLAS_URL ?? "http://localhost:3000").replace(/\/$/, "");
const LAST_RESORT = /last ?resort/i;

const items = allScripts
  .filter((script) => script.id !== "root")
  .map((script) => ({
    id: script.id,
    font: script.fontHint ?? "'EB Garamond', serif",
    // Grapheme clusters, so combining marks are measured on their base letter.
    chars: [
      ...new Set(
        Array.from(
          new Intl.Segmenter("und", { granularity: "grapheme" }).segment(
            [script.endonym, script.sample].filter(Boolean).join(" "),
          ),
          (part) => part.segment,
        ),
      ),
    ].filter((cluster) => cluster.trim() && cluster.codePointAt(0) > 0x7f),
  }))
  .filter((item) => item.chars.length);

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium",
  args: ["--no-sandbox", "--disable-gpu", ...(process.env.CHROMIUM_ARGS ?? "").split(/\s+/).filter(Boolean)],
});

try {
  const page = await browser.newPage();
  await page.goto(`${ATLAS_URL}/specimens`, { waitUntil: "networkidle" });

  // One span per grapheme cluster, in the record's own font stack, so the
  // platform font Chrome picks can be read per cluster.
  await page.evaluate(async (items) => {
    await Promise.all(
      items.flatMap((item) => item.chars.map((ch) => document.fonts.load(`32px ${item.font}`, ch).catch(() => []))),
    );
    await document.fonts.ready;
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 64;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const ink = (text, font) => {
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.font = `32px ${font}`;
      context.fillText(text, 8, 44);
      return canvas.toDataURL();
    };
    const sameInk = (a, b, font) => ink(a, font) === ink(b, font);
    const host = document.createElement("div");
    host.id = "font-coverage-probe";
    for (const item of items) {
      for (const ch of item.chars) {
        const span = document.createElement("span");
        span.dataset.probe = `${item.id}|${Array.from(ch, (c) => c.codePointAt(0).toString(16).toUpperCase()).join("+")}`;
        // A codepoint that draws exactly like an unassigned one (U+0378) in the
        // same stack is a .notdef box: no font on this machine covers it.
        span.dataset.tofu = String(Array.from(ch).some((c) => sameInk(c, "\u0378", item.font)));
        span.style.fontFamily = item.font;
        span.style.fontSize = "32px";
        span.textContent = ch;
        host.appendChild(span);
      }
    }
    document.body.appendChild(host);
  }, items);

  const cdp = await page.context().newCDPSession(page);
  await cdp.send("DOM.enable");
  await cdp.send("CSS.enable");
  const { root } = await cdp.send("DOM.getDocument", { depth: -1 });
  const { nodeIds } = await cdp.send("DOM.querySelectorAll", { nodeId: root.nodeId, selector: "#font-coverage-probe > span" });

  const missing = [];
  const system = [];
  for (const nodeId of nodeIds) {
    const { attributes } = await cdp.send("DOM.getAttributes", { nodeId });
    const attr = (name) => attributes[attributes.indexOf(name) + 1];
    const probe = attr("data-probe");
    const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
    if (attr("data-tofu") === "true" || fonts.some((font) => LAST_RESORT.test(font.familyName))) {
      missing.push(probe);
    } else if (fonts.some((font) => !font.isCustomFont)) {
      const names = fonts.filter((font) => !font.isCustomFont).map((font) => font.postScriptName || font.familyName);
      system.push(`${probe} [${names.join(", ")}]`);
    }
  }

  const group = (rows) =>
    Object.entries(
      rows.reduce((acc, row) => {
        const [id, rest] = row.split("|");
        (acc[id] ??= []).push(`U+${rest}`);
        return acc;
      }, {}),
    ).map(([id, cps]) => `  ${id}: ${cps.join(" ")}`);

  const total = items.reduce((n, item) => n + item.chars.length, 0);
  console.log(`checked ${total} distinct characters across ${items.length} records`);
  if (system.length) console.log(`drawn by a system font, not a webfont (${system.length}):\n${group(system).join("\n")}`);
  if (missing.length) {
    console.log(`NO FONT (${missing.length}):\n${group(missing).join("\n")}`);
    process.exitCode = 1;
  } else {
    console.log("PASS: every endonym and sample character has a font.");
  }
} finally {
  await browser.close();
}
