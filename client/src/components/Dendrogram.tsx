/**
 * The tree is the page's illumination. Ink hierarchy carries structure;
 * vermilion marks ONLY the attended descent line. Hovering lifts a node and
 * illuminates its full lineage to the root, as a reader traces with a finger.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  allScripts,
  ancestryOf,
  descendantsOf,
  familyColors,
  familyLabels,
  scriptById,
  type ScriptNode,
} from "@/data";
import {
  buildLayout,
  influenceArcs,
  labelTransform,
  radialElbow,
  type LaidOutLink,
  type LaidOutNode,
} from "@/lib/tree-layout";
import { ROOT_ID, divideBelow, sharedBy, trailOf, upOf } from "@/lib/branch";
import { forgetSpecimenScales, shortSpecimen, specimenOf, specimenScale } from "@/lib/specimen";

export interface DendrogramProps {
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** The script in the middle of the wheel; the whole tree when absent. */
  focusId?: string;
  /** Open a branch as the whole wheel. Without it the wheel never changes. */
  onOpen?: (id: string) => void;
  /** Ids that pass the current filters. Non-matches fade to ghost ink. */
  /** null: no filter is set. An empty set: nothing matched. */
  matchIds: Set<string> | null;
  /** Timeline cutoff year; nodes originating later are dimmed. */
  cutoffYear: number | null;
  showInfluences: boolean;
  showLabels: boolean;
  animate: boolean;
  /** Phone: enlarge hit targets, drop hover annotation, tighten the fit. */
  compact?: boolean;
}

const TAU = Math.PI * 2;
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
const turn = (a: number) => ((a % TAU) + TAU) % TAU;
/** Every specimen on the wheel stands this tall, in screen pixels of type. */
const SPECIMEN_PX = 14;
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV"];

