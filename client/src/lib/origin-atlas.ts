/**
 * Plate III's reading of the corpus: one entry per script, with its origin
 * record, its own first letter, and the dates that drive "Origins by year".
 * Nothing here draws; the map, the timeline and the rail all read from it, so
 * they can never disagree about what is shown at a given year.
 */
import {
  allScripts,
  childrenOf,
  scriptById,
  type Family,
  type LinkCertainty,
  type ScriptNode,
} from "@/data";
import { originByScriptId, type OriginPrecision, type OriginRecord } from "@/data/origins";

/* ── Years ─────────────────────────────────────────────────────────── */

export const YEAR_MIN = -3400;
/** The slider's last stop stands for "today"; every record starts before it. */
export const YEAR_MAX = 2025;
export const YEAR_STEP = 25;

export function formatYear(year: number): string {
  if (year >= YEAR_MAX) return "today";
  if (year < 0) return `${-year} BCE`;
  return `${Math.max(1, year)} CE`;
}

/** "by 1200 BCE" / "by today": the phrase the live region and legend share. */
export function byYear(year: number): string {
  return `by ${formatYear(year)}`;
}

/* ── Palette ───────────────────────────────────────────────────────── */

/**
 * Plate III's family pigments. The genealogy plate's palette fails a
 * deuteranopia simulation for several neighbouring pairs (Brahmic against the
 * grey of Origins, Mesopotamian against Mesoamerican, Latin against Slavic), so
 * this plate uses an Okabe–Ito-derived set, darkened enough to read as glyph
 * ink on vellum. Colour is never the only cue: the family is named in the
 * list, in the detail panel and in the family filter.
 */
export const atlasFamilyColors: Record<Family, string> = {
  origins: "#5b5048",
  mesopotamian: "#4e3418",
  egyptian: "#9a8200",
  semitic: "#a0306a",
  aramaic: "#c0609e",
  brahmic: "#008060",
  greek: "#0072b2",
  latin: "#4a8ec4",
  cyrillic: "#26357a",
  sinitic: "#b03c00",
  mesoamerican: "#5f7d14",
  aegean: "#1d4f4c",
  independent: "#2b2b2b",
  undeciphered: "#8d8273",
};

/** The same families as light-emitting hues for the midnight capture. */
export const atlasFamilyGlow: Record<Family, string> = {
  origins: "#c8c4d8",
  mesopotamian: "#d2a878",
  egyptian: "#f0d040",
  semitic: "#f07ab4",
  aramaic: "#f4b6e0",
  brahmic: "#2fd6a4",
  greek: "#3fa6f2",
  latin: "#a8d8ff",
  cyrillic: "#8c8cf4",
  sinitic: "#ff8f40",
  mesoamerican: "#b4d858",
  aegean: "#2fa08a",
  independent: "#f2eee6",
  undeciphered: "#8a90a8",
};

/* ── Glyphs ────────────────────────────────────────────────────────── */

const segmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;
const SKIP = new RegExp("^[\\s\\p{P}\\p{Z}\\p{Cf}]+$", "u");

/** The first displayable grapheme of a sample, skipping spaces and punctuation
    (IPA's opening bracket, Ogham's feather mark). */
export function firstGlyph(sample: string | undefined): string | null {
  if (!sample) return null;
  const parts = segmenter
    ? Array.from(segmenter.segment(sample), (part) => part.segment)
    : Array.from(sample);
  for (const part of parts) {
    if (!SKIP.test(part)) return part;
  }
  return null;
}

/* ── Hearths ───────────────────────────────────────────────────────── */

/** The four independent inventions named on the root record (Sumer, Egypt,
    China, Mesoamerica), each marked at its earliest record in the atlas. The
    same four anchor Plate I's cartouche. */
export const HEARTHS: Record<string, string> = {
  cuneiform: "Sumer",
  "egyptian-hieroglyphs": "Egypt",
  "oracle-bone": "China",
  zapotec: "Mesoamerica",
};

/* ── Entries ───────────────────────────────────────────────────────── */

export interface AtlasEntry {
  id: string;
  node: ScriptNode;
  origin: OriginRecord | undefined;
  precision: OriginPrecision;
  lon: number | null;
  lat: number | null;
  mapped: boolean;
  start: number;
  end: number | null;
  family: Family;
  glyph: string | null;
  font: string;
  hearth: string | null;
  searchText: string;
}

export const atlasEntries: AtlasEntry[] = allScripts
  .filter((script) => script.id !== "root")
  .map((node) => {
    const origin = originByScriptId.get(node.id);
    const mapped = origin != null && origin.latitude != null && origin.longitude != null;
    return {
      id: node.id,
      node,
      origin,
      precision: origin?.precision ?? "withheld",
      lon: mapped ? origin!.longitude : null,
      lat: mapped ? origin!.latitude : null,
      mapped,
      start: node.yearStart,
      end: node.yearEnd,
      family: node.family,
      glyph: firstGlyph(node.sample),
      font: node.fontHint ?? "'EB Garamond', serif",
      hearth: HEARTHS[node.id] ?? null,
      searchText: [
        node.name,
        node.endonym ?? "",
        node.region,
        origin?.label ?? "",
        node.iso ?? "",
        ...node.languages,
      ]
        .join(" ")
        .toLowerCase(),
    };
  })
  .sort((a, b) => a.start - b.start || a.node.name.localeCompare(b.node.name));

