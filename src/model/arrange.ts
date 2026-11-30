/**
 * "Arrange my wall": fills a wall with a sensible kitchen, the way a kitchen designer would start.
 * Sink under the window, dishwasher beside it, the hob away from the sink with counter space
 * in between, drawers next to the hob, tall units at the open end, wall cabinets with a hood.
 */
import { CATALOG } from './catalog';
import { cab } from './defaults';
import { computeLayout } from './layout';
import type { Cabinet, CabType, Project, WallId } from './types';

export interface ArrangeOptions {
  sink: 'window' | 'center' | 'none';
  hob: 'oven' | 'drawers' | 'none';
  dishwasher: boolean;
  tall: 'none' | 'fridge' | 'oven' | 'both';
  uppers: boolean;
}

interface Fixed { type: CabType; w: number; at: number }

/** cabinets that exactly fill `len` cm; `drawersFirst` puts drawers next to the hob */
function fill(len: number, drawersFirst: boolean, drawersLast: boolean): Cabinet[] {
  if (len < 15) return [];
  const widths: number[] = [];
  let left = len;
  while (left >= 60 + 30 || left === 60) { widths.push(60); left -= 60; }
  if (left > 0) {
    if (left >= 30) widths.push(left);
    else if (widths.length) widths[widths.length - 1] += left; // 61–89 cm in one cabinet
    else if (left >= 15) widths.push(left);
  }
  // a little nicer: split one very wide leftover
  return widths.map((w, i) => {
    const near = (drawersFirst && i === 0) || (drawersLast && i === widths.length - 1);
    const t: CabType = near && w >= 30 ? 'drawers3' : w >= 50 ? 'doors2' : 'door1';
    return cab(t, Math.round(w * 2) / 2);
  });
}

function fillUpper(len: number): Cabinet[] {
  if (len < 15) return [];
  const n = Math.max(1, Math.round(len / 80));
  const w = Math.round((len / n) * 2) / 2;
  return Array.from({ length: n }, (_, i) => {
    const ww = i === n - 1 ? Math.round((len - w * (n - 1)) * 2) / 2 : w;
    return cab(ww >= 50 ? 'up_doors2' : 'up_door1', ww);
  });
}

