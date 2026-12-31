/**
 * "How to read this map" for Where scripts began: the key to the marks, the
 * corridor filters and list, the mapping register and the plain table. None
 * of it sits on the page; the map stands alone until a reader asks.
 */
import type { ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { VisibleTable } from "@/components/OriginRail";
import { transmissionRoutes, type RouteEvidence } from "@/data/routes";
import { mappedEntries, unpinnedEntries } from "@/lib/origin-atlas";

export const evidenceOptions: { id: RouteEvidence; label: string; gloss: string; dash: string }[] = [
  { id: "attested", label: "Attested", gloss: "documented transmission", dash: "" },
  { id: "probable", label: "Proposed", gloss: "qualified proposal", dash: "6 4" },
  { id: "adaptation", label: "Adapted", gloss: "cultural adaptation", dash: "1.5 3.2" },
];

type MarkKind = "site" | "region" | "broad" | "hollow" | "hearth" | "cluster";

function MarkSample({ kind }: { kind: MarkKind }) {
  const ink = "var(--ink-mid)";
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
          <circle cx="4" cy="2.4" r="8.5" fill="var(--vellum)" stroke={ink} strokeOpacity="0.4" />
          <circle cx="2" cy="1.2" r="8.5" fill="var(--vellum)" stroke={ink} strokeOpacity="0.4" />
        </>
      )}
      {kind === "hearth" && <circle r="13.5" fill="none" stroke={ink} strokeWidth="0.9" opacity="0.6" />}
      {kind !== "broad" && (
        <>
          <circle
            r="8.5"
            fill={kind === "hollow" ? "none" : "var(--disc)"}
            stroke={ink}
            strokeWidth={kind === "hollow" ? 1 : 1.4}
            opacity={kind === "hollow" ? 0.6 : 1}
          />
          <text y="4" textAnchor="middle" fontSize="11" fontFamily="var(--font-body)" fill={ink} opacity={kind === "hollow" ? 0.55 : 1}>
            a
          </text>
        </>
      )}
      {kind === "cluster" && (
        <>
          <rect x="1" y="-14" width="13" height="10" rx="5" fill="var(--ink)" />
          <text x="7.5" y="-6.6" textAnchor="middle" fontSize="7" fontFamily="var(--font-mono)" fill="var(--disc)">
            9
          </text>
        </>
      )}
    </svg>
  );
}

const MARKS: [MarkKind, string, string][] = [
  ["site", "Site", "A named place where the record permits one."],
  ["region", "Region", "A centroid where development was spread across an area."],
  ["broad", "Broad zone", "A cultural zone where a single point would overstate the evidence."],
  ["hollow", "Hollow", "The script had fallen out of use by the chosen year."],
  ["cluster", "Cluster", "Several origins close together; select it to zoom into the region."],
  ["hearth", "Ring", "One of the four independent inventions of writing."],
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-5 border-t border-border pt-3">
      <h3 className="caption mb-2 text-[10px]">{title}</h3>
      {children}
    </section>
  );
}

export default function OriginHelp({
  open,
  onOpenChange,
  year,
  corridorEvidence,
  onToggleEvidence,
  activeCorridorId,
  onCorridor,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  year: number;
  corridorEvidence: Set<RouteEvidence>;
  onToggleEvidence: (evidence: RouteEvidence) => void;
  activeCorridorId: string | null;
  onCorridor: (id: string) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="grain max-w-2xl border-border bg-card"
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          document.querySelector<HTMLElement>('button[aria-label="How to read this map"]')?.focus();
        }}>
        <DialogHeader>
          <DialogTitle className="text-[1.6rem] leading-tight">How to read this map</DialogTitle>
          <DialogDescription className="text-[14.5px] italic text-[var(--ink-mid)]">
            Where each script was developed or first securely attested, marked with its own first letter.
          </DialogDescription>
        </DialogHeader>

        <div className="quire-scroll max-h-[64vh] overflow-y-auto pr-1 text-[15px] leading-[1.6]">
          <p>
            Drag the years along the foot of the map, or press Play, to watch writing spread. Select a mark for its
            record; search finds any script, place or language, including the {unpinnedEntries.length} left unpinned
            where no honest point exists.
          </p>

          <Section title="The marks">
            <dl className="grid gap-1.5">
              {MARKS.map(([kind, term, gloss]) => (
                <div key={kind} className="grid grid-cols-[2rem_6.5rem_1fr] items-center gap-x-2">
                  <MarkSample kind={kind} />
                  <dt className="caption-tight text-[10.5px] uppercase tracking-[0.09em]">{term}</dt>
                  <dd className="text-[14px] leading-snug text-[var(--ink-mid)]">{gloss}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-[14px] text-[var(--ink-mid)]">
              Ancestry hairlines, shown from a script's record, trace descent between scripts and say nothing about
              the route. Family colors follow an Okabe–Ito set chosen to stay distinct for red–green color vision;
              each record names its family.
            </p>
          </Section>

          <Section title="Corridors">
            <p className="text-[14px] text-[var(--ink-mid)]">
              Each line has its own evidence. Filter the lines by type, or open a corridor to read the sources for all its comparisons.
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {evidenceOptions.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onToggleEvidence(option.id)}
                  aria-pressed={corridorEvidence.has(option.id)}
                  title={option.gloss}
                  className={`origin-chip ${corridorEvidence.has(option.id) ? "" : "is-off"}`}>
                  <svg width="18" height="6" aria-hidden="true">
                    <line x1="1" y1="3" x2="17" y2="3" stroke="currentColor" strokeWidth="1.5" strokeDasharray={option.dash || undefined} strokeLinecap="round" />
                  </svg>
                  {option.label}
                </button>
              ))}
            </div>
            <ul className="mt-2 flex flex-col">
              {transmissionRoutes
                .filter((route) => route.evidence.some((kind) => corridorEvidence.has(kind)))
                .map((route) => (
                  <li key={route.id}>
                    <button
                      type="button"
                      aria-pressed={activeCorridorId === route.id}
                      onClick={() => onCorridor(route.id)}
                      className="origin-chain-link text-left text-[0.9rem]">
                      {route.label}
                    </button>
                    <span className="caption-tight ml-1.5 text-[9px] text-[var(--ink-faint)]">
                      {evidenceOptions.filter((option) => route.evidence.includes(option.id) && corridorEvidence.has(option.id)).map((option) => option.label).join(" + ")}
                    </span>
                  </li>
                ))}
            </ul>
          </Section>

          <Section title="The register">
            <p className="text-[14px] text-[var(--ink-mid)]">
              {mappedEntries.length} records are pinned and {unpinnedEntries.length} are left unpinned. Each record
              cites its source.
            </p>
            <VisibleTable year={year} />
          </Section>

          <p className="mt-4 text-[14px] text-[var(--ink-faint)]">
            Keyboard: <span style={{ fontFamily: "var(--font-mono)" }}>/</span> to search,{" "}
            <span style={{ fontFamily: "var(--font-mono)" }}>?</span> for this note,{" "}
            <span style={{ fontFamily: "var(--font-mono)" }}>Esc</span> to close a record. Drag to pan, scroll to zoom.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
