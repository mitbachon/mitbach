import type { Cabinet, CabType, Dims, Finish, Project, Shape, Wall, WallId, Opening } from './types';
import { CATALOG } from './catalog';

export function uid(): string {
  const a = new Uint32Array(2);
  (globalThis.crypto ?? { getRandomValues: (x: Uint32Array) => x.map(() => Math.random() * 2 ** 32) }).getRandomValues(a);
  return a[0].toString(36) + a[1].toString(36).slice(0, 4);
}

export const DEFAULT_DIMS: Dims = {
  plinth: 10,
  counterTop: 91,
  counterThick: 3,
  baseDepth: 60,
  upperDepth: 35,
  upperBottom: 146,
  upperTop: 236,
  shortHeight: 45,
};

export const FRONT_COLORS: { name: string; hex: string }[] = [
  { name: 'סערה', hex: '#58626A' },
  { name: 'אנתרציט', hex: '#3B3F43' },
  { name: 'כחול לילה', hex: '#2F3B4C' },
  { name: 'ירוק מרווה', hex: '#7E8B7B' },
  { name: 'שמנת', hex: '#E4DED2' },
  { name: 'לבן', hex: '#F2F1EE' },
];

export const HANDLE_COLORS: { name: string; hex: string }[] = [
  { name: 'נירוסטה', hex: '#C9CACC' },
  { name: 'שחור מט', hex: '#1E1F21' },
  { name: 'זהב מוברש', hex: '#C7A465' },
  { name: 'ברונזה', hex: '#7A5C45' },
];

export const WALL_COLORS: { name: string; hex: string }[] = [
  { name: 'לבן חם', hex: '#ECE9E4' },
  { name: 'לבן נקי', hex: '#F6F6F4' },
  { name: 'אבן', hex: '#D9D3C9' },
  { name: 'אפור עשן', hex: '#B9BDBE' },
  { name: 'טרקוטה', hex: '#C88B6E' },
];

export const DEFAULT_FINISH: Finish = {
  front: '#58626A',
  frontName: 'סערה',
  gloss: false,
  handle: 'bar',
  handleColor: '#C9CACC',
  counter: 'quartz',
  splash: 'counter',
  floor: 'tile',
  wallColor: '#ECE9E4',
  upperFront: null,
  islandFront: null,
  photo: {},
  props: false,
  light: { led: true, temp: 'warm', pendants: 'none', pendantColor: 'black' },
};

export const DEFAULT_ISLAND = { enabled: false, gap: 110, overhang: 30, shape: 'rect', offset: 0, angle: 0, extend: 0, waterfall: false, stools: 3, stoolStyle: 'bar', stoolColor: '#A87A4F' } as const;

export const STOOL_COLORS: { name: string; hex: string }[] = [
  { name: 'אלון', hex: '#A87A4F' },
  { name: 'אגוז', hex: '#5E3D26' },
  { name: 'שחור', hex: '#1F1F21' },
  { name: 'לבן', hex: '#EFEDE8' },
  { name: 'עור קוניאק', hex: '#9A5A32' },
  { name: 'אפור', hex: '#8A8F94' },
];

export const islandStarter = () => [cab('drawers3', 60), cab('doors2', 60), cab('drawers2', 60)];

export const SHAPE_NAMES: Record<Shape, string> = {
  one: 'קיר אחד',
  L: 'צורת L',
  U: 'צורת U',
  parallel: 'מקביל',
};

export const cab = (type: CabType, w?: number, h?: number): Cabinet => {
  const c: Cabinet = { id: uid(), type, w: w ?? CATALOG[type].defW };
  if (h !== undefined) c.h = h;
  return c;
};

const wall = (id: WallId, length: number, base: Cabinet[] = [], upper: Cabinet[] = [], openings: Opening[] = []): Wall => ({
  id, length, base, upper, openings,
});

