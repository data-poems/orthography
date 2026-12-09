/**
 * Generate client/src/data/inventories.ts from the Unicode Character Database.
 *
 *   node --import tsx scripts/generate-inventories.mjs [--ucd DIR] [--ranges all|legacy|none] [--out FILE]
 *
 * Inputs are Scripts.txt, UnicodeData.txt and PropertyValueAliases.txt for
 * Unicode 17.0.0. They are downloaded from unicode.org into DIR (default
 * .cache/ucd-17.0.0, which git ignores) when missing, and their SHA-256 must
 * match the pinned values below; both go into the generated header.
 *
 * Each record with an ISO 15924 code that names a Unicode Script value, and a
 * specimen (endonym or sample), gets every codepoint Scripts.txt assigns to
 * that script, except format (Cf) and space (Zs) characters, grouped by
 * General_Category. Records are taken file by file in file-name order, then in
 * the order each file lists them.
 *
 * UnicodeData.txt lists large ideograph blocks only as "<..., First>" and
 * "<..., Last>" lines. --ranges decides what happens to the codepoints between:
 *   all     expand every range (the default and the committed output)
 *   none    keep only the codepoints UnicodeData.txt names one per line
 *   legacy  expand only the CJK and Hangul extents Unicode 15.0 had, which
 *           reproduces the earlier, hand-run generator's output byte for byte
 *           (its header included); see THIRD_PARTY.md
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const UNICODE_VERSION = "17.0.0";
const UCD_BASE = `https://www.unicode.org/Public/${UNICODE_VERSION}/ucd/`;
const PINNED = {
  "Scripts.txt": "9f5e50d3abaee7d6ce09480f325c706f485ae3240912527e651954d2d6b035bf",
  "UnicodeData.txt": "2e1efc1dcb59c575eedf5ccae60f95229f706ee6d031835247d843c11d96470c",
  "PropertyValueAliases.txt": "64e9a5f76f7a1e8b5a47d6a1f9a26522a251208f5276bdfa1559dac7cf2e827a",
};

/** CJK and Hangul extents as of Unicode 15.0, for --ranges legacy. */
const LEGACY_RANGES = [
  [0x3400, 0x4dbf],
  [0x4e00, 0x9fff],
  [0xac00, 0xd7a3],
  [0x20000, 0x2a6df],
  [0x2a700, 0x2b739],
  [0x2b740, 0x2b81d],
  [0x2b820, 0x2cea1],
  [0x2ceb0, 0x2ebe0],
  [0x30000, 0x3134a],
  [0x31350, 0x323af],
];

const EXCLUDED_CATEGORIES = new Set(["Cf", "Zs"]);
const GROUP_OF = (gc) =>
  gc === "Lm" ? "modifiers"
  : gc[0] === "L" ? "letters"
  : gc[0] === "M" ? "marks"
  : gc[0] === "N" ? "numerals"
  : gc[0] === "P" ? "punctuation"
  : gc[0] === "S" ? "signs"
  : "other";
const GROUP_ORDER = ["letters", "modifiers", "marks", "numerals", "punctuation", "signs", "other"];

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at === -1 ? fallback : args[at + 1];
};
const ucdDir = option("ucd", join(".cache", `ucd-${UNICODE_VERSION}`));
const ranges = option("ranges", "all");
const outFile = option("out", "client/src/data/inventories.ts");
if (!["all", "legacy", "none"].includes(ranges)) throw new Error(`Unknown --ranges ${ranges}`);

// --- UCD inputs ------------------------------------------------------------
mkdirSync(ucdDir, { recursive: true });
const ucd = {};
const sha = {};
for (const name of Object.keys(PINNED)) {
  const path = join(ucdDir, name);
  if (!existsSync(path)) {
    const response = await fetch(UCD_BASE + name);
    if (!response.ok) throw new Error(`${UCD_BASE + name}: HTTP ${response.status}`);
    writeFileSync(path, Buffer.from(await response.arrayBuffer()));
  }
  const bytes = readFileSync(path);
  sha[name] = createHash("sha256").update(bytes).digest("hex");
  if (sha[name] !== PINNED[name]) {
    throw new Error(`${path}: SHA-256 ${sha[name]} does not match the pinned Unicode ${UNICODE_VERSION} file`);
  }
  ucd[name] = bytes.toString("utf8");
}

const dataLines = (text) =>
  text
    .split("\n")
    .map((line) => line.split("#")[0].trim())
    .filter(Boolean)
    .map((line) => line.split(";").map((field) => field.trim()));

