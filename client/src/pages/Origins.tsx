/**
 * Where scripts began: a map of where each script was developed or first
 * securely attested, marked with its own first letter and read through time.
 * The map owns the screen. A title in the corner, a slim year bar along the
 * foot and an instrument rail are all that sit on it; search, records,
 * corridors and the key open only when asked for.
 */
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import PlateNav from "@/components/PlateNav";
import { Crosshair, HelpCircle, Maximize2, Minimize2, Minus, Plus, Route as RouteIcon, Search, X } from "lucide-react";
import OriginMap, { type OriginMapHandle } from "@/components/OriginMap";
import OriginTimeline from "@/components/OriginTimeline";
import OriginHelp, { evidenceOptions } from "@/components/OriginHelp";
import { OriginDetail, OriginResults, OriginSearch, focusResultRow, type OriginResultsHandle } from "@/components/OriginRail";
import type { Family } from "@/data";
import { transmissionRoutes, type RouteEvidence } from "@/data/routes";
import { useViewport } from "@/hooks/useViewport";
import { useRenderableGlyphs } from "@/lib/glyph-check";
import { YEAR_MAX, atlasById, atlasEntries, countsAt, formatYear } from "@/lib/origin-atlas";

const TOTAL = atlasEntries.length;
const PANEL_REM = 22;

function idFromUrl(): string | null {
  const id = new URLSearchParams(window.location.search).get("script");
  return id && atlasById.has(id) ? id : null;
}

function summaryText(year: number) {
  const { origins, inUse, unpinned } = countsAt(year);
  return `${origins} origins by ${formatYear(year)}, ${inUse} still in use, ${unpinned} unpinned`;
}

const evidenceLabel: Record<RouteEvidence, string> = {
  attested: "Attested transmission",
  probable: "Qualified proposal",
  adaptation: "Cultural adaptation",
};

