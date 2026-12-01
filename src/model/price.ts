/** A rough price for the kitchen, from an editable price list (₪). */
import { wallDims, type Layout } from './layout';
import type { CabType, Project } from './types';

export interface PriceList {
  /** cabinets, per running metre */
  base: number;
  upper: number;
  tall: number;
  /** countertop per running metre */
  counter: number;
  /** backsplash per square metre */
  splash: number;
  /** each handle */
  handle: number;
  /** sink with tap */
  sink: number;
  /** appliances (optional) */
  appliances: boolean;
  hob: number;
  oven: number;
  dishwasher: number;
  hood: number;
  /** delivery and installation */
  install: number;
}

export const DEFAULT_PRICES: PriceList = {
  base: 2800, upper: 2000, tall: 4500, counter: 1500, splash: 350, handle: 45, sink: 1200,
  appliances: false, hob: 2200, oven: 2800, dishwasher: 2600, hood: 1500, install: 2500,
};

export const PRICE_FIELDS: { k: Exclude<keyof PriceList, 'appliances'>; label: string; unit: string; app?: boolean }[] = [
  { k: 'base', label: 'ארונות תחתונים', unit: 'למטר' },
  { k: 'upper', label: 'ארונות עליונים', unit: 'למטר' },
  { k: 'tall', label: 'ארונות גבוהים', unit: 'למטר' },
  { k: 'counter', label: 'משטח עבודה', unit: 'למטר' },
  { k: 'splash', label: 'חיפוי קיר', unit: 'למ״ר' },
  { k: 'handle', label: 'ידית', unit: 'ליחידה' },
  { k: 'sink', label: 'כיור וברז', unit: 'ליחידה' },
  { k: 'install', label: 'הובלה והתקנה', unit: 'סה״כ' },
  { k: 'hob', label: 'כיריים', unit: 'ליחידה', app: true },
  { k: 'oven', label: 'תנור', unit: 'ליחידה', app: true },
  { k: 'dishwasher', label: 'מדיח', unit: 'ליחידה', app: true },
  { k: 'hood', label: 'קולט אדים', unit: 'ליחידה', app: true },
];

/** handles per cabinet type */
const FRONTS: Partial<Record<CabType, number>> = {
  doors2: 2, door1: 1, drawers2: 2, drawers3: 3, drawers4: 4, sink: 2, gas_drawers: 2, gas_doors: 2, gas_oven: 1,
  dishwasher: 1, corner: 1, oven_col: 2, pantry: 2, fridge: 2,
  up_doors2: 2, up_door1: 1, up_lift: 1, up_glass: 2, up_short_open: 1, up_short_hood: 1,
};

export interface PriceLine { label: string; detail: string; sum: number }

export function estimate(p: Project, layout: Layout, list: PriceList): { lines: PriceLine[]; total: number } {
  let base = 0, upper = 0, tall = 0, counter = 0, splash = 0, handles = 0, sinks = 0, hobs = 0, ovens = 0, dish = 0, hoods = 0;
  for (const w of layout.walls) {
    for (const u of w.base.units) {
      const def = u.def;
      if (def.tall) tall += u.cab.w; else base += u.cab.w;
      const handle = u.cab.handle ?? p.finish.handle;
      if (handle !== 'none') handles += FRONTS[def.id] ?? 0;
      if (def.sink) sinks++;
      if (def.hob) hobs++;
      if (def.id === 'gas_oven' || def.id === 'oven_col') ovens++;
      if (def.id === 'dishwasher') dish++;
    }
    for (const u of w.upper.units) {
      if (u.def.empty) continue;
      upper += u.cab.w;
      const handle = u.cab.handle ?? p.finish.handle;
      if (handle !== 'none') handles += FRONTS[u.def.id] ?? 0;
      if (u.def.id === 'up_short_hood') hoods++;
    }
    const len = w.counter.reduce((s, c) => s + (c.u1 - c.u0), 0);
    counter += len;
    if (!w.island && p.finish.splash !== 'paint') { const wd = wallDims(p, w.id); splash += (len / 100) * ((wd.upperBottom - wd.counterTop) / 100); }
  }
  const m = (cm: number) => cm / 100;
  const fmtM = (cm: number) => `${(cm / 100).toLocaleString('he-IL', { maximumFractionDigits: 2 })} מטר`;
  const lines: PriceLine[] = [];
  const add = (label: string, detail: string, sum: number) => { if (sum > 0) lines.push({ label, detail, sum: Math.round(sum) }); };
  add('ארונות תחתונים', fmtM(base), m(base) * list.base);
  add('ארונות עליונים', fmtM(upper), m(upper) * list.upper);
  add('ארונות גבוהים', fmtM(tall), m(tall) * list.tall);
  add('משטח עבודה', fmtM(counter), m(counter) * list.counter);
  add('חיפוי קיר', `${splash.toLocaleString('he-IL', { maximumFractionDigits: 1 })} מ״ר`, splash * list.splash);
  add('ידיות', `${handles} יחידות`, handles * list.handle);
  add('כיור וברז', `${sinks} יחידות`, sinks * list.sink);
  if (list.appliances) {
    add('כיריים', `${hobs}`, hobs * list.hob);
    add('תנור', `${ovens}`, ovens * list.oven);
    add('מדיח', `${dish}`, dish * list.dishwasher);
    add('קולט אדים', `${hoods}`, hoods * list.hood);
  }
  if (base + upper + tall > 0) add('הובלה והתקנה', '', list.install);
  return { lines, total: lines.reduce((s, l) => s + l.sum, 0) };
}

export const shekel = (n: number) => '₪' + Math.round(n).toLocaleString('he-IL');

export function normalizePrices(v: unknown): PriceList {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const out = { ...DEFAULT_PRICES };
  for (const f of PRICE_FIELDS) { const n = Number(o[f.k]); if (Number.isFinite(n) && n >= 0) out[f.k] = Math.min(n, 1e6); }
  out.appliances = o.appliances === true;
  return out;
}
