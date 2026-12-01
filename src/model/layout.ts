/**
 * Pure layout engine: turns a Project into positioned cabinets per wall.
 *
 * Plan coordinates (cm): x to the right along wall A when you face it, y into the room.
 * Every run has a frame: start point, direction (left → right as you face it) and the
 * normal pointing into the room. Position along the run is `u`, distance from the wall `d`.
 */
import { CATALOG, type CabDef } from './catalog';
import type { Cabinet, Dims, Island, Project, Row, Wall, WallId } from './types';

/** width of the filler strip next to a corner */
export const CORNER_FILLER = 3;
/** gaps up to this size next to a corner / tall unit are closed with a filler automatically */
export const MAX_AUTO_FILLER = 10;
/** how far the room walls continue past an open end of a run (visual only) */
export const WALL_EXTENSION = 200;
/** front overhang of the countertop over the cabinet fronts */
export const COUNTER_OVERHANG = 2;
/** thickness of a finishing end panel at an open end */
export const END_PANEL = 1.8;

export interface Frame {
  sx: number; sy: number;
  dx: number; dy: number;
  nx: number; ny: number;
}

export const framePoint = (f: Frame, u: number, d: number): [number, number] => [
  f.sx + f.dx * u + f.nx * d,
  f.sy + f.dy * u + f.ny * d,
];

export interface PlacedUnit {
  cab: Cabinet;
  def: CabDef;
  index: number;
  u0: number;
  u1: number;
  /** bottom / top heights in cm */
  h0: number;
  h1: number;
}

export interface Filler { u0: number; u1: number }

export type FitStatus = 'exact' | 'filled' | 'free' | 'over' | 'empty';

export interface RowLayout {
  row: Row;
  start: number;
  end: number;
  /** length available for cabinets in this row (after corners and tall units) */
  available: number;
  used: number;
  /** available − used (negative = overflow) */
  free: number;
  status: FitStatus;
  units: PlacedUnit[];
  fillers: Filler[];
  /** spans blocked by tall units (upper row only) */
  blocked: Filler[];
}

export interface WallLayout {
  id: WallId;
  wall: Wall;
  frame: Frame;
  island: boolean;
  startCorner: boolean;
  endCorner: boolean;
  /** a corner is only reserved (and a corner piece built) where the neighbouring wall has cabinets in that row too */
  cornerBase: { start: boolean; end: boolean };
  cornerUpper: { start: boolean; end: boolean };
  /** walls are drawn past open ends */
  extStart: number;
  extEnd: number;
  base: RowLayout;
  upper: RowLayout;
  /** countertop spans along u (cm), including corner squares */
  counter: { u0: number; u1: number; d0: number; d1: number }[];
  /** end panels at open ends (u0..u1), base row */
  endPanels: Filler[];
  sinkCenters: number[];
  warnings: string[];
}

export interface Layout {
  walls: WallLayout[];
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
  warnings: string[];
}

export const WALL_NAMES: Record<WallId, string> = { A: 'קיר A', B: 'קיר B', C: 'קיר C', I: 'אי', J: 'אי 2' };

/** Which walls take part, in drawing order, with their frames and corners. */
export function activeWalls(p: Project): { id: WallId; frame: Frame; startCorner: boolean; endCorner: boolean; island: boolean }[] {
  const { shape, galley } = p.room;
  const A = p.walls.A.length;
  const out: { id: WallId; frame: Frame; startCorner: boolean; endCorner: boolean; island: boolean }[] = [];
  if (shape === 'U') out.push({ id: 'C', frame: { sx: 0, sy: p.walls.C.length, dx: 0, dy: -1, nx: 1, ny: 0 }, startCorner: false, endCorner: true, island: false });
  out.push({
    id: 'A', frame: { sx: 0, sy: 0, dx: 1, dy: 0, nx: 0, ny: 1 },
    startCorner: shape === 'U', endCorner: shape === 'L' || shape === 'U', island: false,
  });
  if (shape === 'L' || shape === 'U') out.push({ id: 'B', frame: { sx: A, sy: 0, dx: 0, dy: 1, nx: -1, ny: 0 }, startCorner: true, endCorner: false, island: false });
  if (shape === 'parallel') out.push({ id: 'B', frame: { sx: p.walls.B.length, sy: galley, dx: -1, dy: 0, nx: 0, ny: -1 }, startCorner: false, endCorner: false, island: false });
  for (const id of ['I', 'J'] as const) {
    const isl = islandCfg(p, id);
    if (!isl.enabled || shape === 'parallel') continue;
    out.push({ id, frame: islandFrame(p, id), startCorner: false, endCorner: false, island: true });
  }
  return out;
}