export const atlasById = new Map(atlasEntries.map((entry) => [entry.id, entry]));
export const mappedEntries = atlasEntries.filter((entry) => entry.mapped);
export const unpinnedEntries = atlasEntries.filter((entry) => !entry.mapped);

/** Where a script stands at the chosen year. */
export type YearState = "future" | "in-use" | "out-of-use";
export function stateAt(entry: AtlasEntry, year: number): YearState {
  if (entry.start > year) return "future";
  if (entry.end != null && entry.end < year) return "out-of-use";
  return "in-use";
}

export function yearStateText(entry: AtlasEntry, year: number): string | null {
  const state = stateAt(entry, year);
  if (state === "future") return `begins ${formatYear(entry.start)}`;
  if (state === "out-of-use") return `out of use ${byYear(year)}`;
  return null;
}

export const precisionWords: Record<OriginPrecision, { short: string; long: string }> = {
  site: { short: "Site", long: "a named archaeological or documentary site" },
  region: { short: "Region", long: "a regional centroid; no single site is secure" },
  broad: { short: "Broad zone", long: "an approximate cultural zone; the beginnings are debated or diffuse" },
  withheld: { short: "Unpinned", long: "withheld; no single honest point can be named" },
};

export const certaintyWords: Record<LinkCertainty, string> = {
  attested: "attested descent",
  probable: "probable descent",
  disputed: "disputed descent",
  stimulus: "stimulus only: the idea of writing, not the letter forms",
};

/** Summary counts for the live region and the timeline readout. */
export function countsAt(year: number) {
  let origins = 0;
  let inUse = 0;
  let unpinned = 0;
  for (const entry of atlasEntries) {
    const state = stateAt(entry, year);
    if (state === "future") continue;
    if (!entry.mapped) {
      unpinned++;
      continue;
    }
    origins++;
    if (state === "in-use") inUse++;
  }
  return { origins, inUse, unpinned };
}

/* ── Genealogy ─────────────────────────────────────────────────────── */

export interface AncestryStep {
  entry: AtlasEntry;
  /** Certainty of the edge from the previous (younger) step to this one. */
  certainty: LinkCertainty;
}

/** Parent, grandparent, … up to (not including) the conceptual root. */
export function ancestorChain(id: string): AncestryStep[] {
  const steps: AncestryStep[] = [];
  let current = scriptById.get(id);
  let guard = 0;
  while (current?.parent && current.parent !== "root" && guard++ < 40) {
    const parent = atlasById.get(current.parent);
    if (!parent) break;
    steps.push({ entry: parent, certainty: current.certainty ?? "attested" });
    current = parent.node;
  }
  return steps;
}

/** How the oldest ancestor relates to the root: invented, or disputed. */
export function rootRelation(id: string): string {
  const chain = ancestorChain(id);
  const oldest = chain.length ? chain[chain.length - 1].entry.node : scriptById.get(id);
  if (!oldest) return "";
  if (oldest.parent !== "root") return "";
  if (HEARTHS[oldest.id]) return "one of the four independent inventions of writing";
  if (oldest.certainty === "stimulus") return "created by someone who knew writing existed, without borrowing letter forms";
  return "no secure parent; an independent or isolated beginning";
}

export function childrenAt(id: string, year: number) {
  const kids = (childrenOf.get(id) ?? [])
    .map((child) => atlasById.get(child.id))
    .filter((entry): entry is AtlasEntry => !!entry)
    .sort((a, b) => a.start - b.start);
  return {
    shown: kids.filter((entry) => entry.start <= year),
    later: kids.filter((entry) => entry.start > year),
  };
}

/* ── Histogram ─────────────────────────────────────────────────────── */

export const CENTURY_BINS = (() => {
  const bins: { from: number; counts: Partial<Record<Family, number>>; total: number }[] = [];
  for (let from = YEAR_MIN; from < YEAR_MAX; from += 100) bins.push({ from, counts: {}, total: 0 });
  for (const entry of atlasEntries) {
    const index = Math.min(bins.length - 1, Math.max(0, Math.floor((entry.start - YEAR_MIN) / 100)));
    const bin = bins[index];
    bin.counts[entry.family] = (bin.counts[entry.family] ?? 0) + 1;
    bin.total++;
  }
  return bins;
})();

/** Families in a fixed order, used for the filter and the histogram stacks. */
export const FAMILY_ORDER: Family[] = [
  "mesopotamian",
  "egyptian",
  "aegean",
  "semitic",
  "aramaic",
  "greek",
  "latin",
  "cyrillic",
  "brahmic",
  "sinitic",
  "mesoamerican",
  "independent",
  "undeciphered",
];

/** Eras the reduced-motion player steps through instead of sweeping. */
export const PLAY_ERAS = [-3400, -3000, -2500, -2000, -1500, -1000, -500, 0, 500, 1000, 1500, 1800, 1900, 1950, YEAR_MAX];
