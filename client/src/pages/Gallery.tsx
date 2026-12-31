/**
 * Plate II is a type foundry's specimen sheet, not a card grid. The glyph is the
 * only thing that carries size; every caption drops to mono at 9–10px so the
 * writing itself does the talking. Rules divide, boxes do not: cells are
 * separated by hairlines on a shared vellum ground, the way a broadside is set.
 * Vermilion only for the running rubric, the active arrangement, and hover.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, Download, Loader2, Printer } from "lucide-react";
import DetailLeaf from "@/components/DetailLeaf";
import PlateNav from "@/components/PlateNav";
import ThemeSwitch from "@/components/ThemeSwitch";
import { specimenOf } from "@/lib/specimen";
import { downloadPosterPdf } from "@/lib/poster-download";
import { useViewport } from "@/hooks/useViewport";
import {
  allScripts,
  familyColors,
  familyLabels,
  scriptById,
  typologyLabels,
  type Family,
  type ScriptNode,
  type Typology,
} from "@/data";

type Arrangement = "family" | "date" | "typology";

const ARRANGEMENTS: { id: Arrangement; label: string; gloss: string }[] = [
  {
    id: "family",
    label: "By descent",
    gloss: "Grouped by the branch each script belongs to.",
  },
  {
    id: "date",
    label: "By date",
    gloss: "Oldest first, from Uruk to the twenty-first century.",
  },
  {
    id: "typology",
    label: "By structure",
    gloss: "Grouped by what a single sign stands for.",
  },
];

/** Chronological ordering, oldest first, ties broken by name. */
const byDate = (a: ScriptNode, b: ScriptNode) =>
  a.yearStart - b.yearStart || a.name.localeCompare(b.name);

/** Century bands for the date arrangement — coarse enough to be readable. */
function era(year: number): string {
  if (year < -3000) return "Before 3000 BC";
  if (year < -1000) return "3000 – 1000 BC";
  if (year < 0) return "1000 BC – AD 1";
  if (year < 500) return "First five centuries AD";
  if (year < 1000) return "AD 500 – 1000";
  if (year < 1500) return "AD 1000 – 1500";
  if (year < 1800) return "AD 1500 – 1800";
  if (year < 1900) return "The nineteenth century";
  if (year < 2000) return "The twentieth century";
  return "Living memory";
}

interface Group {
  key: string;
  label: string;
  color: string | null;
  gloss: string | null;
  items: ScriptNode[];
}