export const islandCfg = (p: Project, id: WallId): Island => (id === 'J' ? p.room.island2 : p.room.island);

/**
 * An island's frame: placed `gap` cm in front of wall A's cabinets, shifted sideways by `offset`
 * and turned by `angle` degrees around its own centre. Fronts face wall A at angle 0.
 */
/** the measurements that apply to one wall or island: its own counter height and depth when set */
export function wallDims(p: Project, id: WallId): Dims {
  const w = p.walls[id];
  if (w.counterTop === undefined && w.baseDepth === undefined) return p.dims;
  const d = { ...p.dims, counterTop: w.counterTop ?? p.dims.counterTop, baseDepth: w.baseDepth ?? p.dims.baseDepth };
  if (d.upperBottom < d.counterTop + 20) d.upperBottom = d.counterTop + 20;
  if (d.upperTop < d.upperBottom + 20) d.upperTop = d.upperBottom + 20;
  return d;
}

export function islandFrame(p: Project, id: 'I' | 'J'): Frame {
  const isl = islandCfg(p, id);
  const L = p.walls[id].length, bd = wallDims(p, id).baseDepth;
  const cx = p.walls.A.length / 2 + isl.offset;
  const cy = wallDims(p, 'A').baseDepth + isl.gap + bd / 2;
  const a = (isl.angle * Math.PI) / 180;
  const rot = (x: number, y: number): [number, number] => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  const [dx, dy] = rot(-1, 0);
  const [nx, ny] = rot(0, -1);
  return { sx: cx - (dx * L) / 2 - (nx * bd) / 2, sy: cy - (dy * L) / 2 - (ny * bd) / 2, dx, dy, nx, ny };
}

export function unitHeights(def: CabDef, c: Cabinet, dims: Dims): [number, number] {
  if (def.tall) return [0, clamp(c.h ?? dims.upperTop, 120, 300)];
  if (def.row === 'base') return [dims.plinth, dims.counterTop - dims.counterThick];
  const def0 = def.shortUpper ? dims.shortHeight : dims.upperTop - dims.upperBottom;
  const hh = clamp(c.h ?? def0, 15, dims.upperTop - 20);
  return [dims.upperTop - hh, dims.upperTop];
}

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const r1 = (v: number) => Math.round(v * 10) / 10;

function overlap(a0: number, a1: number, b0: number, b1: number) {
  return Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
}

function status(free: number, hasUnits: boolean, fillers: Filler[]): FitStatus {
  if (!hasUnits) return 'empty';
  if (free < -0.05) return 'over';
  if (Math.abs(free) <= 0.05) return 'exact';
  const filled = fillers.reduce((s, f) => s + f.u1 - f.u0, 0);
  if (Math.abs(free - filled) <= 0.05) return 'filled';
  return 'free';
}

/** the wall that meets this one at its start / end corner */
function neighbour(p: Project, id: WallId, side: 'start' | 'end'): WallId | null {
  const sh = p.room.shape;
  if (side === 'end') return id === 'A' && (sh === 'L' || sh === 'U') ? 'B' : id === 'C' && sh === 'U' ? 'A' : null;
  return id === 'B' && (sh === 'L' || sh === 'U') ? 'A' : id === 'A' && sh === 'U' ? 'C' : null;
}
const rowHas = (p: Project, id: WallId | null, row: Row) => !!id && p.walls[id][row].some((c) => !CATALOG[c.type].empty);

