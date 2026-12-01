import { stoneCanvas } from '../lib/stone';
import { makeSurface } from './surfaces';
import * as THREE from 'three';
import type { Finish, PhotoTexture, TextureSlot } from '../model/types';

/** colour of the light: warm 2700K, neutral 4000K, cool 6000K */
export const LIGHT_COLOR = { warm: '#ffc98f', neutral: '#ffe6c7', cool: '#e6eeff' } as const;

export type BaseKey =
  | 'front' | 'carcass' | 'plinth' | 'counter' | 'splash' | 'floor' | 'wall' | 'ceiling' | 'skirting'
  | 'handle' | 'steel' | 'steelDark' | 'blackGlass' | 'iron' | 'filter' | 'panel' | 'led' | 'downlight'
  | 'glass' | 'windowGlass' | 'frame' | 'shelf' | 'sill' | 'fridge'
  | 'frameWhite' | 'frameWood' | 'doorLeaf'
  | 'sinkBlack' | 'sinkWhite' | 'tapBlack' | 'tapGold' | 'ring'
  | 'stoolSeat' | 'board' | 'ceramic' | 'leaf' | 'fruitA' | 'fruitB' | 'bottle'
  | 'shade' | 'bulb';
/** base materials, or a per-cabinet colour variant like `front#A1B2C3` */
export type MatKey = BaseKey | `${'front' | 'carcass' | 'shelf' | 'handle' | 'stoolSeat'}#${string}`;

const BASE = import.meta.env.BASE_URL;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function canvasTex(c: HTMLCanvasElement, metersPerRepeat: number) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / metersPerRepeat, 1 / metersPerRepeat);
  t.anisotropy = 8;
  return t;
}

/** Planks with long grain lines. */
function woodTexture(light: string, dark: string, planks = 6, seed = 7) {
  const [c, g] = canvas(1024, 1024);
  const r = rng(seed);
  const ph = 1024 / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * ph;
    g.fillStyle = light;
    g.globalAlpha = 1;
    g.fillRect(0, y, 1024, ph);
    g.globalAlpha = 0.18 + r() * 0.15;
    g.fillStyle = dark;
    g.fillRect(0, y, 1024, ph);
    for (let k = 0; k < 40; k++) {
      g.globalAlpha = 0.05 + r() * 0.12;
      g.strokeStyle = dark;
      g.lineWidth = 0.6 + r() * 2.2;
      g.beginPath();
      const yy = y + r() * ph;
      g.moveTo(0, yy);
      for (let x = 0; x <= 1024; x += 64) g.lineTo(x, yy + Math.sin(x / (90 + r() * 80) + k) * (2 + r() * 5));
      g.stroke();
    }
    g.globalAlpha = 0.45;
    g.fillStyle = dark;
    g.fillRect(0, y, 1024, 1.5);
    // butt joints
    const off = r() * 1024;
    g.fillRect(off, y, 1.5, ph);
  }
  g.globalAlpha = 1;
  return c;
}

