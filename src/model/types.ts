// All lengths are in centimetres unless stated otherwise.

export type WallId = 'A' | 'B' | 'C' | 'I' | 'J';
export type IslandId = 'I' | 'J';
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

export type SinkStyle = 'single' | 'double';
export type SinkColor = 'steel' | 'black' | 'white';
export type MetalColor = 'steel' | 'black' | 'gold';
export type HobKind = 'gas' | 'induction';

export interface Cabinet {
  id: string;
  type: CabType;
  /** width, cm */
  w: number;
  /** optional height override, cm (upper: box height; tall: total height) */
  h?: number;
  /** empty space before this cabinet (cm), from free placement */
  gap?: number;
  /** per-cabinet overrides (unset = follow the kitchen's finishes) */
  color?: string;
  handle?: HandleStyle;
  handleColor?: string;
  sink?: SinkStyle;
  sinkColor?: SinkColor;
  tap?: MetalColor;
  hob?: HobKind;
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
  /** windows: double, single, triple, picture, sliding, transom · doors: plain, glass, opening */
  style?: OpeningStyle;
  /** frame / door colour */
  color?: FrameColor;
}

export type WindowStyle = 'double' | 'single' | 'triple' | 'picture' | 'sliding' | 'transom';
export type DoorStyle = 'plain' | 'glass' | 'opening';
export type OpeningStyle = WindowStyle | DoorStyle;
export type FrameColor = 'black' | 'white' | 'wood';

export interface OpeningSel { wall: WallId; id: string }

export interface Wall {
  id: WallId;
  length: number;
  openings: Opening[];
  base: Cabinet[];
  upper: Cabinet[];
  /** this wall's (or island's) own counter height and cabinet depth; unset = the kitchen's */
  counterTop?: number;
  baseDepth?: number;
}

export interface Room {
  shape: Shape;
  ceiling: number;
  /** parallel (galley) kitchens: distance between the two walls */
  galley: number;
  island: Island;
  /** a second island (wall J) */
  island2: Island;
}

export type IslandShape = 'rect' | 'rounded' | 'semi' | 'oval';

export interface Island {
  enabled: boolean;
  /** passage between wall A's fronts and the island fronts */
  gap: number;
  /** seating overhang on the back */
  overhang: number;
  shape: IslandShape;
  /** sideways shift from centred under wall A (cm, + = right) */
  offset: number;
  /** rotation in degrees (0 = parallel to wall A, fronts facing it) */
  angle: number;
  /** countertop extends past the cabinets at both ends (cm) */
  extend: number;
  /** stone panels down to the floor at both ends */
  waterfall: boolean;
  /** chairs on the seating side (0 = none) */
  stools: number;
  stoolStyle: StoolStyle;
  /** seat colour */
  stoolColor: string;
}

export type StoolStyle = 'bar' | 'back' | 'wood' | 'square';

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
export type CounterKind = 'quartz' | 'marble' | 'black' | 'wood' | 'photo' | 'brand';
/** a countertop chosen from the catalog */
export interface StoneSpec { id: string; name: string; hex: string; vein: string; pattern: 'solid' | 'speckle' | 'veined' | 'bold' | 'concrete' | 'wood' }
export type SplashKind = 'counter' | 'square' | 'sand' | 'subway' | 'zellige' | 'hex' | 'herringw' | 'green' | 'terrazzoS' | 'marble' | 'paint' | 'photo';
export type FloorKind = 'tile' | 'oak' | 'herring' | 'walnut' | 'greytile' | 'terrazzo' | 'checker' | 'concrete' | 'photo';
export type TextureSlot = 'floor' | 'splash' | 'counter';

/** a photo of a real tile / stone used as a texture */
export interface PhotoTexture {
  /** real size of one tile in the photo, cm */
  w: number;
  h: number;
  grout: boolean;
}

export type LightTemp = 'warm' | 'neutral' | 'cool';
export type PendantStyle = 'none' | 'globe' | 'dome' | 'cone' | 'linear';
export interface LightSpec {
  /** LED strip under the wall cabinets */
  led: boolean;
  temp: LightTemp;
  /** lamps hanging over the island(s) */
  pendants: PendantStyle;
  pendantColor: 'black' | 'white' | 'brass';
}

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
  /** two-tone kitchens: null = same as the fronts */
  upperFront: string | null;
  islandFront: string | null;
  /** photo textures, when 'photo' is chosen for that surface */
  photo: Partial<Record<TextureSlot, PhotoTexture>>;
  /** catalog countertop (when counter is 'brand') */
  stone?: StoneSpec;
  /** lighting */
  light: LightSpec;
  /** accessories on the counter (plant, fruit bowl, boards): off unless chosen. (The old "decor" key, on by default, is ignored on purpose.) */
  props: boolean;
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
  /** options of the same kitchen share a group (the first option's id) */
  group?: string;
  /** the option's short name: א׳, ב׳ … */
  variant?: string;
}

export interface Selection {
  wall: WallId;
  row: Row;
  id: string;
}
