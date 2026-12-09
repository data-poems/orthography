/**
 * Plate IV: places where writing took form. A map of where each script was
 * developed or first securely attested, marked with its own first letter and
 * read through time. Precision is drawn as form and said in words; four records
 * stay unpinned; ancestry and transmission corridors are separate layers that
 * never pretend to be travel routes.
 */
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, Minus, Plus, Route as RouteIcon, X } from "lucide-react";
import OriginMap, { type OriginMapHandle } from "@/components/OriginMap";
import OriginTimeline from "@/components/OriginTimeline";
import {
  OriginDetail,
  OriginResults,
  OriginSearch,
  VisibleTable,
  focusResultRow,
  type OriginResultsHandle,
} from "@/components/OriginRail";
import PlateNav from "@/components/PlateNav";
import type { Family } from "@/data";
import { transmissionRoutes, type RouteEvidence } from "@/data/routes";
import { useViewport } from "@/hooks/useViewport";
import { useRenderableGlyphs } from "@/lib/glyph-check";
import {
  YEAR_MAX,
  atlasById,
  atlasEntries,
  countsAt,
  formatYear,
  mappedEntries,
  unpinnedEntries,
} from "@/lib/origin-atlas";

const TOTAL = atlasEntries.length;
const evidenceOptions: { id: RouteEvidence; label: string; gloss: string; dash: string }[] = [
  { id: "attested", label: "Attested", gloss: "documented transmission", dash: "" },
  { id: "probable", label: "Proposed", gloss: "qualified proposal", dash: "6 4" },
  { id: "adaptation", label: "Adapted", gloss: "cultural adaptation", dash: "1.5 3.2" },
];

function idFromUrl(): string | null {
  const id = new URLSearchParams(window.location.search).get("script");
  return id && atlasById.has(id) ? id : null;
}

function summaryText(year: number) {
  const { origins, inUse, unpinned } = countsAt(year);
  return { origins, inUse, unpinned, text: `${origins} origins by ${formatYear(year)}, ${inUse} still in use, ${unpinned} unpinned` };
}

/* ── Legend ────────────────────────────────────────────────────────── */

function MarkSample({ kind }: { kind: "site" | "region" | "broad" | "hollow" | "hearth" | "cluster" }) {
  const ink = "#5e4f43";
  return (
    <svg width="26" height="26" viewBox="-15 -15 30 30" aria-hidden="true" className="shrink-0">
      {kind === "region" && (
        <>
          <circle r="14" fill={ink} opacity="0.12" />
          <circle r="11.3" fill="none" stroke={ink} strokeWidth="0.8" opacity="0.7" />
        </>
      )}
      {kind === "broad" && (
        <>
          <circle r="14" fill={ink} opacity="0.1" />
          <circle r="6" fill="none" stroke={ink} strokeWidth="1.2" strokeDasharray="2.2 2.2" />
          <circle r="1.8" fill={ink} />
        </>
      )}
      {kind === "cluster" && (
        <>
          <circle cx="4" cy="2.4" r="8.5" fill="#f4ecdd" stroke={ink} strokeOpacity="0.4" />
          <circle cx="2" cy="1.2" r="8.5" fill="#f4ecdd" stroke={ink} strokeOpacity="0.4" />
        </>
      )}
      {kind === "hearth" && <circle r="13.5" fill="none" stroke={ink} strokeWidth="0.9" opacity="0.6" />}
      {kind !== "broad" && (
        <>
          <circle
            r="8.5"
            fill={kind === "hollow" ? "none" : "#fbf6ec"}
            stroke={ink}
            strokeWidth={kind === "hollow" ? 1 : 1.4}
            opacity={kind === "hollow" ? 0.6 : 1}
          />
          <text
            y="4"
            textAnchor="middle"
            fontSize="11"
            fontFamily="'EB Garamond', serif"
            fill={ink}
            opacity={kind === "hollow" ? 0.55 : 1}>
            a
          </text>
        </>
      )}
      {kind === "cluster" && (
        <>
          <rect x="1" y="-14" width="13" height="10" rx="5" fill="#3b2f27" />
          <text x="7.5" y="-6.6" textAnchor="middle" fontSize="7" fontFamily="'JetBrains Mono', monospace" fill="#fbf6ec">
            9
          </text>
        </>
      )}
    </svg>
  );
}

