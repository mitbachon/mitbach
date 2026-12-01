/**
 * Builds the kitchen as a handful of merged meshes (one per material) from the layout.
 * Everything here works in centimetres in a wall's local frame (u along the wall,
 * d away from it, h up) and converts to metres in world space at the end.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { computeLayout, END_PANEL, framePoint, islandCfg, islandOutline, WALL_NAMES, type Frame, type Layout, type PlacedUnit, type WallLayout } from '../model/layout';
import { wallDims } from '../model/layout';
import type { Dims, HandleStyle, Project, Row, WallId } from '../model/types';
import type { MatKey } from './materials';

const CM = 0.01;
const FT = 1.8; // front thickness
const G = 0.15; // gap between fronts

export interface PickInfo {
  wall: WallId;
  row: Row;
  id: string;
  /** a window or door, not a cabinet */
  opening?: boolean;
  /** the top of an island (opens the island's editor) */
  island?: boolean;
  center: THREE.Vector3;
  size: THREE.Vector3;
  rotY: number;
}

export interface LedRun { center: THREE.Vector3; length: number; rotY: number; wall?: WallId; u0?: number; u1?: number; h?: number }

/**
 * The scene always has exactly this many LED lights and ceiling spots. Changing the number of
 * lights makes three.js recompile every shader, which froze phones for seconds on each edit.
 */
export const LED_POOL = 3;
/** lamps over the island(s): always this many point lights */
export const PENDANT_POOL = 3;
export const SPOT_POOL = 6;

export interface BuildResult {
  geos: Map<MatKey, THREE.BufferGeometry>;
  /** room walls, one group each, so walls between the camera and the kitchen can be hidden */
  wallGeos: { id: WallId; geos: Map<MatKey, THREE.BufferGeometry>; point: THREE.Vector3; normal: THREE.Vector3 }[];
  picks: PickInfo[];
  leds: LedRun[];
  downlights: THREE.Vector3[];
  /** where the hanging lamps' bulbs are */
  pendants: THREE.Vector3[];
  labels: { pos: THREE.Vector3; text: string }[];
  dimLines: THREE.BufferGeometry;
  bounds: THREE.Box3;
  /** cabinets only (no wall extensions): what the cameras frame */
  focus: THREE.Box3;
  layout: Layout;
  /** per wall: a point on the wall centre line and its inward normal (for cameras) */
  wallViews: { id: WallId; center: THREE.Vector3; normal: THREE.Vector3; length: number; island: boolean }[];
}

class Ctx {
  buckets = new Map<MatKey, THREE.BufferGeometry[]>();
  wallBuckets = new Map<WallId, Map<MatKey, THREE.BufferGeometry[]>>();
  /** when set, geometry goes to this wall's group (hidden when the camera is behind it) */
  wallId: WallId | null = null;
  /** per-unit overrides: front colour and handle colour (hex) */
  tint: string | null = null;
  handleTint: string | null = null;
  /** wall currently being built (for grouping LED lights) */
  wallKey: WallId | undefined;
  f!: Frame;
  rot = 0;
  private q = new THREE.Quaternion();
  private m = new THREE.Matrix4();
  private one = new THREE.Vector3(1, 1, 1);
  constructor(public d: Dims, public handle: HandleStyle) {}

  setFrame(f: Frame) {
    this.f = f;
    this.rot = Math.atan2(-f.dy, f.dx);
    this.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.rot);
  }

  w(u: number, d: number, h: number) {
    const [x, y] = framePoint(this.f, u, d);
    return new THREE.Vector3(x * CM, h * CM, y * CM);
  }

  push(k: MatKey, g: THREE.BufferGeometry) {
    const g2 = g.index ? g.toNonIndexed() : g;
    if (g2 !== g) g.dispose();
    g2.deleteAttribute('uv1');
    for (const name of Object.keys(g2.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g2.deleteAttribute(name);
    g2.clearGroups();
    if (this.tint && (k === 'front' || k === 'carcass' || k === 'shelf')) k = `${k}#${this.tint.replace("#", "")}` as MatKey;
    if (this.handleTint && k === 'handle') k = `handle#${this.handleTint.replace("#", "")}` as MatKey;
    let target = this.buckets;
    if (this.wallId) {
      let wb = this.wallBuckets.get(this.wallId);
      if (!wb) this.wallBuckets.set(this.wallId, (wb = new Map()));
      target = wb;
    }
    let list = target.get(k);
    if (!list) target.set(k, (list = []));
    list.push(g2);
  }

  box(u0: number, u1: number, d0: number, d1: number, h0: number, h1: number, k: MatKey) {
    const sx = Math.abs(u1 - u0) * CM, sy = Math.abs(h1 - h0) * CM, sz = Math.abs(d1 - d0) * CM;
    if (sx < 1e-5 || sy < 1e-5 || sz < 1e-5) return;
    const g = new THREE.BoxGeometry(sx, sy, sz);
    worldUV(g, sx, sy, sz);
    this.m.compose(this.w((u0 + u1) / 2, (d0 + d1) / 2, (h0 + h1) / 2), this.q, this.one);
    g.applyMatrix4(this.m);
    this.push(k, g);
  }

  cyl(a: [number, number, number], b: [number, number, number], r: number, k: MatKey, seg = 12) {
    const p0 = this.w(...a), p1 = this.w(...b);
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const len = dir.length();
    if (len < 1e-5) return;
    const g = new THREE.CylinderGeometry(r * CM, r * CM, len, seg);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    this.m.compose(p0.clone().lerp(p1, 0.5), q, this.one);
    g.applyMatrix4(this.m);
    this.push(k, g);
  }

  /** any geometry placed at a local point, optionally laid flat */
  place(g: THREE.BufferGeometry, u: number, d: number, h: number, k: MatKey, flat = false) {
    if (flat) g.rotateX(-Math.PI / 2);
    g.rotateY(this.rot);
    const p = this.w(u, d, h);
    g.translate(p.x, p.y, p.z);
    this.push(k, g);
  }

  tube(pts: [number, number, number][], r: number, k: MatKey) {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => this.w(...p))), 64, r * CM, 10);
    this.push(k, g);
  }

  /** extrude a shape drawn in (u, -d) cm on the floor plane, from h0 up by thickness */
  slab(shape: THREE.Shape, h0: number, thick: number, k: MatKey, bevel = 0.2) {
    const g = new THREE.ExtrudeGeometry(shape, { depth: thick * CM, bevelEnabled: bevel > 0, bevelThickness: bevel * CM, bevelSize: bevel * CM, bevelSegments: 2, curveSegments: 4 });
    // shape x = u, shape y = -d, extrusion z = up
    const dir = new THREE.Vector3(this.f.dx, 0, this.f.dy);
    const nrm = new THREE.Vector3(this.f.nx, 0, this.f.ny);
    const m = new THREE.Matrix4().makeBasis(dir, nrm.clone().negate(), new THREE.Vector3(0, 1, 0));
    m.setPosition(this.w(0, 0, h0));
    g.applyMatrix4(m);
    this.push(k, g);
  }

  /** a vertical slab in the wall plane (u, h), extruded into the room by `thick` starting at d0 */
  wallSlab(shape: THREE.Shape, d0: number, thick: number, k: MatKey) {
    const g = new THREE.ExtrudeGeometry(shape, { depth: thick * CM, bevelEnabled: false, curveSegments: 4 });
    const dir = new THREE.Vector3(this.f.dx, 0, this.f.dy);
    const nrm = new THREE.Vector3(this.f.nx, 0, this.f.ny);
    const m = new THREE.Matrix4().makeBasis(dir, new THREE.Vector3(0, 1, 0), nrm);
    m.setPosition(this.w(0, d0, 0));
    g.applyMatrix4(m);
    this.push(k, g);
  }

  // ------------------------------------------------------------ fronts & handles
  front(u0: number, u1: number, z0: number, z1: number, dF: number, k: MatKey = 'front') {
    this.box(u0 + G, u1 - G, dF - FT, dF, z0 + G, z1 - G, k);
  }

  /** horizontal pull. pos: where on the front it sits */
  pull(u0: number, u1: number, z0: number, z1: number, dF: number, pos: 'top' | 'bottom', uc = (u0 + u1) / 2, len = Math.min(22.4, u1 - u0 - 12)) {
    if (this.handle === 'none') return;
    if (this.handle === 'profile') {
      const a = pos === 'top' ? z1 - 2.2 : z0 + 0.4;
      this.box(u0 + 0.6, u1 - 0.6, dF - 0.1, dF + 1.3, a, a + 1.8, 'handle');
      return;
    }
    len = Math.max(8, len);
    const hz = pos === 'top' ? z1 - 5.5 : z0 + 5.5;
    this.cyl([uc - len / 2, dF + 3, hz], [uc + len / 2, dF + 3, hz], 0.6, 'handle');
    for (const uu of [uc - len / 2 + 1.2, uc + len / 2 - 1.2]) this.cyl([uu, dF, hz], [uu, dF + 3, hz], 0.45, 'handle', 8);
  }

  vbar(u: number, h0: number, h1: number, dF: number, k: MatKey = 'handle') {
    if (this.handle === 'none' && k === 'handle') return;
    this.cyl([u, dF + 3, h0], [u, dF + 3, h1], 0.7, k);
    for (const hh of [h0 + 1.5, h1 - 1.5]) this.cyl([u, dF, hh], [u, dF + 3, hh], 0.5, k, 8);
  }

  doors2(u0: number, u1: number, z0: number, z1: number, dF: number, pos: 'top' | 'bottom') {
    const um = (u0 + u1) / 2, hw = (u1 - u0) / 2;
    this.front(u0, um, z0, z1, dF);
    this.front(um, u1, z0, z1, dF);
    if (this.handle === 'profile') {
      this.pull(u0, um, z0, z1, dF, pos);
      this.pull(um, u1, z0, z1, dF, pos);
      return;
    }
    const off = Math.max(5, Math.min(11, hw - 10));
    const len = Math.min(16, hw - 6);
    this.pull(u0, um, z0, z1, dF, pos, um - off, len);
    this.pull(um, u1, z0, z1, dF, pos, um + off, len);
  }

  drawers(u0: number, u1: number, z0: number, z1: number, dF: number, n: number) {
    const fr = n === 2 ? [0.55, 0.45] : n === 3 ? [0.39, 0.335, 0.275] : [0.3, 0.255, 0.23, 0.215];
    let z = z0;
    for (const f of fr) {
      const zz = z + (z1 - z0) * f;
      this.front(u0, u1, z, zz, dF);
      this.pull(u0, u1, z, zz, dF, 'top');
      z = zz;
    }
  }
}