export function computeWall(p: Project, id: WallId, frame: Frame, startCorner: boolean, endCorner: boolean, island: boolean): WallLayout {
  const nS = startCorner ? neighbour(p, id, 'start') : null, nE = endCorner ? neighbour(p, id, 'end') : null;
  const ownBase = p.walls[id].base.length > 0, ownUpper = p.walls[id].upper.some((c) => !CATALOG[c.type].empty);
  const cornerBase = { start: startCorner && rowHas(p, nS, 'base') && ownBase, end: endCorner && rowHas(p, nE, 'base') && ownBase };
  const cornerUpper = { start: startCorner && rowHas(p, nS, 'upper') && ownUpper, end: endCorner && rowHas(p, nE, 'upper') && ownUpper };
  const wall = p.walls[id];
  const d = wallDims(p, id);
  // a corner is as deep as the neighbouring wall's cabinets
  const dS = nS ? wallDims(p, nS) : d, dE = nE ? wallDims(p, nE) : d;
  const L = wall.length;
  const warnings: string[] = [];

  // ---------------------------------------------------------------- base row
  const bStart = cornerBase.start ? dS.baseDepth + CORNER_FILLER : 0;
  const bEnd = cornerBase.end ? L - dE.baseDepth - CORNER_FILLER : L;
  let u = bStart;
  const baseUnits: PlacedUnit[] = wall.base.map((cab, index) => {
    const def = CATALOG[cab.type];
    const [h0, h1] = unitHeights(def, cab, d);
    u += cab.gap ?? 0;
    const pu = { cab, def, index, u0: u, u1: u + cab.w, h0, h1 };
    u += cab.w;
    return pu;
  });
  const baseUsed = wall.base.reduce((s, c) => s + c.w + (c.gap ?? 0), 0);
  const baseGaps = wall.base.some((c) => (c.gap ?? 0) > 0);
  const baseAvail = bEnd - bStart;
  const baseFree = r1(baseAvail - baseUsed);
  const baseFillers: Filler[] = [];
  const lastEnd = baseUnits.length ? baseUnits[baseUnits.length - 1].u1 : bStart;
  if (baseFree > 0.05 && baseFree <= MAX_AUTO_FILLER && cornerBase.end) baseFillers.push({ u0: lastEnd, u1: bEnd });
  else if (baseFree > 0.05 && baseFree <= MAX_AUTO_FILLER && cornerBase.start && !cornerBase.end && baseUnits.length && !baseGaps) {
    // close the corner side: shift the row towards the open end
    for (const pu of baseUnits) { pu.u0 += baseFree; pu.u1 += baseFree; }
    baseFillers.push({ u0: bStart, u1: bStart + baseFree });
  }
  const base: RowLayout = {
    row: 'base', start: bStart, end: bEnd, available: baseAvail, used: r1(baseUsed), free: baseFree,
    status: 'free', units: baseUnits, fillers: baseFillers, blocked: [],
  };
  base.status = status(baseFree, baseUnits.length > 0, baseFillers);

  // ---------------------------------------------------------------- upper row
  const uStart = cornerUpper.start ? d.upperDepth + CORNER_FILLER : 0;
  const uEnd = cornerUpper.end ? L - d.upperDepth - CORNER_FILLER : L;
  const blocked = baseUnits.filter((b) => b.def.tall).map((b) => ({ u0: b.u0, u1: b.u1 }));
  const upperCabs = island ? [] : wall.upper;
  let uu = uStart;
  const upperUnits: PlacedUnit[] = upperCabs.map((cab, index) => {
    const def = CATALOG[cab.type];
    const [h0, h1] = unitHeights(def, cab, d);
    uu += cab.gap ?? 0;
    // skip over tall units
    for (let guard = 0; guard < 10; guard++) {
      const hit = blocked.find((b) => overlap(uu, uu + cab.w, b.u0, b.u1) > 0.01);
      if (!hit) break;
      uu = hit.u1;
    }
    const pu = { cab, def, index, u0: uu, u1: uu + cab.w, h0, h1 };
    uu += cab.w;
    return pu;
  });
  const blockedLen = blocked.reduce((s, b) => s + overlap(uStart, uEnd, b.u0, b.u1), 0);
  const upAvail = uEnd - uStart - blockedLen;
  const upUsed = upperCabs.reduce((s, c) => s + c.w + (c.gap ?? 0), 0);
  let upFree = r1(upAvail - upUsed);
  const upFillers: Filler[] = [];
  // the last unit running past the end of the row also counts as overflow
  const upLast = upperUnits.length ? upperUnits[upperUnits.length - 1].u1 : uStart;
  if (upLast > uEnd + 0.05 && upFree >= 0) upFree = r1(uEnd - upLast);
  if (upperUnits.length) {
    // gaps between consecutive things (start, units, tall spans, end) that touch a corner or tall unit
    const solids = [
      ...upperUnits.map((x) => ({ u0: x.u0, u1: x.u1, kind: 'unit' })),
      ...blocked.map((b) => ({ u0: b.u0, u1: b.u1, kind: 'tall' })),
    ].sort((a, b) => a.u0 - b.u0);
    const edges = [{ u0: uStart - 1, u1: uStart, kind: cornerUpper.start ? 'corner' : 'open' }, ...solids, { u0: uEnd, u1: uEnd + 1, kind: cornerUpper.end ? 'corner' : 'open' }];
    for (let i = 0; i < edges.length - 1; i++) {
      const a = edges[i], b = edges[i + 1];
      const g = b.u0 - a.u1;
      if (g > 0.05 && g <= MAX_AUTO_FILLER && a.u1 >= uStart - 0.01 && b.u0 <= uEnd + 0.01) {
        const touchesFixed = ['corner', 'tall'].includes(a.kind) || ['corner', 'tall'].includes(b.kind);
        const between = a.kind === 'unit' || b.kind === 'unit';
        if (touchesFixed && between) upFillers.push({ u0: a.u1, u1: b.u0 });
      }
    }
  }
  const upper: RowLayout = {
    row: 'upper', start: uStart, end: uEnd, available: r1(upAvail), used: r1(upUsed), free: upFree,
    status: 'free', units: upperUnits, fillers: upFillers, blocked,
  };
  upper.status = island ? 'empty' : status(upFree, upperUnits.length > 0, upFillers);

  // ---------------------------------------------------------------- countertop spans
  const counter: WallLayout['counter'] = [];
  const cd = d.baseDepth + COUNTER_OVERHANG;
  const cdS = dS.baseDepth + COUNTER_OVERHANG;
  const d0 = island ? -islandCfg(p, id).overhang : 0;
  let seg: { u0: number; u1: number } | null = null;
  const flush = () => {
    if (!seg) return;
    let { u0, u1 } = seg;
    if (cornerBase.start && u0 <= bStart + MAX_AUTO_FILLER + 0.01) u0 = cdS; // meet the neighbour's counter
    if (endCorner && u1 >= bEnd - MAX_AUTO_FILLER - 0.01) u1 = L; // this wall owns the corner square
    if (!startCorner && Math.abs(u0) < 0.01) u0 = -END_PANEL;
    if (!endCorner && Math.abs(u1 - L) < 0.01) u1 = L + END_PANEL;
    counter.push({ u0, u1, d0, d1: cd });
    seg = null;
  };
  const runs = [...baseUnits.map((b) => ({ u0: b.u0, u1: b.u1, tall: !!b.def.tall })), ...baseFillers.map((f) => ({ ...f, tall: false }))].sort((a, b) => a.u0 - b.u0);
  for (const r of runs) {
    if (r.tall) { flush(); continue; }
    // the countertop bridges open spaces between cabinets (not tall units)
    if (seg && r.u0 - seg.u1 < 120) seg.u1 = r.u1;
    else { flush(); seg = { u0: r.u0, u1: r.u1 }; }
  }
  flush();
  if (island) {
    // finish the island counter past the end panels
    const ext = islandCfg(p, id).extend;
    for (const c of counter) { c.u0 = Math.min(c.u0, -END_PANEL) - ext; c.u1 = Math.max(c.u1, L + END_PANEL) + ext; }
  }

  // ---------------------------------------------------------------- end panels at open ends
  const endPanels: Filler[] = [];
  if (baseUnits.length) {
    const first = baseUnits[0], last = baseUnits[baseUnits.length - 1];
    if (!startCorner && !first.def.tall) endPanels.push({ u0: first.u0 - END_PANEL, u1: first.u0 });
    if (!endCorner && !last.def.tall) endPanels.push({ u0: last.u1, u1: last.u1 + END_PANEL });
  }

  // ---------------------------------------------------------------- warnings
  const wn = WALL_NAMES[id];
  if (base.status === 'over') warnings.push(`${wn}: הארונות התחתונים חורגים ב־${-baseFree} ס״מ`);
  if (upper.status === 'over') warnings.push(`${wn}: הארונות העליונים חורגים ב־${-upFree} ס״מ`);
  for (const o of island ? [] : wall.openings) {
    const oTop = o.sill + o.height;
    const label = o.kind === 'window' ? 'חלון' : 'דלת';
    for (const pu of upperUnits) {
      if (pu.def.empty) continue;
      if (overlap(pu.u0, pu.u1, o.offset, o.offset + o.width) > 0.5 && overlap(pu.h0, pu.h1, o.sill, oTop) > 0.5)
        warnings.push(`${wn}: ארון עליון ${pu.index + 1} מסתיר ${label}`);
    }
    for (const pu of baseUnits) {
      if (overlap(pu.u0, pu.u1, o.offset, o.offset + o.width) > 0.5 && overlap(pu.h0, Math.max(pu.h1, d.counterTop), o.sill, oTop) > 0.5)
        warnings.push(`${wn}: ארון ${pu.index + 1} (${pu.def.name}) חוסם ${label}`);
    }
  }
  for (const pu of baseUnits) if (pu.def.tall && pu.h1 > p.room.ceiling) warnings.push(`${wn}: ${pu.def.name} גבוה מהתקרה`);

  const sinkCenters = baseUnits.filter((b) => b.def.sink).map((b) => r1((b.u0 + b.u1) / 2));

  return {
    id, wall, frame, island, startCorner, endCorner, cornerBase, cornerUpper,
    extStart: startCorner || island ? 0 : WALL_EXTENSION,
    extEnd: endCorner || island ? 0 : WALL_EXTENSION,
    base, upper, counter, endPanels, sinkCenters, warnings,
  };
}