export default function Dendrogram({
  selectedId,
  onSelect,
  focusId = ROOT_ID,
  onOpen,
  matchIds,
  cutoffYear,
  showInfluences,
  showLabels,
  animate,
  compact = false,
}: DendrogramProps) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [tip, setTip] = useState<{ x: number; y: number; node: ScriptNode } | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  /** Which branch of the open wheel the arrow keys are on. */
  const [cursor, setCursor] = useState(-1);
  /** The branch under the pointer or the arrow keys, tinted before it opens. */
  const [overBranch, setOverBranch] = useState<string | null>(null);
  const [overName, setOverName] = useState(false);

  const layout = useMemo(() => buildLayout(focusId), [focusId]);
  const arcs = useMemo(() => influenceArcs(layout.byId), [layout]);
  const atRoot = layout.focusId === ROOT_ID;
  const upId = upOf(layout.focusId);
  const trail = useMemo(() => trailOf(layout.focusId), [layout]);
  /** What the arrow keys step through: the scripts one generation out. */
  const branches = useMemo(
    () => layout.nodes.filter((n) => n.parentId === layout.focusId).sort((a, b) => a.angle - b.angle),
    [layout],
  );
  /** The first-generation branch each script on the wheel belongs to. */
  const branchOf = useMemo(() => {
    const out = new Map<string, LaidOutNode>();
    for (const n of layout.nodes) {
      let cur: LaidOutNode | undefined = n;
      while (cur && cur.parentId && cur.parentId !== layout.focusId) cur = layout.byId.get(cur.parentId);
      if (cur && cur.parentId === layout.focusId) out.set(n.data.id, cur);
    }
    return out;
  }, [layout]);

  useEffect(() => {
    setCursor(-1);
    setOverBranch(null);
    setOverName(false);
    setHoverId(null);
    setTip(null);
  }, [layout]);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => setSize({ w: box.clientWidth, h: box.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
  }, []);

  /**
   * The wheel is fitted to the space it has, and that fit decides what is
   * written. Every rim script is named when a line of type fits in its share
   * of the rim; otherwise only the larger parts are named and a branch has to
   * be opened to read its scripts. Type is set in screen pixels, so it reads
   * the same on the whole tree as on a branch of five.
   */
  const [fontsSeen, setFontsSeen] = useState(0);
  const view = useMemo(() => {
    const w = size.w || 800;
    // On a phone the sheet for a chosen script covers the lower part of the screen.
    // The trail of names above an open branch keeps a line to itself.
    const top = layout.focusId === ROOT_ID ? 0 : compact ? 38 : 40;
    const h = (size.h || 600) * (compact && selectedId ? 0.56 : 1) - top;
    const half = Math.min(w, h) / 2;
    const band = compact ? 24 : 32;
    const R = layout.rim;
    // The longest name is measured as it will be set, so the wheel gives up
    // no more of its width than that name takes.
    let longest = 0;
    const pen = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
    if (pen) {
      const face = getComputedStyle(document.documentElement).getPropertyValue("--font-body").trim() || "serif";
      pen.font = `500 100px ${face}`;
    }
    for (const n of layout.nodes) {
      if (!n.terminal) continue;
      const em = pen ? pen.measureText(n.data.name).width / 100 : n.data.name.length * 0.56;
      if (em > longest) longest = em;
    }
    const MAX = 1.5;
    let k = Math.min((half - band - 8) / R, MAX);
    let names = false;
    let namePx = 0;
    let room = 0;
    let uncut = false;
    // Whole names first, at any size that reads; cut names only when the
    // wheel is too full to give the longest one its length.
    const sizes = compact ? [12, 11] : [13, 12, 11, 10];
    const tries = [
      ...sizes.filter((px) => px >= 11).map((px) => [px, 1] as const),
      ...sizes.map((px) => [px, 0] as const),
    ];
    for (const [px, whole] of tries) {
      const full = longest * px * 1.04 + 16;
      // A phone keeps the tree itself the larger part of the wheel.
      const reserve = Math.min(full, half * (compact ? (whole ? 0.5 : 0.42) : whole ? 0.6 : 0.36));
      if (whole && reserve < full) continue;
      const kk = Math.min((half - band - reserve) / R, MAX);
      // A phone has no room for cut names packed line on line: there the rim
      // is named only when the names have air, and the parts are named on the
      // rim's arcs until a branch is small enough to read.
      if (compact && layout.step * R * kk < px * (whole ? 1.5 : 1.8)) continue;
      if (kk > 0 && layout.step * R * kk >= px * 1.04) {
        names = true;
        namePx = px;
        room = reserve - 14;
        uncut = whole === 1;
        k = kk;
        break;
      }
    }
    k = Math.max(k, 0.05);
    return { k, names, namePx, room, uncut, cx: w / 2, cy: top + h / 2, edge: R + (names ? room + 14 : 8) / k, type: (compact ? 13 : 15) / k };
  }, [size, layout, compact, selectedId, fontsSeen]);
  const k = view.k;
  /** Screen pixels as drawing units. */
  const px = (v: number) => v / k;

  /* Script fonts arrive as they are first used; measure the specimens again then. */
  useEffect(() => {
    const fonts = document.fonts;
    if (!fonts?.addEventListener) return;
    let timer = 0;
    const done = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        forgetSpecimenScales();
        setFontsSeen((n) => n + 1);
      }, 120);
    };
    fonts.addEventListener("loadingdone", done);
    return () => {
      window.clearTimeout(timer);
      fonts.removeEventListener("loadingdone", done);
    };
  }, []);

  /**
   * When a branch opens or closes, every script that is on both wheels glides
   * from where it stood to where it stands, as the families do in the
   * explorer. Scripts new to the wheel, and the names, come in at the end.
   */
  const glide = useRef({
    focus: layout.focusId,
    from: null as Map<string, { a: number; r: number }> | null,
    shown: new Map<string, { a: number; r: number }>(),
    waiting: false,
  });
  const [phase, setPhase] = useState(1);
  if (glide.current.focus !== layout.focusId) {
    const still =
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    glide.current.focus = layout.focusId;
    glide.current.from = still || !size.w ? null : glide.current.shown;
    glide.current.waiting = glide.current.from !== null;
  }
  useLayoutEffect(() => {
    if (!glide.current.from) return;
    const LASTS = 560;
    const began = performance.now();
    let frame = 0;
    const finish = () => {
      glide.current.from = null;
      glide.current.waiting = false;
      setPhase(1);
    };
    const tick = () => {
      const t = (performance.now() - began) / LASTS;
      if (t >= 1) return finish();
      glide.current.waiting = false;
      setPhase(t);
      frame = requestAnimationFrame(tick);
    };
    glide.current.waiting = false;
    setPhase(0);
    frame = requestAnimationFrame(tick);
    // A page that is not on screen gets no frames; it still has to arrive.
    const late = window.setTimeout(finish, LASTS + 250);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(late);
    };
  }, [layout.focusId]);
  const moving = glide.current.from !== null;
  const p = moving ? (glide.current.waiting ? 0 : Math.min(phase, 1)) : 1;
  const eased = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  /** How far the names, the rim and the newcomers have come in. */
  const ink = moving ? clamp((p - 0.62) / 0.38, 0, 1) : 1;
  const fresh = new Set<string>();
  let nodes = layout.nodes;
  let links = layout.links;
  if (moving) {
    const at = new Map<string, LaidOutNode>();
    nodes = layout.nodes.map((n) => {
      const f = glide.current.from!.get(n.data.id);
      if (!f) {
        fresh.add(n.data.id);
        at.set(n.data.id, n);
        return n;
      }
      const to = n.radius * k;
      const a0 = f.r < 1 ? n.angle : f.a;
      const a1 = to < 1 ? f.a : n.angle;
      const d = ((((a1 - a0 + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
      const angle = a0 + d * eased;
      const radius = (f.r + (to - f.r) * eased) / k;
      const m = { ...n, angle, radius, x: Math.sin(angle) * radius, y: -Math.cos(angle) * radius };
      at.set(n.data.id, m);
      return m;
    });
    links = layout.links.map((l): LaidOutLink => {
      const source = at.get(l.source.data.id) ?? l.source;
      const target = at.get(l.target.data.id) ?? l.target;
      return { ...l, source, target, path: radialElbow(source, target) };
    });
  }
  const shown = new Map<string, { a: number; r: number }>();
  for (const n of nodes) if (!fresh.has(n.data.id) || !moving) shown.set(n.data.id, { a: n.angle, r: n.radius * k });
  glide.current.shown = shown;
  /**
   * A name too long for its place loses what is in brackets first, then
   * whole words from the end; only a single long word is cut inside itself.
   */
  const clip = (name: string, max: number) => {
    if (name.length <= max || max <= 3) return name;
    const plain = name.replace(/\s*\([^)]*\)?\s*$/, "");
    if (plain.length >= 3 && plain.length <= max) return plain;
    const cut = plain.slice(0, max - 1);
    const word = cut.slice(0, cut.lastIndexOf(" "));
    const kept = plain[max - 1] === " " ? cut : word.length >= 4 ? word : cut;
    return `${kept.replace(/[\s–-]+$/, "")}…`;
  };
  const fitName = (name: string) => (view.uncut ? name : clip(name, Math.floor(view.room / (view.namePx * 0.5))));
  /** A name set along a spoke is cut where it would run past the rim. */
  const fitSpoke = (n: LaidOutNode) =>
    clip(n.data.name, Math.max(8, Math.floor(((view.edge - n.radius) * k + (view.names ? 0 : 18)) / 7)));

  /**
   * The rim: one arc per run of neighboring scripts that belong together.
   * On the whole tree a run is a family, or the scripts invented on their
   * own; on an open branch it is one of the lines that descend from it.
   * `opens` is the branch a click anywhere in the run's slice opens, so what
   * the arc names is what comes up; `tint` is the script whose share lights.
   */
  const rim = useMemo(() => {
    const leaves = layout.nodes.filter((n) => n.terminal).sort((a, b) => a.angle - b.angle);
    const runs: { key: string; label: string; color: string; solo: boolean; a0: number; a1: number; ids: string[]; opens?: string; tint?: string }[] = [];
    for (const n of leaves) {
      const part = branchOf.get(n.data.id);
      const solo = atRoot ? Boolean(n.origin) : !part || part.terminal === true;
      const key = atRoot ? (n.origin ? "alone" : n.data.family) : solo ? "alone" : part!.data.id;
      const half = n.span / 2;
      const last = runs[runs.length - 1];
      if (last && last.key === key) {
        last.a1 = n.angle + half;
        last.ids.push(n.data.id);
      } else {
        runs.push({
          key,
          solo,
          label: atRoot ? (n.origin ? "Invented independently" : familyLabels[n.data.family]) : solo ? "" : part!.data.name,
          color: solo ? "var(--ink-faint)" : `var(--family-${n.data.family}, ${familyColors[n.data.family]})`,
          a0: n.angle - half,
          a1: n.angle + half,
          ids: [n.data.id],
        });
      }
    }
    for (const run of runs) {
      if (run.solo) continue;
      run.tint = atRoot ? sharedBy(run.ids) : run.key;
      run.opens = run.tint && divideBelow(run.tint);
    }
    return runs;
  }, [layout, branchOf, atRoot]);

  const activeId = hoverId ?? selectedId;
  const lineage = useMemo(
    () => new Set(activeId ? ancestryOf(activeId) : []),
    [activeId],
  );
  const progeny = useMemo(
    () => new Set(selectedId ? descendantsOf(selectedId) : []),
    [selectedId],
  );

  /* ── Opening and closing branches ───────────────────────────── */
  const goUp = () => {
    if (upId) onOpen?.(upId);
  };
  /** The run of the rim at an angle, if it opens. */
  const runAt = (angle: number) => rim.find((run) => run.opens && turn(angle - run.a0) <= run.a1 - run.a0) ?? null;
  /** What a pinch or the scroll wheel opens at a point on the screen. */
  const branchAt = (clientX: number, clientY: number) => {
    const box = boxRef.current?.getBoundingClientRect();
    if (!box) return null;
    const dx = clientX - box.left - view.cx;
    const dy = clientY - box.top - view.cy;
    if (Math.hypot(dx, dy) > view.edge * k + 40) return null;
    return runAt(Math.atan2(dx, -dy))?.opens ?? null;
  };
  /**
   * What a click on a script does. A named script with descendants, marked
   * with a plus, opens as the wheel. Inside a branch a named script with none
   * opens its notes. Any other script opens the slice it stands in, and one
   * with no relatives opens its notes.
   * `tint` is the script whose share of the wheel lights under the pointer.
   */
  const targetOf = (n: LaidOutNode): { open?: string; tint?: string } => {
    if (!onOpen) return {};
    const named = showLabels && (labelFits(n) || n.data.id === selectedId || (matchIds?.has(n.data.id) ?? false));
    if (named && !n.terminal) return { open: n.data.id, tint: n.data.id };
    if (named && !atRoot) return {};
    if (n.origin && n.terminal) return {};
    const run = runAt(n.angle);
    return run ? { open: run.opens, tint: run.tint } : {};
  };
  const pick = (n: LaidOutNode) => {
    const t = targetOf(n);
    if (t.open && onOpen) onOpen(t.open);
    else onSelect(n.data.id);
  };

  /* The wheel and a two-finger spread step one branch at a time, as in the explorer. */
  const live = useRef({ branchAt, goUp, onOpen });
  live.current = { branchAt, goUp, onOpen };
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    let sum = 0;
    let last = 0;
    let hold = 0;
    const wheel = (e: WheelEvent) => {
      if (!live.current.onOpen) return;
      e.preventDefault();
      const now = performance.now();
      if (now < hold) return;
      if (now - last > 350) sum = 0;
      last = now;
      sum -= e.deltaY * (e.deltaMode === 1 ? 16 : 1) * (e.ctrlKey ? 5 : 1);
      if (Math.abs(sum) < 90) return;
      const inward = sum > 0;
      sum = 0;
      hold = now + 700;
      if (!inward) {
        live.current.goUp();
        return;
      }
      const b = live.current.branchAt(e.clientX, e.clientY);
      if (b) live.current.onOpen?.(b);
    };
    const pts = new Map<number, { x: number; y: number }>();
    let pinch: { d: number; k: number; x: number; y: number } | null = null;
    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) {
        const [a, b] = Array.from(pts.values());
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, k: 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      }
    };
    const move = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pts.size === 2) {
        const [a, b] = Array.from(pts.values());
        pinch.k = Math.hypot(a.x - b.x, a.y - b.y) / pinch.d;
      }
    };
    const end = (e: PointerEvent) => {
      if (!pts.delete(e.pointerId)) return;
      const g = pinch;
      if (!g) return;
      pinch = null;
      pts.clear();
      if (e.type !== "pointerup" || !live.current.onOpen) return;
      if (g.k > 1.3) {
        const b = live.current.branchAt(g.x, g.y);
        if (b) live.current.onOpen(b);
      } else if (g.k < 0.78) live.current.goUp();
    };
    svg.addEventListener("wheel", wheel, { passive: false });
    svg.addEventListener("pointerdown", down);
    svg.addEventListener("pointermove", move);
    svg.addEventListener("pointerup", end);
    svg.addEventListener("pointercancel", end);
    return () => {
      svg.removeEventListener("wheel", wheel);
      svg.removeEventListener("pointerdown", down);
      svg.removeEventListener("pointermove", move);
      svg.removeEventListener("pointerup", end);
      svg.removeEventListener("pointercancel", end);
    };
  }, []);

  const onKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !onOpen) return;
    const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (step && branches.length) {
      const next = cursor < 0 ? (step > 0 ? 0 : branches.length - 1) : (cursor + step + branches.length) % branches.length;
      const n = branches[next];
      const box = boxRef.current?.getBoundingClientRect();
      setCursor(next);
      setHoverId(n.data.id);
      setOverBranch(n.terminal ? null : n.data.id);
      if (box) setTip({ x: box.left + view.cx + n.x * k, y: box.top + view.cy + n.y * k, node: n.data });
    } else if ((e.key === "Enter" || e.key === " ") && cursor >= 0 && branches[cursor]) {
      const n = branches[cursor];
      if (n.terminal) onSelect(n.data.id);
      else onOpen(atRoot ? divideBelow(n.data.id) : n.data.id);
    } else if ((e.key === "Enter" || e.key === " ") && cursor < 0 && focusNode) {
      // With no branch chosen, Enter is the name in the middle: the open script's notes.
      onSelect(focusNode.id);
    } else if ((e.key === "Escape" || e.key === "Backspace") && !selectedId && upId) {
      goUp();
      e.stopPropagation();
    } else if (e.key === "0" || e.key === "Home") {
      onOpen(ROOT_ID);
    } else return;
    e.preventDefault();
  };

  /* ── Per-node visual state ──────────────────────────────────── */
  const stateOf = (n: ScriptNode) => {
    const filtered = matchIds !== null && !matchIds.has(n.id);
    const future = cutoffYear !== null && n.yearStart > cutoffYear;
    const inLineage = lineage.has(n.id);
    const inProgeny = progeny.has(n.id);
    const isActive = n.id === activeId;
    const isSelected = n.id === selectedId;
    let opacity = 1;
    if (future) opacity = 0.07;
    else if (filtered) opacity = 0.13;
    else if (activeId && !inLineage && !inProgeny) opacity = 0.42;
    return { filtered, future, inLineage, inProgeny, isActive, isSelected, opacity };
  };

  /**
   * A label is legible when its node's angular sector, at the current radius
   * and zoom, is taller than a line of type. That gives an honest test instead
   * of a hard depth cutoff, so the sparse outer branches stay named while the
   * dense Brahmic fan thins out until you zoom in.
   */
  const arcPx = (n: { span: number; radius: number }) => n.span * Math.max(n.radius + px(14), px(40)) * k;
  /**
   * Which scripts inside the wheel are named, and which also show a specimen.
   * A name is set only where it lands on no other name, taking the scripts
   * with the most descendants first, so nothing is written over anything else.
   * 0 is no label, 1 a name, 2 a name under its specimen.
   */
  const specimenFor = (n: LaidOutNode) => {
    // A word in Latin letters is not cut to a stub; other scripts show a few signs.
    const latin = /^[\u0000-\u024f\s]+$/.test(specimenOf(n.data).text);
    return shortSpecimen(n.data, latin ? 10 : n.depth <= 2 || n.origin ? 6 : 4);
  };
  const specimenPx = compact ? 12 : SPECIMEN_PX;
  const plan = useMemo(() => {
    const level = new Map<string, number>();
    const chars = new Map<string, number>();
    const set: number[] = [];
    const type = view.namePx || 12;
    const wide = type * 0.54;
    /** Circles along a line of type that runs outward from a script. */
    const line = (n: LaidOutNode, from: number, len: number, half: number, off: number) => {
      const ux = Math.sin(n.angle);
      const uy = -Math.cos(n.angle);
      const side = n.angle > Math.PI ? -off : off;
      const vx = Math.cos(n.angle) * side;
      const vy = Math.sin(n.angle) * side;
      const out: number[] = [];
      const stride = half * 1.7;
      const count = Math.max(1, Math.ceil((len - half * 2) / stride) + 1);
      for (let i = 0; i < count; i++) {
        const d = from + half + Math.min(i * stride, Math.max(len - half * 2, 0));
        out.push(ux * d + vx, uy * d + vy, half);
      }
      return out;
    };
    const hits = (cs: number[]) => {
      for (let i = 0; i < cs.length; i += 3) {
        for (let j = 0; j < set.length; j += 3) {
          const dx = cs[i] - set[j];
          const dy = cs[i + 1] - set[j + 1];
          const reach = (cs[i + 2] + set[j + 2]) * 0.97;
          if (dx * dx + dy * dy < reach * reach) return true;
        }
      }
      return false;
    };
    const specLen = (n: LaidOutNode) => {
      const spec = specimenFor(n);
      return spec.kind === "none" ? 0 : Math.min(Array.from(spec.text).length * specimenPx * 0.85, specimenPx * 4.5);
    };
    // The middle of the wheel is taken.
    set.push(0, 0, atRoot ? 62 * clamp(view.k * 1.9, 0.62, 1) : 34);
    // So is the open script's name beneath it.
    if (!atRoot) {
      const halfName = Math.max((scriptById.get(layout.focusId)?.name.length ?? 0) * 4.6 + 12, 34);
      for (let x = -halfName + 14; x <= halfName - 14 + 0.1; x += 20) set.push(x, 40, 16);
    }
    // The rim names stand where they are; everything inside works around them.
    if (view.names) {
      for (const n of layout.nodes) {
        if (!n.terminal) continue;
        const from = n.radius * view.k + 10;
        const len = Math.min(n.data.name.length * wide, view.room);
        set.push(...line(n, from, len, type * 0.5, 0));
        const sl = compact || n.span * (n.radius * view.k + 14) < 25 ? 0 : specLen(n);
        if (sl) set.push(...line(n, from, sl, 8, -18));
      }
    }
    const inner = layout.nodes
      .filter((n) => !n.terminal && n.data.id !== "root" && n.data.id !== layout.focusId)
      .sort((a, b) => b.leaves - a.leaves || a.depth - b.depth);
    // On a phone nothing is written inside the wheel: the arcs name its parts.
    for (const n of compact ? [] : inner) {
      const from = n.radius * view.k + 12;
      const most = view.names ? (layout.rim - n.radius) * view.k - 22 : (view.edge - n.radius) * view.k + 6;
      const fit = Math.floor(most / wide);
      if (fit < 7) continue;
      // The plus after the name takes the room of two letters.
      const shown = Math.min(n.data.name.length, fit - 2);
      const name = line(n, from, (shown + 2) * wide, type * 0.5, 0);
      const sl = specLen(n);
      const both = sl ? [...name, ...line(n, from, sl, 8, -18)] : null;
      if (both && !hits(both)) {
        level.set(n.data.id, 2);
        set.push(...both);
      } else if (!hits(name)) {
        level.set(n.data.id, 1);
        set.push(...name);
      } else continue;
      chars.set(n.data.id, shown);
    }
    // A ring's numeral gives way to a name.
    const rings = layout.rings.map((r) => r * view.k > 46 && !hits([16, -(r * view.k) - 8, 9]));
    return { level, chars, rings };
  }, [layout, view, atRoot, compact]);
  const labelFits = (n: LaidOutNode) => (n.terminal ? view.names : (plan.level.get(n.data.id) ?? 0) > 0);

  const focusNode = atRoot ? null : scriptById.get(layout.focusId) ?? null;
  const count = layout.nodes.length - (atRoot ? 1 : 0);
  const wedge = (n: LaidOutNode, from = 0) => slice(n.angle - n.span / 2, n.angle + n.span / 2, from);
  function slice(a0: number, a1: number, from = 0, past = 0) {
    const r0 = Math.max(px(34), from);
    const r1 = view.edge + past;
    const pt = (ang: number, rad: number) => `${Math.sin(ang) * rad},${-Math.cos(ang) * rad}`;
    const big = a1 - a0 > Math.PI ? 1 : 0;
    return `M${pt(a0, r0)}L${pt(a0, r1)}A${r1},${r1} 0 ${big} 1 ${pt(a1, r1)}L${pt(a1, r0)}A${r0},${r0} 0 ${big} 0 ${pt(a0, r0)}Z`;
  }

  return (
    <div ref={boxRef} className="relative h-full w-full overflow-hidden">
      <svg
        ref={svgRef}
        className="tree-wheel h-full w-full"
        style={{ touchAction: "none" }}
        role={onOpen ? "application" : "img"}
        tabIndex={onOpen ? 0 : undefined}
        aria-label={`The tree of writing systems: ${focusNode ? focusNode.name : "all scripts"}`}
        aria-describedby={onOpen ? "tree-wheel-status" : undefined}
        onKeyDown={onKeyDown}
        onBlur={() => {
          setCursor(-1);
          setOverBranch(null);
          setHoverId(null);
          setTip(null);
        }}
        onMouseLeave={() => {
          setHoverId(null);
          setOverBranch(null);
          setTip(null);
        }}>
        <defs>
          <radialGradient id="vignette" cx="42%" cy="50%" r="72%">
            <stop offset="0%" stopColor="oklch(0.28 0.022 55)" stopOpacity="0" />
            <stop offset="78%" stopColor="oklch(0.28 0.022 55)" stopOpacity="0" />
            <stop offset="100%" stopColor="oklch(0.28 0.022 55)" stopOpacity="0.07" />
          </radialGradient>
          <filter id="inkbite" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="0.7" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>

        <g transform={`translate(${view.cx},${view.cy}) scale(${k})`}>
         <g>
          {/* Ruling rings: the concentric guides a scribe would prick out. */}
          {layout.rings.map((r, i) => (
            <g key={r} style={{ opacity: ink }}>
              <circle
                r={r}
                fill="none"
                stroke="var(--ink)"
                strokeOpacity={i === 0 ? 0.13 : 0.075}
                strokeDasharray={i === 0 ? undefined : "1 9"}
              />
              {/* Ring caption: the generation of descent, as a plate would number it. */}
              {!compact && <text
                x={px(5)}
                y={-r - px(5)}
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: px(9),
                  letterSpacing: "0.14em",
                  fill: "var(--ink-faint)",
                  opacity: 0.55,
                }}>
                {!plan.rings[i] ? "" : atRoot && i === 0 ? "I · INVENTED" : ROMAN[layout.baseDepth + i] ?? ""}
              </text>}
            </g>
          ))}

          {/* A slice that opens is tinted at rest, out to its name on the rim, and
              lights when the pointer is on it. */}
          {onOpen && !moving && (
            <g aria-hidden="true">
              {rim.filter((run) => run.opens).map((run, i) => (
                <g key={`${run.key}-${i}`}>
                  <path d={slice(run.a0 + 0.007, run.a1 - 0.007)} fill={run.color} fillOpacity={0.07} style={{ pointerEvents: "none" }} />
                  <path
                    data-opens={run.opens}
                    d={slice(run.a0, run.a1, 0, px(26))}
                    fill="transparent"
                    style={{ cursor: "pointer" }}
                    onMouseEnter={() => setOverBranch(run.tint ?? null)}
                    onMouseLeave={() => setOverBranch(null)}
                    onClick={() => onOpen(run.opens!)}
                  />
                </g>
              ))}
              {(() => {
                const o = overBranch ? layout.byId.get(overBranch) : undefined;
                if (!o || o.terminal) return null;
                return (
                  <path
                    d={wedge(o, o.parentId === layout.focusId ? 0 : o.radius)}
                    fill={`var(--family-${o.data.family}, ${familyColors[o.data.family]})`}
                    fillOpacity={0.14}
                    style={{ pointerEvents: "none" }}
                  />
                );
              })()}
            </g>
          )}

          {/* Influence chords: secondary descent, dotted and inward-bowing. */}
          {showInfluences && (
            <g style={{ opacity: ink }}>
              {arcs.map((a) => {
                const lit = activeId === a.to || activeId === a.from;
                return (
                  <path
                    key={a.id}
                    d={a.path}
                    fill="none"
                    stroke={lit ? "var(--rubric)" : "var(--ink-mid)"}
                    strokeWidth={px(lit ? 1.4 : 0.8)}
                    strokeDasharray={`${px(2)} ${px(4)}`}
                    strokeOpacity={lit ? 0.85 : 0.28}
                    style={{ transition: "stroke 180ms var(--ease-out), stroke-opacity 180ms" }}
                  />
                );
              })}
            </g>
          )}

          {/* The rim: one arc per family, named along the curve. */}
          <g style={{ pointerEvents: "none", opacity: ink }}>
            {rim.map((run, i) => {
              const R = view.edge;
              const pad = 0.007;
              const s = run.a0 + pad;
              const e = Math.max(run.a1 - pad, s + 0.002);
              const pt = (ang: number, rad: number) =>
                `${Math.sin(ang) * rad},${-Math.cos(ang) * rad}`;
              const big = e - s > Math.PI ? 1 : 0;
              const mid = (s + e) / 2;
              // Along the lower half the name runs the other way round, so it
              // is never upside down.
              const under = Math.cos(mid) < 0;
              const T = R + (under ? view.type * 1.08 : view.type * 0.42);
              const opens = Boolean(onOpen && run.opens);
              const fits = run.label !== "" && (e - s) * T > (run.label.length + (opens ? 2 : 0)) * view.type * 0.5;
              // Too short for its name, an arc that opens still carries the plus.
              const named = fits || (opens && (e - s) * T > view.type * 0.9);
              const solo = run.solo;
              return (
                <g key={`${run.key}-${i}`}>
                  <path
                    d={`M${pt(s, R)}A${R},${R} 0 ${big} 1 ${pt(e, R)}`}
                    fill="none"
                    stroke={run.color}
                    strokeWidth={solo ? view.type * 0.1 : view.type * 0.2}
                    strokeOpacity={solo ? 0.5 : 0.9}
                    strokeLinecap="round"
                  />
                  {named && (
                    <>
                      <path
                        id={`rim-name-${i}`}
                        d={
                          under
                            ? `M${pt(e, T)}A${T},${T} 0 ${big} 0 ${pt(s, T)}`
                            : `M${pt(s, T)}A${T},${T} 0 ${big} 1 ${pt(e, T)}`
                        }
                        fill="none"
                      />
                      <text
                        style={{
                          fontFamily: "var(--font-body)",
                          fontSize: view.type,
                          fontWeight: 600,
                          fill: "var(--ink)",
                          opacity: solo ? 0.62 : 0.95,
                        }}>
                        <textPath href={`#rim-name-${i}`} startOffset="50%" textAnchor="middle">
                          {fits ? run.label : ""}
                          {opens && <tspan fill={run.color}>{fits ? "\u00a0+" : "+"}</tspan>}
                        </textPath>
                      </text>
                    </>
                  )}
                </g>
              );
            })}
          </g>

          {/* The open script's name is its way in. It lies under the scripts,
              so one close to the middle is never covered by it. On a phone the
              scripts' touch areas reach over it, so there the name in the trail
              above the wheel does this alone. */}
          {focusNode && upId && (
            <circle
              data-hub="up"
              r={px(compact ? 27 : 25)}
              fill="transparent"
              style={{ cursor: "pointer" }}
              onClick={goUp}
              aria-hidden="true">
              <title>{upId === ROOT_ID ? "Up to all scripts" : `Up to ${scriptById.get(upId)?.name ?? "all scripts"}`}</title>
            </circle>
          )}
          {focusNode && !moving && !compact && (
            <g
              data-hub="name"
              style={{ cursor: "pointer" }}
              onMouseEnter={() => setOverName(true)}
              onMouseLeave={() => setOverName(false)}
              onClick={() => onSelect(focusNode.id)}
              aria-hidden="true">
              <title>{`About ${focusNode.name}`}</title>
              <rect
                x={px(-Math.max(focusNode.name.length * 4.6 + 12, 34))}
                y={px(compact ? 27 : 25)}
                width={px(Math.max(focusNode.name.length * 4.6 + 12, 34) * 2)}
                height={px(compact ? 40 : 30)}
                fill="transparent"
              />
            </g>
          )}

          {/* Descent lines. */}
          <g fill="none">
            {links.map((l, i) => {
              const st = stateOf(l.target.data);
              const lit =
                lineage.has(l.target.data.id) && lineage.has(l.source.data.id);
              const stroke = lit
                ? "var(--rubric)"
                : `var(--family-${l.target.data.family}, ${familyColors[l.target.data.family]})`;
              // An origin node's stem is a long open dash: it is a reach outward
              // for legibility, not a claim of transmission.
              const dash = l.target.origin
                ? "2 7"
                : l.certainty === "stimulus"
                  ? "1 5"
                  : l.certainty === "disputed"
                    ? "5 4"
                    : l.certainty === "probable"
                      ? "9 4"
                      : undefined;
              // Ink weight follows how much of the tree hangs below this line:
              // a trunk carrying 30 descendants is drawn like a trunk.
              const load = l.target.leaves;
              const trunk = l.target.origin
                ? 0.85
                : Math.min(1.1 + Math.log2(load + 1) * 0.72, 4.6);
              const weight = px(clamp((lit ? trunk + 1.1 : trunk) * k, lit ? 1.6 : 0.7, 5.2));
              const come = fresh.has(l.target.data.id) ? ink : 1;
              return (
                <path
                  key={`${l.source.data.id}-${l.target.data.id}`}
                  d={l.path}
                  stroke={stroke}
                  strokeWidth={weight}
                  strokeOpacity={
                    come *
                    (lit
                      ? 1
                      : l.target.origin
                        ? st.opacity * 0.42
                        : st.opacity * Math.min(0.42 + load * 0.035, 0.86))
                  }
                  strokeDasharray={dash}
                  strokeLinecap="round"
                  className={animate ? "draw-in" : undefined}
                  style={
                    {
                      transition: moving ? undefined : "stroke 180ms var(--ease-out), stroke-opacity 160ms",
                      "--len": 600,
                      "--delay": `${l.target.depth * 70 + (i % 9) * 8}ms`,
                    } as React.CSSProperties
                  }
                />
              );
            })}
          </g>

          {/* Nodes. */}
          <g>
            {nodes.map((n) => {
              if (n.data.id === "root") return null;
              const st = stateOf(n.data);
              const hasKids = descendantsOf(n.data.id).length > 0;
              // Node size follows the weight of what descends from it.
              const base =
                n.depth === 1 || n.origin
                  ? 6.4
                  : hasKids
                    ? Math.min(3.6 + Math.log2(n.leaves + 1) * 0.72, 6)
                    : 3.2;
              const r = px(clamp(base * k, 2, 7) + (st.isActive ? 2 : 0));
              const fam = `var(--family-${n.data.family}, ${familyColors[n.data.family]})`;
              const living = n.data.status === "living";
              const lt = labelTransform(n, r + px(6));
              const room = arcPx(n);
              // The center of an open branch is named there, not beside its mark as well.
              const showLabel =
                showLabels &&
                n.data.id !== layout.focusId &&
                !st.future &&
                (st.isActive ||
                  st.inLineage ||
                  labelFits(n) ||
                  (matchIds?.has(n.data.id) ?? false));
              return (
                <g
                  key={n.data.id}
                  style={{
                    opacity: st.opacity * (fresh.has(n.data.id) ? ink : 1),
                    transition: moving ? undefined : "opacity 140ms var(--ease-out)",
                  }}>
                  <g transform={`rotate(${(n.angle * 180) / Math.PI - 90}) translate(${n.radius},0)`}>
                    <circle
                      r={px(compact ? clamp(room / 2, 9, 20) : clamp(room / 2, 6, 12))}
                      fill="transparent"
                      style={{ cursor: "pointer" }}
                      onMouseEnter={(e) => {
                        if (compact) return;
                        // What lights is what a click opens: a branch, or this one script.
                        const tint = targetOf(n).tint;
                        if (tint) {
                          setOverBranch(tint);
                          return;
                        }
                        setHoverId(n.data.id);
                        setTip({ x: e.clientX, y: e.clientY, node: n.data });
                      }}
                      onMouseMove={(e) => {
                        if (compact || targetOf(n).tint) return;
                        setTip({ x: e.clientX, y: e.clientY, node: n.data });
                      }}
                      onMouseLeave={() => {
                        if (compact) return;
                        setOverBranch(null);
                        setHoverId(null);
                        setTip(null);
                      }}
                      onClick={() => (n.data.id === layout.focusId ? goUp() : pick(n))}
                      data-script={n.data.id}
                      aria-hidden="true"
                    />
                    <circle
                      r={r}
                      fill={living ? fam : "var(--vellum)"}
                      stroke={st.isActive ? "var(--rubric)" : fam}
                      strokeWidth={
                        px(st.isSelected ? 2.4 : clamp((n.depth <= 2 || n.origin ? 2 : 1.5) * k, 0.8, 2))
                      }
                      style={{
                        transition:
                          "r 140ms var(--ease-out), stroke 140ms var(--ease-out)",
                        pointerEvents: "none",
                      }}
                    />
                    {st.isSelected && (
                      <circle
                        r={r + px(5)}
                        fill="none"
                        stroke="var(--rubric)"
                        strokeWidth={px(0.9)}
                        strokeDasharray={`${px(2)} ${px(3)}`}
                        style={{ pointerEvents: "none" }}
                      />
                    )}
                    {/* An independent invention is ringed: a separate origin,
                        set apart from the lines of descent. */}
                    {n.origin && (
                      <circle
                        r={r + px(3.5)}
                        fill="none"
                        stroke={st.isActive ? "var(--rubric)" : fam}
                        strokeWidth={px(0.7)}
                        strokeOpacity={0.6}
                        style={{ pointerEvents: "none" }}
                      />
                    )}
                  </g>
                  {showLabel && ink > 0 && (
                    <g transform={lt.transform} style={{ pointerEvents: "none", opacity: ink }}>
                      {/* Specimen glyph: the script writes its own name in the
                          plate. Only where the sector is wide enough to hold it. */}
                      {(() => {
                        const spec = specimenFor(n);
                        if (spec.kind === "none") return null;
                        /**
                         * The specimen is the hero of this atlas, so it shares the
                         * label's gate rather than needing ~1.8x the arc. Any node
                         * whose name is drawn also shows its script writing itself;
                         * previously a whole band of nodes drew a Latin name with a
                         * conspicuous blank above it.
                         *
                         * Glyph SIZE, not visibility, absorbs the crowding: where
                         * the arc is tight the specimen sets smaller instead of
                         * vanishing.
                         */
                        // Two lines of type need the room of two: a name alone
                        // is set where the rim is close, and opening the
                        // branch brings the specimens back.
                        if (n.terminal ? room < 25 || compact : !st.isActive && plan.level.get(n.data.id) !== 2) return null;
                        // One size on the whole wheel, corrected for each font,
                        // so no script looks larger than its neighbors.
                        const size = px(specimenPx * specimenScale(spec.font, spec.text));
                        return (
                        <text
                          textAnchor={lt.anchor}
                          y={px(-11)}
                          style={{
                            fontFamily: spec.font,
                            fontSize: size,
                            fill: st.isActive ? "var(--rubric)" : "var(--ink)",
                            fillOpacity: st.isActive ? 1 : 0.82,
                            paintOrder: "stroke",
                            stroke: "var(--vellum)",
                            strokeWidth: px(3.4),
                            strokeLinejoin: "round",
                          }}>
                          {spec.text}
                        </text>
                        );
                      })()}
                      <text
                        textAnchor={lt.anchor}
                        dy="0.32em"
                        style={{
                          fontFamily: "var(--font-body)",
                          fontSize: px(view.namePx || 12),
                          fontWeight: st.isActive || (!n.terminal && n.depth <= 1) ? 600 : 500,
                          fill: st.isActive ? "var(--rubric)" : "var(--ink)",
                          paintOrder: "stroke",
                          stroke: "var(--vellum)",
                          strokeWidth: px(3.2),
                          strokeLinejoin: "round",
                        }}>
                        {st.isActive
                          ? n.data.name
                          : n.terminal && view.names
                            ? fitName(n.data.name)
                            : plan.chars.has(n.data.id)
                              ? clip(n.data.name, plan.chars.get(n.data.id)!)
                              : fitSpoke(n)}
                        {onOpen && !n.terminal && n.data.id !== layout.focusId && <tspan fill={fam}>{"\u00a0+"}</tspan>}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>

          {/* The conceptual root: an inked point with the four inventions around it. */}
          {atRoot && (
          <g style={{ pointerEvents: "none", opacity: ink }} transform={`scale(${px(clamp(k * 1.9, 0.62, 1))})`}>
            <circle r={62} fill="var(--vellum)" fillOpacity={0.82} />
            <circle r={62} fill="none" stroke="var(--ink)" strokeOpacity={0.16} strokeWidth={0.7} />
            <circle r={9} fill="var(--ink)" />
            <circle r={17} fill="none" stroke="var(--ink)" strokeOpacity={0.42} strokeWidth={1} />
            <circle
              r={24}
              fill="none"
              stroke="var(--rubric)"
              strokeOpacity={0.5}
              strokeWidth={0.8}
              strokeDasharray="2 4"
            />
            <text
              y={-34}
              textAnchor="middle"
              style={{
                fontFamily: "var(--font-display)",
                fontSize: 15,
                fontWeight: 600,
                letterSpacing: "0.2em",
                fill: "var(--rubric)",
                paintOrder: "stroke",
                stroke: "var(--vellum)",
                strokeWidth: 4,
                strokeLinejoin: "round",
              }}>
              INVENTION
            </text>
            <text
              y={40}
              textAnchor="middle"
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: 8.5,
                letterSpacing: "0.15em",
                fill: "var(--ink-faint)",
                paintOrder: "stroke",
                stroke: "var(--vellum)",
                strokeWidth: 3.4,
                strokeLinejoin: "round",
              }}>
              3400 BC — AD 2010
            </text>
          </g>
          )}

          {/* The open branch sits in the middle: its ring is the way back up,
              and its name opens what is written about it. */}
          {focusNode && (
            <g style={{ opacity: ink }} aria-hidden="true">
              <g style={{ pointerEvents: "none" }}>
              <circle r={px(compact ? 27 : 25)} fill="var(--vellum)" fillOpacity={0.9} />
              <circle
                r={px(9)}
                fill={`var(--family-${focusNode.family}, ${familyColors[focusNode.family]})`}
              />
              <circle
                r={px(16)}
                fill="none"
                stroke="var(--rubric)"
                strokeOpacity={0.6}
                strokeWidth={px(0.9)}
                strokeDasharray={`${px(2)} ${px(4)}`}
              />
              </g>
              {/* On a phone the trail above the wheel carries the name. */}
              {!compact && <text
                pointerEvents="none"
                y={px(44)}
                textAnchor="middle"
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: px(15),
                  fontWeight: 600,
                  fill: overName || selectedId === focusNode.id ? "var(--rubric)" : "var(--ink)",
                  paintOrder: "stroke",
                  stroke: "var(--vellum)",
                  strokeWidth: px(4),
                  strokeLinejoin: "round",
                }}>
                {focusNode.name}
              </text>}
            </g>
          )}
         </g>
        </g>
        <rect width="100%" height="100%" fill="url(#vignette)" pointerEvents="none" />
      </svg>

      {/* Hover annotation — a marginal note, not a chrome tooltip. */}
      {tip && !compact && (
        <div
          className="pointer-events-none fixed z-40 max-w-[19rem] border border-border bg-card px-3 py-2 shadow-[0_10px_28px_-16px_oklch(0.28_0.022_55/0.6)]"
          style={{
            left: Math.min(tip.x + 16, window.innerWidth - 320),
            top: Math.min(tip.y + 12, window.innerHeight - 150),
          }}>
          <div className="flex items-baseline gap-2">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ background: `var(--family-${tip.node.family}, ${familyColors[tip.node.family]})` }}
            />
            <span style={{ fontFamily: "var(--font-display)" }} className="text-[15px] font-semibold leading-tight">
              {tip.node.name}
            </span>
          </div>
          <div className="caption mt-1">{tip.node.period}</div>
          <p className="mt-1.5 text-[13.5px] leading-snug text-[var(--ink-mid)]">
            {tip.node.tagline}
          </p>
          {(() => {
            const spec = specimenOf(tip.node);
            if (spec.kind === "none") {
              return (
                <div className="caption mt-2 text-[9.5px] italic">
                  No specimen — unencoded or undeciphered
                </div>
              );
            }
            return (
              <div className="mt-2 border-t border-border pt-2">
                <div className="caption text-[9px]">
                  {spec.kind === "autonym" ? "Written in itself" : "Specimen"}
                </div>
                <div
                  className="mt-1 truncate text-[19px] leading-tight"
                  style={{ fontFamily: spec.font }}>
                  {spec.text}
                </div>
              </div>
            );
          })()}
          <div className="caption mt-2 text-[10px]">
            {scriptById.get(tip.node.parent ?? "")?.name
              ? `from ${scriptById.get(tip.node.parent!)!.name}`
              : "independent invention"}
            {" · click to read"}
          </div>
        </div>
      )}

      {/* The way back: every branch above the open one, as in the explorer's trail. */}
      {onOpen && trail.length > 0 && (
        <nav
          aria-label="Open branch"
          className={`absolute top-3 z-10 flex flex-wrap items-center gap-x-1 gap-y-0.5 text-[0.8rem] ${
            compact
              ? "left-3 max-w-[calc(100%-1.5rem)]"
              : "left-1/2 w-max max-w-[calc(100%-9rem)] max-[1099px]:[@media(max-height:500px)]:max-w-[calc(100%-14rem)] -translate-x-1/2 justify-center md:top-4 min-[1100px]:max-w-[calc(100%-44rem)]"
          }`}
          style={{ fontFamily: "var(--font-body)" }}>
          <button type="button" className="trail-btn" onClick={() => onOpen(ROOT_ID)}>
            All scripts
          </button>
          {(compact ? trail.slice(-2) : trail).map((step, i, shown) => (
            <span key={step.id} className="flex items-center gap-1">
              <span aria-hidden="true" className="text-[var(--ink-faint)]">›</span>
              {i === shown.length - 1 ? (
                <button
                  type="button"
                  aria-current="true"
                  aria-label={`About ${step.name}`}
                  title={`About ${step.name}`}
                  className="trail-btn font-semibold text-[var(--ink)]"
                  onClick={() => onSelect(step.id)}>
                  {step.name}
                </button>
              ) : (
                <button type="button" className="trail-btn" onClick={() => onOpen(step.id)}>
                  {step.name}
                </button>
              )}
            </span>
          ))}
        </nav>
      )}

      {/* What a screen reader is told when the wheel changes. */}
      <p id="tree-wheel-status" className="sr-only" aria-live="polite">
        {focusNode ? focusNode.name : "All scripts"}: {count} scripts, {branches.length} lines of descent.
        {onOpen ? ` Arrow keys move between them, Enter opens one${focusNode ? ` or, with none chosen, the notes on ${focusNode.name}` : ""}, Escape goes up, Home shows all.` : ""}
      </p>

      <div
        className={`caption pointer-events-none absolute text-[10px] ${
          compact ? "bottom-2 right-3" : "bottom-3 right-4"
        }`}>
        {atRoot ? "" : `${count} of `}{allScripts.filter((s) => s.id !== "root").length} scripts
      </div>
    </div>
  );
}
