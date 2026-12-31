/**
 * The rail beside Plate III's map: search, the list of every script (the
 * keyboard path to all 164), the detail panel with dated ancestry, and the
 * named "Unpinned" group. Every map mark has its row here.
 */
import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, Search, X } from "lucide-react";
import { familyLabels, type Family } from "@/data";
import {
  FAMILY_ORDER,
  ancestorChain,
  atlasEntries,
  atlasFamilyColors,
  atlasFamilyGlow,
  childrenAt,
  formatYear,
  precisionWords,
  rootRelation,
  stateAt,
  yearStateText,
  type AtlasEntry,
} from "@/lib/origin-atlas";
import { currentTheme } from "@/lib/theme";

/** The map's own colors: brighter ones on the dark ground. */
const familyColor = (family: keyof typeof atlasFamilyColors) =>
  (currentTheme() === "midnight" ? atlasFamilyGlow : atlasFamilyColors)[family];

/* ── Glyph chip ────────────────────────────────────────────────────── */

export function GlyphChip({
  entry,
  renderable,
  size = 30,
  year,
}: {
  entry: AtlasEntry;
  renderable: Set<string> | null;
  size?: number;
  year?: number;
}) {
  const color = familyColor(entry.family);
  const state = year == null ? "in-use" : stateAt(entry, year);
  const show = !!entry.glyph && !!renderable?.has(entry.id);
  const precision = entry.precision;
  return (
    <span
      aria-hidden="true"
      className="relative inline-flex shrink-0 items-center justify-center rounded-full"
      style={{
        width: size,
        height: size,
        background: show ? (state === "out-of-use" ? "transparent" : "var(--disc)") : state === "out-of-use" ? "transparent" : color,
        border: `${precision === "broad" ? "1.5px dashed" : "1.5px solid"} ${color}`,
        boxShadow: precision === "region" ? `0 0 0 2px var(--disc), 0 0 0 3px ${color}` : undefined,
        opacity: state === "future" ? 0.45 : state === "out-of-use" ? 0.75 : 1,
      }}>
      {show && (
        <span
          style={{
            fontFamily: entry.font,
            color,
            fontSize: size * 0.5,
            lineHeight: 1,
            opacity: state === "out-of-use" ? 0.6 : 1,
          }}>
          {entry.glyph}
        </span>
      )}
    </span>
  );
}

/* ── Search ────────────────────────────────────────────────────────── */

export function OriginSearch({
  query,
  onQuery,
  family,
  onFamily,
  matchCount,
  total,
}: {
  query: string;
  onQuery: (value: string) => void;
  family: Family | "all";
  onFamily: (value: Family | "all") => void;
  matchCount: number;
  total: number;
}) {
  return (
    <div className="origin-search">
      <label htmlFor="origin-search" className="caption block text-[9.5px]">
        Find a script, place or language
      </label>
      <div className="relative mt-1">
        <Search size={14} aria-hidden="true" className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-faint)]" />
        <input
          id="origin-search"
          type="search"
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          placeholder="Brahmi, Crete, Tamil…"
          autoComplete="off"
          className="atlas-slip h-11 w-full pl-8 pr-9 text-[0.95rem]"
          aria-describedby="origin-search-count"
        />
        {query && (
          <button
            type="button"
            onClick={() => onQuery("")}
            aria-label="Clear search"
            className="absolute right-0.5 top-1/2 flex h-10 w-9 -translate-y-1/2 items-center justify-center text-[var(--ink-mid)] hover:text-[var(--rubric)]">
            <X size={14} />
          </button>
        )}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <label htmlFor="origin-family" className="caption shrink-0 text-[9.5px]">
          Family
        </label>
        <select
          id="origin-family"
          value={family}
          onChange={(event) => onFamily(event.target.value as Family | "all")}
          className="atlas-register h-9 min-w-0 flex-1 px-2">
          <option value="all">All families</option>
          {FAMILY_ORDER.map((id) => (
            <option key={id} value={id}>
              {familyLabels[id]}
            </option>
          ))}
        </select>
        {family !== "all" && (
          <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full" style={{ background: familyColor(family) }} />
        )}
      </div>
      <p id="origin-search-count" role="status" className="caption mt-2 text-[9px]">
        {matchCount === total ? `${total} scripts` : `${matchCount} of ${total} scripts match`}
      </p>
    </div>
  );
}

