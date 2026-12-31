/**
 * The plate owns the page. Chrome is reduced to a hairline apparatus rail and a
 * floating wordmark; the margin apparatus and the detail leaf are summoned, not
 * permanently mounted. On a phone the plate stays full-bleed and everything
 * else arrives as a sheet from the foot of the page.
 * Vermilion is reserved for structure and active state.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import {
  Crosshair,
  HelpCircle,
  Maximize2,
  Minimize2,
  CornerLeftUp,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import PlateNav, { PageSwitch } from "@/components/PlateNav";
import Dendrogram from "@/components/Dendrogram";
import DetailLeaf from "@/components/DetailLeaf";
import MarginColumn, { type Filters } from "@/components/MarginColumn";
import HelpDialog from "@/components/HelpDialog";
import PlateCartouche from "@/components/PlateCartouche";
import { allScripts, scriptById, typologyLabels } from "@/data";
import { useViewport } from "@/hooks/useViewport";
import { ROOT_ID, homeOf, upOf, validFocus } from "@/lib/branch";

const CORPUS_COUNT = allScripts.filter((s) => s.id !== "root").length;

export default function Home() {
  const viewport = useViewport();
  const isPhone = viewport === "phone";
  const isDesktop = viewport === "desktop";

  /** A selected script is addressable: `/?script=devanagari`, for example. */
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const id = new URLSearchParams(window.location.search).get("script");
    return id && id !== "root" && scriptById.has(id) ? id : null;
  });
  const [filters, setFilters] = useState<Filters>({
    query: "",
    families: new Set(),
    typologies: new Set(),
    statuses: new Set(),
  });
  const [cutoffYear, setCutoffYear] = useState<number | null>(null);
  const [showInfluences, setShowInfluences] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [apparatusOpen, setApparatusOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [animate, setAnimate] = useState(true);
  /**
   * Phone view mode. The radial plate is the argument, but 164 nodes cannot be
   * found by pinching on a 390px screen, so the corpus is equally available as a
   * ruled index. The index is the default entry on a phone: it answers "what is
   * here" immediately, and the plate answers "how is it related" once a script
   * has been chosen.
   */
  const [searchOpen, setSearchOpen] = useState(false);
  const shellRef = useRef<HTMLDivElement | null>(null);
  /**
   * The branch that fills the wheel, also addressable: `/?open=brahmi`. A
   * chosen script with descendants opens its own branch.
   */
  const [focusId, setFocusId] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    const open = params.get("open");
    const id = params.get("script");
    if (open) return validFocus(open);
    return id && id !== "root" && scriptById.has(id) ? homeOf(id, ROOT_ID) : ROOT_ID;
  });
  const focusRef = useRef(focusId);
  focusRef.current = focusId;

  useEffect(() => {
    const t = setTimeout(() => setAnimate(false), 2200);
    return () => clearTimeout(t);
  }, []);

  /** null means no filter is set; an empty set means nothing matched. */
  const matchIds = useMemo((): Set<string> | null => {
    const { query, families, typologies, statuses } = filters;
    const q = query.trim().toLowerCase();
    if (
      q === "" &&
      families.size === 0 &&
      typologies.size === 0 &&
      statuses.size === 0
    )
      return null;
    const out = new Set<string>();
    for (const s of allScripts) {
      if (s.id === "root") continue;
      if (families.size > 0 && !families.has(s.family)) continue;
      if (typologies.size > 0 && !typologies.has(s.typology)) continue;
      if (statuses.size > 0 && !statuses.has(s.status)) continue;
      if (q) {
        const hay = [
          s.name,
          s.endonym ?? "",
          s.region,
          s.period,
          s.tagline,
          s.iso ?? "",
          typologyLabels[s.typology],
          s.languages.join(" "),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) continue;
      }
      out.add(s.id);
    }
    return out;
  }, [filters]);

  const matchCount = matchIds ? matchIds.size : null;
  /** Matches as a list, so a keyboard reader can open one from the search. */
  const matchList = useMemo(
    () =>
      matchIds && filters.query.trim()
        ? allScripts.filter((s) => matchIds.has(s.id))
        : [],
    [matchIds, filters.query],
  );
  const selected = selectedId ? scriptById.get(selectedId) : undefined;
  const upId = upOf(focusId);
  const anyFilter =
    filters.query.length > 0 ||
    filters.families.size > 0 ||
    filters.typologies.size > 0 ||
    filters.statuses.size > 0 ||
    cutoffYear !== null;

  const writeUrl = useCallback((id: string | null, open: string) => {
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("script", id);
    else url.searchParams.delete("script");
    if (open !== ROOT_ID && open !== id) url.searchParams.set("open", open);
    else url.searchParams.delete("open");
    url.searchParams.delete("theme");
    if (url.href !== window.location.href) window.history.pushState({}, "", url);
  }, []);

  /** Where focus was when a leaf opened, so closing it can return there. */
  const openerRef = useRef<HTMLElement | null>(null);

  const openScript = useCallback((id: string) => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && !active.closest("aside")) {
      openerRef.current = active;
    }
    const open = homeOf(id, focusRef.current);
    setSelectedId(id);
    setFocusId(open);
    writeUrl(id, open);
  }, [writeUrl]);

  /** Open a branch as the whole wheel, or step back up; nothing is chosen. */
  const openBranch = useCallback((id: string) => {
    const open = validFocus(id);
    setSelectedId(null);
    setFocusId(open);
    writeUrl(null, open);
  }, [writeUrl]);

  const closeScript = useCallback(() => {
    setSelectedId(null);
    writeUrl(null, focusRef.current);
    const opener = openerRef.current;
    openerRef.current = null;
    requestAnimationFrame(() => {
      if (opener?.isConnected) opener.focus();
      else document.querySelector<HTMLElement>("[data-focus-fallback]")?.focus();
    });
  }, [writeUrl]);

  /** Browser Back/Forward follows the reader's inspection trail. */
  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const id = params.get("script");
      const chosen = id && id !== "root" && scriptById.has(id) ? id : null;
      const open = params.get("open");
      setSelectedId(chosen);
      setFocusId(open ? validFocus(open) : chosen ? homeOf(chosen, ROOT_ID) : ROOT_ID);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const el = shellRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
        setFullscreen(true);
      } else {
        await document.exitFullscreen();
        setFullscreen(false);
      }
    } catch {
      setFullscreen((v) => !v);
      setApparatusOpen(false);
    }
  }, []);

  useEffect(() => {
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  /** Close the search panel and put the keyboard back on the button that opens it. */
  const closeApparatus = useCallback(() => {
    setApparatusOpen(false);
    requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-focus-fallback]")?.focus());
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // The help window has already used this key to close itself.
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      const typing =
        !!target &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
      if (e.key === "Escape") {
        if (apparatusOpen) closeApparatus();
        else if (selectedId) closeScript();
      }
      if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setApparatusOpen(true);
        requestAnimationFrame(() =>
          document.getElementById("script-search")?.focus(),
        );
      }
      if (e.key === "?" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        setHelpOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId, apparatusOpen, closeApparatus, closeScript]);

  /* ── Apparatus rail: hairline, vertical, hugging the right edge ────── */
  const rail = (
    <div
      className="pointer-events-auto absolute right-4 top-4 z-20 flex flex-col gap-1 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2">
      <button
        onClick={() => {
          setApparatusOpen(true);
          requestAnimationFrame(() => document.getElementById("script-search")?.focus());
        }}
        aria-label="Search and filter"
        aria-expanded={apparatusOpen}
        data-focus-fallback
        className="rail-btn">
        <Search size={15} />
      </button>
      <button
        onClick={() => setApparatusOpen(true)}
        aria-label="Open apparatus"
        className="rail-btn relative">
        <SlidersHorizontal size={15} />
        {anyFilter && (
          <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-[var(--rubric)]" />
        )}
      </button>
      <span className="my-0.5 h-px w-5 bg-border [@media(max-height:500px)]:hidden" />
      <button
        onClick={() => upId && openBranch(upId)}
        disabled={!upId}
        aria-label={upId ? `Up to ${upId === ROOT_ID ? "all scripts" : scriptById.get(upId)?.name}` : "Up"}
        title={upId ? `Up to ${upId === ROOT_ID ? "all scripts" : scriptById.get(upId)?.name}` : undefined}
        className="rail-btn disabled:opacity-35">
        <CornerLeftUp size={15} />
      </button>
      <button
        onClick={() => openBranch(ROOT_ID)}
        disabled={focusId === ROOT_ID}
        aria-label="All scripts"
        title="All scripts"
        className="rail-btn disabled:opacity-35">
        <Crosshair size={15} />
      </button>
      <span className="my-0.5 h-px w-5 bg-border [@media(max-height:500px)]:hidden" />
      <button
        onClick={toggleFullscreen}
        aria-label={fullscreen ? "Exit full screen" : "Full screen"}
        className="rail-btn">
        {fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
      </button>
      <button
        onClick={() => setHelpOpen(true)}
        aria-label="How to read this chart"
        className="rail-btn">
        <HelpCircle size={15} />
      </button>
    </div>
  );

  // A chrome-free plate for gallery embeds and captures, using the same renderer.
  if (document.documentElement.dataset.bare === "true") {
    return <main className="h-[100dvh] w-full bg-background"><Dendrogram selectedId={null} onSelect={openScript} matchIds={matchIds} cutoffYear={null} showInfluences showLabels animate={false} /></main>;
  }

  /* ── Phone: a different application, not a squeezed desktop ─────────── */
  if (isPhone) {
    return (
      <div
        ref={shellRef}
        className="grain relative flex h-[100dvh] w-full flex-col overflow-hidden bg-background">
        {/* Fixed head: the shared header. Always present, so a phone
            visitor is never lost inside a zoomed chart. */}
        <header className="dia-head relative z-20 shrink-0 border-b border-border bg-[var(--vellum)]/95 backdrop-blur-[2px]">
          <h1 className="sr-only">The Tree of Writing</h1>
          <div className="px-2.5 py-[5px]">
            <PlateNav pages="elsewhere" />
          </div>

          {/* Search is a first-class control on a phone, not buried in a sheet. While it is in
              use it takes the page switch's room, so the words typed can be read. */}
          <div className="flex min-h-[52px] items-center gap-2 px-3 pb-1.5 max-[559px]:[&:has(input:focus)>nav]:hidden max-[374px]:[&:has(input:not(:placeholder-shown))>nav]:hidden">
            <PageSwitch />
            <div className="relative min-w-0 flex-1">
              <Search
                size={14}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-faint)]"
              />
              <input
                id="script-search"
                value={filters.query}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, query: e.target.value }))
                }
                placeholder="Search scripts"
                className={`peer h-11 w-full rounded-[10px] border border-border bg-[var(--vellum-deep)] pl-8 pr-9 text-[0.88rem] focus:border-[var(--rubric)] ${anyFilter ? "focus:pr-[6.75rem]" : ""}`}
                style={{ fontFamily: "var(--font-body)" }}
              />
              {/* Only while the field is in use, when it has the row to itself. */}
              {anyFilter && (
                <span className="caption pointer-events-none absolute right-10 top-1/2 hidden -translate-y-1/2 text-[9px] peer-focus:block">
                  {matchCount ?? CORPUS_COUNT} of {CORPUS_COUNT}
                </span>
              )}
              {filters.query && (
                <button
                  onClick={() => setFilters((f) => ({ ...f, query: "" }))}
                  aria-label="Clear search"
                  className="absolute right-1 top-1/2 flex h-9 w-8 -translate-y-1/2 items-center justify-center">
                  <X size={14} />
                </button>
              )}
            </div>
            <button
              onClick={() => setApparatusOpen(true)}
              aria-label="Filters"
              data-focus-fallback
              className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-border bg-[var(--vellum-deep)] active:scale-[0.97]"
              style={{ transition: "transform 160ms var(--ease-out)" }}>
              <SlidersHorizontal size={16} />
              {anyFilter && (
                <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[var(--rubric)]" />
              )}
            </button>
          </div>
        </header>

        {/* Body: the tree. */}
        <main className="relative min-h-0 flex-1">
          <div className="absolute inset-0">
            <Dendrogram
              selectedId={selectedId}
              onSelect={openScript}
              matchIds={matchIds}
              cutoffYear={cutoffYear}
              showInfluences={showInfluences}
              showLabels={showLabels}
              animate={animate}
              compact
              focusId={focusId}
          onOpen={openBranch}
            />
          </div>
        </main>

        {/* Foot: tree controls, inside thumb reach. */}
        <nav className="relative z-20 shrink-0 border-t border-border bg-[var(--vellum)]/95 backdrop-blur-[2px]">
          <div className="flex items-stretch gap-1.5 px-3 py-2">
            <span className="flex-1" />
                <button
                  onClick={() => upId && openBranch(upId)}
                  disabled={!upId}
                  aria-label={upId ? `Up to ${upId === ROOT_ID ? "all scripts" : scriptById.get(upId)?.name}` : "Up"}
                  className="phone-btn disabled:opacity-35">
                  <CornerLeftUp size={17} />
                </button>
                <button
                  onClick={() => openBranch(ROOT_ID)}
                  disabled={focusId === ROOT_ID}
                  aria-label="All scripts"
                  className="phone-btn disabled:opacity-35">
                  <Crosshair size={17} />
                </button>
            <button
              onClick={() => setHelpOpen(true)}
              aria-label="How to read this"
              className="phone-btn">
              <HelpCircle size={17} />
            </button>
          </div>
        </nav>

        {/* Filters sheet */}
        {apparatusOpen && (
          <>
            <button
              aria-label="Close filters"
              onClick={closeApparatus}
              className="fixed inset-0 z-30 bg-[oklch(0.28_0.022_55)]/25"
              style={{ animation: "fade-in 160ms var(--ease-out)" }}
            />
            <div
              className="pricked fixed inset-x-0 bottom-0 z-40 flex max-h-[86dvh] flex-col rounded-t-[3px] border-t border-border bg-[var(--vellum-deep)] shadow-[0_-2px_28px_oklch(0.28_0.022_55/0.18)]"
              style={{ animation: "sheet-up 260ms var(--ease-out)" }}>
              <div className="flex shrink-0 justify-center pb-1 pt-2.5">
                <span className="h-1 w-9 rounded-full bg-border" />
              </div>
              <div className="flex shrink-0 items-baseline gap-2 border-b border-border px-4 pb-2.5">
                <span className="text-[var(--rubric)]">¶</span>
                <span className="caption">Apparatus</span>
                <span className="field-rule mb-[3px] flex-1" />
                <button
                  onClick={closeApparatus}
                  aria-label="Close"
                  className="phone-btn -my-1.5">
                  <X size={16} />
                </button>
              </div>
              <MarginColumn
                filters={filters}
                setFilters={setFilters}
                cutoffYear={cutoffYear}
                setCutoffYear={setCutoffYear}
                showInfluences={showInfluences}
                setShowInfluences={setShowInfluences}
                showLabels={showLabels}
                setShowLabels={setShowLabels}
                matchCount={matchCount}
                corpusCount={CORPUS_COUNT}
                coarse
                hideSearch
              />
            </div>
          </>
        )}

        {/* Detail sheet */}
        {selected && (
          <>
            <button
              aria-label="Close detail"
              onClick={closeScript}
              className="fixed inset-0 z-30 bg-[oklch(0.28_0.022_55)]/25"
              style={{ animation: "fade-in 160ms var(--ease-out)" }}
            />
            <div
              className="fixed inset-x-0 bottom-0 z-40 flex max-h-[90dvh] flex-col rounded-t-[3px] border-t border-border"
              style={{ animation: "sheet-up 260ms var(--ease-out)" }}>
              <DetailLeaf
                node={selected}
                onClose={closeScript}
                onNavigate={openScript}
                handle
                onShowInTree={(id) => {
                  openScript(id);
                }}
              />
            </div>
          </>
        )}

        <HelpDialog open={helpOpen} onOpenChange={setHelpOpen} />
      </div>
    );
  }

  /* ── Desktop and tablet: the plate owns the page ─────────────────────── */
  return (
    <div
      ref={shellRef}
      className="grain relative flex h-[100dvh] w-full flex-col overflow-hidden bg-background">
      <header className="dia-head z-30 shrink-0 border-b border-border bg-[var(--vellum-deep)]/95 px-4 py-[5px] max-sm:px-2.5">
        <PlateNav />
      </header>
      <main className="relative min-h-0 flex-1">
        <Dendrogram
          selectedId={selectedId}
          onSelect={openScript}
          matchIds={matchIds}
          cutoffYear={cutoffYear}
          showInfluences={showInfluences}
          showLabels={showLabels}
          animate={animate}
          focusId={focusId}
          onOpen={openBranch}
        />


        {rail}

        {/* Titling block and key to the four inventions — desktop only. */}
        {isDesktop && !selected && (
          <PlateCartouche
            onSelect={openScript}
            activeId={selectedId}
            corpusCount={CORPUS_COUNT}
          />
        )}

        {isDesktop && !selected && (
          <div data-plate-foot className="pointer-events-none absolute bottom-6 left-6 max-w-[20rem]">
            <p
              className="settle text-[1.26rem] leading-[1.28]"
              style={{
                fontFamily: "var(--font-display)",
                ["--delay" as string]: "500ms",
              }}>
              Four times, independently, humans invented writing.
              <span className="text-[var(--rubric)]">
                {" "}
                Everything else is inheritance.
              </span>
            </p>
          </div>
        )}
      </main>

      {/* ── Apparatus: a leaf that slides in from the ruled margin ───────── */}
      {apparatusOpen && (
        <>
          <button
            aria-label="Close apparatus"
            onClick={closeApparatus}
            className="fixed inset-0 z-30 bg-[oklch(0.28_0.022_55)]/15"
            style={{ animation: "fade-in 160ms var(--ease-out)" }}
          />
          <div
            className="pricked fixed bottom-0 left-0 top-0 z-40 flex w-[19rem] flex-col border-r border-border bg-[var(--vellum-deep)] shadow-[0_-2px_28px_oklch(0.28_0.022_55/0.14)]"
            style={{ animation: "leaf-in 240ms var(--ease-out)" }}>
            <div className="flex shrink-0 items-baseline gap-2 border-b border-border px-4 py-3">
              <span className="text-[var(--rubric)]">¶</span>
              <span className="caption">Apparatus</span>
              <span className="field-rule mb-[3px] flex-1" />
              <button
                onClick={closeApparatus}
                aria-label="Close"
                className="rail-btn -my-1">
                <X size={15} />
              </button>
            </div>
            <MarginColumn
              filters={filters}
              setFilters={setFilters}
              cutoffYear={cutoffYear}
              setCutoffYear={setCutoffYear}
              showInfluences={showInfluences}
              setShowInfluences={setShowInfluences}
              showLabels={showLabels}
              setShowLabels={setShowLabels}
              matchCount={matchCount}
              corpusCount={CORPUS_COUNT}
              matches={matchList}
              onSelect={(id) => {
                setApparatusOpen(false);
                openScript(id);
              }}
            />
          </div>
        </>
      )}

      {/* ── Detail leaf: a panel on the right ───────────────────────────── */}
      {selected && (
        <div
          className="fixed bottom-0 right-0 top-0 z-40 flex w-[min(28rem,40vw)] flex-col border-l border-border"
          style={{ animation: "leaf-in-right 240ms var(--ease-out)" }}>
          <DetailLeaf
            node={selected}
            onClose={closeScript}
            onNavigate={openScript}
          />
        </div>
      )}

      <HelpDialog open={helpOpen} onOpenChange={setHelpOpen} />
    </div>
  );
}