export default function Origins() {
  const viewport = useViewport();
  const isPhone = viewport === "phone";
  const isDesktop = viewport === "desktop";
  const bare = document.documentElement.dataset.bare === "true";
  const mapRef = useRef<OriginMapHandle | null>(null);
  const resultsRef = useRef<OriginResultsHandle | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const renderable = useRenderableGlyphs();

  const [query, setQuery] = useState("");
  const [family, setFamily] = useState<Family | "all">("all");
  const [year, setYear] = useState(YEAR_MAX);
  const [playing, setPlaying] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(idFromUrl);
  const [showAncestry, setShowAncestry] = useState(false);
  const [showCorridors, setShowCorridors] = useState(true);
  const [corridorEvidence, setCorridorEvidence] = useState<Set<RouteEvidence>>(
    () => new Set(evidenceOptions.map((option) => option.id)),
  );
  const [activeCorridorId, setActiveCorridorId] = useState<string | null>(null);
  const [corridorListOpen, setCorridorListOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [legendOpen, setLegendOpen] = useState(true);
  const listYear = useDeferredValue(year);
  const selected = selectedId ? atlasById.get(selectedId) : undefined;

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
        if (options.moveFocus !== false) headingRef.current?.focus({ preventScroll: !isPhone });
        if (isPhone && options.moveFocus !== false) headingRef.current?.scrollIntoView({ block: "start", behavior: "auto" });
      });
    },
    [writeUrl, isPhone],
  );

  const closeScript = useCallback(() => {
    const id = selectedId;
    setSelectedId(null);
    setShowAncestry(false);
    writeUrl(null);
    if (id) focusResultRow(id);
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
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (activeCorridorId) {
        setActiveCorridorId(null);
        return;
      }
      if (selectedId) {
        event.preventDefault();
        closeScript();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId, activeCorridorId, closeScript]);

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
      () => setAnnouncement(`${justPaused ? `Paused at ${formatYear(year)}. ` : ""}${summaryText(year).text}.`),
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
    if (!route || !corridorEvidence.has(route.evidence) || !showCorridors) setActiveCorridorId(null);
  }, [activeCorridorId, corridorEvidence, showCorridors]);
  const activeCorridor = activeCorridorId ? transmissionRoutes.find((route) => route.id === activeCorridorId) : undefined;
  const evidenceLabel: Record<RouteEvidence, string> = { attested: "Attested transmission", probable: "Qualified proposal", adaptation: "Cultural adaptation" };

  const summary = summaryText(year);
  const matchCount = matchIds ? matchIds.size : TOTAL;

  /* ── Bare capture: the map alone ─────────────────────────────── */
  if (bare) {
    return (
      <main className="h-[100dvh] w-full bg-background" aria-label="Plate IV: places where writing took form">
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

  /* ── Pieces ──────────────────────────────────────────────────── */
  const search = (
    <OriginSearch
      query={query}
      onQuery={setQuery}
      family={family}
      onFamily={setFamily}
      matchCount={matchCount}
      total={TOTAL}
    />
  );
  const results = (
    <OriginResults
      ref={resultsRef}
      ids={matchIds}
      year={listYear}
      selectedId={selectedId}
      renderable={renderable}
      onSelect={(id) => openScript(id)}
      className={isDesktop ? "" : "quire-scroll max-h-[17rem] overflow-y-auto border border-border bg-[var(--vellum)]/70 py-2"}
    />
  );
  const detail = selected && (
    <OriginDetail
      entry={selected}
      year={listYear}
      renderable={renderable}
      showAncestry={showAncestry}
      onToggleAncestry={() => setShowAncestry((value) => !value)}
      onSelect={(id) => openScript(id)}
      onClose={closeScript}
      headingRef={headingRef}
    />
  );

  const legend = (
    <div className={`origin-legend ${isDesktop ? "absolute bottom-3 left-3 z-10 max-w-[34rem]" : ""}`}>
      <h2 className="caption text-[9px]">
        <button
          type="button"
          aria-expanded={legendOpen}
          aria-controls="origin-legend-body"
          onClick={() => setLegendOpen((open) => !open)}
          className="caption inline-flex min-h-[1.5rem] items-center gap-1.5 text-[9px] hover:text-[var(--rubric)]">
          How to read the marks <span aria-hidden="true">{legendOpen ? "−" : "+"}</span>
        </button>
      </h2>
      <div id="origin-legend-body" hidden={!legendOpen}>
      <ul className="mt-0.5 flex flex-wrap gap-x-2.5 gap-y-0 text-[0.76rem] leading-tight text-[var(--ink-mid)]">
        <li className="flex items-center gap-1"><MarkSample kind="site" /> site</li>
        <li className="flex items-center gap-1"><MarkSample kind="region" /> region</li>
        <li className="flex items-center gap-1"><MarkSample kind="broad" /> broad zone</li>
        <li className="flex items-center gap-1"><MarkSample kind="hollow" /> out of use</li>
        <li className="flex items-center gap-1"><MarkSample kind="cluster" /> cluster</li>
        <li className="flex items-center gap-1"><MarkSample kind="hearth" /> invention</li>
      </ul>
      {showCorridors && (
        <div className="mt-1.5 border-t border-border/70 pt-1.5">
          <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
            <span className="caption mr-1 text-[8.5px]">Corridors</span>
            {evidenceOptions.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => toggleEvidence(option.id)}
                aria-pressed={corridorEvidence.has(option.id)}
                title={option.gloss}
                className={`origin-chip ${corridorEvidence.has(option.id) ? "" : "is-off"}`}>
                <svg width="18" height="6" aria-hidden="true">
                  <line x1="1" y1="3" x2="17" y2="3" stroke="currentColor" strokeWidth="1.5" strokeDasharray={option.dash || undefined} strokeLinecap="round" />
                </svg>
                {option.label}
              </button>
            ))}
            <button
              type="button"
              aria-expanded={corridorListOpen}
              aria-controls="corridor-list"
              onClick={() => setCorridorListOpen((open) => !open)}
              className="origin-chip">
              {corridorListOpen ? "Hide list" : "List all"}
            </button>
          </div>
          {corridorListOpen && (
            <ul id="corridor-list" className="mt-1 flex flex-col">
              {transmissionRoutes
                .filter((route) => corridorEvidence.has(route.evidence))
                .map((route) => (
                  <li key={route.id}>
                    <button
                      type="button"
                      aria-pressed={activeCorridorId === route.id}
                      onClick={() => setActiveCorridorId((current) => (current === route.id ? null : route.id))}
                      className="origin-chain-link text-left text-[0.8rem]">
                      {route.label}
                    </button>
                    <span className="caption-tight ml-1 text-[9px] text-[var(--ink-faint)]">{evidenceOptions.find((option) => option.id === route.evidence)?.label}</span>
                  </li>
                ))}
            </ul>
          )}
        </div>
      )}
      {showAncestry && selected && (
        <div className="mt-1.5 flex items-center gap-2 border-t border-border/70 pt-1.5 text-[0.74rem] text-[var(--ink-mid)]">
          <svg width="26" height="10" aria-hidden="true">
            <path d="M2 8 Q13 -2 24 8" fill="none" stroke="#3b2f27" strokeWidth="0.9" />
            <path d="M0.5 5.5 L3.5 10.5 M22.5 10.5 L25.5 5.5" stroke="#3b2f27" strokeWidth="0.9" />
          </svg>
          Script ancestry hairline, not a travel path
        </div>
      )}
      </div>
    </div>
  );

  const toolbar = (
    <div className={isPhone ? "flex items-start justify-end gap-1.5" : "absolute right-3 top-3 z-10 flex items-start gap-1.5"}>
      <button
        type="button"
        onClick={() => setShowCorridors((value) => !value)}
        aria-pressed={showCorridors}
        className={`rail-btn origin-tool-text gap-1.5 px-2.5 ${showCorridors ? "text-[var(--rubric)]" : ""}`}>
        <RouteIcon size={14} aria-hidden="true" /> Corridors
      </button>
      <button type="button" onClick={() => mapRef.current?.reset()} className="rail-btn origin-tool-text px-2.5">
        World view
      </button>
      <div className={isPhone ? "flex gap-1.5" : "flex flex-col gap-1"}>
        <button type="button" onClick={() => mapRef.current?.zoomBy(1.6)} aria-label="Zoom in" className="rail-btn">
          <Plus size={15} aria-hidden="true" />
        </button>
        <button type="button" onClick={() => mapRef.current?.zoomBy(1 / 1.6)} aria-label="Zoom out" className="rail-btn">
          <Minus size={15} aria-hidden="true" />
        </button>
      </div>
    </div>
  );

  const corridorCard = activeCorridor && (
    <aside
      aria-labelledby="corridor-title"
      className={`${isDesktop ? "absolute bottom-3 right-3 z-10 max-w-[20rem]" : ""} border border-border bg-[var(--vellum)]/95 px-3 py-2.5 shadow-[0_8px_20px_-14px_oklch(0.28_0.022_55/0.55)]`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="caption text-[9px]">{evidenceLabel[activeCorridor.evidence]} · {activeCorridor.period}</div>
          <h2 id="corridor-title" className="mt-0.5 text-[1.08rem] leading-tight">{activeCorridor.label}</h2>
        </div>
        <button type="button" onClick={() => setActiveCorridorId(null)} className="atlas-tool -mr-1 -mt-1 flex h-8 w-8 items-center justify-center" aria-label="Close corridor note">
          <X size={13} />
        </button>
      </div>
      <p className="mt-1.5 text-[0.82rem] italic leading-snug text-[var(--ink-mid)]">{activeCorridor.note}</p>
      <a href={activeCorridor.source} target="_blank" rel="noopener noreferrer" className="caption mt-2 inline-block border-b border-border pb-px text-[9px] hover:border-[var(--rubric)] hover:text-[var(--rubric)]">
        Corridor source<span className="sr-only"> (opens in a new tab)</span> ↗
      </a>
    </aside>
  );

  const map = (
    <section aria-label="Map of script origins" className={`origin-frame relative overflow-hidden border border-border ${isPhone ? "h-[20rem]" : "h-[clamp(30rem,calc(100dvh-18.5rem),46rem)]"}`}>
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
        onSelect={(id) => openScript(id)}
        onCorridorSelect={(id) => setActiveCorridorId((current) => (current === id ? null : id))}
      />
      {!isPhone && toolbar}
      {showAncestry && selected && (
        <p className="origin-overlay-caption absolute left-3 top-3 z-10">Script ancestry · travel paths unknown</p>
      )}
      {isDesktop && legend}
      {isDesktop && corridorCard}
    </section>
  );

  const timeline = (
    <OriginTimeline
      year={year}
      onYear={setYear}
      playing={playing}
      onPlayingChange={setPlaying}
      summary={`${summary.origins} origins · ${summary.inUse} in use\n${summary.unpinned} unpinned`}
      compact={isPhone}
    />
  );

  const register = (
    <footer className="mt-6 border-t border-border pt-4">
      <h2 className="caption text-[9px]">Historical mapping register</h2>
      <p className="mt-1 max-w-[60rem] text-[0.9rem] leading-snug text-[var(--ink-mid)]">
        {mappedEntries.length} records are pinned: a named site where the record permits, a regional centroid where development was spread across an area, and a broad cultural zone where a single origin would overstate the evidence. {unpinnedEntries.length} are left unpinned. Corridors are ten curated transmission claims, drawn solid, dashed or dotted by evidence; ancestry hairlines show descent between scripts and say nothing about the route. The four ringed marks are the independent inventions of writing. Family colors follow an Okabe–Ito set chosen to stay distinct for red–green color vision; the family is always named in the list.
      </p>
      <VisibleTable year={listYear} />
    </footer>
  );

  return (
    <div className="atlas-leaf grain flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-[var(--vellum-deep)]/95 px-4 py-2.5 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[96rem] items-center gap-4">
          {isPhone ? (
            <Link href="/" className="caption inline-flex min-h-[2.75rem] items-center gap-1.5 hover:text-[var(--rubric)]">
              <ArrowLeft size={12} aria-hidden="true" /> The chart
            </Link>
          ) : (
            <PlateNav />
          )}
          <span className="caption ml-auto shrink-0 text-[9px]">
            {mappedEntries.length} pinned · {unpinnedEntries.length} unpinned
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[96rem] flex-1 flex-col px-4 pb-10 pt-4 sm:px-6">
        <div className="mb-3 flex flex-col gap-1 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
          <div>
            <div className="caption text-[9.5px]">Plate IV · geographic origins</div>
            <h1 className="mt-1 text-[1.75rem] leading-[1.02] sm:text-[2.2rem]">
              Places where writing <span className="text-[var(--rubric)]">took form</span>
            </h1>
          </div>
          <p className="max-w-[38rem] text-[0.92rem] leading-snug text-[var(--ink-mid)] lg:text-right">
            Where each script was developed or first securely attested, marked with its own first letter. Drag the years to watch writing spread; four origins are left unpinned where no honest point exists.
          </p>
        </div>

        {isDesktop ? (
          <div className="grid grid-cols-[minmax(0,1fr)_20rem] gap-5">
            <aside aria-label="Search, results and details" className="col-start-2 row-start-1 flex min-h-0 flex-col" style={{ height: 0, minHeight: "100%" }}>
              {search}
              <div className="origin-rail-scroll quire-scroll relative mt-3 min-h-0 flex-1 overflow-y-auto border-t border-border pt-2">
                {selected ? detail : results}
              </div>
            </aside>
            <div className="col-start-1 row-start-1 flex min-w-0 flex-col gap-3">
              {map}
              {timeline}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div>
              {search}
              <div className="mt-2">{results}</div>
            </div>
            <div className="flex flex-col gap-2">
              {isPhone && toolbar}
              {map}
            </div>
            {legend}
            {corridorCard}
            {timeline}
            {selected && <div className="border border-border bg-[var(--vellum)]/80 p-3">{detail}</div>}
          </div>
        )}
        {register}
      </main>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
    </div>
  );
}