/** Box UVs in metres so textures keep their real-world scale. */
function worldUV(g: THREE.BoxGeometry, sx: number, sy: number, sz: number) {
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const scale = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]];
  for (let face = 0; face < 6; face++) {
    for (let i = 0; i < 4; i++) {
      const k = face * 4 + i;
      uv.setXY(k, uv.getX(k) * scale[face][0], uv.getY(k) * scale[face][1]);
    }
  }
}

// ------------------------------------------------------------------ appliances

function hob(c: Ctx, uc: number, ct: number, kind: 'gas' | 'induction' = 'gas') {
  const d0 = 31;
  c.box(uc - 30, uc + 30, d0 - 25.5, d0 + 25.5, ct, ct + 0.6, 'blackGlass');
  if (kind === 'induction') {
    for (const [bu, bd, r] of [[-14, -9, 8], [-14, 11, 7], [14, -9, 10], [14, 11, 7]]) {
      c.place(new THREE.RingGeometry((r - 0.35) * CM, r * CM, 40), uc + bu, d0 + bd, ct + 0.62, 'ring', true);
    }
    c.box(uc - 12, uc + 12, d0 + 21, d0 + 23, ct + 0.6, ct + 0.64, 'ring');
    return;
  }
  const gz = ct + 0.6, zt = gz + 4.2;
  for (const [bu, bd, r] of [[-14, -9, 3.4], [-14, 11, 4.5], [14, -9, 5], [14, 11, 3]]) {
    c.cyl([uc + bu, d0 + bd, gz], [uc + bu, d0 + bd, gz + 2], r + 1.2, 'steelDark', 20);
    c.cyl([uc + bu, d0 + bd, gz + 2], [uc + bu, d0 + bd, gz + 2.7], r, 'iron', 20);
  }
  for (const [s0, s1] of [[-29, -0.5], [0.5, 29]]) {
    const a = uc + s0 + 0.5, b = uc + s1 - 0.5, dA = d0 - 23.5, dB = d0 + 21.5, m = (a + b) / 2;
    for (const [p, q] of [[[a, dA], [b, dA]], [[a, dB], [b, dB]], [[a, dA], [a, dB]], [[b, dA], [b, dB]], [[a, d0 + 1], [b, d0 + 1]], [[m, dA], [m, dB]]])
      c.cyl([p[0], p[1], zt], [q[0], q[1], zt], 0.45, 'iron', 6);
    for (const [bu, bd] of [[-14, -9], [-14, 11], [14, -9], [14, 11]]) {
      if (uc + bu > a && uc + bu < b) c.cyl([uc + bu, d0 + bd, gz + 2.7], [uc + bu, d0 + bd, zt], 0.4, 'iron', 6);
    }
  }
  for (const ku of [-21, -7, 7, 21]) c.cyl([uc + ku, d0 + 23.6, gz], [uc + ku, d0 + 23.6, gz + 2.2], 1.7, 'steel', 18);
}

const SINK_KEY: Record<string, MatKey> = { steel: 'steel', black: 'sinkBlack', white: 'sinkWhite' };
const TAP_KEY: Record<string, MatKey> = { steel: 'steel', black: 'tapBlack', gold: 'tapGold' };

function bowl(c: Ctx, a: number, b: number, ct: number, k: MatKey) {
  const sb = ct - 23, st = ct - 0.3, th = 0.6;
  c.box(a, b, 10, 50, sb, sb + th, k);
  c.box(a, a + th, 10, 50, sb, st, k);
  c.box(b - th, b, 10, 50, sb, st, k);
  c.box(a, b, 10, 10 + th, sb, st, k);
  c.box(a, b, 50 - th, 50, sb, st, k);
  c.cyl([(a + b) / 2, 30, sb + th], [(a + b) / 2, 30, sb + th + 0.3], 2.2, 'steelDark', 16);
}

/** returns the holes to cut in the countertop */
function sinkBowl(c: Ctx, uc: number, sw: number, ct: number, style: 'single' | 'double' = 'single', color = 'steel', tap = 'steel') {
  const k = SINK_KEY[color] ?? 'steel', tk = TAP_KEY[tap] ?? 'steel';
  const holes: { a: number; b: number }[] = [];
  if (style === 'double' && sw >= 50) {
    const w1 = sw * 0.56, gap = 3;
    holes.push({ a: uc - sw / 2, b: uc - sw / 2 + w1 }, { a: uc - sw / 2 + w1 + gap, b: uc + sw / 2 });
  } else holes.push({ a: uc - sw / 2, b: uc + sw / 2 });
  for (const h of holes) bowl(c, h.a, h.b, ct, k);
  // gooseneck tap
  const tu = style === 'double' ? holes[0].b + 1.5 : uc;
  const pts: [number, number, number][] = [[tu, 6.2, ct + 4], [tu, 6.2, ct + 27]];
  for (let i = 1; i <= 24; i++) {
    const t = (Math.PI * i) / 24;
    pts.push([tu, 6.2 + 11 - 11 * Math.cos(t), ct + 27 + 11 * Math.sin(t)]);
  }
  pts.push([tu, 28.2, ct + 20]);
  c.tube(pts, 1.35, tk);
  c.cyl([tu, 6.2, ct], [tu, 6.2, ct + 6], 2.6, tk, 20);
  c.cyl([tu + 3, 6.2, ct + 9], [tu + 9, 6.2, ct + 11], 0.7, tk, 8);
  return holes;
}