export default function Origins() {
  const viewport = useViewport();
  const isPhone = viewport === "phone";
  const bare = document.documentElement.dataset.bare === "true";
  const shellRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<OriginMapHandle | null>(null);
  const resultsRef = useRef<OriginResultsHandle | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const searchButtonRef = useRef<HTMLButtonElement | null>(null);
  const renderable = useRenderableGlyphs();

  const [query, setQuery] = useState("");
  const [family, setFamily] = useState<Family | "all">("all");
  const [year, setYear] = useState(YEAR_MAX);
  const [playing, setPlaying] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(idFromUrl);
  const [searchOpen, setSearchOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [showAncestry, setShowAncestry] = useState(false);
  const [showCorridors, setShowCorridors] = useState(true);
  const [corridorEvidence, setCorridorEvidence] = useState<Set<RouteEvidence>>(
    () => new Set(evidenceOptions.map((option) => option.id)),
  );
  const [activeCorridorId, setActiveCorridorId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const listYear = useDeferredValue(year);
  const selected = selectedId ? atlasById.get(selectedId) : undefined;
  const panelOpen = searchOpen || !!selected;

  /* Filtering: search and family. Year is applied by each view. */
  const matchIds = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle && family === "all") return null;
    return new Set(
      atlasEntries
        .filter((entry) => (family === "all" || entry.family === family) && (!needle || entry.searchText.includes(needle)))
        .map((entry) => entry.id),
    );
  }, [query, family]);

  /* Room the map leaves for what is drawn over it. */
  const insets = useMemo(
    () => (isPhone ? { top: 52, right: 48, bottom: 104, left: 4 } : { top: 64, right: 56, bottom: 92, left: 20 }),
    [isPhone],
  );
  const focusPad = useMemo(() => {
    if (isPhone) {
      const sheet = panelOpen ? Math.round(window.innerHeight * 0.55) : 104;
      return { top: 56, right: 52, bottom: sheet + 12, left: 20 };
    }
    // The map itself narrows when the panel opens, so only the rail needs room.
    return { top: 90, right: 90, bottom: 130, left: 70 };
  }, [isPhone, panelOpen]);

  /* Selection, URL and focus */
  const writeUrl = useCallback((id: string | null) => {
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("script", id);
    else url.searchParams.delete("script");
    window.history.pushState({}, "", url);
  }, []);

  const openScript = useCallback(
    (id: string, options: { moveFocus?: boolean } = {}) => {
      setSelectedId(id);
      writeUrl(id);
      requestAnimationFrame(() => {
        mapRef.current?.showScript(id);
        if (options.moveFocus !== false) headingRef.current?.focus({ preventScroll: true });
      });
    },
    [writeUrl],
  );

  /** Back from a record to the list of every origin. */
  const backToList = useCallback(() => {
    const id = selectedId;
    setSelectedId(null);
    setShowAncestry(false);
    setSearchOpen(true);
    writeUrl(null);
    if (id) focusResultRow(id);
  }, [selectedId, writeUrl]);

  /** Close the panel entirely and hand focus back to the rail. */
  const closePanel = useCallback(() => {
    setSelectedId(null);
    setShowAncestry(false);
    setSearchOpen(false);
    if (selectedId) writeUrl(null);
    requestAnimationFrame(() => searchButtonRef.current?.focus());
  }, [selectedId, writeUrl]);

  const openSearch = useCallback(() => {
    setSearchOpen(true);
    if (selectedId) {
      setSelectedId(null);
      setShowAncestry(false);
      writeUrl(null);
    }
    requestAnimationFrame(() => document.getElementById("origin-search")?.focus());
  }, [selectedId, writeUrl]);

  useEffect(() => {
    const onPopState = () => setSelectedId(idFromUrl());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  /* A cold deep link brings its script into view once the map has a size. */
  useEffect(() => {
    if (!selectedId) return;
    const timer = window.setTimeout(() => mapRef.current?.showScript(selectedId), 60);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedId && showAncestry) mapRef.current?.showScript(selectedId);
  }, [showAncestry, selectedId]);

  useEffect(() => {
    const onFs = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void shellRef.current?.requestFullscreen?.();
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = !!target && (target.tagName === "INPUT" || target.tagName === "SELECT" || target.tagName === "TEXTAREA");
      const plain = !event.metaKey && !event.ctrlKey && !event.altKey;
      if (helpOpen || event.defaultPrevented) return;
      if (event.key === "/" && !typing && plain) {
        event.preventDefault();
        openSearch();
        return;
      }
      if (event.key === "?" && !typing && plain) {
        event.preventDefault();
        setHelpOpen(true);
        return;
      }
      if (event.key !== "Escape") return;
      if (activeCorridorId) {
        setActiveCorridorId(null);
        return;
      }
      if (panelOpen) {
        event.preventDefault();
        closePanel();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [helpOpen, activeCorridorId, panelOpen, closePanel, openSearch]);

  /* Live region: once scrubbing settles, and when playback starts or pauses. */
  const wasPlaying = useRef(false);
  useEffect(() => {
    if (playing) {
      if (!wasPlaying.current) setAnnouncement(`Playing from ${formatYear(year <= -3400 || year >= YEAR_MAX ? -3400 : year)}.`);
      wasPlaying.current = true;
      return;
    }
    const justPaused = wasPlaying.current;
    wasPlaying.current = false;
    const timer = window.setTimeout(
      () => setAnnouncement(`${justPaused ? `Paused at ${formatYear(year)}. ` : ""}${summaryText(year)}.`),
      justPaused ? 0 : 650,
    );
    return () => window.clearTimeout(timer);
  }, [year, playing]);

  /* Corridors */
  const toggleEvidence = (evidence: RouteEvidence) => {
    setCorridorEvidence((current) => {
      const next = new Set(current);
      if (next.has(evidence)) next.delete(evidence);
      else next.add(evidence);
      return next;
    });
  };
  useEffect(() => {
    if (!activeCorridorId) return;
    const route = transmissionRoutes.find((candidate) => candidate.id === activeCorridorId);
    if (!route || !route.evidence.some((kind) => corridorEvidence.has(kind)) || !showCorridors) setActiveCorridorId(null);
  }, [activeCorridorId, corridorEvidence, showCorridors]);
  const activeCorridor = activeCorridorId ? transmissionRoutes.find((route) => route.id === activeCorridorId) : undefined;

  const matchCount = matchIds ? matchIds.size : TOTAL;

  /* ── Bare capture: the map alone ─────────────────────────────── */
  if (bare) {
    return (
      <main className="h-[100dvh] w-full bg-background" aria-label="Where scripts began">
        <OriginMap
          year={YEAR_MAX}
          selectedId={null}
          matchIds={null}
          renderable={renderable}
          showCorridors
          corridorEvidence={corridorEvidence}
          activeCorridorId={null}
          showAncestry={false}
          showUse={false}
          bare
          onSelect={() => {}}
        />
      </main>
    );
  }

  const panelRight = !isPhone && panelOpen ? `${PANEL_REM}rem` : "0px";

  /* ── Instrument rail, as on the tree ─────────────────────────── */
  const rail = (
    <nav aria-label="Map tools" className="absolute top-3 z-20 flex flex-col gap-1 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2" style={{ right: `calc(${panelRight} + 0.75rem)` }}>
      <button ref={searchButtonRef} type="button" onClick={openSearch} aria-label="Search scripts" aria-expanded={searchOpen} className="rail-btn">
        <Search size={15} aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => setShowCorridors((value) => !value)}
        aria-pressed={showCorridors}
        aria-label="Corridors"
        title="Transmission corridors"
        className={`rail-btn ${showCorridors ? "text-[var(--rubric)]" : ""}`}>
        <RouteIcon size={15} aria-hidden="true" />
      </button>
      <span className="my-0.5 h-px w-5 self-center bg-border [@media(max-height:500px)]:hidden" />
      <button type="button" onClick={() => mapRef.current?.zoomBy(1.6)} aria-label="Zoom in" className="rail-btn">
        <Plus size={15} aria-hidden="true" />
      </button>
      <button type="button" onClick={() => mapRef.current?.zoomBy(1 / 1.6)} aria-label="Zoom out" className="rail-btn">
        <Minus size={15} aria-hidden="true" />
      </button>
      <button type="button" onClick={() => mapRef.current?.reset()} aria-label="World view" title="World view" className="rail-btn">
        <Crosshair size={15} aria-hidden="true" />
      </button>
      <span className="my-0.5 h-px w-5 self-center bg-border [@media(max-height:500px)]:hidden" />
      {!isPhone && (
        <button type="button" onClick={toggleFullscreen} aria-label={fullscreen ? "Exit full screen" : "Full screen"} className="rail-btn">
          {fullscreen ? <Minimize2 size={15} aria-hidden="true" /> : <Maximize2 size={15} aria-hidden="true" />}
        </button>
      )}
      <button type="button" onClick={() => setHelpOpen(true)} aria-label="How to read this map" className="rail-btn">
        <HelpCircle size={15} aria-hidden="true" />
      </button>
    </nav>
  );

  /* ── Drilldown: search and list, or one record ───────────────── */
  const panel = panelOpen && (
    <aside
      aria-label={selected ? `${selected.node.name} record` : "Search scripts"}
      className={
        isPhone
          ? "fixed inset-x-0 bottom-0 z-40 flex max-h-[55dvh] flex-col rounded-t-[3px] border-t border-border bg-[var(--vellum-deep)] shadow-[0_-2px_28px_oklch(0.28_0.022_55/0.18)]"
          : "fixed bottom-0 right-0 top-0 z-40 flex flex-col border-l border-border bg-[var(--vellum-deep)]"
      }
      style={isPhone ? { animation: "fade-in 160ms var(--ease-out)" } : { width: `${PANEL_REM}rem`, animation: "leaf-in-right 240ms var(--ease-out)" }}>
      <div className="flex shrink-0 items-center justify-end px-2 pt-2">
        <button type="button" onClick={closePanel} aria-label="Close panel" className="rail-btn">
          <X size={15} aria-hidden="true" />
        </button>
      </div>
      <div className="quire-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {selected ? (
          <OriginDetail
            entry={selected}
            year={listYear}
            renderable={renderable}
            showAncestry={showAncestry}
            onToggleAncestry={() => setShowAncestry((value) => !value)}
            onSelect={(id) => openScript(id)}
            onClose={backToList}
            headingRef={headingRef}
          />
        ) : (
          <>
            <OriginSearch query={query} onQuery={setQuery} family={family} onFamily={setFamily} matchCount={matchCount} total={TOTAL} />
            <div className="mt-3 border-t border-border pt-2">
              <OriginResults
                ref={resultsRef}
                ids={matchIds}
                year={listYear}
                selectedId={selectedId}
                renderable={renderable}
                onSelect={(id) => openScript(id)}
              />
            </div>
          </>
        )}
      </div>
    </aside>
  );

  const corridorCard = activeCorridor && (
    <aside
      aria-labelledby="corridor-title"
      className="absolute z-20 max-h-[55dvh] overflow-y-auto max-w-[20rem] border border-border bg-[var(--vellum)]/95 px-3 py-2.5 shadow-[0_8px_20px_-14px_oklch(0.28_0.022_55/0.55)]"
      style={isPhone ? { left: "0.75rem", right: "0.75rem", bottom: "7.25rem" } : { left: "1.25rem", bottom: "6.25rem" }}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="caption text-[9px]">
            {activeCorridor.period}
          </div>
          <h2 id="corridor-title" className="mt-0.5 text-[1.08rem] leading-tight">
            {activeCorridor.label}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setActiveCorridorId(null)}
          className="atlas-tool -mr-1 -mt-1 flex h-8 w-8 items-center justify-center"
          aria-label="Close corridor note">
          <X size={13} />
        </button>
      </div>
      <p className="mt-1.5 text-[0.82rem] italic leading-snug text-[var(--ink-mid)]">{activeCorridor.note}</p>
      <p className="mt-2 text-xs">Each curve links two reference points. The notes give their precision and the evidence for the connection.</p>
      <ul className="mt-2 space-y-2 text-sm">
        {activeCorridor.segments.map((segment) => (
          <li key={segment.pair} className="border-t border-border pt-2">
            <strong>{segment.pair}</strong> ({segment.precision})
            <p className="text-xs font-medium">
              {segment.evidence ? evidenceLabel[segment.evidence] : "Comparison only · no curve"}
              {segment.evidence && !corridorEvidence.has(segment.evidence) && " · filtered out"}
            </p>
            <p>{segment.note}</p>
            <a className="underline" href={segment.url} target="_blank" rel="noopener noreferrer">
              {segment.source}<span className="sr-only"> (opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </aside>
  );

  return (
    <div className="flex h-[100dvh] w-full flex-col bg-background">
    <header className="dia-head z-30 shrink-0 border-b border-border bg-[var(--vellum-deep)]/95 px-4 py-[5px] max-sm:px-2.5">
      <div className="flex items-center gap-4">
        <PlateNav />
      </div>
    </header>
    <div ref={shellRef} className="origin-frame grain relative min-h-0 w-full flex-1 overflow-hidden bg-background">
      <main className="absolute inset-0" style={{ right: panelRight }}>
        <OriginMap
          ref={mapRef}
          year={year}
          selectedId={selectedId}
          matchIds={matchIds}
          renderable={renderable}
          showCorridors={showCorridors}
          corridorEvidence={corridorEvidence}
          activeCorridorId={activeCorridorId}
          showAncestry={showAncestry}
          compact={isPhone}
          insets={insets}
          focusPad={focusPad}
          onSelect={(id) => openScript(id)}
          onCorridorSelect={(id) => setActiveCorridorId((current) => (current === id ? null : id))}
        />

        {/* Title, set on the map like the tree's wordmark. */}
        <div className="pointer-events-none absolute left-4 top-3 z-10 sm:left-5 sm:top-4">
          <h1 className="text-[1.15rem] leading-none sm:text-[1.4rem]">Where scripts began</h1>
        </div>

        {showAncestry && selected && (
          <p className="origin-overlay-caption absolute left-4 top-[4.25rem] z-10 sm:left-5">Script ancestry · travel paths unknown</p>
        )}

        {corridorCard}

        <div className="origin-yearbar absolute inset-x-0 bottom-0 z-10 px-4 pb-2 pt-1.5 sm:px-5">
          <OriginTimeline year={year} onYear={setYear} playing={playing} onPlayingChange={setPlaying} compact={isPhone} />
        </div>
      </main>

      {rail}
      {panel}

      <OriginHelp
        open={helpOpen}
        onOpenChange={setHelpOpen}
        year={listYear}
        corridorEvidence={corridorEvidence}
        onToggleEvidence={toggleEvidence}
        activeCorridorId={activeCorridorId}
        onCorridor={(id) => {
          setShowCorridors(true);
          setActiveCorridorId(id);
          setHelpOpen(false);
        }}
      />

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
    </div>
    </div>
  );
}
