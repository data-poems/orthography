/**
 * Plate IV's map. Each origin is marked with the first letter of its own
 * script; how firmly the place is known is drawn as form (a crisp disc for a
 * site, a haloed double ring for a region, a faint wash for a broad zone), so
 * uncertainty never depends on color alone. Coastlines only: no modern
 * borders, because a point is a place of development, not a territory.
 *
 * The marks are painted on a canvas so scrubbing through five thousand years
 * stays smooth. Keyboard and screen-reader access does not depend on the
 * canvas: every mark has a positioned button with a roving tab stop, and every
 * script is also in the rail's list.
 */
import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { geoEqualEarth, geoGraticule10, geoPath, type GeoProjection } from "d3-geo";
import { select } from "d3-selection";
import { zoom, zoomIdentity, type D3ZoomEvent, type ZoomBehavior, type ZoomTransform } from "d3-zoom";
import "d3-transition";
import { feature } from "topojson-client";
import landTopology from "world-atlas/land-110m.json";
import { transmissionRoutes, type RouteEvidence } from "@/data/routes";
import type { LinkCertainty } from "@/data";
import {
  ancestorChain,
  atlasById,
  atlasFamilyColors,
  atlasFamilyGlow,
  formatYear,
  mappedEntries,
  precisionWords,
  stateAt,
  yearStateText,
  type AtlasEntry,
  type YearState,
} from "@/lib/origin-atlas";
import { motionMs } from "@/lib/utils";

export interface OriginMapHandle {
  zoomBy: (factor: number) => void;
  reset: () => void;
  /** Bring a script (and, when shown, its mapped ancestry) into view. */
  showScript: (id: string) => void;
}

export interface OriginMapProps {
  year: number;
  selectedId: string | null;
  /** null: no filter. Otherwise only these ids are at full strength. */
  matchIds: Set<string> | null;
  renderable: Set<string> | null;
  showCorridors: boolean;
  corridorEvidence: Set<RouteEvidence>;
  activeCorridorId: string | null;
  showAncestry: boolean;
  /** Draw out-of-use scripts hollow. Off for the midnight capture. */
  showUse?: boolean;
  bare?: boolean;
  compact?: boolean;
  /** Space kept clear of the world fit for overlays drawn on the canvas (title, year bar). */
  insets?: { top: number; right: number; bottom: number; left: number };
  /** Space kept clear when the camera frames a script, e.g. for an open side panel. */
  focusPad?: { top: number; right: number; bottom: number; left: number };
  onSelect: (id: string) => void;
  onCorridorSelect?: (id: string) => void;
  onZoomChange?: (k: number) => void;
}

/* ── Geometry ──────────────────────────────────────────────────────── */

type Projected = { entry: AtlasEntry; px: number; py: number };
type Mark = {
  key: string;
  kind: "point" | "cluster";
  entry: AtlasEntry;
  members: AtlasEntry[];
  /** Anchor (true position) and drawn position, in screen pixels. */
  ax: number;
  ay: number;
  x: number;
  y: number;
  r: number;
  state: YearState;
  dim: boolean;
  fixed: boolean;
};

const MAX_ZOOM = 18;
/** Where each hearth's name is set, as a direction from its mark. */
const HEARTH_DIRECTION: Record<string, [number, number]> = {
  cuneiform: [1, -0.55],
  "egyptian-hieroglyphs": [-1, 0.5],
  "oracle-bone": [0.35, -1],
  zapotec: [0.15, 1],
};
const SPREAD_LIMIT = 6;

const topology = landTopology as any;
const landFeature = (() => {
  const land = feature(topology, topology.objects.land) as any;
  // Antarctica holds no origin; dropping it gives the inhabited world the room.
  const polygons = (land.features?.[0]?.geometry ?? land.geometry).coordinates.filter(
    (polygon: number[][][]) => polygon[0].some(([, lat]) => lat > -60),
  );
  return { type: "Feature", properties: {}, geometry: { type: "MultiPolygon", coordinates: polygons } } as any;
})();
const graticule = geoGraticule10();

function curve(ax: number, ay: number, bx: number, by: number, bend: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const length = Math.hypot(dx, dy) || 1;
  const arc = Math.min(60, 14 + length * 0.12) * bend;
  return { cx: (ax + bx) / 2 - (dy / length) * arc, cy: (ay + by) / 2 + (dx / length) * arc };
}

/* ── Palette per theme ─────────────────────────────────────────────── */

const VELLUM = {
  land: "rgba(222, 210, 186, 0.72)",
  coast: "rgba(70, 52, 38, 0.32)",
  graticule: "rgba(70, 52, 38, 0.07)",
  disc: "#fbf6ec",
  ink: "#3b2f27",
  inkMid: "#5e4f43",
  inkFaint: "#857868",
  rubric: "#b5401f",
  halo: "rgba(244, 238, 226, 0.92)",
  badge: "#3b2f27",
  badgeText: "#fbf6ec",
};
const MIDNIGHT = {
  land: "rgba(22, 32, 68, 0.5)",
  coast: "rgba(130, 156, 222, 0.34)",
  graticule: "rgba(130, 156, 222, 0.05)",
  disc: "rgba(8, 13, 35, 0.62)",
  ink: "#dcdce8",
  inkMid: "#aab5cf",
  inkFaint: "#8a98b8",
  rubric: "#72d6f2",
  halo: "rgba(8, 13, 35, 0.85)",
  badge: "#dcdce8",
  badgeText: "#080d23",
};