function oven(c: Ctx, u0: number, u1: number, z0: number, z1: number, dF: number) {
  const cm = (u0 + u1) / 2;
  c.box(u0 + 0.2, u1 - 0.2, dF - 1.4, dF, z0, z1, 'steel');
  c.box(u0 + 1.2, u1 - 1.2, dF, dF + 0.6, z0 + 1, z1 - 10, 'blackGlass');
  c.box(cm - 6, cm + 6, dF, dF + 0.3, z1 - 7.2, z1 - 3.5, 'blackGlass');
  for (const du of [-19, 19]) c.cyl([cm + du, dF, z1 - 5.3], [cm + du, dF + 2.2, z1 - 5.3], 1.8, 'steel', 18);
  c.cyl([u0 + 5, dF + 4.5, z1 - 13], [u1 - 5, dF + 4.5, z1 - 13], 0.9, 'steel');
  for (const uu of [u0 + 7, u1 - 7]) c.cyl([uu, dF + 0.6, z1 - 13], [uu, dF + 4.5, z1 - 13], 0.6, 'steel', 8);
}

function microwave(c: Ctx, i0: number, i1: number, z0: number, z1: number, dF: number) {
  c.box(i0 + 0.2, i1 - 0.2, dF - 1.4, dF, z0, z1, 'steel');
  c.box(i0 + 1.2, i1 - 13.5, dF, dF + 0.6, z0 + 1.2, z1 - 1.2, 'blackGlass');
  c.box(i1 - 12.5, i1 - 1.2, dF, dF + 0.4, z0 + 1.2, z1 - 1.2, 'panel');
  const zc = z0 + (z1 - z0) * 0.33;
  c.cyl([i1 - 6.8, dF + 0.4, zc], [i1 - 6.8, dF + 2.4, zc], 1.9, 'steel', 18);
  for (let i = 0; i < 3; i++) c.cyl([i1 - 6.8, dF + 0.4, z1 - 8 - i * 3.2], [i1 - 6.8, dF + 1.2, z1 - 8 - i * 3.2], 0.8, 'steel', 10);
}

// ------------------------------------------------------------------ units

function baseUnit(c: Ctx, pu: PlacedUnit, wl: WallLayout, sinks: { a: number; b: number }[]) {
  const d = c.d;
  const { u0, u1 } = pu;
  const um = (u0 + u1) / 2;
  const dF = d.baseDepth;
  const top = d.counterTop - d.counterThick;
  const z0 = d.plinth + 0.35, z1 = top - 0.35;
  const ct = d.counterTop;
  if (pu.def.tall) return tallUnit(c, pu);
  c.box(u0, u1, 0, dF - FT, d.plinth, top, 'carcass');
  c.box(u0, u1, 0, dF - 5, 0, d.plinth, 'plinth');
  switch (pu.cab.type) {
    case 'doors2': c.doors2(u0, u1, z0, z1, dF, 'top'); break;
    case 'door1': c.front(u0, u1, z0, z1, dF); c.pull(u0, u1, z0, z1, dF, 'top', u1 - 10, Math.min(16, u1 - u0 - 12)); break;
    case 'corner': {
      const handleLeft = wl.endCorner && pu.index === wl.base.units.length - 1;
      c.front(u0, u1, z0, z1, dF);
      c.pull(u0, u1, z0, z1, dF, 'top', handleLeft ? u0 + 10 : u1 - 10, 16);
      break;
    }
    case 'drawers2': c.drawers(u0, u1, z0, z1, dF, 2); break;
    case 'drawers3': c.drawers(u0, u1, z0, z1, dF, 3); break;
    case 'drawers4': c.drawers(u0, u1, z0, z1, dF, 4); break;
    case 'sink': {
      c.doors2(u0, u1, z0, z1, dF, 'top');
      const dbl = pu.cab.sink === 'double';
      const sw = Math.max(30, Math.min(dbl ? 86 : 60, u1 - u0 - 20));
      sinks.push(...sinkBowl(c, um, sw, ct, pu.cab.sink, pu.cab.sinkColor, pu.cab.tap));
      break;
    }
    case 'gas_drawers': c.drawers(u0, u1, z0, z1, dF, 3); hob(c, um, ct, pu.cab.hob); break;
    case 'gas_doors': c.doors2(u0, u1, z0, z1, dF, 'top'); hob(c, um, ct, pu.cab.hob); break;
    case 'gas_oven': {
      const zd = z0 + 16.5;
      c.front(u0, u1, z0, zd, dF);
      c.pull(u0, u1, z0, zd, dF, 'top');
      const ow = Math.min(60, u1 - u0);
      oven(c, um - ow / 2 + G, um + ow / 2 - G, zd + 0.2, z1 + 0.35, dF);
      if (u1 - u0 > 60.5) { c.front(u0, um - 30, zd, z1, dF); c.front(um + 30, u1, zd, z1, dF); }
      hob(c, um, ct, pu.cab.hob);
      break;
    }
    case 'dishwasher':
      c.front(u0, u1, z0, z1, dF);
      c.pull(u0, u1, z0, z1, dF, 'top', um, Math.min(30, u1 - u0 - 12));
      break;
  }
}

function sides(c: Ctx, u0: number, u1: number, H: number) {
  const d = c.d;
  c.box(u0, u0 + FT, 0, d.baseDepth, 0, H, 'front');
  c.box(u1 - FT, u1, 0, d.baseDepth, 0, H, 'front');
  c.box(u0 + FT, u1 - FT, 0, d.baseDepth - FT - 0.2, d.plinth, H, 'carcass');
  c.box(u0 + FT, u1 - FT, 0, d.baseDepth - 5, 0, d.plinth, 'plinth');
}

function tallUnit(c: Ctx, pu: PlacedUnit) {
  const d = c.d;
  const { u0, u1 } = pu;
  const H = pu.h1;
  const dF = d.baseDepth;
  const i0 = u0 + FT, i1 = u1 - FT;
  const z0 = d.plinth + 0.35;
  sides(c, u0, u1, H);
  const doorsFrom = Math.max(d.upperBottom, 146);
  if (pu.cab.type === 'oven_col') {
    c.front(i0, i1, z0, 43.5, dF);
    c.pull(i0, i1, z0, 43.5, dF, 'top');
    oven(c, i0, i1, 43.7, 103.5, dF);
    c.front(i0, i1, 103.35, 104.95, dF);
    microwave(c, i0, i1, 104.8, 144.5, dF);
    if (H > doorsFrom + 20) {
      if (doorsFrom > 144.7) c.front(i0, i1, 144.35, doorsFrom + G, dF);
      if (i1 - i0 > 45) c.doors2(i0, i1, doorsFrom, H, dF, 'bottom');
      else { c.front(i0, i1, doorsFrom, H, dF); c.pull(i0, i1, doorsFrom, H, dF, 'bottom'); }
    } else c.front(i0, i1, 144.35, H, dF);
  } else if (pu.cab.type === 'pantry') {
    const two = i1 - i0 > 45;
    for (const [a, b, pos] of [[z0, doorsFrom, 'top'], [doorsFrom, H, 'bottom']] as const) {
      if (b - a < 10) continue;
      if (two) c.doors2(i0, i1, a, b, dF, pos);
      else { c.front(i0, i1, a, b, dF); c.pull(i0, i1, a, b, dF, pos, i1 - 8, 16); }
    }
  } else {
    // fridge housing: side panels, a lift cabinet on top and a freestanding fridge
    const ft = 190;
    if (H > ft + 15) {
      c.box(i0, i1, 0, dF - FT - 0.2, ft, H, 'carcass');
      c.front(i0, i1, ft, H, dF);
      c.pull(i0, i1, ft, H, dF, 'bottom');
    }
    const a = i0 + 1, b = i1 - 1, top = Math.min(ft - 3, H - 2);
    c.box(a, b, 3, dF + 2, 1, top, 'fridge');
    const fd = dF + 2;
    if (b - a >= 78) {
      const m = (a + b) / 2;
      c.box(m - 0.3, m + 0.3, fd - 0.5, fd + 0.05, 1, top, 'steelDark');
      c.box(a, b, fd - 0.5, fd + 0.05, 72, 72.6, 'steelDark');
      c.vbar(m - 4, 95, 150, fd, 'steel');
      c.vbar(m + 4, 95, 150, fd, 'steel');
      c.cyl([m - 15, fd + 3, 66], [m + 15, fd + 3, 66], 0.7, 'steel');
    } else {
      c.box(a, b, fd - 0.5, fd + 0.05, 72, 72.6, 'steelDark');
      c.vbar(b - 6, 95, 150, fd, 'steel');
      c.cyl([a + 8, fd + 3, 66], [b - 8, fd + 3, 66], 0.7, 'steel');
    }
  }
}