export default function Gallery() {
  const viewport = useViewport();
  const isPhone = viewport === "phone";
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [arrangement, setArrangement] = useState<Arrangement>("family");
  const [downloading, setDownloading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const id = new URLSearchParams(window.location.search).get("script");
    return id && id !== "root" && scriptById.has(id) ? id : null;
  });
  const selected = selectedId ? scriptById.get(selectedId) : undefined;

  const writeScriptToUrl = useCallback((id: string | null) => {
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("script", id);
    else url.searchParams.delete("script");
    window.history.pushState({}, "", url);
  }, []);
  const openScript = useCallback((id: string) => {
    setSelectedId(id);
    writeScriptToUrl(id);
  }, [writeScriptToUrl]);
  const closeScript = useCallback(() => {
    setSelectedId(null);
    writeScriptToUrl(null);
  }, [writeScriptToUrl]);
  useEffect(() => {
    const onPopState = () => {
      const id = new URLSearchParams(window.location.search).get("script");
      setSelectedId(id && id !== "root" && scriptById.has(id) ? id : null);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  /** Everything that can honestly be shown, and the register that cannot. */
  const { shown, absent } = useMemo(() => {
    const shown: ScriptNode[] = [];
    const absent: ScriptNode[] = [];
    for (const s of allScripts) {
      if (s.id === "root") continue;
      (specimenOf(s).kind === "none" ? absent : shown).push(s);
    }
    return { shown, absent: absent.sort(byDate) };
  }, []);

  const groups = useMemo<Group[]>(() => {
    if (arrangement === "date") {
      const sorted = [...shown].sort(byDate);
      const out: Group[] = [];
      for (const s of sorted) {
        const key = era(s.yearStart);
        const last = out[out.length - 1];
        if (last?.key === key) last.items.push(s);
        else out.push({ key, label: key, color: null, gloss: null, items: [s] });
      }
      return out;
    }
    if (arrangement === "typology") {
      const map = new Map<Typology, ScriptNode[]>();
      for (const s of shown) {
        const arr = map.get(s.typology) ?? [];
        arr.push(s);
        map.set(s.typology, arr);
      }
      return Array.from(map.entries())
        .sort((a, b) => b[1].length - a[1].length)
        .map(([k, items]) => ({
          key: k,
          label: typologyLabels[k],
          color: null,
          gloss: null,
          items: items.sort(byDate),
        }));
    }
    const map = new Map<Family, ScriptNode[]>();
    for (const s of shown) {
      const arr = map.get(s.family) ?? [];
      arr.push(s);
      map.set(s.family, arr);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1].length - a[1].length)
      .map(([k, items]) => ({
        key: k,
        label: familyLabels[k],
        color: `var(--family-${k}, ${familyColors[k]})`,
        gloss: null,
        items: items.sort(byDate),
      }));
  }, [arrangement, shown]);

  const downloadPoster = useCallback(async () => {
    if (!sheetRef.current || downloading) return;
    setDownloading(true);
    try {
      await downloadPosterPdf(sheetRef.current);
    } finally {
      setDownloading(false);
    }
  }, [downloading]);

  return (
    <div className="grain min-h-screen bg-background">
      {/* ── Running head ─────────────────────────────────────────────────── */}
      <header className="dia-head sticky top-0 z-30 border-b border-border bg-[var(--vellum-deep)]/95 px-4 py-[5px] max-sm:px-2.5 backdrop-blur-sm print:hidden">
        <div className="flex items-center gap-4">
          <PlateNav />
        </div>
      </header>

      <main>
      <h1 className="sr-only">Specimen sheet: every script writing its own name</h1>
      <div className="mx-auto flex max-w-[92rem] justify-end px-3 pt-4 sm:px-6 print:hidden">
        <select
          aria-label="Sort"
          value={arrangement}
          onChange={(e) => setArrangement(e.target.value as Arrangement)}
          className="caption cursor-pointer border-0 bg-transparent py-1 text-[var(--ink-faint)] hover:text-[var(--ink)]">
          {ARRANGEMENTS.map((a) => (
            <option key={a.id} value={a.id}>
              {a.label}
            </option>
          ))}
        </select>
      </div>

      {/* ── The sheet ────────────────────────────────────────────────────── */}
      <div
        id="specimen-sheet-export"
        ref={sheetRef}
        className="mx-auto grid max-w-[92rem] px-3 pb-16 sm:px-6"
        style={{
          gridTemplateColumns:
            "repeat(auto-fill, minmax(" + (isPhone ? "8.5rem" : "11.5rem") + ", 1fr))",
        }}>
        {groups.map((g, gi) => (
          <section key={g.key} className="contents">
            {/* Running head for the group: rule, mark, count. */}
            <div className="col-span-full mb-3 mt-5 flex items-baseline gap-2.5">
              {g.color ? (
                <span
                  className="h-2 w-2 shrink-0 translate-y-[-1px] rounded-full"
                  style={{ background: g.color }}
                />
              ) : (
                <span className="text-[var(--rubric)]">¶</span>
              )}
              <h2
                className="shrink-0 text-[0.78rem] uppercase leading-none"
                style={{
                  fontFamily: "var(--font-mono)",
                  letterSpacing: "0.18em",
                }}>
                {g.label}
              </h2>
              <span className="caption sr-only">{g.items.length}</span>
            </div>

            {/* Specimen cells: hairline frames. The list classes are read by the poster export. */}
            <ul
              className="spec-grid contents border-l border-t border-border">
              {g.items.map((s, i) => {
                const spec = specimenOf(s);
                const on = selectedId === s.id;
                return (
                  <li key={s.id} className="spec-cell border-b border-r border-border">
                    <button
                      onClick={() => openScript(s.id)}
                      title={s.name}
                      className="group relative flex h-full min-h-[8.5rem] w-full flex-col items-start gap-2 px-3 py-3 text-left sm:min-h-[9.5rem]"
                      style={{
                        background: on ? "var(--vellum-wash)" : "transparent",
                        animation:
                          gi < 2
                            ? `fade-in 420ms var(--ease-out) ${Math.min(i * 24, 420)}ms both`
                            : undefined,
                        transition: "background 160ms var(--ease-out)",
                      }}>
                      {/* Family pigment: a hairline at the head of the cell. */}
                      <span
                        aria-hidden
                        className="absolute left-0 top-0 h-[2px] w-0 group-hover:w-full"
                        style={{
                          background: `var(--family-${s.family}, ${familyColors[s.family]})`,
                          width: on ? "100%" : undefined,
                          transition: "width 260ms var(--ease-out)",
                        }}
                      />
                      {/* The glyph. The only element allowed real size. */}
                      <span
                        className="flex w-full min-w-0 flex-1 items-center text-[1.8rem] leading-[1.3] [overflow-wrap:anywhere] sm:text-[2.1rem]"
                        style={{
                          fontFamily: spec.font,
                          color: on ? "var(--rubric)" : "var(--ink)",
                          transition: "color 160ms var(--ease-out)",
                        }}>
                        {spec.text}
                      </span>
                      {/* Apparatus below the glyph, deliberately quiet. */}
                      <span className="mt-auto w-full">
                        <span
                          className="block truncate text-[0.92rem] leading-tight"
                          style={{
                            fontFamily: "var(--font-display)",
                            color: on ? "var(--rubric)" : "var(--ink)",
                          }}>
                          {s.name}
                        </span>
                        <span className="caption-tight mt-1 flex items-baseline gap-1.5 text-[9.5px]">
                          <span>{s.period.split("–")[0].trim()}</span>
                          {s.iso && (
                            <>
                              <span className="text-[var(--ink-faint)]">·</span>
                              <span className="text-[var(--ink-faint)]">
                                {s.iso}
                              </span>
                            </>
                          )}
                        </span>
                        {spec.kind === "sample" && (
                          <span className="caption sr-only">
                            attested text
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}

        {/* ── Closing register: what cannot be shown, and why ─────────────── */}
        <section className="col-span-full mt-12">
          <div className="mb-3 flex items-baseline gap-2.5">
            <span className="text-[var(--rubric)]">¶</span>
            <h2
              className="shrink-0 text-[0.78rem] uppercase leading-none"
              style={{
                fontFamily: "var(--font-mono)",
                letterSpacing: "0.18em",
              }}>
              No specimen possible
            </h2>
          </div>
          <ul className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {absent.map((s) => (
              <li key={s.id}>
                <button
                  onClick={() => openScript(s.id)}
                  className="group flex w-full items-baseline gap-2.5 border-b border-dashed border-border pb-2 text-left">
                  <span
                    className="shrink-0 text-[1.02rem] italic leading-tight group-hover:text-[var(--rubric)]"
                    style={{
                      fontFamily: "var(--font-display)",
                      transition: "color 160ms var(--ease-out)",
                    }}>
                    {s.name}
                  </span>
                  <span className="field-rule mb-[5px] min-w-4 flex-1" />
                  <span className="caption-tight shrink-0 text-[9px] text-[var(--ink-faint)]">
                    {s.typology === "undeciphered" ? "undeciphered" : "unencoded"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* Colophon */}
        <footer className="col-span-full mt-10 pt-5">
          <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
            <button
              onClick={() => window.print()}
              className="caption inline-flex items-center gap-1.5 text-[9px] hover:text-[var(--rubric)] print:hidden">
              <Printer size={11} /> Print this sheet
            </button>
            <button
              onClick={downloadPoster}
              disabled={downloading}
              className="caption inline-flex items-center gap-1.5 text-[9px] hover:text-[var(--rubric)] disabled:cursor-wait disabled:text-[var(--ink-faint)] print:hidden">
              {downloading ? <Loader2 size={11} className="animate-spin" /> : <Download size={11} />}
              {downloading ? "Building PDF…" : "Download poster PDF"}
            </button>
          </div>
        </footer>
      </div>
      </main>

      {/* ── Detail: a leaf from the right, a sheet from the foot ─────────── */}
      {selected && (
        <>
          <button
            aria-label="Close detail"
            onClick={closeScript}
            className="fixed inset-0 z-40 bg-[oklch(0.28_0.022_55)]/20 print:hidden"
            style={{ animation: "fade-in 160ms var(--ease-out)" }}
          />
          <div
            className={
              isPhone
                ? "fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col rounded-t-[3px] border-t border-border print:hidden"
                : "fixed bottom-0 right-0 top-0 z-50 flex w-[min(28rem,42vw)] flex-col border-l border-border print:hidden"
            }
            style={{
              animation: isPhone
                ? "sheet-up 260ms var(--ease-out)"
                : "leaf-in-right 240ms var(--ease-out)",
            }}>
            <DetailLeaf
              node={selected}
              onClose={closeScript}
              onNavigate={openScript}
              handle={isPhone}
            />
          </div>
        </>
      )}
    </div>
  );
}