/* ── Results list ──────────────────────────────────────────────────── */

/** Focus a script's row, waiting a few frames for the list to mount (on wide
    screens it replaces the detail panel). */
export function focusResultRow(id: string) {
  let tries = 0;
  const attempt = () => {
    const button = document.querySelector<HTMLButtonElement>(`[data-row="${CSS.escape(id)}"]`);
    if (button) {
      button.focus();
      button.scrollIntoView({ block: "nearest" });
    } else if (tries++ < 30) requestAnimationFrame(attempt);
  };
  requestAnimationFrame(attempt);
}

export interface OriginResultsHandle {
  focusRow: (id: string) => void;
}

export const OriginResults = forwardRef<
  OriginResultsHandle,
  {
    ids: Set<string> | null;
    year: number;
    selectedId: string | null;
    renderable: Set<string> | null;
    onSelect: (id: string) => void;
    className?: string;
  }
>(function OriginResults({ ids, year, selectedId, renderable, onSelect, className = "" }, ref) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const pinned = useMemo(() => atlasEntries.filter((entry) => entry.mapped && (!ids || ids.has(entry.id))), [ids]);
  const unpinned = useMemo(() => atlasEntries.filter((entry) => !entry.mapped && (!ids || ids.has(entry.id))), [ids]);
  const flat = useMemo(() => [...pinned, ...unpinned].map((entry) => entry.id), [pinned, unpinned]);
  const [rovingId, setRovingId] = useState<string | null>(null);
  const current = rovingId && flat.includes(rovingId) ? rovingId : selectedId && flat.includes(selectedId) ? selectedId : flat[0];

  const focusId = (id: string) => {
    setRovingId(id);
    const button = listRef.current?.querySelector<HTMLButtonElement>(`[data-row="${CSS.escape(id)}"]`);
    button?.focus();
    button?.scrollIntoView({ block: "nearest" });
  };
  useImperativeHandle(ref, () => ({ focusRow: focusResultRow }));

  const onKey = (event: React.KeyboardEvent, id: string) => {
    const index = flat.indexOf(id);
    let next = -1;
    if (event.key === "ArrowDown") next = Math.min(flat.length - 1, index + 1);
    else if (event.key === "ArrowUp") next = Math.max(0, index - 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = flat.length - 1;
    else if (event.key === "PageDown") next = Math.min(flat.length - 1, index + 8);
    else if (event.key === "PageUp") next = Math.max(0, index - 8);
    if (next < 0) return;
    event.preventDefault();
    focusId(flat[next]);
  };

  const row = (entry: AtlasEntry) => {
    const state = stateAt(entry, year);
    const note = yearStateText(entry, year);
    const selected = entry.id === selectedId;
    return (
      <li key={entry.id}>
        <button
          type="button"
          data-row={entry.id}
          tabIndex={entry.id === current ? 0 : -1}
          aria-current={selected ? "true" : undefined}
          onClick={() => onSelect(entry.id)}
          onFocus={() => setRovingId(entry.id)}
          onKeyDown={(event) => onKey(event, entry.id)}
          className={`origin-row flex w-full items-center gap-2.5 px-2 py-1.5 text-left ${selected ? "is-selected" : ""} ${state === "future" ? "is-future" : ""}`}>
          <GlyphChip entry={entry} renderable={renderable} size={28} year={year} />
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-2">
              <span className="min-w-0 flex-1 truncate text-[0.98rem] leading-tight">{entry.node.name}</span>
              <span className="caption-tight shrink-0 text-[10px] text-[var(--ink-mid)]">{formatYear(entry.start)}</span>
            </span>
            <span className="caption-tight flex items-baseline gap-2 text-[10px] text-[var(--ink-faint)]">
              <span className="min-w-0 flex-1 truncate">
                {familyLabels[entry.family]} · {precisionWords[entry.precision].short.toLowerCase()}
              </span>
              {state !== "in-use" && (
                <span className="shrink-0 italic">
                  {state === "future" ? "not yet" : "out of use"}
                  {note && <span className="sr-only"> ({note})</span>}
                </span>
              )}
            </span>
          </span>
        </button>
      </li>
    );
  };

  return (
    <div ref={listRef} className={`origin-results relative ${className}`}>
      <p id="origin-results-help" className="sr-only">
        Arrow keys move through the list; Enter opens a script.
      </p>
      <h2 className="caption px-2 pb-1 text-[9.5px]">Origins on the map · oldest first</h2>
      <ul aria-describedby="origin-results-help" className="flex flex-col">
        {pinned.map(row)}
      </ul>
      {pinned.length === 0 && <p className="px-2 py-2 text-[0.9rem] italic text-[var(--ink-faint)]">No mapped script matches.</p>}
      <h2 className="caption mt-3 border-t border-border px-2 pb-1 pt-3 text-[9.5px]" id="unpinned-heading">
        Unpinned · {unpinned.length}
      </h2>
      <p className="px-2 pb-1.5 text-[0.82rem] italic leading-snug text-[var(--ink-faint)]">
        Withheld from the map: no single point can be named honestly.
      </p>
      <ul aria-labelledby="unpinned-heading" className="flex flex-col">
        {unpinned.map(row)}
      </ul>
    </div>
  );
});

