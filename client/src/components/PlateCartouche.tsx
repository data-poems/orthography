import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { scriptById } from "@/data";

/** What the space beside the wheel allows, from everything to the title alone. */
const ALL = 0;
const NO_PLACES = 1;
const NO_NOTE = 2;
const TITLE = 3;

const FOUR = [
  { id: "cuneiform", place: "Mesopotamia", year: "c. 3400 BC" },
  { id: "egyptian-hieroglyphs", place: "Egypt", year: "c. 3250 BC" },
  { id: "oracle-bone", place: "China", year: "c. 1250 BC" },
  { id: "zapotec", place: "Mesoamerica", year: "c. 500 BC" },
];

export default function PlateCartouche({
  onSelect,
  activeId,
  corpusCount,
}: {
  onSelect: (id: string) => void;
  activeId: string | null;
  corpusCount: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [{ w, h, fit }, setSpace] = useState({ w: 0, h: 0, fit: ALL });

  // Start again from everything when the plate changes size or its type arrives.
  useLayoutEffect(() => {
    const plate = box.current?.offsetParent;
    if (!plate) return;
    let live = true;
    const start = () => live && setSpace({ w: plate.clientWidth, h: plate.clientHeight, fit: ALL });
    start();
    const ro = new ResizeObserver(start);
    ro.observe(plate);
    document.fonts?.ready.then(start);
    return () => {
      live = false;
      ro.disconnect();
    };
  }, []);

  // The wheel's rim is a circle 32px inside the shorter side, with the branch
  // names just outside it. Drop one thing at a time until no line of words
  // reaches them, or the sentence at the foot of the plate.
  useLayoutEffect(() => {
    const main = box.current?.offsetParent;
    const plate = main?.getBoundingClientRect();
    if (!plate || !w || fit === TITLE) return;
    const cx = plate.left + w / 2;
    const cy = plate.top + h / 2;
    const rim = Math.min(w, h) / 2 - 12;
    const foot = (main!.querySelector("[data-plate-foot]")?.getBoundingClientRect().top ?? Infinity) - 8;
    const crosses = Array.from(box.current!.querySelectorAll("[data-beside]")).some((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return Array.from(range.getClientRects()).some((r) =>
        r.bottom > foot || Math.hypot(cx - Math.min(cx, r.right), cy - Math.max(r.top, Math.min(cy, r.bottom))) < rim);
    });
    if (crosses) setSpace((now) => ({ ...now, fit: now.fit + 1 }));
  }, [w, h, fit]);

  return (
    <div ref={box} className="pointer-events-none absolute left-7 top-6 max-w-[19.5rem]">
      <div
        className="settle pointer-events-auto"
        style={{ ["--delay" as string]: "260ms" }}>
        {/* Wordmark set as the plate's own signature, not a header bar. */}
        <Link href="/" className="group mb-3 flex items-center gap-2.5">
          <span
            className="text-[0.72rem] uppercase leading-none group-hover:text-[var(--rubric)]"
            style={{
              fontFamily: "var(--font-mono)",
              letterSpacing: "0.2em",
              transition: "color 160ms var(--ease-out)",
            }}>
            The Tree of Writing
          </span>
        </Link>
        <div className="caption mb-1 text-[10px]">
          Plate I · radial genealogy · {corpusCount} scripts
        </div>
        <h1 className="text-[1.78rem] leading-[1.06]">
          The descent of the
          <br />
          world's writing systems
        </h1>
        <div className={`field-rule mt-2.5 ${fit === ALL ? "w-full" : "w-[13.5rem]"}`} />
      </div>

      {fit < TITLE && <div
        className="settle pointer-events-auto mt-3"
        style={{ ["--delay" as string]: "420ms" }}>
        <div className="caption mb-1.5 text-[10px]">
          <span className="mr-1.5 text-[var(--rubric)]">¶</span>
          Invented from nothing
        </div>
        <ul data-beside className={`grid gap-[3px] ${fit === ALL ? "" : "w-[13.5rem]"}`}>
          {FOUR.map((f) => {
            const s = scriptById.get(f.id);
            if (!s) return null;
            const on = activeId === f.id;
            return (
              <li key={f.id}>
                <button
                  onClick={() => onSelect(f.id)}
                  className="group flex min-h-6 w-full items-baseline gap-2 border-l-2 pl-2 text-left"
                  style={{
                    borderColor: on ? "var(--rubric)" : "transparent",
                    transition: "border-color 160ms var(--ease-out)",
                  }}>
                  {fit === ALL && <span
                    className="w-[5.6rem] shrink-0 text-[12.5px] italic leading-tight text-[var(--ink-faint)]">
                    {f.place}
                  </span>}
                  <span
                    className="text-[14.5px] leading-tight group-hover:text-[var(--rubric)]"
                    style={{ color: on ? "var(--rubric)" : undefined }}>
                    {s.name}
                  </span>
                  <span className="caption ml-auto shrink-0 text-[9.5px]">
                    {f.year}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {fit < NO_NOTE && <p data-beside className={`gloss mt-2.5 text-[12.5px] italic leading-snug text-[var(--ink-faint)] ${fit === ALL ? "" : "w-[13.5rem]"}`}>
          Whether Egypt invented or inherited the idea is still argued. Everything
          on the outer rings was learned from something already written.
        </p>}
      </div>}
    </div>
  );
}
