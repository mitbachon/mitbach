// All lengths are in centimetres unless stated otherwise.

export type WallId = 'A' | 'B' | 'C' | 'I';
export type Row = 'base' | 'upper';
export type Shape = 'one' | 'L' | 'U' | 'parallel';

export type BaseType =
  | 'doors2' | 'door1' | 'drawers2' | 'drawers3' | 'drawers4' | 'sink'
  | 'gas_drawers' | 'gas_doors' | 'gas_oven' | 'dishwasher' | 'corner';
export type TallType = 'oven_col' | 'pantry' | 'fridge';
export type UpperType =
  | 'up_doors2' | 'up_door1' | 'up_lift' | 'up_glass' | 'up_shelves'
  | 'up_short_open' | 'up_short_hood' | 'up_none';
export type CabType = BaseType | TallType | UpperType;

export interface Cabinet {
  id: string;
  type: CabType;
  /** width, cm */
  w: number;
  /** optional height override, cm (upper: box height; tall: total height) */
  h?: number;
}

export interface Opening {
  id: string;
  kind: 'window' | 'door';
  /** distance from the wall's start (left end when facing it), cm */
  offset: number;
  width: number;
  /** height of the bottom edge above the floor (0 for doors) */
  sill: number;
  height: number;
}

export interface Wall {
  id: WallId;
  length: number;
  openings: Opening[];
  base: Cabinet[];
  upper: Cabinet[];
}

export interface Room {
  shape: Shape;
  ceiling: number;
  /** parallel (galley) kitchens: distance between the two walls */
  galley: number;
  island: { enabled: boolean; gap: number; overhang: number };
}

export interface Dims {
  plinth: number;
  counterTop: number;
  counterThick: number;
  baseDepth: number;
  upperDepth: number;
  upperBottom: number;
  upperTop: number;
  /** height of the "short" upper cabinets (open underneath / over a hood) */
  shortHeight: number;
}

export type HandleStyle = 'bar' | 'profile' | 'none';
export type CounterKind = 'quartz' | 'marble' | 'black' | 'wood';
export type SplashKind = 'counter' | 'subway' | 'zellige' | 'paint';
export type FloorKind = 'tile' | 'oak' | 'concrete';

export interface Finish {
  front: string;
  frontName: string;
  gloss: boolean;
  handle: HandleStyle;
  handleColor: string;
  counter: CounterKind;
  splash: SplashKind;
  floor: FloorKind;
  wallColor: string;
}

export interface Project {
  v: 1;
  id: string;
  name: string;
  updatedAt: number;
  room: Room;
  /** always holds A, B, C and I; which are used depends on room.shape / island */
  walls: Record<WallId, Wall>;
  dims: Dims;
  finish: Finish;
}

export interface Selection {
  wall: WallId;
  row: Row;
  id: string;
}
