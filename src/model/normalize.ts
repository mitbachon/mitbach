/** Validate and repair any project-like value (imports, share links, old saves). */
import { CATALOG, isCabType, WIDTH_MAX, WIDTH_MIN } from './catalog';
import { DEFAULT_DIMS, DEFAULT_FINISH, uid } from './defaults';
import type { FrameColor, OpeningStyle, StoneSpec } from './types';
import type { Cabinet, Dims, Finish, Island, IslandShape, StoolStyle, Opening, PhotoTexture, Project, Shape, TextureSlot, Wall, WallId } from './types';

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
    if (o.gap !== undefined) { const g = num(o.gap, 0, 0, 600); if (g > 0) cab.gap = g; }
    if (typeof o.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(o.color)) cab.color = o.color;
    if (['bar', 'profile', 'none'].includes(o.handle as string)) cab.handle = o.handle as Cabinet['handle'];
    if (typeof o.handleColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(o.handleColor)) cab.handleColor = o.handleColor;
    if (['single', 'double'].includes(o.sink as string)) cab.sink = o.sink as Cabinet['sink'];
    if (['steel', 'black', 'white'].includes(o.sinkColor as string)) cab.sinkColor = o.sinkColor as Cabinet['sinkColor'];
    if (['steel', 'black', 'gold'].includes(o.tap as string)) cab.tap = o.tap as Cabinet['tap'];
    if (['gas', 'induction'].includes(o.hob as string)) cab.hob = o.hob as Cabinet['hob'];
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
      style: kind === 'door'
        ? oneOf<OpeningStyle>(o.style, ['plain', 'glass', 'opening'], 'plain')
        : oneOf<OpeningStyle>(o.style, ['double', 'single', 'triple', 'picture', 'sliding', 'transom'], 'double'),
      color: oneOf<FrameColor>(o.color, ['black', 'white', 'wood'], kind === 'door' ? 'white' : 'black'),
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
    upper: id === 'I' || id === 'J' ? [] : cabinets(o.upper, 'upper'),
    ...(o.counterTop !== undefined && o.counterTop !== null ? { counterTop: num(o.counterTop, 91, 70, 115) } : {}),
    ...(o.baseDepth !== undefined && o.baseDepth !== null ? { baseDepth: num(o.baseDepth, 60, 30, 120) } : {}),
  };
}

function photos(v: unknown): Partial<Record<TextureSlot, PhotoTexture>> {
  const o = obj(v);
  const out: Partial<Record<TextureSlot, PhotoTexture>> = {};
  for (const k of ['floor', 'splash', 'counter'] as TextureSlot[]) {
    const t = obj(o[k]);
    if (!Object.keys(t).length) continue;
    out[k] = { w: num(t.w, 60, 2, 400), h: num(t.h, 60, 2, 400), grout: t.grout !== false };
  }
  return out;
}

function island(v: unknown, defGap: number): Island {
  const isl = obj(v);
  return {
    enabled: isl.enabled === true,
    gap: num(isl.gap, defGap, 30, 800),
    overhang: num(isl.overhang, 30, 0, 60),
    shape: oneOf<IslandShape>(isl.shape, ['rect', 'rounded', 'semi', 'oval'], 'rect'),
    offset: num(isl.offset, 0, -600, 600),
    angle: ((num(isl.angle, 0, -720, 720) % 360) + 360) % 360,
    extend: num(isl.extend, 0, 0, 120),
    waterfall: isl.waterfall === true,
    stools: num(isl.stools, 3, 0, 8),
    stoolStyle: oneOf<StoolStyle>(isl.stoolStyle, ['bar', 'back', 'wood', 'square'], 'bar'),
    stoolColor: hex(isl.stoolColor, '#A87A4F'),
  };
}

function stoneOf(v: unknown): { stone?: StoneSpec } {
  const o = obj(v);
  if (typeof o.id !== 'string') return {};
  return { stone: {
    id: str(o.id, 'stone', 60), name: str(o.name, 'משטח', 60), hex: hex(o.hex, '#EEEEEE'), vein: hex(o.vein, '#AAAAAA'),
    pattern: oneOf(o.pattern, ['solid', 'speckle', 'veined', 'bold', 'concrete', 'wood'] as const, 'solid'),
  } };
}

export function normalizeProject(input: unknown): Project {
  const o = obj(input);
  const room = obj(o.room);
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
    counter: oneOf(fin.counter, ['quartz', 'marble', 'black', 'wood', 'photo', 'brand'] as const, F.counter),
    splash: oneOf(fin.splash, ['counter', 'square', 'sand', 'subway', 'zellige', 'hex', 'herringw', 'green', 'terrazzoS', 'marble', 'paint', 'photo'] as const, F.splash),
    floor: oneOf(fin.floor, ['tile', 'oak', 'herring', 'walnut', 'greytile', 'terrazzo', 'checker', 'concrete', 'photo'] as const, F.floor),
    wallColor: hex(fin.wallColor, F.wallColor),
    upperFront: typeof fin.upperFront === 'string' && /^#[0-9a-fA-F]{6}$/.test(fin.upperFront) ? fin.upperFront : null,
    islandFront: typeof fin.islandFront === 'string' && /^#[0-9a-fA-F]{6}$/.test(fin.islandFront) ? fin.islandFront : null,
    photo: photos(fin.photo),
    props: fin.props === true,
    ...stoneOf(fin.stone),
    light: {
      led: obj(fin.light).led !== false,
      temp: oneOf(obj(fin.light).temp, ['warm', 'neutral', 'cool'] as const, 'warm'),
      pendants: oneOf(obj(fin.light).pendants, ['none', 'globe', 'dome', 'cone', 'linear'] as const, 'none'),
      pendantColor: oneOf(obj(fin.light).pendantColor, ['black', 'white', 'brass'] as const, 'black'),
    },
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
      island: island(room.island, 110),
      island2: island(room.island2, 320),
    },
    walls: {
      A: wall('A', walls.A, 300),
      B: wall('B', walls.B, 240),
      C: wall('C', walls.C, 240),
      I: wall('I', walls.I, 180),
      J: wall('J', walls.J, 180),
    },
    dims: nd,
    finish: nf,
    ...(typeof o.group === 'string' && o.group ? { group: str(o.group, '', 40), variant: str(o.variant, 'א׳', 20) } : {}),
  };
}
