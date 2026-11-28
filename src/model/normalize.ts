/** Validate and repair any project-like value (imports, share links, old saves). */
import { CATALOG, isCabType, WIDTH_MAX, WIDTH_MIN } from './catalog';
import { DEFAULT_DIMS, DEFAULT_FINISH, uid } from './defaults';
import type { Cabinet, Dims, Finish, Opening, Project, Shape, Wall, WallId } from './types';

type Any = Record<string, unknown>;
const obj = (v: unknown): Any => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Any) : {});
const num = (v: unknown, def: number, min: number, max: number) => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n * 10) / 10)) : def;
};
const str = (v: unknown, def: string, max = 80) => (typeof v === 'string' && v.trim() ? v.slice(0, max) : def);
const hex = (v: unknown, def: string) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : def);
const oneOf = <T extends string>(v: unknown, list: readonly T[], def: T): T => (list.includes(v as T) ? (v as T) : def);

function cabinets(v: unknown, row: 'base' | 'upper'): Cabinet[] {
  if (!Array.isArray(v)) return [];
  const out: Cabinet[] = [];
  for (const c of v.slice(0, 40)) {
    const o = obj(c);
    if (!isCabType(o.type) || CATALOG[o.type].row !== row) continue;
    const cab: Cabinet = { id: str(o.id, uid(), 24), type: o.type, w: num(o.w, CATALOG[o.type].defW, WIDTH_MIN, WIDTH_MAX) };
    if (o.h !== undefined && o.h !== null) cab.h = num(o.h, 90, 15, 300);
    out.push(cab);
  }
  // ids must be unique
  const seen = new Set<string>();
  for (const c of out) { if (seen.has(c.id)) c.id = uid(); seen.add(c.id); }
  return out;
}

function openings(v: unknown): Opening[] {
  if (!Array.isArray(v)) return [];
  return v.slice(0, 12).map((x) => {
    const o = obj(x);
    const kind = oneOf(o.kind, ['window', 'door'] as const, 'window');
    return {
      id: str(o.id, uid(), 24), kind,
      offset: num(o.offset, 50, -300, 1500),
      width: num(o.width, kind === 'door' ? 90 : 100, 20, 600),
      sill: kind === 'door' ? 0 : num(o.sill, 100, 0, 300),
      height: num(o.height, kind === 'door' ? 210 : 120, 20, 400),
    };
  });
}

function wall(id: WallId, v: unknown, defLen: number): Wall {
  const o = obj(v);
  return {
    id,
    length: num(o.length, defLen, 40, 1500),
    openings: openings(o.openings),
    base: cabinets(o.base, 'base'),
    upper: id === 'I' ? [] : cabinets(o.upper, 'upper'),
  };
}

export function normalizeProject(input: unknown): Project {
  const o = obj(input);
  const room = obj(o.room);
  const isl = obj(room.island);
  const walls = obj(o.walls);
  const dims = obj(o.dims);
  const fin = obj(o.finish);
  const D = DEFAULT_DIMS;
  const nd: Dims = {
    plinth: num(dims.plinth, D.plinth, 0, 25),
    counterTop: num(dims.counterTop, D.counterTop, 70, 110),
    counterThick: num(dims.counterThick, D.counterThick, 1, 10),
    baseDepth: num(dims.baseDepth, D.baseDepth, 30, 80),
    upperDepth: num(dims.upperDepth, D.upperDepth, 20, 60),
    upperBottom: num(dims.upperBottom, D.upperBottom, 110, 220),
    upperTop: num(dims.upperTop, D.upperTop, 150, 300),
    shortHeight: num(dims.shortHeight, D.shortHeight, 20, 80),
  };
  if (nd.upperTop < nd.upperBottom + 20) nd.upperTop = nd.upperBottom + 20;
  if (nd.upperBottom < nd.counterTop + 20) nd.upperBottom = nd.counterTop + 20;
  if (nd.plinth > nd.counterTop - nd.counterThick - 40) nd.plinth = D.plinth;
  const F = DEFAULT_FINISH;
  const nf: Finish = {
    front: hex(fin.front, F.front),
    frontName: str(fin.frontName, F.frontName, 30),
    gloss: fin.gloss === true,
    handle: oneOf(fin.handle, ['bar', 'profile', 'none'] as const, F.handle),
    handleColor: hex(fin.handleColor, F.handleColor),
    counter: oneOf(fin.counter, ['quartz', 'marble', 'black', 'wood'] as const, F.counter),
    splash: oneOf(fin.splash, ['counter', 'subway', 'zellige', 'paint'] as const, F.splash),
    floor: oneOf(fin.floor, ['tile', 'oak', 'concrete'] as const, F.floor),
    wallColor: hex(fin.wallColor, F.wallColor),
  };
  return {
    v: 1,
    id: str(o.id, uid(), 40),
    name: str(o.name, 'מטבח חדש', 60),
    updatedAt: num(o.updatedAt, Date.now(), 0, 1e14),
    room: {
      shape: oneOf<Shape>(room.shape, ['one', 'L', 'U', 'parallel'], 'L'),
      ceiling: num(room.ceiling, 260, 200, 400),
      galley: num(room.galley, 240, 150, 600),
      island: { enabled: isl.enabled === true, gap: num(isl.gap, 110, 60, 300), overhang: num(isl.overhang, 30, 0, 60) },
    },
    walls: {
      A: wall('A', walls.A, 300),
      B: wall('B', walls.B, 240),
      C: wall('C', walls.C, 240),
      I: wall('I', walls.I, 180),
    },
    dims: nd,
    finish: nf,
  };
}