/**
 * Outline of the island countertop in the island's local (u, d) plane, as a closed polygon.
 * 'oval' adds half-round ends past the straight part, 'semi' only at the far (u1) end,
 * 'rounded' softens the four corners.
 */
export function islandOutline(c: { u0: number; u1: number; d0: number; d1: number }, shape: Project['room']['island']['shape'], seg = 16): [number, number][] {
  const { u0, u1, d0, d1 } = c;
  const r = (d1 - d0) / 2, dm = (d0 + d1) / 2;
  const arc = (cu: number, from: number, to: number, rad: number, cd: number) => {
    const out: [number, number][] = [];
    for (let i = 0; i <= seg; i++) {
      const a = from + ((to - from) * i) / seg;
      out.push([cu + Math.cos(a) * rad, cd + Math.sin(a) * rad]);
    }
    return out;
  };
  if (shape === 'oval') return [...arc(u1, -Math.PI / 2, Math.PI / 2, r, dm), ...arc(u0, Math.PI / 2, (3 * Math.PI) / 2, r, dm)];
  if (shape === 'semi') return [[u0, d0], ...arc(u1, -Math.PI / 2, Math.PI / 2, r, dm), [u0, d1]];
  if (shape === 'rounded') {
    const k = Math.min(12, r * 0.6);
    return [
      ...arc(u1 - k, -Math.PI / 2, 0, k, d0 + k),
      ...arc(u1 - k, 0, Math.PI / 2, k, d1 - k),
      ...arc(u0 + k, Math.PI / 2, Math.PI, k, d1 - k),
      ...arc(u0 + k, Math.PI, (3 * Math.PI) / 2, k, d0 + k),
    ];
  }
  return [[u0, d0], [u1, d0], [u1, d1], [u0, d1]];
}