function upperUnit(c: Ctx, pu: PlacedUnit, leds: LedRun[]) {
  const d = c.d;
  const { u0, u1, h0, h1 } = pu;
  const ud = d.upperDepth;
  const t = pu.cab.type;
  if (t === 'up_none') return;
  const solid = t !== 'up_shelves' && t !== 'up_glass';
  if (solid) c.box(u0, u1, 0, ud - FT, h0, h1, 'carcass');
  switch (t) {
    case 'up_doors2': c.doors2(u0, u1, h0, h1, ud, 'bottom'); break;
    case 'up_door1': c.front(u0, u1, h0, h1, ud); c.pull(u0, u1, h0, h1, ud, 'bottom', u1 - 9, Math.min(16, u1 - u0 - 12)); break;
    case 'up_lift':
    case 'up_short_open':
    case 'up_short_hood':
      c.front(u0, u1, h0, h1, ud);
      c.pull(u0, u1, h0, h1, ud, 'bottom');
      break;
    case 'up_glass': {
      // interior box
      c.box(u0, u1, 0, 1.6, h0, h1, 'carcass');
      c.box(u0, u0 + 1.6, 0, ud - FT, h0, h1, 'carcass');
      c.box(u1 - 1.6, u1, 0, ud - FT, h0, h1, 'carcass');
      c.box(u0, u1, 0, ud - FT, h0, h0 + 1.6, 'carcass');
      c.box(u0, u1, 0, ud - FT, h1 - 1.6, h1, 'carcass');
      for (const k of [1, 2]) c.box(u0 + 1.6, u1 - 1.6, 1.6, ud - FT - 1, h0 + ((h1 - h0) * k) / 3 - 0.9, h0 + ((h1 - h0) * k) / 3 + 0.9, 'shelf');
      const n = u1 - u0 > 60 ? 2 : 1;
      const w = (u1 - u0) / n;
      for (let i = 0; i < n; i++) {
        const a = u0 + i * w + G, b = a + w - 2 * G, fw = 5;
        c.box(a, b, ud - FT, ud, h0 + G, h0 + G + fw, 'front');
        c.box(a, b, ud - FT, ud, h1 - G - fw, h1 - G, 'front');
        c.box(a, a + fw, ud - FT, ud, h0 + G + fw, h1 - G - fw, 'front');
        c.box(b - fw, b, ud - FT, ud, h0 + G + fw, h1 - G - fw, 'front');
        c.box(a + fw, b - fw, ud - 1.2, ud - 0.7, h0 + G + fw, h1 - G - fw, 'glass');
        const uc = n === 2 ? (i === 0 ? b - 8 : a + 8) : b - 9;
        c.pull(a, b, h0, h1, ud, 'bottom', uc, Math.min(12, w - 14));
      }
      break;
    }
    case 'up_shelves': {
      c.box(u0, u0 + FT, 0, ud, h0, h1, 'front');
      c.box(u1 - FT, u1, 0, ud, h0, h1, 'front');
      c.box(u0 + FT, u1 - FT, 0, ud, h0, h0 + FT, 'front');
      c.box(u0 + FT, u1 - FT, 0, ud, h1 - FT, h1, 'front');
      for (const k of [1, 2]) c.box(u0 + FT, u1 - FT, 0, ud - 1, h0 + ((h1 - h0) * k) / 3 - 1, h0 + ((h1 - h0) * k) / 3 + 1, 'shelf');
      break;
    }
  }
  if (t === 'up_short_hood') {
    const cw = Math.min(u1 - u0 - 4, 40);
    const um = (u0 + u1) / 2;
    c.box(um - cw / 2, um + cw / 2, 0, 33, h0 - 21, h0, 'steel');
    c.box(u0, u1, 0, 50, h0 - 29, h0 - 21, 'steel');
    c.box(u0 + 4, u1 - 4, 3, 47, h0 - 29.15, h0 - 28.9, 'filter');
    return;
  }
  // under-cabinet LED strip
  c.box(u0 + 2, u1 - 2, ud - 6, ud - 4, h0 - 0.6, h0, 'led');
  leds.push({ center: c.w((u0 + u1) / 2, ud - 5, h0 - 0.8), length: (u1 - u0 - 4) * CM, rotY: c.rot, wall: c.wallKey, u0: u0 + 2, u1: u1 - 2, h: h0 - 0.8 });
}

// ------------------------------------------------------------------ room

function subtractSpans(a: number, b: number, holes: { u0: number; u1: number }[]) {
  let segs = [{ u0: a, u1: b }];
  for (const h of holes) {
    segs = segs.flatMap((s) => {
      if (h.u1 <= s.u0 || h.u0 >= s.u1) return [s];
      return [{ u0: s.u0, u1: h.u0 }, { u0: h.u1, u1: s.u1 }].filter((x) => x.u1 - x.u0 > 0.5);
    });
  }
  return segs;
}

const WALL_T = 12;

