import { CATALOG } from './catalog';
import { SHAPE_NAMES } from './defaults';
import { computeLayout, fitText, fmt, wallDims, WALL_NAMES, type Layout, type WallLayout } from './layout';
import type { Finish, Project } from './types';

const COUNTER_NAMES = { quartz: 'קוורץ לבן עם עורקים', marble: 'שיש', black: 'שחור', wood: 'עץ', photo: 'מתמונה שלך', brand: 'מהקטלוג' } as const;
/** the countertop's name, with the catalog product when one was chosen */
export const counterName = (f: Finish) => (f.counter === 'brand' && f.stone ? f.stone.name : COUNTER_NAMES[f.counter]);
const SPLASH_NAMES = { counter: 'כמו המשטח', square: 'קרמיקה מרובעת לבנה', sand: 'קרמיקה מרובעת בז׳', subway: 'אריחי מטרו (שורות)', zellige: 'אריחי זליז׳', hex: 'משושים לבנים', herringw: 'אדרה לבנה (הרינגבון)', green: 'מטרו ירוק', terrazzoS: 'טרצו', marble: 'לוח שיש', paint: 'צבע קיר', photo: 'מתמונה שלך' } as const;
const FLOOR_NAMES = { tile: 'אריחי פורצלן בהירים', oak: 'פרקט אלון', herring: 'פרקט אדרה (הרינגבון)', walnut: 'פרקט אגוז כהה', greytile: 'פורצלן אפור גדול', terrazzo: 'טרצו', checker: 'שחמט שחור־לבן', concrete: 'בטון מוחלק', photo: 'מתמונה שלך' } as const;
const HANDLE_NAMES = { bar: 'ידית מוט', profile: 'ידית פרופיל', none: 'בלי ידיות (פתיחה בלחיצה)' } as const;
export { COUNTER_NAMES, SPLASH_NAMES, FLOOR_NAMES, HANDLE_NAMES };

function wallOrder(w: WallLayout): string {
  if (w.island) return 'משמאל לימין, כשעומדים מול חזיתות האי';
  if (w.startCorner && w.endCorner) return 'משמאל לימין, מפינה לפינה';
  if (w.endCorner) return 'משמאל לימין, מהקצה הפתוח עד הפינה';
  if (w.startCorner) return 'משמאל לימין, מהפינה עד הקצה';
  return 'משמאל לימין';
}

export function describeProject(p: Project, layout: Layout = computeLayout(p)): string {
  const d = p.dims, f = p.finish;
  const lines: string[] = [];
  lines.push(`סידור המטבח: ${p.name}`);
  lines.push(`צורה: ${SHAPE_NAMES[p.room.shape]}${p.room.island.enabled && p.room.shape !== 'parallel' ? (p.room.island2.enabled ? ' עם שני איים' : ' עם אי') : ''}. גובה תקרה ${p.room.ceiling} ס״מ.`);
  lines.push(`גבהים: סוקל ${d.plinth}, משטח בגובה ${d.counterTop} ובעובי ${d.counterThick}, עומק ${d.baseDepth}; ארונות עליונים ${d.upperBottom}–${d.upperTop} בעומק ${d.upperDepth}; ארון קטן בגובה ${d.shortHeight}.`);
  for (const w of layout.walls) {
    lines.push('');
    lines.push(`${WALL_NAMES[w.id]} – אורך ${fmt(w.wall.length)} ס״מ (${wallOrder(w)}):`);
    if (w.wall.counterTop !== undefined || w.wall.baseDepth !== undefined) lines.push(`  מידות משלו: משטח בגובה ${fmt(wallDims(p, w.id).counterTop)}, עומק ${fmt(wallDims(p, w.id).baseDepth)}`);
    const row = (units: WallLayout['base']['units']) => units.map((u, i) => `${u.cab.gap ? `[רווח ${fmt(u.cab.gap)}] ` : ''}${i + 1}. ${u.def.name} ${fmt(u.cab.w)}${u.cab.h ? ` (גובה ${fmt(u.cab.h)})` : ''}`).join(' | ') || '—';
    lines.push(`  תחתון: ${row(w.base.units)}  [${fitText(w.base).text}]`);
    if (!w.island) lines.push(`  עליון: ${row(w.upper.units)}  [${fitText(w.upper).text}]`);
    for (const c of w.sinkCenters) lines.push(`  מרכז הכיור: ${fmt(c)} ס״מ מתחילת הקיר`);
    for (const o of w.wall.openings) lines.push(`  ${o.kind === 'window' ? 'חלון' : 'דלת'}: ${fmt(o.offset)} ס״מ מתחילת הקיר, רוחב ${fmt(o.width)}, ${o.kind === 'window' ? `גובה אדן ${fmt(o.sill)}, ` : ''}גובה ${fmt(o.height)}`);
  }
  lines.push('');
  lines.push(`גימורים: חזיתות ${f.frontName} (${f.front}) ב${f.gloss ? 'גימור מבריק' : 'גימור מט'}, ${HANDLE_NAMES[f.handle]}${f.handle !== 'none' ? ` בצבע ${f.handleColor}` : ''}, משטח ${counterName(f)}, חיפוי ${SPLASH_NAMES[f.splash]}, רצפה ${FLOOR_NAMES[f.floor]}, קירות ${f.wallColor}.`);
  if (layout.warnings.length) {
    lines.push('');
    lines.push('לתשומת לב:');
    for (const x of layout.warnings) lines.push(`- ${x}`);
  }
  return lines.join('\n');
}

