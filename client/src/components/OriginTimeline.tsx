/**
 * "Origins by year": a native range input over a quiet per-century histogram.
 * The histogram is context only (no brush); the slider is the control. Play
 * never starts on its own; under reduced motion it steps through eras.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import {
  CENTURY_BINS,
  FAMILY_ORDER,
  PLAY_ERAS,
  YEAR_MAX,
  YEAR_MIN,
  YEAR_STEP,
  atlasFamilyColors,
  formatYear,
} from "@/lib/origin-atlas";

const SPAN = YEAR_MAX - YEAR_MIN;
const TICKS = [-3000, -2000, -1000, 0, 1000, 2000];
const COMPACT_TICKS = [-3000, -1000, 1000];
const PLAY_MS = 24000;

export default function OriginTimeline({
  year,
  onYear,
  playing,
  onPlayingChange,
  summary,
  compact = false,
}: {
  year: number;
  onYear: (year: number) => void;
  playing: boolean;
  onPlayingChange: (playing: boolean) => void;
  summary: string;
  compact?: boolean;
}) {
  const yearRef = useRef(year);
  yearRef.current = year;
  const [reduced, setReduced] = useState(
    () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const query = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!query) return;
    const update = () => setReduced(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  /* Playback: a continuous sweep, or discrete eras under reduced motion. */
  useEffect(() => {
    if (!playing) return;
    const start = yearRef.current >= YEAR_MAX ? YEAR_MIN : yearRef.current;
    if (start !== yearRef.current) onYear(start);
    if (reduced) {
      let index = PLAY_ERAS.findIndex((era) => era > start);
      if (index < 0) index = PLAY_ERAS.length - 1;
      const timer = window.setInterval(() => {
        onYear(PLAY_ERAS[index]);
        if (index >= PLAY_ERAS.length - 1) {
          window.clearInterval(timer);
          onPlayingChange(false);
        }
        index++;
      }, 1400);
      return () => window.clearInterval(timer);
    }
    let frame = 0;
    let t0 = 0;
    const tick = (now: number) => {
      if (!t0) t0 = now;
      const next = start + ((now - t0) / PLAY_MS) * SPAN;
      if (next >= YEAR_MAX) {
        onYear(YEAR_MAX);
        onPlayingChange(false);
        return;
      }
      onYear(Math.round(next));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, reduced]);

  const maxBin = useMemo(() => Math.max(...CENTURY_BINS.map((bin) => bin.total)), []);
  const height = compact ? 34 : 40;
  const position = (value: number) => ((value - YEAR_MIN) / SPAN) * 100;
  const sliderValue = Math.round((year - YEAR_MIN) / YEAR_STEP) * YEAR_STEP + YEAR_MIN;

  return (
    <section aria-labelledby="origins-by-year" className="origin-timeline">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 id="origins-by-year" className="caption !text-[var(--ink-mid)] text-[10px]">
          Origins by year
        </h2>
        <p id="origins-by-year-note" className="text-[0.82rem] italic leading-snug text-[var(--ink-faint)]">
          Shows scripts whose recorded start is at or before the year; a hollow disc has fallen out of use by then.
        </p>
      </div>
      <div className={`mt-2 flex items-center gap-3 sm:gap-4 ${compact ? "flex-wrap" : ""}`}>
        <div className={`relative min-w-0 flex-1 ${compact ? "basis-full" : ""}`}>
          <svg
            aria-hidden="true"
            className="block w-full"
            height={height}
            viewBox={`0 0 1000 ${height}`}
            preserveAspectRatio="none">
            {CENTURY_BINS.map((bin) => {
              const x = (position(bin.from) / 100) * 1000;
              const w = (100 / SPAN) * 1000 - 1.2;
              let y = height;
              const after = bin.from > year;
              return (
                <g key={bin.from} opacity={after ? 0.22 : 0.85}>
                  {FAMILY_ORDER.map((family) => {
                    const count = bin.counts[family] ?? 0;
                    if (!count) return null;
                    const h = (count / maxBin) * (height - 4);
                    y -= h;
                    return <rect key={family} x={x} y={y} width={w} height={h} fill={atlasFamilyColors[family]} />;
                  })}
                </g>
              );
            })}
          </svg>
          <input
            type="range"
            min={YEAR_MIN}
            max={YEAR_MAX}
            step={YEAR_STEP}
            value={sliderValue}
            onChange={(event) => {
              if (playing) onPlayingChange(false);
              onYear(Number(event.target.value));
            }}
            aria-labelledby="origins-by-year"
            aria-describedby="origins-by-year-note"
            aria-valuetext={formatYear(year)}
            className="origin-range block w-full"
          />
          <div className="relative mt-0.5 h-4" aria-hidden="true">
            {(compact ? COMPACT_TICKS : TICKS).map((tick) => (
              <span
                key={tick}
                className="caption absolute -translate-x-1/2 whitespace-nowrap text-[8.5px]"
                style={{ left: `${position(tick)}%` }}>
                {tick === 0 ? "1 CE" : formatYear(tick)}
              </span>
            ))}
          </div>
        </div>
        <div className={compact ? "flex flex-1 items-baseline gap-3" : "w-[11.5rem] shrink-0 text-right"}>
          <div className="font-[var(--font-display)] text-[1.55rem] font-semibold leading-none sm:text-[1.8rem]" aria-hidden="true">
            {formatYear(year)}
          </div>
          <div className="caption mt-1 whitespace-pre-line text-[8.5px] leading-tight" aria-hidden="true">
            {summary}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onPlayingChange(!playing)}
          aria-label={playing ? "Pause" : "Play through the years"}
          className="origin-play flex h-11 w-11 shrink-0 items-center justify-center border border-border bg-[var(--vellum)] text-[var(--ink-mid)] hover:text-[var(--rubric)]">
          {playing ? <Pause size={16} /> : <Play size={16} />}
        </button>
      </div>
    </section>
  );
}