function buildWall(c: Ctx, wl: WallLayout, ceiling: number) {
  const L = wl.wall.length;
  const a = -wl.extStart, b = L + wl.extEnd + (wl.endCorner ? WALL_T : 0);
  const s = new THREE.Shape();
  s.moveTo(a * CM, 0); s.lineTo(b * CM, 0); s.lineTo(b * CM, ceiling * CM); s.lineTo(a * CM, ceiling * CM); s.closePath();
  for (const o of wl.wall.openings) {
    const x0 = Math.max(a + 2, o.offset), x1 = Math.min(b - 2, o.offset + o.width);
    const y0 = Math.max(o.kind === 'door' ? 0.01 : 1, o.sill), y1 = Math.min(ceiling - 2, o.sill + o.height);
    if (x1 - x0 < 5 || y1 - y0 < 5) continue;
    const hp = new THREE.Path();
    hp.moveTo(x0 * CM, y0 * CM); hp.lineTo(x0 * CM, y1 * CM); hp.lineTo(x1 * CM, y1 * CM); hp.lineTo(x1 * CM, y0 * CM); hp.closePath();
    if (o.kind === 'door' && y0 < 1) {
      // doors reach the floor: cut the outline instead of adding a hole
      continue;
    }
    s.holes.push(hp);
  }
  // doors: split the wall into pieces around them
  const doors = wl.wall.openings.filter((o) => o.kind === 'door').map((o) => ({ u0: Math.max(a, o.offset), u1: Math.min(b, o.offset + o.width), top: Math.min(ceiling - 2, o.height) }));
  if (doors.length) {
    const pieces = subtractSpans(a, b, doors);
    for (const p of pieces) {
      const ps = new THREE.Shape();
      ps.moveTo(p.u0 * CM, 0); ps.lineTo(p.u1 * CM, 0); ps.lineTo(p.u1 * CM, ceiling * CM); ps.lineTo(p.u0 * CM, ceiling * CM); ps.closePath();
      for (const h of s.holes) {
        const pts = h.getPoints();
        const minx = Math.min(...pts.map((q) => q.x)) / CM, maxx = Math.max(...pts.map((q) => q.x)) / CM;
        if (minx >= p.u0 && maxx <= p.u1) ps.holes.push(h);
      }
      c.wallSlab(ps, -WALL_T, WALL_T, 'wall');
    }
    for (const dd of doors) {
      c.box(dd.u0, dd.u1, -WALL_T, 0, dd.top, ceiling, 'wall');
      // casing
      c.box(dd.u0 - 7, dd.u0, 0, 1.5, 0, dd.top + 7, 'skirting');
      c.box(dd.u1, dd.u1 + 7, 0, 1.5, 0, dd.top + 7, 'skirting');
      c.box(dd.u0 - 7, dd.u1 + 7, 0, 1.5, dd.top, dd.top + 7, 'skirting');
    }
  } else c.wallSlab(s, -WALL_T, WALL_T, 'wall');

  for (const o of wl.wall.openings) {
    const fk: MatKey = o.color === 'white' ? 'frameWhite' : o.color === 'wood' ? 'frameWood' : 'frame';
    const x0 = o.offset, x1 = o.offset + o.width, y0 = o.sill, y1 = o.sill + o.height;
    if (o.kind === 'door') {
      const top = Math.min(ceiling - 2, o.height);
      if (o.style === 'opening') continue; // an open passage: casing only
      const dk: MatKey = o.color === 'black' ? 'frame' : o.color === 'wood' ? 'frameWood' : 'doorLeaf';
      const t = 4, dIn = -WALL_T + 2;
      if (o.style === 'glass') {
        const fw = 9;
        c.box(x0, x1, dIn, dIn + t, 0, fw, dk);
        c.box(x0, x1, dIn, dIn + t, top - fw, top, dk);
        c.box(x0, x0 + fw, dIn, dIn + t, 0, top, dk);
        c.box(x1 - fw, x1, dIn, dIn + t, 0, top, dk);
        c.box(x0 + fw, x1 - fw, dIn + 1.5, dIn + 2.2, fw, top - fw, 'windowGlass');
      } else {
        c.box(x0 + 0.3, x1 - 0.3, dIn, dIn + t, 0.5, top - 0.3, dk);
      }
      // handle on the side away from the hinge
      c.cyl([x1 - 9, dIn + t, 102], [x1 - 9, dIn + t + 6, 102], 1.1, 'steel', 10);
      c.cyl([x1 - 9, dIn + t + 6, 102], [x1 - 22, dIn + t + 6, 102], 1, 'steel', 10);
      continue;
    }
    const fw = o.style === 'picture' ? 3 : 5, d0 = -8, d1 = -3;
    c.box(x0, x1, d0, d1, y0, y0 + fw, fk);
    c.box(x0, x1, d0, d1, y1 - fw, y1, fk);
    c.box(x0, x0 + fw, d0, d1, y0, y1, fk);
    c.box(x1 - fw, x1, d0, d1, y0, y1, fk);
    const bar = (u: number) => c.box(u - 2.5, u + 2.5, d0, d1, y0, y1, fk);
    switch (o.style ?? 'double') {
      case 'double': bar((x0 + x1) / 2); break;
      case 'triple': bar(x0 + (x1 - x0) / 3); bar(x0 + (2 * (x1 - x0)) / 3); break;
      case 'sliding': {
        // two sashes overlapping in the middle, one in front of the other
        const m = (x0 + x1) / 2;
        c.box(m - 8, m - 3, d0 - 2, d1 - 2, y0, y1, fk);
        c.box(m + 3, m + 8, d0, d1, y0, y1, fk);
        break;
      }
      case 'transom': c.box(x0, x1, d0, d1, y1 - (y1 - y0) * 0.28 - 2.5, y1 - (y1 - y0) * 0.28 + 2.5, fk); bar((x0 + x1) / 2); break;
      default: break; // single, picture
    }
    c.box(x0 + fw, x1 - fw, -5.8, -5.2, y0 + fw, y1 - fw, 'windowGlass');
    c.box(x0 - 3, x1 + 3, -WALL_T + 4, 4, y0 - 2.5, y0, 'sill');
  }

  // skirting where there are no cabinets and no doors
  const occupied: { u0: number; u1: number }[] = [...doors];
  const bu = wl.base.units;
  if (bu.length) occupied.push({ u0: bu[0].u0 - END_PANEL, u1: bu[bu.length - 1].u1 + END_PANEL });
  if (wl.cornerBase.start) occupied.push({ u0: a, u1: c.d.baseDepth + 5 });
  if (wl.cornerBase.end) occupied.push({ u0: L - c.d.baseDepth - 5, u1: b });
  for (const sg of subtractSpans(a, L + wl.extEnd, occupied)) c.box(sg.u0, sg.u1, 0, 1.2, 0, 7, 'skirting');
}

function buildCounter(c: Ctx, wl: WallLayout, sinks: { a: number; b: number }[], island: Project['room']['island']) {
  const d = c.d;
  for (const seg of wl.counter) {
    const s = new THREE.Shape();
    const P = (u: number, dd: number) => new THREE.Vector2(u * CM, -dd * CM);
    const outline = wl.island ? islandOutline(seg, island.shape) : [[seg.u0, seg.d0], [seg.u1, seg.d0], [seg.u1, seg.d1], [seg.u0, seg.d1]] as [number, number][];
    s.setFromPoints(outline.map(([u, dd]) => P(u, dd)));
    for (const sk of sinks) {
      if (sk.a < seg.u0 || sk.b > seg.u1) continue;
      const h = new THREE.Path();
      h.setFromPoints([P(sk.a, 10), P(sk.a, 50), P(sk.b, 50), P(sk.b, 10)]);
      s.holes.push(h);
    }
    c.slab(s, d.counterTop - d.counterThick, d.counterThick - 0.4, 'counter', 0.2);
    // waterfall ends: the stone continues down to the floor
    if (wl.island && island.waterfall && (island.shape === 'rect' || island.shape === 'rounded')) {
      const t = d.counterThick;
      c.box(seg.u0, seg.u0 + t, seg.d0, seg.d1, 0, d.counterTop - t, 'counter');
      c.box(seg.u1 - t, seg.u1, seg.d0, seg.d1, 0, d.counterTop - t, 'counter');
    }
  }
  if (wl.island) {
    // back panel closing the cabinet backs under the overhang
    const bu = wl.base.units;
    if (bu.length) c.box(bu[0].u0 - END_PANEL, bu[bu.length - 1].u1 + END_PANEL, -FT, 0, 0, d.counterTop - d.counterThick, 'front');
  }
}

