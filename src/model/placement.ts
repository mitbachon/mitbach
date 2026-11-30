/**
 * Free placement: put a cabinet at a position along a row. Cabinets never overlap: neighbours
 * keep their place when there is room and are pushed along when there is not. The space left
 * between cabinets is stored as `gap` on the cabinet after it.
 */
import { CATALOG } from './catalog';
import { computeLayout, type RowLayout } from './layout';
import type { Cabinet, Project, Row, Selection, WallId } from './types';

const r05 = (v: number) => Math.round(v * 2) / 2;
const MAGNET = 6;

function rowOf(p: Project, wall: WallId, row: Row) {
  const w = computeLayout(p).walls.find((x) => x.id === wall);
  return w ? (row === 'base' ? w.base : w.upper) : null;
}

/** New project with `sel` placed so that its left edge is near `x` (cm) on `toWall`. */
export function placeCabinet(p: Project, sel: Selection, toWall: WallId, x: number): Project {
  const q: Project = structuredClone(p);
  const from = q.walls[sel.wall][sel.row];
  const i = from.findIndex((c) => c.id === sel.id);
  if (i < 0) return p;
  const [cab] = from.splice(i, 1);
  // the cabinet after it keeps its place: it inherits the freed space as a gap
  if (from[i]) from[i].gap = r05((from[i].gap ?? 0) + (cab.gap ?? 0) + cab.w);
  delete cab.gap;

  const row = rowOf(q, toWall, sel.row);
  if (!row) return p;
  const others = row.units;
  const index = others.filter((u) => (u.u0 + u.u1) / 2 < x + cab.w / 2).length;
  const prevEnd = index > 0 ? others[index - 1].u1 : row.start;
  const next = others[index];
  let at = Math.max(x, prevEnd);
  // snap to the neighbours when close
  if (at - prevEnd < MAGNET) at = prevEnd;
  if (next && next.u0 - (at + cab.w) < MAGNET && next.u0 - (at + cab.w) > 0) at = Math.max(prevEnd, next.u0 - cab.w);
  const gap = r05(at - prevEnd);
  if (gap > 0) cab.gap = gap;
  const list = q.walls[toWall][sel.row];
  list.splice(index, 0, cab);
  if (next) {
    const nc = list[index + 1];
    const g = r05(Math.max(0, next.u0 - (at + cab.w)));
    if (g > 0) nc.gap = g; else delete nc.gap;
  }
  // trailing empty space after the last cabinet is not stored
  return q;
}

/** Close all gaps in a row (cabinets slide together from the start of the row). */
export function closeGaps(p: Project, wall: WallId, row: Row): Project {
  const q: Project = structuredClone(p);
  for (const c of q.walls[wall][row]) delete c.gap;
  return q;
}

export const rowHasGaps = (p: Project, wall: WallId, row: Row) => p.walls[wall][row].some((c) => (c.gap ?? 0) > 0);

export interface Slot { u0: number; u1: number }

/** Empty spaces along a row (between cabinets, tall units and the row ends), at least `min` cm wide. */
export function freeSlots(r: RowLayout, min = 10): Slot[] {
  const solid = [
    ...r.units.filter((u) => !u.def.empty).map((u) => [u.u0, u.u1] as const),
    ...r.blocked.map((b) => [b.u0, b.u1] as const),
    ...r.fillers.map((f) => [f.u0, f.u1] as const),
  ].sort((a, b) => a[0] - b[0]);
  const out: Slot[] = [];
  let at = r.start;
  for (const [a, b] of solid) {
    if (a - at >= min) out.push({ u0: at, u1: Math.min(a, r.end) });
    at = Math.max(at, b);
  }
  if (r.end - at >= min) out.push({ u0: at, u1: r.end });
  return out.filter((s) => s.u1 - s.u0 >= min);
}

/** A new cabinet that fills (part of) a free slot: as wide as its usual width, or the slot if smaller. */
export function insertIntoSlot(p: Project, wall: WallId, row: Row, cab: Cabinet, slot: Slot): Project {
  const def = CATALOG[cab.type];
  const room = slot.u1 - slot.u0;
  const w = room >= def.minW ? Math.min(def.defW, Math.round(room * 2) / 2) : def.defW;
  const q: Project = structuredClone(p);
  const c = { ...cab, w };
  q.walls[wall][row].push(c);
  // place it at the start of the slot (placeCabinet keeps the others where they are)
  return placeCabinet(q, { wall, row, id: c.id }, wall, slot.u0);
}