function alpha(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

const certaintyAlpha: Record<LinkCertainty, number> = {
  attested: 0.9,
  probable: 0.7,
  disputed: 0.5,
  stimulus: 0.4,
};
const corridorDash: Record<RouteEvidence, number[]> = {
  attested: [],
  probable: [6, 4],
  adaptation: [1.5, 3.2],
};

/* ── Component ─────────────────────────────────────────────────────── */

const OriginMap = forwardRef<OriginMapHandle, OriginMapProps>(function OriginMap(props, ref) {
  const {
    year,
    selectedId,
    matchIds,
    renderable,
    showCorridors,
    corridorEvidence,
    activeCorridorId,
    showAncestry,
    showUse = true,
    bare = false,
    compact = false,
    insets,
    focusPad,
    onSelect,
    onCorridorSelect,
    onZoomChange,
  } = props;
  const midnight = typeof document !== "undefined" && document.documentElement.dataset.theme === "midnight";
  const palette = midnight ? MIDNIGHT : VELLUM;
  const familyColor = midnight ? atlasFamilyGlow : atlasFamilyColors;

  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const zoomRef = useRef<ZoomBehavior<HTMLCanvasElement, unknown> | null>(null);
  const transformRef = useRef<ZoomTransform>(zoomIdentity);
  const zoomingRef = useRef(false);
  const marksRef = useRef<Mark[]>([]);
  const corridorPathsRef = useRef<{ id: string; path: Path2D }[]>([]);
  const frameRef = useRef(0);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [overlay, setOverlay] = useState<Mark[]>([]);
  const [rovingKey, setRovingKey] = useState<string | null>(null);
  const [detailLand, setDetailLand] = useState<any>(null);
  const refocusRef = useRef<string | null>(null);
  const overlayTimer = useRef<number | undefined>(undefined);
  const markRadius = bare ? 10.5 : 12;

  /* Size */
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const measure = () => {
      const rect = host.getBoundingClientRect();
      setSize((previous) =>
        Math.round(rect.width) === previous.width && Math.round(rect.height) === previous.height
          ? previous
          : { width: Math.round(rect.width), height: Math.round(rect.height) },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  /* Projection and static paths */
  const geo = useMemo(() => {
    const { width, height } = size;
    if (!width || !height) return null;
    const pad = compact ? 8 : 18;
    // Frame the places writing began rather than the whole globe: the origins
    // run from Rapa Nui to Japan and from the Cape to the Urals.
    const frame = {
      type: "Feature",
      properties: {},
      geometry: {
        type: "MultiPoint",
        coordinates: [
          [-118, 8],
          [-112, -32],
          [150, -38],
          [152, 40],
          [40, 66],
          [-100, 48],
          ...mappedEntries.map((entry) => [entry.lon!, entry.lat!]),
        ],
      },
    } as any;
    const projection: GeoProjection = geoEqualEarth()
      .rotate([-18, 0])
      .fitExtent(
        insets
          ? [
              [pad + insets.left, pad + insets.top],
              [width - pad - insets.right, height - pad - insets.bottom],
            ]
          : [
              [pad + (compact ? 6 : 24), pad + (compact ? 22 : bare ? 70 : 44)],
              [width - pad - (compact ? 6 : 24), height - pad - (compact ? 10 : bare ? 40 : 30)],
            ],
        frame,
      );
    const path = geoPath(projection);
    const projected = new Map<string, Projected>();
    for (const entry of mappedEntries) {
      const point = projection([entry.lon!, entry.lat!]);
      if (point) projected.set(entry.id, { entry, px: point[0], py: point[1] });
    }
    return {
      projection,
      land: new Path2D(path(landFeature) ?? ""),
      graticule: new Path2D(path(graticule) ?? ""),
      projected,
    };
  }, [size, compact, bare, insets?.top, insets?.right, insets?.bottom, insets?.left]);

  const detailPath = useMemo(() => {
    if (!geo || !detailLand) return null;
    return new Path2D(geoPath(geo.projection)(detailLand) ?? "");
  }, [geo, detailLand]);

  /* Finer coastlines arrive only when a reader zooms in. */
  const wantDetail = useCallback(() => {
    if (detailLand) return;
    import("world-atlas/land-50m.json").then((module) => {
      const topo = (module as any).default ?? module;
      const land = feature(topo, topo.objects.land) as any;
      const geometry = land.features?.[0]?.geometry ?? land.geometry;
      setDetailLand({
        type: "Feature",
        properties: {},
        geometry: {
          type: "MultiPolygon",
          coordinates: geometry.coordinates.filter((polygon: number[][][]) => polygon[0].some(([, lat]) => lat > -60)),
        },
      });
    });
  }, [detailLand]);

  /* The ids the ancestry overlay pins in place. */
  const ancestry = useMemo(() => {
    if (!selectedId || !showAncestry) return [] as ReturnType<typeof ancestorChain>;
    return ancestorChain(selectedId);
  }, [selectedId, showAncestry]);

  /* ── Layout of marks at the current transform ──────────────────── */
  const layoutMarks = useCallback((): Mark[] => {
    if (!geo) return [];
    const t = transformRef.current;
    const r = markRadius;
    const pinned = new Set<string>();
    if (selectedId) pinned.add(selectedId);
    for (const step of ancestry) pinned.add(step.entry.id);

    type Candidate = { entry: AtlasEntry; x: number; y: number; state: YearState; dim: boolean };
    const candidates: Candidate[] = [];
    for (const { entry, px, py } of Array.from(geo.projected.values())) {
      const state = showUse ? stateAt(entry, year) : entry.start > year ? "future" : "in-use";
      if (state === "future" && entry.id !== selectedId) continue;
      const [x, y] = t.apply([px, py]);
      candidates.push({ entry, x, y, state, dim: !!matchIds && !matchIds.has(entry.id) });
    }
    // Seeds in order of consequence: the selection and its ancestors, the four
    // hearths, then the oldest records, so a collapsed cluster shows its eldest letter.
    const rank = (c: Candidate) =>
      (pinned.has(c.entry.id) ? 0 : c.entry.hearth ? 1 : 2) * 1e5 + (c.dim ? 5e4 : 0) + c.entry.start;
    candidates.sort((a, b) => rank(a) - rank(b));

    const groups: { seed: Candidate; members: Candidate[] }[] = [];
    const reach = r * 2.3;
    const marks: Mark[] = [];
    for (const candidate of candidates) {
      if (pinned.has(candidate.entry.id)) {
        marks.push({
          key: `pt:${candidate.entry.id}`,
          kind: "point",
          entry: candidate.entry,
          members: [candidate.entry],
          ax: candidate.x,
          ay: candidate.y,
          x: candidate.x,
          y: candidate.y,
          r,
          state: candidate.state,
          dim: candidate.dim,
          fixed: true,
        });
        continue;
      }
      const home = groups.find((group) => Math.hypot(group.seed.x - candidate.x, group.seed.y - candidate.y) < reach);
      if (home) home.members.push(candidate);
      else groups.push({ seed: candidate, members: [candidate] });
    }
    for (const group of groups) {
      if (!bare && group.members.length > SPREAD_LIMIT && t.k < MAX_ZOOM * 0.98) {
        const seed = group.seed;
        marks.push({
          key: `cl:${seed.entry.id}`,
          kind: "cluster",
          entry: seed.entry,
          members: group.members.map((member) => member.entry),
          ax: seed.x,
          ay: seed.y,
          x: seed.x,
          y: seed.y,
          r: r + 2,
          state: seed.state,
          dim: group.members.every((member) => member.dim),
          fixed: true,
        });
      } else {
        for (const member of group.members) {
          marks.push({
            key: `pt:${member.entry.id}`,
            kind: "point",
            entry: member.entry,
            members: [member.entry],
            ax: member.x,
            ay: member.y,
            x: member.x,
            y: member.y,
            r: member.entry.precision === "broad" ? r * 0.75 : r,
            state: member.state,
            dim: member.dim,
            fixed: false,
          });
        }
      }
    }

    // Small overlaps are spread apart rather than hidden; each displaced mark
    // keeps a hairline to its recorded position.
    const movable = marks.filter((mark) => !mark.fixed);
    if (movable.length) {
      const cell = r * 3;
      for (let iteration = 0; iteration < 28; iteration++) {
        const grid = new Map<string, Mark[]>();
        for (const mark of marks) {
          const key = `${Math.floor(mark.x / cell)}:${Math.floor(mark.y / cell)}`;
          const bucket = grid.get(key);
          if (bucket) bucket.push(mark);
          else grid.set(key, [mark]);
        }
        let moved = false;
        for (const mark of movable) {
          const gx = Math.floor(mark.x / cell);
          const gy = Math.floor(mark.y / cell);
          for (let ix = gx - 1; ix <= gx + 1; ix++) {
            for (let iy = gy - 1; iy <= gy + 1; iy++) {
              for (const other of grid.get(`${ix}:${iy}`) ?? []) {
                if (other === mark) continue;
                const min = mark.r + other.r + 1.5;
                let dx = mark.x - other.x;
                let dy = mark.y - other.y;
                let distance = Math.hypot(dx, dy);
                if (distance >= min) continue;
                if (distance < 0.01) {
                  const angle = (mark.entry.start % 360) * 0.0174 + mark.entry.id.length;
                  dx = Math.cos(angle);
                  dy = Math.sin(angle);
                  distance = 1;
                }
                const push = (min - distance) / (other.fixed ? 1 : 2);
                mark.x += (dx / distance) * push;
                mark.y += (dy / distance) * push;
                moved = true;
              }
            }
          }
        }
        for (const mark of movable) {
          mark.x += (mark.ax - mark.x) * 0.04;
          mark.y += (mark.ay - mark.y) * 0.04;
        }
        if (!moved) break;
      }
    }
    return marks;
  }, [geo, year, selectedId, matchIds, ancestry, showUse, bare]);

  /* ── Painting ─────────────────────────────────────────────────── */
  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !geo) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const dpr = window.devicePixelRatio || 1;
    const { width, height } = size;
    if (canvas.width !== Math.round(width * dpr)) canvas.width = Math.round(width * dpr);
    if (canvas.height !== Math.round(height * dpr)) canvas.height = Math.round(height * dpr);
    const t = transformRef.current;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);

    // Base: graticule, land, coast.
    context.save();
    context.setTransform(dpr * t.k, 0, 0, dpr * t.k, dpr * t.x, dpr * t.y);
    context.lineWidth = 0.6 / t.k;
    context.strokeStyle = palette.graticule;
    context.stroke(geo.graticule);
    const land = t.k > 2.2 && detailPath ? detailPath : geo.land;
    context.fillStyle = palette.land;
    context.fill(land);
    if (midnight) {
      context.shadowColor = "rgba(110, 140, 230, 0.35)";
      context.shadowBlur = 6;
    }
    context.lineWidth = (midnight ? 0.8 : 0.7) / t.k;
    context.strokeStyle = palette.coast;
    context.stroke(land);
    context.restore();

    const marks = layoutMarks();
    marksRef.current = marks;
    const byId = new Map<string, Mark>();
    for (const mark of marks) for (const member of mark.members) byId.set(member.id, mark);
    const r = markRadius;
    const anchorOf = (id: string) => {
      const p = geo.projected.get(id);
      return p ? t.apply([p.px, p.py]) : null;
    };

    // Broad zones: a wide, faint wash under everything else.
    for (const mark of marks) {
      if (mark.kind !== "point" || mark.entry.precision !== "broad") continue;
      const color = familyColor[mark.entry.family];
      const radius = r * 2.6 * Math.max(1, Math.sqrt(t.k));
      const gradient = context.createRadialGradient(mark.ax, mark.ay, 0, mark.ax, mark.ay, radius);
      const strength = (mark.dim ? 0.04 : midnight ? 0.22 : 0.16) * (mark.state === "out-of-use" ? 0.6 : 1);
      gradient.addColorStop(0, alpha(color, strength));
      gradient.addColorStop(1, alpha(color, 0));
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(mark.ax, mark.ay, radius, 0, Math.PI * 2);
      context.fill();
    }

    // Corridors: curated transmission claims, styled by evidence.
    const corridorPaths: { id: string; path: Path2D }[] = [];
    if (showCorridors) {
      transmissionRoutes.forEach((route, routeIndex) => {
        if (!corridorEvidence.has(route.evidence)) return;
        const path = new Path2D();
        let drawn = false;
        for (const chain of [route.stops, ...(route.branches ?? [])]) {
          for (let index = 1; index < chain.length; index++) {
            const from = atlasById.get(chain[index - 1]);
            const to = atlasById.get(chain[index]);
            if (!from || !to || from.start > year || to.start > year) continue;
            const a = anchorOf(from.id);
            const b = anchorOf(to.id);
            if (!a || !b) continue;
            const c = curve(a[0], a[1], b[0], b[1], (routeIndex + index) % 2 ? 0.55 : -0.55);
            path.moveTo(a[0], a[1]);
            path.quadraticCurveTo(c.cx, c.cy, b[0], b[1]);
            drawn = true;
          }
        }
        if (!drawn) return;
        corridorPaths.push({ id: route.id, path });
        const active = activeCorridorId === route.id;
        context.save();
        context.setLineDash(corridorDash[route.evidence]);
        context.lineCap = "round";
        context.lineWidth = active ? 2.4 : 1.4;
        if (midnight) {
          context.shadowColor = "rgba(140, 170, 240, 0.6)";
          context.shadowBlur = 5;
          context.strokeStyle = active ? palette.rubric : "rgba(170, 190, 240, 0.42)";
        } else {
          context.strokeStyle = active ? palette.rubric : alpha("#5e4f43", 0.62);
        }
        if (showAncestry && selectedId && !active) context.globalAlpha = 0.3;
        context.stroke(path);
        context.restore();
      });
    }
    corridorPathsRef.current = corridorPaths;

    // Ancestry: neutral hairlines, curved the other way, with end ticks. A leg
    // that touches a broad or unpinned origin stays in the panel only.
    const legEnds: { x: number; y: number; entry: AtlasEntry }[] = [];
    if (showAncestry && selectedId) {
      const chain = [atlasById.get(selectedId)!, ...ancestry.map((step) => step.entry)];
      for (let index = 1; index < chain.length; index++) {
        const child = chain[index - 1];
        const parent = chain[index];
        const certainty = ancestry[index - 1].certainty;
        const drawable = (entry: AtlasEntry) => entry.precision === "site" || entry.precision === "region";
        if (!drawable(child) || !drawable(parent)) continue;
        const childMark = byId.get(child.id);
        const parentMark = byId.get(parent.id);
        if (!childMark || !parentMark) continue;
        const ax = childMark.x;
        const ay = childMark.y;
        const bx = parentMark.x;
        const by = parentMark.y;
        const length = Math.hypot(bx - ax, by - ay);
        const endGap = (entry: AtlasEntry, mark: Mark) => (entry.precision === "region" ? mark.r * 2.2 : mark.r + 3);
        const startGap = endGap(child, childMark);
        const stopGap = endGap(parent, parentMark);
        if (length < startGap + stopGap + 4) continue;
        const c = curve(ax, ay, bx, by, -0.9);
        // Trim the quadratic at both ends by stepping along it.
        const at = (u: number) => [
          (1 - u) * (1 - u) * ax + 2 * (1 - u) * u * c.cx + u * u * bx,
          (1 - u) * (1 - u) * ay + 2 * (1 - u) * u * c.cy + u * u * by,
        ];
        const arcLength = length * 1.08;
        const u0 = Math.min(0.45, startGap / arcLength);
        const u1 = Math.max(0.55, 1 - stopGap / arcLength);
        context.save();
        context.strokeStyle = midnight ? alpha("#dcdce8", certaintyAlpha[certainty]) : alpha("#3b2f27", certaintyAlpha[certainty]);
        context.lineWidth = 0.9;
        if (certainty === "disputed" || certainty === "stimulus") context.setLineDash([3, 2.5]);
        context.beginPath();
        const steps = 28;
        for (let s = 0; s <= steps; s++) {
          const [x, y] = at(u0 + ((u1 - u0) * s) / steps);
          if (!s) context.moveTo(x, y);
          else context.lineTo(x, y);
        }
        context.stroke();
        context.setLineDash([]);
        // End ticks, perpendicular to the curve.
        for (const u of [u0, u1]) {
          const [x, y] = at(u);
          const [x2, y2] = at(Math.min(1, u + 0.01));
          const angle = Math.atan2(y2 - y, x2 - x) + Math.PI / 2;
          context.beginPath();
          context.moveTo(x - Math.cos(angle) * 4, y - Math.sin(angle) * 4);
          context.lineTo(x + Math.cos(angle) * 4, y + Math.sin(angle) * 4);
          context.stroke();
        }
        context.restore();
        legEnds.push({ x: parentMark.x, y: parentMark.y, entry: parent });
      }
    }

    // Leader hairlines for marks nudged off their recorded point.
    context.save();
    context.lineWidth = 0.8;
    for (const mark of marks) {
      if (mark.fixed || Math.hypot(mark.x - mark.ax, mark.y - mark.ay) < 3) continue;
      context.strokeStyle = midnight ? "rgba(200, 210, 240, 0.35)" : "rgba(59, 47, 39, 0.35)";
      context.beginPath();
      context.moveTo(mark.ax, mark.ay);
      context.lineTo(mark.x, mark.y);
      context.stroke();
      context.fillStyle = context.strokeStyle;
      context.beginPath();
      context.arc(mark.ax, mark.ay, 1.4, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();

    // Marks.
    const drawGlyph = (entry: AtlasEntry, x: number, y: number, size: number, color: string, glow: boolean) => {
      if (!entry.glyph || !renderable?.has(entry.id)) return false;
      context.font = `${size}px ${entry.font}`;
      let measure = context.measureText(entry.glyph);
      let fontSize = size;
      const maxWidth = r * 1.45;
      if (measure.width > maxWidth) {
        fontSize = Math.max(8, (size * maxWidth) / measure.width);
        context.font = `${fontSize}px ${entry.font}`;
        measure = context.measureText(entry.glyph);
      }
      const ascent = measure.actualBoundingBoxAscent || fontSize * 0.7;
      const descent = measure.actualBoundingBoxDescent || 0;
      const left = measure.actualBoundingBoxLeft || 0;
      const right = measure.actualBoundingBoxRight || measure.width;
      context.fillStyle = color;
      if (glow) {
        context.shadowColor = color;
        context.shadowBlur = 9;
      }
      context.textAlign = "left";
      context.textBaseline = "alphabetic";
      context.fillText(entry.glyph, x - (right - left) / 2 + left - 0, y + (ascent - descent) / 2);
      context.shadowBlur = 0;
      return true;
    };

    const drawDisc = (mark: Mark, x: number, y: number) => {
      const { entry } = mark;
      const color = familyColor[entry.family];
      const hollow = mark.state === "out-of-use";
      const future = mark.state === "future";
      const radius = mark.r;
      context.save();
      context.globalAlpha = mark.dim ? 0.16 : future ? 0.5 : 1;
      if (entry.precision === "region" && !future) {
        const halo = context.createRadialGradient(x, y, radius * 0.8, x, y, radius * 2.1);
        halo.addColorStop(0, alpha(color, hollow ? 0.08 : midnight ? 0.3 : 0.16));
        halo.addColorStop(1, alpha(color, 0));
        context.fillStyle = halo;
        context.beginPath();
        context.arc(x, y, radius * 2.1, 0, Math.PI * 2);
        context.fill();
      }
      if (entry.precision === "broad" && mark.kind === "point") {
        context.strokeStyle = alpha(color, hollow ? 0.45 : 0.85);
        context.lineWidth = 1.2;
        context.setLineDash([2.2, 2.2]);
        context.beginPath();
        context.arc(x, y, radius * 0.7, 0, Math.PI * 2);
        context.stroke();
        context.setLineDash([]);
        context.fillStyle = alpha(color, hollow ? 0.4 : 0.9);
        context.beginPath();
        context.arc(x, y, 2, 0, Math.PI * 2);
        context.fill();
        context.restore();
        return;
      }
      if (future) context.setLineDash([3, 3]);
      const glyphColor = hollow ? alpha(color, midnight ? 0.6 : 0.72) : color;
      const hasGlyph = !!entry.glyph && !!renderable?.has(entry.id);
      // Disc
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      if (!hollow) {
        context.fillStyle = palette.disc;
        context.fill();
        if (!hasGlyph) {
          // No honest glyph: a plain tinted disc with a centre point.
          context.fillStyle = alpha(color, midnight ? 0.3 : 0.2);
          context.fill();
        }
      }
      context.lineWidth = hollow ? 1.1 : 1.5;
      context.strokeStyle = hollow ? alpha(color, 0.7) : midnight ? alpha(color, 0.8) : color;
      if (midnight && !hollow) {
        context.shadowColor = color;
        context.shadowBlur = 6;
      }
      context.stroke();
      context.shadowBlur = 0;
      if (entry.precision === "region") {
        context.lineWidth = 0.8;
        context.beginPath();
        context.arc(x, y, radius + 2.8, 0, Math.PI * 2);
        context.strokeStyle = alpha(color, hollow ? 0.35 : 0.7);
        context.stroke();
      }
      context.setLineDash([]);
      if (hasGlyph) drawGlyph(entry, x, y, 14.5, glyphColor, midnight && !hollow);
      else {
        context.fillStyle = alpha(color, hollow ? 0.6 : 0.95);
        context.beginPath();
        context.arc(x, y, 2.6, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
    };

    // Points first, then clusters on top.
    for (const mark of marks) if (mark.kind === "point") drawDisc(mark, mark.x, mark.y);
    for (const mark of marks) {
      if (mark.kind !== "cluster") continue;
      const color = familyColor[mark.entry.family];
      context.save();
      context.globalAlpha = mark.dim ? 0.2 : 1;
      // A stack of coins: the cluster is several records, not one place.
      for (const offset of [5, 2.5]) {
        context.beginPath();
        context.arc(mark.x + offset, mark.y + offset * 0.6, mark.r, 0, Math.PI * 2);
        context.fillStyle = midnight ? "rgba(16, 23, 47, 0.9)" : "#f4ecdd";
        context.fill();
        context.lineWidth = 1;
        context.strokeStyle = midnight ? alpha(color, 0.45) : alpha("#3b2f27", 0.35);
        context.stroke();
      }
      context.restore();
      drawDisc({ ...mark, kind: "point" }, mark.x, mark.y);
      // Count badge.
      const label = String(mark.members.length);
      context.save();
      context.globalAlpha = mark.dim ? 0.3 : 1;
      context.font = "600 10px 'JetBrains Mono', monospace";
      const w = Math.max(15, context.measureText(label).width + 8);
      const bx = mark.x + mark.r * 0.72;
      const by = mark.y - mark.r * 0.95;
      context.fillStyle = palette.badge;
      context.beginPath();
      context.roundRect(bx - w / 2, by - 7.5, w, 15, 7.5);
      context.fill();
      context.fillStyle = palette.badgeText;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(label, bx, by + 0.5);
      context.restore();
    }

    // Hearths: a quiet ring and a place name, never a pulse. Each name sits in
    // open water or empty land in a fixed direction so it never sits on a mark.
    const hearthLabels: { x: number; y: number; text: string; align: CanvasTextAlign }[] = [];
    for (const mark of marks) {
      const hearth = mark.entry.hearth;
      if (!hearth || mark.state === "future") continue;
      if (mark.x < 0 || mark.y < 0 || mark.x > width || mark.y > height) continue;
      context.save();
      context.globalAlpha = mark.dim ? 0.25 : 1;
      context.strokeStyle = midnight ? "rgba(220, 220, 232, 0.6)" : "rgba(59, 47, 39, 0.55)";
      context.lineWidth = 0.9;
      context.beginPath();
      context.arc(mark.x, mark.y, mark.r + 6.5, 0, Math.PI * 2);
      context.stroke();
      const [dx, dy] = HEARTH_DIRECTION[mark.entry.id] ?? [0, -1];
      const reach = mark.r + (compact ? 22 : 34);
      const length = Math.hypot(dx, dy) || 1;
      const ex = mark.x + (dx / length) * reach;
      const ey = mark.y + (dy / length) * reach;
      context.beginPath();
      context.moveTo(mark.x + (dx / length) * (mark.r + 6.5), mark.y + (dy / length) * (mark.r + 6.5));
      context.lineTo(ex, ey);
      context.stroke();
      context.restore();
      hearthLabels.push({
        x: ex + (dx > 0.2 ? 4 : dx < -0.2 ? -4 : 0),
        y: ey + (dy > 0.2 ? 8 : dy < -0.2 ? -4 : 3),
        text: `${hearth.toUpperCase()} · ${formatYear(mark.entry.start)}`,
        align: dx > 0.2 ? "left" : dx < -0.2 ? "right" : "center",
      });
    }

    // Dates beside the ancestors on the map.
    if (showAncestry) {
      context.save();
      context.font = "500 9.5px 'JetBrains Mono', monospace";
      context.textAlign = "left";
      context.textBaseline = "top";
      for (const end of legEnds) {
        const mark = byId.get(end.entry.id);
        if (!mark) continue;
        const text = `${end.entry.node.name} · ${formatYear(end.entry.start)}`;
        const x = mark.x + mark.r + 5;
        const y = mark.y + 3;
        context.lineWidth = 3;
        context.strokeStyle = palette.halo;
        context.strokeText(text, x, y);
        context.fillStyle = palette.inkMid;
        context.fillText(text, x, y);
      }
      context.restore();
    }

    // Selection.
    const selectedMark = selectedId ? byId.get(selectedId) : undefined;
    if (selectedMark) {
      const { x, y } = selectedMark;
      context.save();
      context.strokeStyle = palette.rubric;
      context.lineWidth = 2;
      if (selectedMark.state === "future") context.setLineDash([3, 3]);
      context.beginPath();
      context.arc(x, y, selectedMark.r + 4.5, 0, Math.PI * 2);
      context.stroke();
      const entry = atlasById.get(selectedId!)!;
      const name = entry.node.name;
      context.setLineDash([]);
      context.font = `600 ${compact ? 15 : 17}px 'Cormorant Garamond', Georgia, serif`;
      context.textAlign = "left";
      context.textBaseline = "middle";
      const lx = x + selectedMark.r + 9;
      context.lineWidth = 4;
      context.strokeStyle = palette.halo;
      context.strokeText(name, lx, y - 2);
      context.fillStyle = palette.ink;
      context.fillText(name, lx, y - 2);
      const sub = selectedMark.state === "future" ? `from ${formatYear(entry.start)}` : formatYear(entry.start);
      context.font = "500 9.5px 'JetBrains Mono', monospace";
      context.lineWidth = 3;
      context.strokeText(sub, lx, y + 12);
      context.fillStyle = palette.inkMid;
      context.fillText(sub, lx, y + 12);
      context.restore();
    }

    // Hover / keyboard focus ring.
    const pointerKey = hoverKey ?? focusKey;
    const hovered = pointerKey ? marks.find((mark) => mark.key === pointerKey) : undefined;
    if (hovered && hovered.entry.id !== selectedId) {
      context.save();
      context.strokeStyle = palette.ink;
      context.lineWidth = 1.2;
      context.beginPath();
      context.arc(hovered.x, hovered.y, hovered.r + 4, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    }

    context.save();
    context.font = `500 ${compact ? 8.5 : 9.5}px 'JetBrains Mono', monospace`;
    context.letterSpacing = "1.4px";
    context.textBaseline = "middle";
    for (const label of hearthLabels) {
      if (compact && t.k < 1.8) break;
      // Keep every name inside the frame.
      const textWidth = context.measureText(label.text).width + 6;
      const left = label.align === "left" ? label.x : label.align === "right" ? label.x - textWidth : label.x - textWidth / 2;
      if (left < 6) label.x += 6 - left;
      else if (left + textWidth > width - 6) label.x -= left + textWidth - width + 6;
      context.textAlign = label.align;
      context.lineWidth = 3.5;
      context.strokeStyle = palette.halo;
      context.strokeText(label.text, label.x, label.y);
      context.fillStyle = midnight ? "#c9cde0" : palette.inkMid;
      context.fillText(label.text, label.x, label.y);
    }
    context.restore();

    hostRef.current?.setAttribute("data-marks", String(marks.length));
    hostRef.current?.setAttribute("data-clusters", String(marks.filter((mark) => mark.kind === "cluster").length));
  }, [
    geo,
    size,
    palette,
    midnight,
    detailPath,
    layoutMarks,
    familyColor,
    showCorridors,
    corridorEvidence,
    activeCorridorId,
    year,
    showAncestry,
    selectedId,
    ancestry,
    renderable,
    hoverKey,
    focusKey,
    compact,
  ]);

  const paintRef = useRef(paint);
  paintRef.current = paint;
  const requestPaint = useCallback(() => {
    if (frameRef.current) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0;
      paintRef.current();
    });
  }, []);

  /* Overlay buttons follow the painted marks once motion settles. */
  const scheduleOverlay = useCallback(() => {
    window.clearTimeout(overlayTimer.current);
    overlayTimer.current = window.setTimeout(() => {
      if (zoomingRef.current) return;
      const active = document.activeElement as HTMLElement | null;
      if (active?.dataset.markKey && hostRef.current?.contains(active)) {
        refocusRef.current = active.dataset.markEntry ?? null;
      }
      setOverlay(marksRef.current.slice());
    }, 110);
  }, []);

  useEffect(() => {
    requestPaint();
    scheduleOverlay();
  }, [paint, requestPaint, scheduleOverlay]);

  useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

  /* Zoom behaviour */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !geo) return;
    const behavior = zoom<HTMLCanvasElement, unknown>()
      .scaleExtent([1, MAX_ZOOM])
      .translateExtent([
        [-size.width * 0.05, -size.height * 0.1],
        [size.width * 1.05, size.height * 1.1],
      ])
      .extent([
        [0, 0],
        [size.width, size.height],
      ])
      .on("start", () => {
        zoomingRef.current = true;
      })
      .on("zoom", (event: D3ZoomEvent<HTMLCanvasElement, unknown>) => {
        transformRef.current = event.transform;
        if (event.transform.k > 2.2) wantDetail();
        requestPaint();
      })
      .on("end", (event: D3ZoomEvent<HTMLCanvasElement, unknown>) => {
        zoomingRef.current = false;
        hostRef.current?.setAttribute("data-zoom", event.transform.k.toFixed(2));
        onZoomChange?.(event.transform.k);
        scheduleOverlay();
      });
    zoomRef.current = behavior;
    const selection = select(canvas);
    selection.call(behavior);
    selection.on("dblclick.zoom", null);
    // Keep the current view across a resize.
    selection.call(behavior.transform, transformRef.current);
    return () => {
      selection.on(".zoom", null);
    };
  }, [geo, size, requestPaint, scheduleOverlay, wantDetail, onZoomChange]);

  const transitionTo = useCallback(
    (transform: ZoomTransform, ms = 520) => {
      const canvas = canvasRef.current;
      const behavior = zoomRef.current;
      if (!canvas || !behavior) return;
      const selection = select(canvas);
      const duration = motionMs(ms);
      if (!duration) selection.call(behavior.transform, transform);
      else selection.transition().duration(duration).call(behavior.transform, transform);
    },
    [],
  );

  type Pad = { top: number; right: number; bottom: number; left: number };
  const fitPoints = useCallback(
    (points: [number, number][], options: { minK?: number; maxK?: number; pad?: Pad } = {}) => {
      if (!points.length || !size.width) return;
      const pad = options.pad ?? focusPad ?? (compact ? { top: 44, right: 70, bottom: 30, left: 30 } : { top: 80, right: 170, bottom: 175, left: 80 });
      const xs = points.map((p) => p[0]);
      const ys = points.map((p) => p[1]);
      const x0 = Math.min(...xs);
      const x1 = Math.max(...xs);
      const y0 = Math.min(...ys);
      const y1 = Math.max(...ys);
      const boxWidth = size.width - pad.left - pad.right;
      const boxHeight = size.height - pad.top - pad.bottom;
      const k = Math.max(
        options.minK ?? 1,
        Math.min(options.maxK ?? MAX_ZOOM, Math.min(boxWidth / Math.max(1, x1 - x0), boxHeight / Math.max(1, y1 - y0))),
      );
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      const sx = pad.left + boxWidth / 2;
      const sy = pad.top + boxHeight / 2;
      transitionTo(zoomIdentity.translate(sx - cx * k, sy - cy * k).scale(k));
    },
    [size, transitionTo, compact, focusPad],
  );

  const zoomCluster = useCallback(
    (mark: Mark) => {
      if (!geo) return;
      const points = mark.members
        .map((member) => geo.projected.get(member.id))
        .filter((p): p is Projected => !!p)
        .map((p) => [p.px, p.py] as [number, number]);
      const k = transformRef.current.k;
      refocusRef.current = mark.entry.id;
      fitPoints(points, { minK: Math.min(12, k * 2.2), maxK: Math.max(12, k * 2.2) });
    },
    [geo, fitPoints, compact],
  );

  useImperativeHandle(
    ref,
    () => ({
      zoomBy: (factor: number) => {
        const canvas = canvasRef.current;
        const behavior = zoomRef.current;
        if (!canvas || !behavior) return;
        const selection = select(canvas);
        const duration = motionMs(220);
        if (!duration) selection.call(behavior.scaleBy, factor);
        else selection.transition().duration(duration).call(behavior.scaleBy, factor);
      },
      reset: () => transitionTo(zoomIdentity, 420),
      showScript: (id: string) => {
        if (!geo) return;
        const own = geo.projected.get(id);
        const ids = [id, ...(showAncestry ? ancestorChain(id).map((step) => step.entry.id) : [])];
        const points = ids
          .map((candidate) => geo.projected.get(candidate))
          .filter((p): p is Projected => !!p && (p.entry.precision === "site" || p.entry.precision === "region" || p.entry.id === id))
          .map((p) => [p.px, p.py] as [number, number]);
        if (!own && !points.length) return;
        if (points.length > 1) fitPoints(points, { maxK: 9 });
        else if (own) {
          const k = Math.max(transformRef.current.k, compact ? 3.2 : 4.2);
          const cx = focusPad ? focusPad.left + (size.width - focusPad.left - focusPad.right) / 2 : size.width / 2;
          const cy = focusPad ? focusPad.top + (size.height - focusPad.top - focusPad.bottom) / 2 : size.height / 2;
          transitionTo(zoomIdentity.translate(cx - own.px * k, cy - own.py * k).scale(k));
        }
      },
    }),
    [geo, showAncestry, fitPoints, transitionTo, size, compact, focusPad],
  );

  /* Pointer interaction on the canvas */
  const hitTest = (x: number, y: number): Mark | undefined => {
    let best: Mark | undefined;
    let bestDistance = Infinity;
    for (const mark of marksRef.current) {
      const distance = Math.hypot(mark.x - x, mark.y - y);
      if (distance <= mark.r + 4 && distance < bestDistance) {
        best = mark;
        bestDistance = distance;
      }
    }
    return best;
  };
  const corridorAt = (x: number, y: number) => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!context) return undefined;
    const dpr = window.devicePixelRatio || 1;
    context.save();
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.lineWidth = 10;
    const hit = corridorPathsRef.current.find((candidate) => context.isPointInStroke(candidate.path, x * dpr, y * dpr));
    context.restore();
    return hit?.id;
  };
  const localPoint = (event: React.PointerEvent | React.MouseEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top] as const;
  };
  const activateMark = (mark: Mark) => {
    if (mark.kind === "cluster") zoomCluster(mark);
    else onSelect(mark.entry.id);
  };

  /* Roving tab stop over the overlay buttons. */
  const ordered = useMemo(
    () =>
      overlay
        .filter((mark) => mark.x > -mark.r && mark.y > -mark.r && mark.x < size.width + mark.r && mark.y < size.height + mark.r)
        .sort((a, b) => a.x - b.x || a.y - b.y),
    [overlay, size],
  );
  const activeKey =
    rovingKey && ordered.some((mark) => mark.key === rovingKey)
      ? rovingKey
      : (ordered.find((mark) => mark.members.some((member) => member.id === selectedId)) ?? ordered[0])?.key ?? null;

  useLayoutEffect(() => {
    const want = refocusRef.current;
    if (!want) return;
    const host = hostRef.current;
    const active = document.activeElement;
    if (active && active !== document.body && host && !host.contains(active)) {
      refocusRef.current = null;
      return;
    }
    const target = ordered.find((mark) => mark.members.some((member) => member.id === want));
    if (!target) return;
    refocusRef.current = null;
    if (active === document.body || (active && host?.contains(active))) {
      const button = host?.querySelector<HTMLButtonElement>(`[data-mark-key="${target.key}"]`);
      if (button && document.activeElement !== button) {
        setRovingKey(target.key);
        button.focus({ preventScroll: true });
      }
    }
  }, [ordered]);

  const onMarkKey = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const moves: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    let next = -1;
    if (event.key in moves) next = (index + moves[event.key] + ordered.length) % ordered.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = ordered.length - 1;
    if (next < 0) return;
    event.preventDefault();
    const key = ordered[next].key;
    setRovingKey(key);
    hostRef.current?.querySelector<HTMLButtonElement>(`[data-mark-key="${key}"]`)?.focus();
  };

  const describe = (mark: Mark) => {
    if (mark.kind === "cluster") {
      const names = mark.members.slice(0, 4).map((member) => member.node.name).join(", ");
      return `${mark.members.length} origins near ${mark.entry.origin?.label ?? mark.entry.node.region}: ${names}${mark.members.length > 4 ? " and others" : ""}. Zoom in to separate them.`;
    }
    const entry = mark.entry;
    const extra = yearStateText(entry, year);
    return `${entry.node.name}, ${formatYear(entry.start)}, ${precisionWords[entry.precision].short.toLowerCase()}: ${entry.origin?.label ?? ""}${extra ? `, ${extra}` : ""}${entry.hearth ? ", an independent invention" : ""}`;
  };

  const tipKey = hoverKey ?? focusKey;
  const tip = tipKey ? marksRef.current.find((mark) => mark.key === tipKey) ?? overlay.find((mark) => mark.key === tipKey) : undefined;

  return (
    <div
      ref={hostRef}
      className="origin-map relative h-full w-full overflow-hidden"
      data-zoom="1.00"
      data-glyphs-ready={renderable ? "true" : "false"}>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 h-full w-full"
        style={{ touchAction: "none", cursor: hoverKey ? "pointer" : "grab" }}
        onPointerMove={(event) => {
          if (zoomingRef.current) return;
          const [x, y] = localPoint(event);
          const mark = hitTest(x, y);
          setHoverKey(mark?.key ?? null);
          if (canvasRef.current) {
            canvasRef.current.style.cursor = mark ? (mark.kind === "cluster" ? "zoom-in" : "pointer") : corridorAt(x, y) ? "pointer" : "grab";
          }
        }}
        onPointerLeave={() => setHoverKey(null)}
        onClick={(event) => {
          const [x, y] = localPoint(event);
          const mark = hitTest(x, y);
          if (mark) activateMark(mark);
          else {
            const corridor = showCorridors ? corridorAt(x, y) : undefined;
            if (corridor) onCorridorSelect?.(corridor);
          }
        }}
      />
      {!bare && (
        <div
          role="group"
          aria-label="Origins on the map. Arrow keys move between marks; Enter selects a script or zooms into a cluster."
          className="pointer-events-none absolute inset-0">
          {ordered.map((mark, index) => (
            <button
              key={mark.key}
              type="button"
              data-mark-key={mark.key}
              data-mark-entry={mark.entry.id}
              tabIndex={mark.key === activeKey ? 0 : -1}
              aria-label={describe(mark)}
              aria-current={mark.entry.id === selectedId ? "true" : undefined}
              className="origin-mark-button absolute rounded-full"
              style={{ left: mark.x - mark.r - 3, top: mark.y - mark.r - 3, width: (mark.r + 3) * 2, height: (mark.r + 3) * 2 }}
              onFocus={() => {
                setFocusKey(mark.key);
                setRovingKey(mark.key);
              }}
              onBlur={() => setFocusKey(null)}
              onKeyDown={(event) => onMarkKey(event, index)}
              onClick={() => activateMark(mark)}
            />
          ))}
        </div>
      )}
      {tip && !bare && (
        <div
          className="pointer-events-none absolute z-10 max-w-[15rem] border border-border bg-[var(--vellum)]/95 px-3 py-2 shadow-[0_8px_20px_-14px_oklch(0.28_0.022_55/0.55)]"
          style={{
            left: Math.min(size.width - 230, Math.max(8, tip.x + tip.r + 10)),
            top: Math.min(size.height - 90, Math.max(8, tip.y + tip.r + 6)),
          }}>
          {tip.kind === "cluster" ? (
            <>
              <div className="caption text-[9px]">{tip.members.length} origins · select to zoom in</div>
              <div className="mt-0.5 text-[0.86rem] leading-snug text-[var(--ink-mid)]">
                {tip.members.slice(0, 5).map((member) => member.node.name).join(", ")}
                {tip.members.length > 5 ? ` and ${tip.members.length - 5} more` : ""}
              </div>
            </>
          ) : (
            <>
              <div className="caption flex items-center gap-1.5 text-[9px]">
                <span>{precisionWords[tip.entry.precision].short}</span>
                <span>·</span>
                <span>{formatYear(tip.entry.start)}</span>
              </div>
              <div className="mt-0.5 font-[var(--font-display)] text-[1.08rem] font-semibold leading-tight">{tip.entry.node.name}</div>
              <div className="mt-0.5 text-[0.8rem] leading-snug text-[var(--ink-mid)]">{tip.entry.origin?.label}</div>
              {yearStateText(tip.entry, year) && (
                <div className="caption mt-1 text-[9px]">{yearStateText(tip.entry, year)}</div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
});

export default OriginMap;