function concreteTexture() {
  const [c, g] = canvas(512, 512);
  const r = rng(3);
  g.fillStyle = '#a9a7a2';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    g.globalAlpha = 0.03 + r() * 0.06;
    g.fillStyle = r() > 0.5 ? '#8d8b86' : '#c4c2bc';
    const s = 4 + r() * 60;
    g.beginPath();
    g.arc(r() * 512, r() * 512, s, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  return c;
}

function tileTexture(kind: 'subway' | 'zellige' | 'square' | 'sand') {
  const [c, g] = canvas(1024, 1024);
  const r = rng(kind === 'subway' ? 11 : kind === 'square' ? 17 : 5);
  const grout = kind === 'subway' || kind === 'square' ? '#d8d6d1' : kind === 'sand' ? '#cfc6b8' : '#e6e2d6';
  g.fillStyle = grout;
  g.fillRect(0, 0, 1024, 1024);
  // 1024 px = 60 cm (subway 7.5×15), 40 cm (zellige 10×10)
  const tw = kind === 'subway' ? 256 : 256, th = kind === 'subway' ? 128 : 256;
  const gap = 5;
  for (let row = 0; row < 1024 / th; row++) {
    const off = kind === 'subway' && row % 2 ? tw / 2 : 0;
    for (let col = -1; col < 1024 / tw + 1; col++) {
      const x = col * tw + off, y = row * th;
      if (kind === 'subway' || kind === 'square') {
        const v = 244 - r() * 6;
        g.fillStyle = `rgb(${v},${v},${v - 2})`;
      } else if (kind === 'sand') {
        const l = 80 + r() * 5;
        g.fillStyle = `hsl(${34 + r() * 6}, ${18 + r() * 8}%, ${l}%)`;
      } else {
        const l = 38 + r() * 14;
        g.fillStyle = `hsl(${150 + r() * 14}, ${22 + r() * 12}%, ${l}%)`;
      }
      g.fillRect(x + gap / 2, y + gap / 2, tw - gap, th - gap);
      // glaze highlights
      const grd = g.createLinearGradient(x, y, x + tw, y + th);
      grd.addColorStop(0, 'rgba(255,255,255,0.14)');
      grd.addColorStop(0.5, 'rgba(255,255,255,0)');
      grd.addColorStop(1, 'rgba(0,0,0,0.08)');
      g.fillStyle = grd;
      g.fillRect(x + gap / 2, y + gap / 2, tw - gap, th - gap);
    }
  }
  // metres covered by the 1024px canvas: subway 7.5×15, zellige/square 10×10, sand 20×20 (4 tiles per side)
  return [c, kind === 'subway' ? 0.6 : kind === 'sand' ? 0.8 : 0.4] as const;
}

/** Turns the white quartz image into a black stone with light veins. */
function invertedStone(img: HTMLImageElement) {
  const [c, g] = canvas(img.width, img.height);
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'difference';
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = '#5a5a5c';
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

export class Materials {
  m: Record<BaseKey, THREE.MeshStandardMaterial>;
  /** per-cabinet colour variants, created on demand */
  private variants = new Map<string, THREE.MeshStandardMaterial>();
  private tex: Record<string, THREE.Texture> = {};
  private photoSrc: Partial<Record<TextureSlot, string>> = {};
  private quartzImg: HTMLImageElement | null = null;
  private onChange: () => void;
  private finish: Finish | null = null;

  constructor(onChange: () => void = () => {}) {
    this.onChange = onChange;
    const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);
    const phys = (p: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(p);
    this.m = {
      front: phys({ color: '#58626A', roughness: 0.48 }),
      carcass: std({ color: '#58626A', roughness: 0.55 }),
      plinth: std({ color: '#3a4046', roughness: 0.6 }),
      counter: phys({ color: '#ffffff', roughness: 0.16, clearcoat: 0.4, clearcoatRoughness: 0.1 }),
      splash: phys({ color: '#ffffff', roughness: 0.18, clearcoat: 0.3, clearcoatRoughness: 0.12 }),
      floor: std({ color: '#ffffff', roughness: 0.38 }),
      wall: std({ color: '#ECE9E4', roughness: 0.92 }),
      ceiling: std({ color: '#f4f3f1', roughness: 0.95, emissive: '#f4f3f1', emissiveIntensity: 0.55 }),
      skirting: std({ color: '#F0EFEC', roughness: 0.5 }),
      handle: std({ color: '#C9CACC', roughness: 0.25, metalness: 1, envMapIntensity: 1.4 }),
      steel: std({ color: '#BDBEC0', roughness: 0.3, metalness: 1, envMapIntensity: 1.4 }),
      steelDark: std({ color: '#55585B', roughness: 0.45, metalness: 1 }),
      blackGlass: phys({ color: '#050506', roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03 }),
      iron: std({ color: '#1a1a1a', roughness: 0.55, metalness: 0.4 }),
      filter: std({ color: '#2A2B2D', roughness: 0.5, metalness: 0.6 }),
      panel: std({ color: '#2B2C2E', roughness: 0.3, metalness: 0.3 }),
      led: std({ color: '#ffd9a8', emissive: '#ffc98f', emissiveIntensity: 2.2 }),
      downlight: std({ color: '#ffffff', emissive: '#fff1de', emissiveIntensity: 1.6 }),
      shade: std({ color: '#1d1d1f', roughness: 0.45, metalness: 0.2, side: THREE.DoubleSide }),
      bulb: std({ color: '#fff4e2', emissive: '#ffd9a8', emissiveIntensity: 1.2 }),
      glass: phys({ color: '#dfe8e8', roughness: 0.04, transmission: 0.92, thickness: 0.004, ior: 1.5, transparent: true, opacity: 0.32, metalness: 0 }),
      windowGlass: phys({ color: '#cfe3ef', roughness: 0.02, transmission: 0.95, thickness: 0.006, ior: 1.5, transparent: true, opacity: 0.22 }),
      frame: std({ color: '#3C3E41', roughness: 0.4, metalness: 0.5 }),
      shelf: std({ color: '#58626A', roughness: 0.55 }),
      sill: std({ color: '#f2f1ee', roughness: 0.3 }),
      fridge: std({ color: '#c8c9cb', roughness: 0.32, metalness: 0.9, envMapIntensity: 1.2 }),
      frameWhite: std({ color: '#f2f1ee', roughness: 0.4 }),
      frameWood: std({ color: '#ffffff', roughness: 0.6 }),
      doorLeaf: std({ color: '#efede8', roughness: 0.5 }),
      sinkBlack: std({ color: '#1c1c1d', roughness: 0.6, metalness: 0 }),
      sinkWhite: std({ color: '#efeeea', roughness: 0.45, metalness: 0 }),
      tapBlack: std({ color: '#1a1a1b', roughness: 0.45, metalness: 0.4 }),
      tapGold: std({ color: '#c9a466', roughness: 0.28, metalness: 1, envMapIntensity: 1.3 }),
      ring: std({ color: '#6a6c70', roughness: 0.4 }),
      stoolSeat: std({ color: '#a87a4f', roughness: 0.55 }),
      board: std({ color: '#b9895a', roughness: 0.6 }),
      ceramic: std({ color: '#f3f1ec', roughness: 0.35 }),
      leaf: std({ color: '#4f7a3f', roughness: 0.6, side: THREE.DoubleSide }),
      fruitA: std({ color: '#e8a33a', roughness: 0.5 }),
      fruitB: std({ color: '#8db04a', roughness: 0.5 }),
      bottle: phys({ color: '#8fa598', roughness: 0.1, transmission: 0.6, thickness: 0.01, transparent: true, opacity: 0.75 }),
    };
    this.m.glass.depthWrite = false;
    this.m.windowGlass.depthWrite = false;
    this.m.ceiling.side = THREE.FrontSide;
    // the ceiling glows a little in the live view only; the path tracer lights it for real
    this.m.ceiling.userData.rasterGlow = true;
    this.loadImages();
  }

  private loadImages() {
    if (typeof document === 'undefined') return;
    const loader = new THREE.TextureLoader();
    const prep = (t: THREE.Texture, meters: number) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(1 / meters, 1 / meters);
      t.anisotropy = 8;
      return t;
    };
    this.tex.quartz = prep(loader.load(BASE + 'textures/quartz.jpg', (t) => {
      this.quartzImg = t.image as HTMLImageElement;
      this.tex.black = canvasTex(invertedStone(this.quartzImg), 1.5);
      if (this.finish) this.apply(this.finish);
      this.onChange();
    }), 1.5);
    this.tex.marble = this.tex.quartz.clone();
    this.tex.marble.repeat.set(1 / 0.9, 1 / 0.9);
    this.tex.marble.rotation = Math.PI / 2;
    this.tex.tile = prep(loader.load(BASE + 'textures/floor.jpg', () => this.onChange()), 1.2);
    this.tex.wood = canvasTex(woodTexture('#b98a5a', '#5b3a1f', 4, 9), 1.6);
    this.tex.oak = canvasTex(woodTexture('#caa57a', '#6e4a2a', 6, 21), 1.4);
    this.tex.concrete = canvasTex(concreteTexture(), 1.5);
    const [sub, subM] = tileTexture('subway');
    this.tex.subway = canvasTex(sub, subM);
    const [zel, zelM] = tileTexture('zellige');
    this.tex.zellige = canvasTex(zel, zelM);
    this.m.frameWood.map = this.tex.oak;
    const [sq, sqM] = tileTexture('square');
    this.tex.square = canvasTex(sq, sqM);
    const [sa, saM] = tileTexture('sand');
    this.tex.sand = canvasTex(sa, saM);
  }

  /** material for a key, creating per-cabinet colour variants as needed */
  get(key: MatKey): THREE.MeshStandardMaterial {
    if (key in this.m) return this.m[key as BaseKey];
    let v = this.variants.get(key);
    if (!v) {
      const [base] = key.split('#') as [BaseKey];
      v = this.m[base].clone();
      this.variants.set(key, v);
      this.tintVariant(key, v);
    }
    return v;
  }

  private tintVariant(key: string, v: THREE.MeshStandardMaterial) {
    const [base, hex] = key.split('#');
    const src = this.m[base as BaseKey];
    // copy current finish (gloss etc.) from the base material, then recolour
    v.copy(src);
    const c = new THREE.Color('#' + hex);
    if (base === 'carcass') c.multiplyScalar(0.9);
    if (base === 'shelf') c.multiplyScalar(0.95);
    v.color.copy(c);
    if (base === 'handle') {
      const l = c.getHSL({ h: 0, s: 0, l: 0 }).l;
      v.metalness = l < 0.2 ? 0.3 : 1;
      v.roughness = l < 0.2 ? 0.55 : 0.28;
    }
    v.needsUpdate = true;
  }

  /** photos of real tiles / stone (data URLs) for the floor, backsplash or countertop */
  setPhotos(src: Partial<Record<TextureSlot, string>>) {
    for (const slot of ['floor', 'splash', 'counter'] as TextureSlot[]) {
      if (this.photoSrc[slot] === src[slot]) continue;
      this.photoSrc[slot] = src[slot];
      this.tex['photo_' + slot]?.dispose();
      delete this.tex['photo_' + slot];
      const url = src[slot];
      if (!url || typeof document === 'undefined') continue;
      const img = new Image();
      img.onload = () => {
        if (this.photoSrc[slot] !== url) return;
        this.tex['photo_' + slot] = this.photoTexture(img, slot);
        if (this.finish) this.apply(this.finish);
        this.onChange();
      };
      img.src = url;
    }
  }

  private photoTexture(img: HTMLImageElement, slot: TextureSlot) {
    const spec: PhotoTexture = this.finish?.photo[slot] ?? { w: 60, h: 60, grout: slot !== 'counter' };
    const max = 1024;
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const [c, g] = canvas(Math.max(8, Math.round(img.width * k)), Math.max(8, Math.round(img.height * k)));
    g.drawImage(img, 0, 0, c.width, c.height);
    if (spec.grout) {
      const gw = Math.max(2, Math.round(c.width * (0.3 / spec.w)));
      g.fillStyle = 'rgba(200,197,190,0.95)';
      g.fillRect(0, 0, c.width, gw);
      g.fillRect(0, 0, gw, c.height);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(100 / spec.w, 100 / spec.h);
    t.anisotropy = 8;
    t.userData.spec = `${spec.w}x${spec.h}${spec.grout}`;
    return t;
  }

  private photoMap(slot: TextureSlot) {
    const t = this.tex['photo_' + slot];
    if (!t || !this.finish) return t ?? null;
    const spec = this.finish.photo[slot];
    if (spec) t.repeat.set(100 / spec.w, 100 / spec.h);
    // grout is baked into the canvas: redraw when it changes
    if (spec && t.userData.spec !== `${spec.w}x${spec.h}${spec.grout}` && t.image) {
      const url = this.photoSrc[slot];
      if (url) { this.photoSrc[slot] = undefined; this.setPhotos({ ...this.photoSrc, [slot]: url }); }
    }
    return t;
  }

  /** Update shared materials in place; no geometry rebuild needed. */
  apply(f: Finish) {
    this.finish = f;
    const m = this.m;
    const front = new THREE.Color(f.front);
    m.front.color.copy(front);
    const fp = m.front as THREE.MeshPhysicalMaterial;
    fp.roughness = f.gloss ? 0.14 : 0.5;
    fp.clearcoat = f.gloss ? 0.9 : 0;
    fp.clearcoatRoughness = 0.06;
    fp.envMapIntensity = f.gloss ? 1.2 : 1;
    m.carcass.color.copy(front).multiplyScalar(0.9);
    m.shelf.color.copy(front).multiplyScalar(0.95);
    // plinth: a darker shade of the front, but never darker than charcoal
    const hsl = { h: 0, s: 0, l: 0 };
    front.getHSL(hsl);
    m.plinth.color.setHSL(hsl.h, hsl.s * 0.8, Math.max(0.12, hsl.l * 0.55));
    m.handle.color.set(f.handleColor);
    const hl = new THREE.Color(f.handleColor).getHSL({ h: 0, s: 0, l: 0 }).l;
    m.handle.metalness = hl < 0.2 ? 0.3 : 1;
    m.handle.roughness = hl < 0.2 ? 0.55 : 0.28;

    const counter = m.counter as THREE.MeshPhysicalMaterial;
    const setStone = (mat: THREE.MeshPhysicalMaterial, kind: Finish['counter']) => {
      if (kind === 'photo') {
        mat.map = this.photoMap('counter');
        mat.color.set('#ffffff');
        mat.roughness = 0.2;
        mat.clearcoat = 0.4;
        mat.needsUpdate = true;
        return;
      }
      if (kind === 'brand' && f.stone) {
        const st = f.stone;
        const key = 'stone:' + st.hex + st.vein + st.pattern;
        if (!this.tex[key]) this.tex[key] = canvasTex(stoneCanvas(st.hex, st.vein, st.pattern), st.pattern === 'wood' ? 1.6 : 1.5);
        mat.map = this.tex[key];
        mat.color.set('#ffffff');
        mat.roughness = st.pattern === 'wood' ? 0.55 : st.pattern === 'concrete' ? 0.6 : 0.15;
        mat.clearcoat = st.pattern === 'wood' || st.pattern === 'concrete' ? 0.1 : 0.45;
        mat.needsUpdate = true;
        return;
      }
      mat.map = kind === 'black' ? this.tex.black ?? null : kind === 'wood' ? this.tex.wood : kind === 'marble' ? this.tex.marble : this.tex.quartz;
      mat.color.set(kind === 'marble' ? '#f1ebe3' : kind === 'black' ? (this.tex.black ? '#ffffff' : '#1d1d1f') : '#ffffff');
      mat.roughness = kind === 'wood' ? 0.55 : kind === 'black' ? 0.2 : kind === 'marble' ? 0.1 : 0.16;
      mat.clearcoat = kind === 'wood' ? 0.1 : 0.4;
      mat.needsUpdate = true;
    };
    setStone(counter, f.counter);
    // the extra floors and backsplashes are drawn the first time they are chosen
    for (const k of [f.floor, f.splash]) {
      if (!this.tex[k]) { const made = makeSurface(k); if (made) this.tex[k] = canvasTex(made[0], made[1]); }
    }
    const splash = m.splash as THREE.MeshPhysicalMaterial;
    if (f.splash === 'counter') setStone(splash, f.counter);
    else if (f.splash === 'paint') { splash.map = null; splash.color.set(f.wallColor); splash.roughness = 0.9; splash.clearcoat = 0; splash.needsUpdate = true; }
    else if (f.splash === 'photo') { splash.map = this.photoMap('splash'); splash.color.set('#ffffff'); splash.roughness = 0.15; splash.clearcoat = 0.5; splash.needsUpdate = true; }
    else { splash.map = this.tex[f.splash]; splash.color.set('#ffffff'); splash.roughness = 0.12; splash.clearcoat = 0.6; splash.needsUpdate = true; }

    m.floor.map = f.floor === 'photo' ? this.photoMap('floor') : this.tex[f.floor] ?? null;
    m.floor.roughness = f.floor === 'oak' || f.floor === 'herring' || f.floor === 'walnut' ? 0.55 : f.floor === 'concrete' ? 0.7 : f.floor === 'photo' ? 0.35 : f.floor === 'terrazzo' || f.floor === 'checker' ? 0.28 : 0.38;
    m.floor.needsUpdate = true;
    m.wall.color.set(f.wallColor);
    // lighting
    const L = f.light;
    const warm = LIGHT_COLOR[L.temp];
    m.led.emissive.set(warm);
    m.led.color.set(L.led ? '#ffe9cf' : '#d8d8d8');
    this.ledOn = L.led;
    m.bulb.emissive.set(warm);
    m.downlight.emissive.set(warm);
    m.shade.color.set(L.pendantColor === 'white' ? '#efeeea' : L.pendantColor === 'brass' ? '#b8955a' : '#1d1d1f');
    m.shade.metalness = L.pendantColor === 'brass' ? 0.85 : 0.2;
    m.shade.roughness = L.pendantColor === 'brass' ? 0.3 : 0.45;
    this.setNight(this.night);
    for (const [k, v] of this.variants) this.tintVariant(k, v);
  }

  private night = false;
  private ledOn = true;
  setNight(night: boolean) {
    this.night = night;
    this.m.led.emissiveIntensity = this.ledOn ? (night ? 4 : 2.2) : 0;
    this.m.downlight.emissiveIntensity = night ? 6 : 1.6;
    this.m.bulb.emissiveIntensity = night ? 5 : 1.2;
  }

  dispose() {
    Object.values(this.m).forEach((x) => x.dispose());
    this.variants.forEach((x) => x.dispose());
    Object.values(this.tex).forEach((t) => t.dispose());
  }
}