/** chairs along the seating side of the island, facing it */
function stools(c: Ctx, wl: WallLayout, island: Project['room']['island']) {
  if (!wl.island || island.stools <= 0 || island.overhang < 15 || !wl.counter.length) return;
  const seg = wl.counter[0];
  const n = Math.round(island.stools);
  const len = seg.u1 - seg.u0;
  const step = Math.min(62, (len - 16) / n);
  const start = (seg.u0 + seg.u1) / 2 - (step * (n - 1)) / 2;
  const dd = -island.overhang - 16;
  const seatH = c.d.counterTop - 28;
  const seat = `stoolSeat#${island.stoolColor.replace('#', '')}` as MatKey;
  const box = (u: number, d: number, h: number, sx: number, sy: number, sz: number, k: MatKey) => c.place(new THREE.BoxGeometry(sx * CM, sy * CM, sz * CM), u, d, h, k);
  const leg = (u: number, d: number, h0: number, h1: number, r: number, k: MatKey) => c.cyl([u, d, h0], [u, d, h1], r, k, 10);
  for (let i = 0; i < n; i++) {
    const u = start + i * step;
    switch (island.stoolStyle) {
      case 'back': {
        c.place(new THREE.CylinderGeometry(20 * CM, 19 * CM, 5 * CM, 28), u, dd, seatH - 2.5, seat);
        for (const [du, d2] of [[-13, -13], [13, -13], [-13, 13], [13, 13]]) c.cyl([u + du * 0.75, dd + d2 * 0.75, seatH - 5], [u + du, dd + d2, 0], 1, 'iron', 8);
        c.cyl([u - 12, dd + 8, 28], [u + 12, dd + 8, 28], 0.8, 'iron', 8);
        // backrest away from the island
        box(u, dd - 17, seatH + 16, 34, 18, 3, seat);
        leg(u - 14, dd - 16, seatH, seatH + 9, 0.8, 'iron');
        leg(u + 14, dd - 16, seatH, seatH + 9, 0.8, 'iron');
        break;
      }
      case 'wood': {
        box(u, dd, seatH - 2, 38, 4, 36, seat);
        for (const [du, d2] of [[-16, -15], [16, -15], [-16, 15], [16, 15]]) leg(u + du, dd + d2, 0, seatH - 4, 1.8, seat);
        box(u, dd + 15, 26, 32, 2, 2, seat);
        box(u, dd - 15, 26, 32, 2, 2, seat);
        break;
      }
      case 'square': {
        box(u, dd, seatH - 3, 42, 7, 42, seat);
        box(u, dd - 19, seatH + 12, 42, 24, 5, seat);
        for (const s2 of [-19, 19]) {
          c.cyl([u + s2, dd - 18, 0.8], [u + s2, dd + 18, 0.8], 1, 'iron', 8);
          c.cyl([u + s2, dd - 18, 0.8], [u + s2, dd - 18, seatH - 6], 1, 'iron', 8);
          c.cyl([u + s2, dd + 18, 0.8], [u + s2, dd + 18, seatH - 6], 1, 'iron', 8);
        }
        break;
      }
      default: {
        c.place(new THREE.CylinderGeometry(19 * CM, 18 * CM, 4 * CM, 28), u, dd, seatH - 2, seat);
        c.place(new THREE.CylinderGeometry(1.6 * CM, 1.6 * CM, (seatH - 4) * CM, 12), u, dd, (seatH - 4) / 2, 'iron');
        c.place(new THREE.CylinderGeometry(20 * CM, 22 * CM, 1.5 * CM, 28), u, dd, 0.75, 'iron');
        c.place(new THREE.TorusGeometry(15 * CM, 0.8 * CM, 8, 32), u, dd, 30, 'iron', true);
      }
    }
  }
}

/** a few props on the counter, like the reference renders: plant, fruit bowl, boards, bottles */
function decor(c: Ctx, layout: Layout, p: Project) {
  const d = p.dims;
  let ct = d.counterTop;
  const used: { wl: WallLayout; a: number; b: number }[] = [];
  // free counter spans (away from sinks, hobs and tall units)
  const spans: { wl: WallLayout; a: number; b: number }[] = [];
  for (const wl of layout.walls) {
    if (wl.island) continue;
    const busy = wl.base.units.filter((u) => u.def.sink || u.def.hob).map((u) => [u.u0 - 5, u.u1 + 5]);
    for (const seg of wl.counter) {
      let a = Math.max(seg.u0, wl.cornerBase.start ? d.baseDepth + 8 : 4);
      const end = Math.min(seg.u1, wl.cornerBase.end ? wl.wall.length - d.baseDepth - 8 : wl.wall.length - 4);
      for (const [b0, b1] of [...busy.sort((x, y) => x[0] - y[0]), [end, end]]) {
        if (b0 - a > 35) spans.push({ wl, a, b: Math.min(b0, end) });
        a = Math.max(a, b1);
      }
    }
  }
  spans.sort((x, y) => y.b - y.a - (x.b - x.a));
  const take = (w: number) => {
    const s = spans.find((x) => x.b - x.a >= w);
    if (!s) return null;
    const r = { wl: s.wl, a: s.a, b: s.a + w };
    s.a += w + 6;
    used.push(r);
    return r;
  };
  const at = (r: { wl: WallLayout }) => { c.setFrame(r.wl.frame); ct = wallDims(p, r.wl.id).counterTop; };
  // cutting boards leaning on the splash
  const boards = take(34);
  if (boards) {
    at(boards);
    const g1 = new THREE.BoxGeometry(24 * CM, 38 * CM, 1.6 * CM); g1.rotateX(-0.16);
    c.place(g1, boards.a + 13, 5, ct + 18.5, 'board');
    const g2 = new THREE.BoxGeometry(20 * CM, 30 * CM, 1.6 * CM); g2.rotateX(-0.12);
    c.place(g2, boards.a + 22, 8, ct + 14.5, 'board');
  }
  const plant = take(22);
  if (plant) {
    at(plant);
    const u = plant.a + 11;
    c.place(new THREE.CylinderGeometry(7 * CM, 5.5 * CM, 13 * CM, 24), u, 18, ct + 6.5, 'ceramic');
    const leaves = 9;
    for (let i = 0; i < leaves; i++) {
      const a = (i / leaves) * Math.PI * 2, tilt = 0.35 + (i % 3) * 0.12;
      const g = new THREE.SphereGeometry(1, 10, 8);
      g.scale(2.2 * CM, 9 * CM, 0.6 * CM);
      g.translate(0, 8 * CM, 0);
      g.rotateZ(tilt);
      g.rotateY(a);
      c.place(g, u, 18, ct + 12, 'leaf');
    }
  }
  const bowl = take(30);
  if (bowl) {
    at(bowl);
    const u = bowl.a + 15;
    const g = new THREE.SphereGeometry(13 * CM, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2.4);
    g.scale(1, 0.55, 1);
    c.place(g, u, 26, ct + 7, 'ceramic');
    for (const [du, dd2, k] of [[-4, -2, 'fruitA'], [3, 1, 'fruitB'], [0, 4, 'fruitA'], [5, -4, 'fruitB']] as [number, number, MatKey][]) {
      c.place(new THREE.SphereGeometry(3.6 * CM, 14, 10), u + du, 26 + dd2, ct + 5.2, k);
    }
  }
  const bottles = take(16);
  if (bottles) {
    at(bottles);
    c.place(new THREE.CylinderGeometry(3.2 * CM, 3.2 * CM, 18 * CM, 18), bottles.a + 5, 10, ct + 9, 'ceramic');
    c.place(new THREE.CylinderGeometry(2.6 * CM, 2.6 * CM, 13 * CM, 18), bottles.a + 12, 12, ct + 6.5, 'bottle');
  }
}

type Rect = { u0: number; u1: number; h0: number; h1: number };

/** a rectangle minus a set of holes, as a few rectangles (rows cut around each hole) */
function cutRects(rects: Rect[], holes: Rect[]): Rect[] {
  let out = rects;
  for (const h of holes) {
    out = out.flatMap((r) => {
      if (h.u1 <= r.u0 || h.u0 >= r.u1 || h.h1 <= r.h0 || h.h0 >= r.h1) return [r];
      const parts: Rect[] = [];
      if (h.h0 > r.h0) parts.push({ ...r, h1: h.h0 });
      if (h.h1 < r.h1) parts.push({ ...r, h0: h.h1 });
      const m0 = Math.max(r.h0, h.h0), m1 = Math.min(r.h1, h.h1);
      if (h.u0 > r.u0) parts.push({ u0: r.u0, u1: h.u0, h0: m0, h1: m1 });
      if (h.u1 < r.u1) parts.push({ u0: h.u1, u1: r.u1, h0: m0, h1: m1 });
      return parts.filter((x) => x.u1 - x.u0 > 0.3 && x.h1 - x.h0 > 0.3);
    });
  }
  return out;
}