export function computeLayout(p: Project): Layout {
  const walls = activeWalls(p).map((w) => computeWall(p, w.id, w.frame, w.startCorner, w.endCorner, w.island));
  const xs: number[] = [], ys: number[] = [];
  for (const w of walls) {
    const bdw = wallDims(p, w.id).baseDepth;
    for (const [u, dd] of [[-w.extStart, 0], [w.wall.length + w.extEnd, 0], [0, bdw], [w.wall.length, bdw], [0, -(w.island ? islandCfg(p, w.id).overhang : 0)]] as const) {
      const [x, y] = framePoint(w.frame, u, dd);
      xs.push(x); ys.push(y);
    }
    if (w.island) for (const c of w.counter) for (const [u, dd] of islandOutline(c, islandCfg(p, w.id).shape, 4)) {
      const [x, y] = framePoint(w.frame, u, dd);
      xs.push(x); ys.push(y);
    }
  }
  return {
    walls,
    bounds: { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) },
    warnings: walls.flatMap((w) => w.warnings),
  };
}

export function fitText(r: RowLayout): { cls: 'ok' | 'more' | 'bad' | 'mute'; text: string } {
  if (r.status === 'empty') return { cls: 'mute', text: 'אין ארונות' };
  if (r.status === 'over') return { cls: 'bad', text: `חורג ב־${fmt(-r.free)} ס״מ` };
  if (r.status === 'exact') return { cls: 'ok', text: 'מתאים בדיוק' };
  if (r.status === 'filled') return { cls: 'ok', text: `מתאים, עם מילוי ${fmt(r.free)} ס״מ` };
  return { cls: 'more', text: `נשארו ${fmt(r.free)} ס״מ` };
}