// General_Category for every assigned codepoint.
const category = new Map();
let rangeStart = null;
for (const line of ucd["UnicodeData.txt"].split("\n")) {
  if (!line) continue;
  const [hex, name, gc] = line.split(";");
  const cp = parseInt(hex, 16);
  category.set(cp, gc);
  if (name.endsWith(", First>")) rangeStart = cp;
  else if (name.endsWith(", Last>")) {
    if (ranges !== "none") {
      for (let c = rangeStart + 1; c < cp; c++) {
        if (ranges === "all" || LEGACY_RANGES.some(([a, b]) => c >= a && c <= b)) category.set(c, gc);
      }
    }
    rangeStart = null;
  }
}

// Script property value: ISO 15924 short name -> long name.
const scriptName = new Map(
  dataLines(ucd["PropertyValueAliases.txt"])
    .filter(([property]) => property === "sc")
    .map(([, short, long]) => [short, long]),
);

// Long script name -> codepoints, in Unicode order.
const codepoints = new Map();
for (const [range, script] of dataLines(ucd["Scripts.txt"])) {
  const [from, to = from] = range.split("..").map((hex) => parseInt(hex, 16));
  const list = codepoints.get(script) ?? [];
  for (let cp = from; cp <= to; cp++) list.push(cp);
  codepoints.set(script, list);
}

// --- Corpus ----------------------------------------------------------------
const dataDir = "client/src/data";
const records = [];
for (const file of readdirSync(dataDir).filter((f) => /^scripts-.*\.ts$/.test(f)).sort()) {
  const module = await import(pathToFileURL(join(dataDir, file)).href);
  for (const list of Object.values(module)) if (Array.isArray(list)) records.push(...list);
}

const inventories = {};
for (const record of records) {
  if (!record.iso || !(record.endonym || record.sample)) continue;
  const script = scriptName.get(record.iso);
  if (!script) continue;
  const assigned = (codepoints.get(script) ?? []).filter(
    (cp) => category.has(cp) && !EXCLUDED_CATEGORIES.has(category.get(cp)),
  );
  const groups = {};
  for (const group of GROUP_ORDER) {
    const members = assigned.filter((cp) => GROUP_OF(category.get(cp)) === group);
    if (members.length) groups[group] = members;
  }
  inventories[record.id] = {
    iso: record.iso,
    script,
    total: assigned.length,
    groups,
    truncated: false,
    shown: assigned.length,
  };
}

// --- Output ----------------------------------------------------------------
const provenance =
  ranges === "legacy"
    ? ` * Built from the Unicode Character Database
 * (Scripts.txt, UnicodeData.txt, PropertyValueAliases.txt). Only ASSIGNED
 * codepoints appear here, which is what keeps the grid free of tofu.`
    : ` * Built by scripts/generate-inventories.mjs from the Unicode ${UNICODE_VERSION}
 * Character Database (${UCD_BASE}):
${Object.entries(sha)
  .map(([name, hash]) => ` *   ${name.padEnd(24)} sha256 ${hash}`)
  .join("\n")}
 * Only ASSIGNED codepoints appear here, which is what keeps the grid free of
 * tofu; format (Cf) and space (Zs) characters are left out. Ideograph ranges
 * that UnicodeData.txt lists as First/Last pairs are ${ranges === "all" ? "expanded in full" : "NOT expanded"}
 * (--ranges ${ranges}).`;

const output = `/**
 * The letter inventory is the exemplar sheet a scribe would rule out before
 * writing: every character the script actually has, in Unicode order.
 *
 * GENERATED FILE — do not edit by hand.
${provenance}
 */

export interface Inventory {
  /** ISO 15924 code this inventory was resolved through. */
  iso: string;
  /** Unicode Script property name. */
  script: string;
  /** Total assigned characters Unicode attributes to this script. */
  total: number;
  /** How many are included below. */
  shown: number;
  /** Kept for schema compatibility; complete inventories are never truncated. */
  truncated: boolean;
  /** Assigned codepoints in Unicode order, grouped by role. */
  groups: Record<string, number[]>;
}

export const inventories: Record<string, Inventory> = ${JSON.stringify(inventories, null, 1)};
`;

writeFileSync(outFile, output);
const count = Object.keys(inventories).length;
console.log(`Wrote ${outFile}: ${count} inventories, Unicode ${UNICODE_VERSION}, ranges=${ranges}.`);