/* ── Detail panel ──────────────────────────────────────────────────── */

export function OriginDetail({
  entry,
  year,
  renderable,
  showAncestry,
  onToggleAncestry,
  onSelect,
  onClose,
  headingRef,
}: {
  entry: AtlasEntry;
  year: number;
  renderable: Set<string> | null;
  showAncestry: boolean;
  onToggleAncestry: () => void;
  onSelect: (id: string) => void;
  onClose: () => void;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const chain = ancestorChain(entry.id);
  const relation = rootRelation(entry.id);
  const { shown, later } = childrenAt(entry.id, year);
  const note = yearStateText(entry, year);
  const offMap = [entry, ...chain.map((step) => step.entry)].filter(
    (candidate) => candidate.precision === "broad" || candidate.precision === "withheld",
  );
  const origin = entry.origin;
  return (
    <article aria-labelledby="origin-detail-title" className="origin-detail">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={onClose} className="caption inline-flex min-h-[2.25rem] items-center gap-1.5 text-[9.5px] hover:text-[var(--rubric)]">
          <ArrowLeft size={12} aria-hidden="true" /> All origins
        </button>
        <Link href={`/?script=${entry.id}`} className="caption border-b border-border pb-px text-[9.5px] hover:border-[var(--rubric)] hover:text-[var(--rubric)]">
          Open in the chart
        </Link>
      </div>
      <div className="mt-2 flex items-start gap-3">
        <GlyphChip entry={entry} renderable={renderable} size={48} year={year} />
        <div className="min-w-0">
          <h2 id="origin-detail-title" ref={headingRef} tabIndex={-1} className="text-[1.6rem] leading-[1.05]">
            {entry.node.name}
          </h2>
          <p className="caption-tight mt-1 text-[10.5px]">
            {entry.node.period} · {familyLabels[entry.family]}
          </p>
        </div>
      </div>
      {note && (
        <p className="mt-2 border-l-2 border-[var(--rubric)] pl-2 text-[0.88rem] italic leading-snug text-[var(--ink-mid)]">
          {stateAt(entry, year) === "future"
            ? `Not yet on the map at ${formatYear(year)}: it ${note}.`
            : `Hollow on the map: ${note}${entry.end != null ? ` (in use until ${formatYear(entry.end)})` : ""}.`}
        </p>
      )}
      <dl className="origin-facts mt-3">
        <dt>Origin</dt>
        <dd>{origin?.label ?? "Not recorded"}</dd>
        <dt>Precision</dt>
        <dd>
          <strong className="font-medium">{precisionWords[entry.precision].short}</strong>: {precisionWords[entry.precision].long}
        </dd>
        <dt>In use</dt>
        <dd>{entry.end == null ? "Still written" : `Until about ${formatYear(entry.end)}`}</dd>
      </dl>
      {origin?.note && <p className="mt-2 text-[0.88rem] leading-snug text-[var(--ink-mid)]">{origin.note}</p>}
      {origin?.source && (
        <a href={origin.source} target="_blank" rel="noopener noreferrer" className="caption mt-1.5 inline-block border-b border-border pb-px text-[9px] hover:border-[var(--rubric)] hover:text-[var(--rubric)]">
          Origin source<span className="sr-only"> (opens in a new tab)</span> ↗
        </a>
      )}

      <section aria-labelledby="ancestry-title" className="mt-4 border-t border-border pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="ancestry-title" className="caption !text-[var(--ink-mid)] text-[9.5px]">
            Ancestry
          </h3>
          {chain.length > 0 && (
            <button
              type="button"
              aria-pressed={showAncestry}
              onClick={onToggleAncestry}
              className={`origin-toggle ${showAncestry ? "is-on" : ""}`}>
              {showAncestry ? "Hide ancestry on map" : "Show ancestry on map"}
            </button>
          )}
        </div>
        <ol className="origin-chain mt-2">
          <li className="origin-chain-self">
            <span className="text-[0.95rem] font-medium">{entry.node.name}</span>
            <span className="caption-tight ml-1.5 text-[10px] text-[var(--ink-faint)]">{formatYear(entry.start)}</span>
          </li>
          {chain.map((step) => (
            <li key={step.entry.id}>
              <span className="origin-chain-edge">{step.certainty === "stimulus" ? "inspired by" : `${step.certainty} descent from`}</span>
              <button type="button" onClick={() => onSelect(step.entry.id)} className="origin-chain-link">
                {step.entry.node.name}
              </button>
              <span className="caption-tight ml-1.5 text-[10px] text-[var(--ink-faint)]">
                {formatYear(step.entry.start)} · {precisionWords[step.entry.precision].short}
              </span>
            </li>
          ))}
        </ol>
        {relation && <p className="mt-2 text-[0.85rem] italic leading-snug text-[var(--ink-faint)]">{chain.length ? "Its root: " : "This script: "}{relation}.</p>}
        {showAncestry && chain.length > 0 && (
          <p className="mt-1.5 text-[0.8rem] leading-snug text-[var(--ink-faint)]">
            On the map: script ancestry only; the hairlines are not travel paths.
            {offMap.length > 0 && ` Legs touching ${offMap.map((candidate) => candidate.node.name).join(", ")} (broad or unpinned) stay in this list.`}
          </p>
        )}
      </section>

      <section aria-labelledby="descendants-title" className="mt-4 border-t border-border pt-3">
        <h3 id="descendants-title" className="caption !text-[var(--ink-mid)] text-[9.5px]">
          Direct descendants {year >= 2025 ? "" : `by ${formatYear(year)}`}
        </h3>
        {shown.length ? (
          <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
            {shown.map((child) => (
              <li key={child.id}>
                <button type="button" onClick={() => onSelect(child.id)} className="origin-chain-link">
                  {child.node.name}
                </button>
                <span className="caption-tight ml-1 text-[10px] text-[var(--ink-faint)]">{formatYear(child.start)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-[0.86rem] italic text-[var(--ink-faint)]">None {later.length ? "yet" : "recorded"}.</p>
        )}
        {later.length > 0 && (
          <p className="mt-1 text-[0.82rem] text-[var(--ink-faint)]">
            {later.length} more after {formatYear(year)}: {later.map((child) => child.node.name).join(", ")}.
          </p>
        )}
      </section>
    </article>
  );
}

/* ── Plain table for the year ──────────────────────────────────────── */

export function VisibleTable({ year }: { year: number }) {
  const [open, setOpen] = useState(false);
  const rows = atlasEntries.filter((entry) => entry.start <= year);
  return (
    <details className="origin-table mt-4" onToggle={(event) => setOpen((event.target as HTMLDetailsElement).open)}>
      <summary className="caption cursor-pointer text-[9.5px] hover:text-[var(--rubric)]">
        Table of the {rows.length} scripts begun {year >= 2025 ? "by today" : `by ${formatYear(year)}`}
      </summary>
      {open && (
        <div className="quire-scroll mt-2 max-h-[28rem] overflow-auto" tabIndex={0} role="region" aria-label="Table of scripts begun by the chosen year">
          <table className="w-full text-left text-[0.86rem]">
            <caption className="sr-only">Scripts whose recorded start is at or before {formatYear(year)}</caption>
            <thead>
              <tr>
                <th scope="col">Script</th>
                <th scope="col">Began</th>
                <th scope="col">Origin</th>
                <th scope="col">Precision</th>
                <th scope="col">At {formatYear(year)}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((entry) => (
                <tr key={entry.id}>
                  <th scope="row" className="font-normal">{entry.node.name}</th>
                  <td>{formatYear(entry.start)}</td>
                  <td>{entry.origin?.label ?? "—"}</td>
                  <td>{precisionWords[entry.precision].short}</td>
                  <td>{stateAt(entry, year) === "out-of-use" ? "out of use" : "in use"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </details>
  );
}