export const fmt = (v: number) => (Math.round(v * 10) / 10).toString();


/** appliance cabinets keep their width when a row is auto-fitted */
const FIXED_WIDTH = new Set(['dishwasher', 'oven_col', 'fridge', 'gas_oven']);

/**
 * New widths that make a row fit its wall exactly: the difference is spread over the regular
 * cabinets in proportion to their width (within their min/max), rounded to 0.5 cm.
 * Returns null when nothing can be adjusted.
 */
export function autoFitWidths(r: RowLayout): Map<string, number> | null {
  if (r.status === 'exact' || r.status === 'filled' || r.status === 'empty') return null;
  const adj = r.units.filter((u) => !FIXED_WIDTH.has(u.cab.type) && !u.def.tall);
  if (!adj.length) return null;
  let delta = r.free;
  const out = new Map<string, number>();
  for (let pass = 0; pass < 4 && Math.abs(delta) > 0.25; pass++) {
    const open = adj.filter((u) => {
      const w = out.get(u.cab.id) ?? u.cab.w;
      return delta > 0 ? w < u.def.maxW : w > u.def.minW;
    });
    const total = open.reduce((s, u) => s + (out.get(u.cab.id) ?? u.cab.w), 0);
    if (!total) break;
    let used = 0;
    for (const u of open) {
      const w = out.get(u.cab.id) ?? u.cab.w;
      const nw = Math.min(u.def.maxW, Math.max(u.def.minW, Math.round((w + (delta * w) / total) * 2) / 2));
      used += nw - w;
      out.set(u.cab.id, nw);
    }
    delta -= used;
  }
  // put any rounding remainder on the widest adjustable cabinet
  if (Math.abs(delta) >= 0.25) {
    const wid = [...adj].sort((a, b) => (out.get(b.cab.id) ?? b.cab.w) - (out.get(a.cab.id) ?? a.cab.w))[0];
    const w = (out.get(wid.cab.id) ?? wid.cab.w) + Math.round(delta * 2) / 2;
    if (w >= wid.def.minW && w <= wid.def.maxW) out.set(wid.cab.id, w);
  }
  return out.size ? out : null;
}