export interface CutRow {
  wall: string;
  row: string;
  type: string;
  w: number;
  h: number;
  depth: number;
  qty: number;
}

/** Cabinet list for the carpenter: identical cabinets on the same wall are grouped. */
export function cutList(p: Project, layout: Layout = computeLayout(p)): CutRow[] {
  const rows: CutRow[] = [];
  const add = (r: Omit<CutRow, 'qty'>) => {
    const same = rows.find((x) => x.wall === r.wall && x.row === r.row && x.type === r.type && x.w === r.w && x.h === r.h && x.depth === r.depth);
    if (same) same.qty++;
    else rows.push({ ...r, qty: 1 });
  };
  for (const w of layout.walls) {
    const d = wallDims(p, w.id);
    const wn = WALL_NAMES[w.id];
    for (const u of w.base.units) {
      const tall = !!u.def.tall;
      add({ wall: wn, row: tall ? 'גבוה' : 'תחתון', type: u.def.name, w: u.cab.w, h: +fmt(tall ? u.h1 - d.plinth : u.h1 - u.h0), depth: d.baseDepth });
    }
    for (const u of w.upper.units) {
      if (u.def.empty) continue;
      add({ wall: wn, row: 'עליון', type: u.def.name, w: u.cab.w, h: +fmt(u.h1 - u.h0), depth: d.upperDepth });
    }
    for (const f of w.base.fillers) add({ wall: wn, row: 'תחתון', type: 'מילוי', w: +fmt(f.u1 - f.u0), h: +fmt(d.counterTop - d.counterThick - d.plinth), depth: 2 });
    for (const f of w.upper.fillers) add({ wall: wn, row: 'עליון', type: 'מילוי', w: +fmt(f.u1 - f.u0), h: +fmt(d.upperTop - d.upperBottom), depth: 2 });
    for (const on of [w.cornerBase.start, w.cornerBase.end]) if (on) add({ wall: wn, row: 'תחתון', type: 'מילוי פינה', w: 3, h: +fmt(d.counterTop - d.counterThick - d.plinth), depth: 2 });
    for (const on of [w.cornerUpper.start, w.cornerUpper.end]) if (on && !w.island) add({ wall: wn, row: 'עליון', type: 'מילוי פינה', w: 3, h: +fmt(d.upperTop - d.upperBottom), depth: 2 });
    for (const _e of w.endPanels) add({ wall: wn, row: 'תחתון', type: 'פנל סיום', w: 1.8, h: +fmt(d.counterTop - d.counterThick), depth: d.baseDepth });
  }
  return rows;
}

export function cutListCsv(rows: CutRow[]): string {
  const head = ['קיר', 'שורה', 'סוג', 'רוחב (ס״מ)', 'גובה (ס״מ)', 'עומק (ס״מ)', 'כמות'];
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  return '﻿' + [head, ...rows.map((r) => [r.wall, r.row, r.type, r.w, r.h, r.depth, r.qty])].map((l) => l.map(esc).join(',')).join('\r\n');
}

export const typeName = (t: keyof typeof CATALOG) => CATALOG[t].name;
