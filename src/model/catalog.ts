import type { CabType, Row } from './types';

export interface CabDef {
  id: CabType;
  name: string;
  /** short label used in drawings */
  short: string;
  row: Row;
  tall?: boolean;
  defW: number;
  minW: number;
  maxW: number;
  sink?: boolean;
  hob?: boolean;
  /** upper cabinets that are shorter (open space underneath) */
  shortUpper?: boolean;
  /** upper "no cabinet": takes space, draws nothing */
  empty?: boolean;
  /** has fronts with a handle */
  group: 'base' | 'tall' | 'upper';
}

const D: CabDef[] = [
  { id: 'doors2', name: '2 דלתות', short: '2 דלתות', row: 'base', group: 'base', defW: 60, minW: 30, maxW: 120 },
  { id: 'door1', name: 'דלת אחת', short: 'דלת', row: 'base', group: 'base', defW: 45, minW: 15, maxW: 60 },
  { id: 'drawers2', name: '2 מגירות', short: '2 מגירות', row: 'base', group: 'base', defW: 60, minW: 30, maxW: 120 },
  { id: 'drawers3', name: '3 מגירות', short: '3 מגירות', row: 'base', group: 'base', defW: 60, minW: 30, maxW: 120 },
  { id: 'drawers4', name: '4 מגירות', short: '4 מגירות', row: 'base', group: 'base', defW: 60, minW: 30, maxW: 120 },
  { id: 'sink', name: 'כיור', short: 'כיור', row: 'base', group: 'base', defW: 80, minW: 45, maxW: 120, sink: true },
  { id: 'gas_drawers', name: 'גז מעל מגירות', short: 'גז + מגירות', row: 'base', group: 'base', defW: 60, minW: 60, maxW: 120, hob: true },
  { id: 'gas_doors', name: 'גז מעל דלתות', short: 'גז + דלתות', row: 'base', group: 'base', defW: 60, minW: 60, maxW: 120, hob: true },
  { id: 'gas_oven', name: 'גז עם תנור מתחת', short: 'גז + תנור', row: 'base', group: 'base', defW: 60, minW: 60, maxW: 90, hob: true },
  { id: 'dishwasher', name: 'מדיח', short: 'מדיח', row: 'base', group: 'base', defW: 60, minW: 45, maxW: 60 },
  { id: 'corner', name: 'ארון פינה', short: 'פינה', row: 'base', group: 'base', defW: 90, minW: 60, maxW: 120 },
  { id: 'oven_col', name: 'עמוד תנור ומיקרו', short: 'תנור + מיקרו', row: 'base', group: 'tall', tall: true, defW: 60, minW: 60, maxW: 70 },
  { id: 'pantry', name: 'מזווה', short: 'מזווה', row: 'base', group: 'tall', tall: true, defW: 60, minW: 30, maxW: 120 },
  { id: 'fridge', name: 'מקום למקרר', short: 'מקרר', row: 'base', group: 'tall', tall: true, defW: 90, minW: 60, maxW: 120 },
  { id: 'up_doors2', name: '2 דלתות', short: '2 דלתות', row: 'upper', group: 'upper', defW: 80, minW: 30, maxW: 130 },
  { id: 'up_door1', name: 'דלת אחת', short: 'דלת', row: 'upper', group: 'upper', defW: 40, minW: 15, maxW: 60 },
  { id: 'up_lift', name: 'דלת הרמה', short: 'הרמה', row: 'upper', group: 'upper', defW: 80, minW: 40, maxW: 130 },
  { id: 'up_glass', name: 'דלת זכוכית', short: 'זכוכית', row: 'upper', group: 'upper', defW: 60, minW: 30, maxW: 120 },
  { id: 'up_shelves', name: 'מדפים פתוחים', short: 'מדפים', row: 'upper', group: 'upper', defW: 60, minW: 20, maxW: 150 },
  { id: 'up_short_open', name: 'ארון קטן, מתחתיו פתוח', short: 'קטן + פתוח', row: 'upper', group: 'upper', defW: 80, minW: 30, maxW: 150, shortUpper: true },
  { id: 'up_short_hood', name: 'ארון קטן עם קולט אדים', short: 'קולט', row: 'upper', group: 'upper', defW: 60, minW: 60, maxW: 120, shortUpper: true },
  { id: 'up_none', name: 'בלי ארון', short: 'ריק', row: 'upper', group: 'upper', defW: 60, minW: 10, maxW: 400, empty: true },
];

export const CATALOG: Record<CabType, CabDef> = Object.fromEntries(D.map((d) => [d.id, d])) as Record<CabType, CabDef>;
export const CAB_LIST = D;
export const BASE_TYPES = D.filter((d) => d.group === 'base');
export const TALL_TYPES = D.filter((d) => d.group === 'tall');
export const UPPER_TYPES = D.filter((d) => d.group === 'upper');

export const isCabType = (t: unknown): t is CabType => typeof t === 'string' && t in CATALOG;

export const WIDTH_MIN = 10;
export const WIDTH_MAX = 400;