function buildSplash(c: Ctx, wl: WallLayout) {
  if (wl.island) return;
  const d = c.d, L = wl.wall.length;
  const ranges: { u0: number; u1: number }[] = [];
  const rects: Rect[] = [];
  for (const seg of wl.counter) {
    let u0 = Math.max(seg.u0, -END_PANEL), u1 = Math.min(seg.u1, L + END_PANEL);
    if (wl.startCorner && u0 <= d.baseDepth + 2 + 0.01) u0 = 1.2;
    if (wl.endCorner && u1 >= L - 0.01) u1 = L;
    ranges.push({ u0, u1 });
    rects.push({ u0, u1, h0: d.counterTop, h1: d.upperBottom });
  }
  for (const pu of wl.upper.units) {
    if (pu.h0 <= d.upperBottom + 0.5) continue;
    for (const r of ranges) {
      const a = Math.max(r.u0, pu.u0), b = Math.min(r.u1, pu.u1);
      if (b - a > 0.5) rects.push({ u0: a, u1: b, h0: d.upperBottom, h1: pu.h0 });
    }
  }
  // the backsplash goes around windows and doors (with a small margin for the frame)
  const holes = wl.wall.openings.map((o) => ({ u0: o.offset - 1, u1: o.offset + o.width + 1, h0: o.kind === 'door' ? 0 : o.sill - 3, h1: o.sill + o.height + 1 }));
  for (const r of cutRects(rects, holes)) c.box(r.u0, r.u1, 0, 1.2, r.h0, r.h1, 'splash');
}

function buildCorners(c: Ctx, wl: WallLayout, upperTone: string | null) {
  const baseTint = c.tint;
  const d = c.d, L = wl.wall.length;
  const top = d.counterTop - d.counterThick;
  const z0 = d.plinth + 0.35, z1 = top - 0.35;
  const bd = d.baseDepth, ud = d.upperDepth;
  // corner pieces only where there are cabinets to meet
  
  if (wl.endCorner) {
    if (wl.cornerBase.end) {
      c.box(L - bd, L, 0, bd - FT, d.plinth, top, 'carcass');
      c.box(wl.base.end, L, 0, bd - 5, 0, d.plinth, 'plinth');
      c.front(wl.base.end - G, L - bd + G, z0, z1, bd);
    }
    c.tint = upperTone;
    if (wl.cornerUpper.end) {
      c.box(L - ud, L, 0, ud - FT, d.upperBottom, d.upperTop, 'carcass');
      c.front(wl.upper.end - G, L - ud + G, d.upperBottom, d.upperTop, ud);
    }
    c.tint = baseTint;
  }
  if (wl.startCorner) {
    if (wl.cornerBase.start) {
      c.box(bd - 5, wl.base.start, 0, bd - 5, 0, d.plinth, 'plinth');
      c.front(bd - G, wl.base.start + G, z0, z1, bd);
    }
    c.tint = upperTone;
    if (!wl.island && wl.cornerUpper.start) c.front(ud - G, wl.upper.start + G, d.upperBottom, d.upperTop, ud);
    c.tint = baseTint;
  }
}

/** lamps hanging over each island; returns the bulb positions for the lights */
function pendantLamps(c: Ctx, layout: Layout, p: Project): THREE.Vector3[] {
  const style = p.finish.light.pendants;
  const out: THREE.Vector3[] = [];
  if (style === 'none') return out;
  const ceil = p.room.ceiling;
  for (const wl of layout.walls) {
    if (!wl.island) continue;
    const d = wallDims(p, wl.id);
    const low = d.counterTop + 75; // bottom of the shades
    c.setFrame(wl.frame);
    const L = wl.wall.length;
    const dd = d.baseDepth / 2 - islandCfg(p, wl.id).overhang / 2;
    const place = (g: THREE.BufferGeometry, u: number, h: number, k: MatKey) => {
      g.rotateY(c.rot);
      const at = c.w(u, dd, h);
      g.translate(at.x, at.y, at.z);
      c.push(k, g);
    };
    if (style === 'linear') {
      const len = Math.max(60, L * 0.6);
      const g = new THREE.BoxGeometry(len * CM, 0.05, 0.09);
      place(g, L / 2, low + 2.5, 'shade');
      const strip = new THREE.BoxGeometry((len - 4) * CM, 0.006, 0.05);
      place(strip, L / 2, low - 0.4, 'bulb');
      for (const u of [L / 2 - len / 2 + 10, L / 2 + len / 2 - 10]) c.cyl([u, dd, low + 5], [u, dd, ceil], 0.15, 'iron', 4);
      for (const k of [-0.3, 0, 0.3]) out.push(c.w(L / 2 + len * k, dd, low - 3));
      continue;
    }
    const n = L >= 200 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const u = (L * (i + 0.5)) / n;
      if (style === 'globe') {
        place(new THREE.SphereGeometry(0.13, 24, 16), u, low + 13, 'bulb');
        c.cyl([u, dd, low + 26], [u, dd, ceil], 0.15, 'iron', 4);
      } else if (style === 'dome') {
        const g = new THREE.SphereGeometry(0.2, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2);
        place(g, u, low, 'shade');
        place(new THREE.SphereGeometry(0.045, 16, 10), u, low + 4, 'bulb');
        c.cyl([u, dd, low + 20], [u, dd, ceil], 0.15, 'iron', 4);
      } else {
        const g = new THREE.CylinderGeometry(0.04, 0.15, 0.24, 28, 1, true);
        place(g, u, low + 12, 'shade');
        place(new THREE.SphereGeometry(0.04, 16, 10), u, low + 4, 'bulb');
        c.cyl([u, dd, low + 24], [u, dd, ceil], 0.15, 'iron', 4);
      }
      out.push(c.w(u, dd, low - 2));
    }
  }
  return out.slice(0, PENDANT_POOL);
}