export function arrangeWall(p: Project, wallId: WallId, o: ArrangeOptions): Project {
  const q: Project = structuredClone(p);
  const wall = q.walls[wallId];
  const island = wallId === 'I' || wallId === 'J';
  // corners are reserved only next to cabinets: measure the wall as it will be (with something in it)
  const probe: Project = structuredClone(q);
  probe.walls[wallId].base = [cab('doors2', 10)];
  probe.walls[wallId].upper = island ? [] : [cab('up_doors2', 10)];
  const wl = computeLayout(probe).walls.find((w) => w.id === wallId);
  if (!wl) return p;
  const s = wl.base.start, e = wl.base.end;
  // tall units go to the open end (away from a corner)
  const tallAtStart = wl.endCorner && !wl.startCorner;
  const fixed: Fixed[] = [];
  let lo = s, hi = e;
  const tallTypes: CabType[] = o.tall === 'both' ? ['fridge', 'oven_col'] : o.tall === 'fridge' ? ['fridge'] : o.tall === 'oven' ? ['oven_col'] : [];
  for (const t of island ? [] : tallTypes) {
    const w = t === 'fridge' && hi - lo < 300 ? 60 : CATALOG[t].defW;
    if (hi - lo < w + 120) break;
    if (tallAtStart) { fixed.push({ type: t, w, at: lo }); lo += w; } else { hi -= w; fixed.push({ type: t, w, at: hi }); }
  }
  const room = hi - lo;
  // sink: under a window when there is one over the counter, else in the middle
  let sinkAt: number | null = null;
  const sinkW = room >= 200 ? 80 : 60;
  if (o.sink !== 'none' && room >= sinkW + 30) {
    const win = !island && o.sink === 'window'
      ? wall.openings.filter((x) => x.kind === 'window' && x.offset + x.width > lo && x.offset < hi).sort((a, b) => b.width - a.width)[0]
      : undefined;
    const c = win ? win.offset + win.width / 2 : (lo + hi) / 2;
    sinkAt = Math.min(Math.max(c - sinkW / 2, lo), hi - sinkW);
    sinkAt = Math.round(sinkAt);
    fixed.push({ type: 'sink', w: sinkW, at: sinkAt });
  }
  // the hob goes on the roomier side of the sink, the dishwasher on the other side when it fits
  // (next to the sink either way: its top is counter space too)
  let hobAt: number | null = null;
  const hobW = 60;
  if (sinkAt === null) {
    if (o.hob !== 'none' && room >= hobW) hobAt = Math.round(lo + (room - hobW) / 2);
    if (o.dishwasher && room >= hobW + 60 + 60) fixed.push({ type: 'dishwasher', w: 60, at: hobAt !== null && hobAt - lo >= 60 ? lo : hi - 60 });
  } else {
    const sinkEnd = sinkAt + sinkW;
    const leftRoom = sinkAt - lo, rightRoom = hi - sinkEnd;
    const hobRight = rightRoom >= leftRoom;
    const hobRoom = hobRight ? rightRoom : leftRoom, otherRoom = hobRight ? leftRoom : rightRoom;
    let dwSide: 'hob' | 'other' | null = null;
    if (o.dishwasher) dwSide = otherRoom >= 60 ? 'other' : hobRoom >= 60 + (o.hob !== 'none' ? hobW : 0) ? 'hob' : null;
    if (dwSide) {
      const right = (dwSide === 'hob') === hobRight;
      fixed.push({ type: 'dishwasher', w: 60, at: right ? sinkEnd : sinkAt - 60 });
    }
    if (o.hob !== 'none') {
      // the stretch on the hob side, without the dishwasher
      const a0 = hobRight ? sinkEnd + (dwSide === 'hob' ? 60 : 0) : lo;
      const b0 = hobRight ? hi : sinkAt - (dwSide === 'hob' ? 60 : 0);
      const len = b0 - a0;
      if (len >= hobW) {
        // at least 60 cm of counter from the sink (the dishwasher counts), and some counter past the hob
        const fromSink = dwSide === 'hob' ? 0 : Math.min(60, len - hobW);
        const spare = len - hobW - fromSink;
        const past = Math.min(spare, spare >= 90 ? 60 : spare >= 45 ? 45 : 0);
        hobAt = hobRight ? b0 - past - hobW : a0 + past;
        hobAt = Math.round(hobAt);
      }
    }
  }
  if (hobAt !== null) fixed.push({ type: o.hob === 'oven' ? 'gas_oven' : 'gas_drawers', w: hobW, at: hobAt });
  // the row, left to right, with fill cabinets in between
  fixed.sort((a, b) => a.at - b.at);
  const base: Cabinet[] = [];
  let pos = s;
  const isHob = (t?: CabType) => t === 'gas_oven' || t === 'gas_drawers';
  fixed.forEach((f, i) => {
    const prev = fixed[i - 1];
    const between = fill(f.at - pos, isHob(prev?.type), isHob(f.type));
    base.push(...between);
    const c = cab(f.type, f.w);
    // a few cm that no cabinet can fill stay as a gap, so everything keeps its place
    const rest = f.at - pos - between.reduce((t, x) => t + x.w, 0);
    if (rest > 0.4) c.gap = Math.round(rest * 2) / 2;
    base.push(c);
    pos = f.at + f.w;
  });
  base.push(...fill(e - pos, isHob(fixed[fixed.length - 1]?.type), false));
  wall.base = base;

  // wall cabinets: not over the window, a hood over the hob, nothing over tall units
  if (!island) {
    wall.upper = [];
    if (o.uppers) {
      const us = wl.upper.start, ue = wl.upper.end;
      const d = q.dims;
      const holes: [number, number][] = [];
      for (const x of wall.openings) if (x.kind === 'door' || x.sill + x.height > d.upperBottom) holes.push([x.offset, x.offset + x.width]);
      const tallSpans = fixed.filter((f) => CATALOG[f.type].tall).map((f) => [f.at, f.at + f.w] as [number, number]);
      // a hood only where nothing (window, door, tall unit) is in the way
      const hob = hobAt;
      const hood = hob !== null && ![...holes, ...tallSpans].some(([a, b]) => b > hob + 0.01 && a < hob + 60 - 0.01) ? { at: hob, w: 60 } : null;
      const marks: { a: number; b: number; hood?: boolean }[] = [
        ...[...holes, ...tallSpans].map(([a, b]) => ({ a, b })),
        ...(hood ? [{ a: hood.at, b: hood.at + hood.w, hood: true }] : []),
      ].sort((x, y) => x.a - y.a);
      let uu = us;
      let at = us;
      const out: Cabinet[] = [];
      const put = (c: Cabinet, x: number) => { if (x - uu > 0.01) c.gap = Math.round((x - uu) * 2) / 2; out.push(c); uu = x + c.w; };
      for (const m of marks) {
        const a = Math.max(us, Math.min(m.a, ue)), b = Math.max(us, Math.min(m.b, ue));
        if (a - at >= 15) { let x = at; for (const c of fillUpper(a - at)) { put(c, x); x += c.w; } }
        if (m.hood && b - a >= 60) put(cab('up_short_hood', 60), a);
        at = Math.max(at, b);
      }
      if (ue - at >= 15) { let x = at; for (const c of fillUpper(ue - at)) { put(c, x); x += c.w; } }
      wall.upper = out;
    }
  }
  return q;
}