/** The kitchen from the hand sketch (renders/ and sketch.jpg). */
export function sampleProject(): Project {
  return {
    v: 1,
    id: uid(),
    name: 'המטבח שלי',
    updatedAt: Date.now(),
    room: { shape: 'L', ceiling: 265, galley: 240, island: { ...DEFAULT_ISLAND }, island2: { ...DEFAULT_ISLAND, gap: 320 } },
    walls: {
      A: wall('A', 335,
        [cab('drawers3', 60), cab('doors2', 65), cab('sink', 80), cab('doors2', 67)],
        [cab('up_doors2', 125), cab('up_short_open', 80), cab('up_doors2', 92)]),
      B: wall('B', 260,
        [cab('drawers3', 68.5), cab('gas_drawers', 68.5), cab('oven_col', 60)],
        [cab('up_door1', 42), cab('up_short_open', 120)],
        [{ id: uid(), kind: 'window', offset: 300, width: 120, sill: 95, height: 130 }]),
      C: wall('C', 240, [cab('drawers3', 60), cab('doors2', 80)], [cab('up_doors2', 80), cab('up_doors2', 60)]),
      I: wall('I', 180, [cab('drawers3', 60), cab('doors2', 60), cab('drawers2', 60)]),
      J: wall('J', 180, [cab('drawers3', 60), cab('doors2', 60), cab('drawers2', 60)]),
    },
    dims: { ...DEFAULT_DIMS },
    finish: { ...DEFAULT_FINISH, photo: {} },
  };
}

/** A sensible starting layout for a new project of a given shape. */
export function blankProject(shape: Shape, island = false): Project {
  const p: Project = {
    v: 1,
    id: uid(),
    name: `מטבח ${SHAPE_NAMES[shape]}`,
    updatedAt: Date.now(),
    room: { shape, ceiling: 260, galley: 240, island: { ...DEFAULT_ISLAND, enabled: island }, island2: { ...DEFAULT_ISLAND, gap: 320 } },
    walls: {
      A: wall('A', 300, [cab('drawers3', 60), cab('dishwasher', 60), cab('sink', 80), cab('doors2', 37)],
        [cab('up_doors2', 80), cab('up_short_open', 80), cab('up_doors2', 77)]),
      B: wall('B', 240, [cab('gas_oven', 60), cab('drawers3', 60), cab('fridge', 57)],
        [cab('up_short_hood', 60), cab('up_door1', 40)]),
      C: wall('C', 240, [cab('pantry', 60), cab('drawers2', 60), cab('doors2', 57)], [cab('up_doors2', 80), cab('up_lift', 62)]),
      I: wall('I', 180, [cab('drawers3', 60), cab('doors2', 60), cab('drawers2', 60)]),
      J: wall('J', 180, [cab('drawers3', 60), cab('doors2', 60), cab('drawers2', 60)]),
    },
    dims: { ...DEFAULT_DIMS },
    finish: { ...DEFAULT_FINISH, photo: {} },
  };
  if (shape === 'one') {
    p.walls.A = wall('A', 360,
      [cab('pantry', 60), cab('drawers3', 60), cab('sink', 80), cab('dishwasher', 60), cab('gas_oven', 60), cab('drawers2', 40)],
      [cab('up_glass', 60), cab('up_short_open', 80), cab('up_doors2', 60), cab('up_short_hood', 60), cab('up_door1', 40)]);
  }
  if (shape === 'L') {
    p.walls.A.base = [cab('drawers3', 60), cab('dishwasher', 60), cab('sink', 80), cab('corner', 97)];
    p.walls.A.length = 360;
  }
  if (shape === 'U') {
    p.walls.A = wall('A', 326, [cab('drawers3', 60), cab('sink', 80), cab('dishwasher', 60)],
      [cab('up_doors2', 80), cab('up_short_open', 80), cab('up_doors2', 90)]);
  }
  if (shape === 'parallel') {
    p.walls.A = wall('A', 300, [cab('drawers3', 60), cab('sink', 80), cab('dishwasher', 60), cab('doors2', 100)],
      [cab('up_doors2', 80), cab('up_short_open', 80), cab('up_doors2', 60), cab('up_shelves', 80)]);
    p.walls.B = wall('B', 300, [cab('fridge', 90), cab('drawers3', 60), cab('gas_oven', 90), cab('oven_col', 60)],
      [cab('up_short_open', 60), cab('up_short_hood', 90)]);
  }
  return p;
}

/** A new project from scratch: the room's walls, no cabinets yet. */
export function emptyProject(shape: Shape, island = false): Project {
  const p = blankProject(shape, island);
  p.name = 'מטבח חדש';
  for (const w of Object.values(p.walls)) {
    if (w.id === 'I' || w.id === 'J') continue; // an island needs its cabinets to exist at all
    w.base = []; w.upper = []; w.openings = [];
  }
  return p;
}