export function buildKitchen(p: Project): BuildResult {
  const layout = computeLayout(p);
  const c = new Ctx(p.dims, p.finish.handle);
  const picks: PickInfo[] = [];
  const leds: LedRun[] = [];
  const labels: BuildResult['labels'] = [];
  const dimPts: THREE.Vector3[] = [];
  const wallViews: BuildResult['wallViews'] = [];

  for (const wl of layout.walls) {
    // every wall and island has its own counter height and depth
    const d = wallDims(p, wl.id);
    c.d = d;
    const top = d.counterTop - d.counterThick;
    c.setFrame(wl.frame);
    c.wallKey = wl.id;
    const L = wl.wall.length;
    const sinks: { a: number; b: number }[] = [];
    const f = p.finish;
    const baseTone = wl.island ? f.islandFront : null;
    const upperTone = f.upperFront;
    const unitStyle = (cab: { color?: string; handle?: HandleStyle; handleColor?: string } | null, tone: string | null) => {
      c.tint = cab?.color ?? tone;
      c.handle = cab?.handle ?? f.handle;
      c.handleTint = cab?.handleColor ?? null;
    };
    // everything on a wall (the wall, its cabinets, counter, backsplash) is one group: when the camera
    // stands behind that wall, all of it steps aside, so the opposite wall is never hidden
    if (!wl.island) {
      c.wallId = wl.id;
      buildWall(c, wl, p.room.ceiling);
    }

    for (const pu of wl.base.units) {
      unitStyle(pu.cab, baseTone);
      baseUnit(c, pu, wl, sinks);
      const h1 = pu.def.tall ? pu.h1 : d.counterTop;
      picks.push({ wall: wl.id, row: 'base', id: pu.cab.id, center: c.w((pu.u0 + pu.u1) / 2, d.baseDepth / 2 + 0.5, h1 / 2), size: new THREE.Vector3((pu.u1 - pu.u0) * CM, h1 * CM, (d.baseDepth + 1) * CM), rotY: c.rot });
    }
    unitStyle(null, baseTone);
    for (const fl of wl.base.fillers) {
      c.box(fl.u0, fl.u1, 0, d.baseDepth - FT, d.plinth, top, 'carcass');
      c.box(fl.u0, fl.u1, 0, d.baseDepth - 5, 0, d.plinth, 'plinth');
      c.front(fl.u0 - G, fl.u1 + G, d.plinth + 0.35, top - 0.35, d.baseDepth);
    }
    for (const e of wl.endPanels) c.box(e.u0, e.u1, wl.island ? -FT : 0, d.baseDepth, 0, top, 'front');
    for (const pu of wl.upper.units) {
      unitStyle(pu.cab, upperTone);
      upperUnit(c, pu, leds);
      if (!pu.def.empty) picks.push({ wall: wl.id, row: 'upper', id: pu.cab.id, center: c.w((pu.u0 + pu.u1) / 2, d.upperDepth / 2 + 0.5, (pu.h0 + pu.h1) / 2), size: new THREE.Vector3((pu.u1 - pu.u0) * CM, (pu.h1 - pu.h0) * CM, (d.upperDepth + 1) * CM), rotY: c.rot });
    }
    unitStyle(null, upperTone);
    for (const fl of wl.upper.fillers) {
      c.box(fl.u0, fl.u1, 0, d.upperDepth - FT, d.upperBottom, d.upperTop, 'carcass');
      c.front(fl.u0 - G, fl.u1 + G, d.upperBottom, d.upperTop, d.upperDepth);
    }
    unitStyle(null, baseTone);
    for (const o of wl.island ? [] : wl.wall.openings) {
      const top = o.kind === 'door' ? Math.min(p.room.ceiling - 2, o.height) : o.sill + o.height;
      picks.push({ wall: wl.id, row: 'base', id: o.id, opening: true, center: c.w(o.offset + o.width / 2, -4, (o.sill + top) / 2), size: new THREE.Vector3(o.width * CM, (top - o.sill) * CM, 0.12), rotY: c.rot });
    }
    buildCorners(c, wl, upperTone);
    buildCounter(c, wl, sinks, islandCfg(p, wl.id));
    unitStyle(null, null);
    buildSplash(c, wl);
    stools(c, wl, islandCfg(p, wl.id));
    if (wl.island) {
      // the island's top: tapping it opens the island's own editor
      const ic = islandCfg(p, wl.id);
      picks.push({ wall: wl.id, row: 'base', id: 'island:' + wl.id, island: true,
        center: c.w(L / 2, (d.baseDepth - ic.overhang) / 2, d.counterTop - d.counterThick / 2),
        size: new THREE.Vector3((L + 2 * ic.extend + 2) * CM, (d.counterThick + 1.5) * CM, (d.baseDepth + ic.overhang + 2) * CM), rotY: c.rot });
    }

    // dimension line along the top of the wall (or the back of the island)
    const dh = wl.island ? d.counterTop + 6 : Math.min(p.room.ceiling - 8, d.upperTop + 14);
    const dd = wl.island ? -islandCfg(p, wl.id).overhang - 4 : 4;
    const a = c.w(0, dd, dh), b = c.w(L, dd, dh);
    const tick = new THREE.Vector3(0, 0.05, 0);
    dimPts.push(a, b, a.clone().add(tick), a.clone().sub(tick), b.clone().add(tick), b.clone().sub(tick));
    labels.push({ pos: a.clone().lerp(b, 0.5), text: `${WALL_NAMES[wl.id]} · ${Math.round(L * 10) / 10} ס״מ` });
    const n = new THREE.Vector3(wl.frame.nx, 0, wl.frame.ny);
    wallViews.push({ id: wl.id, center: c.w(L / 2, 0, 0), normal: n, length: L * CM, island: wl.island });
    c.wallId = null;
  }

  c.d = p.dims;
  const d = p.dims;
  // one LED light per wall, spanning all its strips (fixed light count, see LED_POOL)
  const merged: LedRun[] = [];
  for (const wl of layout.walls) {
    const runs = leds.filter((l) => l.wall === wl.id);
    if (!runs.length) continue;
    c.setFrame(wl.frame);
    const u0 = Math.min(...runs.map((r) => r.u0!)), u1 = Math.max(...runs.map((r) => r.u1!));
    const h = runs.reduce((s2, r) => s2 + r.h!, 0) / runs.length;
    merged.push({ center: c.w((u0 + u1) / 2, d.upperDepth - 5, h), length: (u1 - u0) * CM, rotY: c.rot, wall: wl.id });
  }
  leds.length = 0;
  leds.push(...merged.slice(0, LED_POOL));

  if (p.finish.props) decor(c, layout, p);
  const pendants = pendantLamps(c, layout, p);

  // floor, ceiling and downlights
  const bb = layout.bounds;
  const margin = 300;
  const fx0 = bb.minX - margin, fx1 = bb.maxX + margin, fy0 = bb.minY - 20, fy1 = bb.maxY + margin;
  {
    const sx = (fx1 - fx0) * CM, sz = (fy1 - fy0) * CM;
    const g = new THREE.PlaneGeometry(sx, sz);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sz);
    g.rotateX(-Math.PI / 2);
    g.translate(((fx0 + fx1) / 2) * CM, 0, ((fy0 + fy1) / 2) * CM);
    c.push('floor', g);
  }
  const walls = layout.walls.filter((w) => !w.island);
  const cx0 = bb.minX - 12, cx1 = bb.maxX + 12, cy0 = bb.minY - 12;
  const cy1 = Math.max(bb.maxY, (p.room.shape === 'parallel' ? p.room.galley : 0) + 10, 300);
  {
    const g = new THREE.PlaneGeometry((cx1 - cx0) * CM, (cy1 - cy0) * CM);
    g.rotateX(Math.PI / 2);
    g.translate(((cx0 + cx1) / 2) * CM, p.room.ceiling * CM, ((cy0 + cy1) / 2) * CM);
    c.push('ceiling', g);
  }
  const downlights: THREE.Vector3[] = [];
  for (const wl of layout.walls) {
    c.setFrame(wl.frame);
    const L = wl.wall.length;
    const wd = wallDims(p, wl.id);
    const dd = wl.island ? wd.baseDepth / 2 - islandCfg(p, wl.id).overhang / 2 : wd.baseDepth + 30;
    const n = Math.max(1, Math.round((L - 60) / 120));
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? L / 2 : 50 + ((L - 100) * i) / (n - 1);
      const pos = c.w(u, dd, p.room.ceiling - 0.3);
      if (downlights.some((q) => q.distanceTo(pos) < 0.7)) continue;
      downlights.push(pos);
    }
  }
  downlights.splice(SPOT_POOL);
  for (const pos of downlights) {
    const g = new THREE.CircleGeometry(0.045, 24);
    g.rotateX(Math.PI / 2);
    g.translate(pos.x, pos.y, pos.z);
    c.push('downlight', g);
  }
  const merge = (b: Map<MatKey, THREE.BufferGeometry[]>) => {
    const out = new Map<MatKey, THREE.BufferGeometry>();
    for (const [k, list] of b) {
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (merged) {
        merged.computeBoundingSphere();
        out.set(k, merged);
      }
    }
    return out;
  };
  const geos = merge(c.buckets);
  const wallGeos = walls.map((wl) => ({
    id: wl.id,
    geos: merge(c.wallBuckets.get(wl.id) ?? new Map()),
    point: new THREE.Vector3(wl.frame.sx * CM, 0, wl.frame.sy * CM),
    normal: new THREE.Vector3(wl.frame.nx, 0, wl.frame.ny),
  }));
  const bounds = new THREE.Box3(new THREE.Vector3(bb.minX * CM, 0, bb.minY * CM), new THREE.Vector3(bb.maxX * CM, p.room.ceiling * CM, bb.maxY * CM));
  const focus = new THREE.Box3();
  for (const wl of layout.walls) {
    const L = wl.wall.length;
    const bdw = wallDims(p, wl.id).baseDepth;
    for (const [u, dd] of [[0, 0], [L, 0], [0, bdw], [L, bdw]]) {
      const [x, y] = framePoint(wl.frame, u, dd);
      focus.expandByPoint(new THREE.Vector3(x * CM, 0, y * CM));
    }
  }
  focus.max.y = d.upperTop * CM;
  return {
    focus,
    geos, wallGeos, picks, leds, downlights, pendants, labels,
    dimLines: new THREE.BufferGeometry().setFromPoints(dimPts),
    bounds, layout, wallViews,
  };
}

export const SHADOW_CASTERS: MatKey[] = ['doorLeaf', 'frameWhite', 'frameWood', 'front', 'carcass', 'counter', 'steel', 'fridge', 'handle', 'shelf', 'blackGlass', 'plinth', 'iron', 'steelDark', 'stoolSeat', 'board', 'ceramic', 'leaf', 'sinkBlack', 'sinkWhite', 'tapBlack', 'tapGold'];
