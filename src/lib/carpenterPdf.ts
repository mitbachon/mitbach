/**
 * "A page for the carpenter": a PDF made in the phone, with the 3D picture, finishes and price,
 * the plan, every wall with its measurements, and the cabinet list. Shared straight to WhatsApp.
 */
import type { ReactElement } from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { cutList, counterName, FLOOR_NAMES, HANDLE_NAMES, SPLASH_NAMES } from '../model/describe';
import { FRONT_COLORS, HANDLE_COLORS, SHAPE_NAMES, WALL_COLORS } from '../model/defaults';
import { computeLayout, fmt, WALL_NAMES, type Layout } from '../model/layout';
import { estimate, shekel, type PriceList } from '../model/price';
import type { Project } from '../model/types';
import { PlanDrawing, WallElevation } from '../views/drawings';
import { downloadBlob, safeName } from './files';
import { canvasJpeg, makePdf, type PdfPage } from './pdf';

const W = 1240, H = 1754, M = 76;
const INK = '#1f252b', MUTE = '#66707a', LINE = '#d9dcdf', ACCENT = '#a3701f';
const FONT = 'Assistant, "Segoe UI", Arial, sans-serif';

class Page {
  c = document.createElement('canvas');
  x: CanvasRenderingContext2D;
  y = M;
  constructor(title: string, project: string, n: number) {
    this.c.width = W; this.c.height = H;
    this.x = this.c.getContext('2d')!;
    const x = this.x;
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    x.direction = 'rtl';
    // header
    x.fillStyle = INK; x.textAlign = 'right'; x.textBaseline = 'alphabetic';
    x.font = `700 40px ${FONT}`; x.fillText(title, W - M, M + 30);
    x.fillStyle = MUTE; x.font = `400 22px ${FONT}`; x.textAlign = 'left';
    x.fillText(project, M, M + 26);
    x.strokeStyle = INK; x.lineWidth = 2; x.beginPath(); x.moveTo(M, M + 52); x.lineTo(W - M, M + 52); x.stroke();
    // footer
    x.fillStyle = MUTE; x.font = `400 18px ${FONT}`; x.textAlign = 'center';
    x.fillText(`עמוד ${n} · מידות בס״מ · נוצר במתכנן המטבח`, W / 2, H - 40);
    this.y = M + 96;
  }
  text(s: string, o: { size?: number; weight?: number; color?: string; x?: number; align?: CanvasTextAlign; gap?: number } = {}) {
    const x = this.x, size = o.size ?? 24;
    x.font = `${o.weight ?? 400} ${size}px ${FONT}`; x.fillStyle = o.color ?? INK; x.textAlign = o.align ?? 'right';
    for (const line of this.wrap(s, W - 2 * M)) { x.fillText(line, o.x ?? W - M, this.y); this.y += size * 1.45; }
    this.y += o.gap ?? 0;
  }
  wrap(s: string, max: number) {
    const words = s.split(' '), out: string[] = [];
    let cur = '';
    for (const w of words) { const t = cur ? cur + ' ' + w : w; if (this.x.measureText(t).width > max && cur) { out.push(cur); cur = w; } else cur = t; }
    if (cur) out.push(cur);
    return out;
  }
  h2(s: string) { this.y += 10; this.text(s, { size: 30, weight: 700, gap: 4 }); }
  image(img: CanvasImageSource & { width: number; height: number }, maxH: number) {
    const bw = W - 2 * M, k = Math.min(bw / img.width, maxH / img.height);
    const w = img.width * k, h = img.height * k;
    this.x.drawImage(img, M + (bw - w) / 2, this.y, w, h);
    this.y += h + 24;
  }
  swatch(label: string, value: string, hex?: string) {
    const x = this.x, y = this.y;
    if (hex) { x.fillStyle = hex; x.fillRect(W - M - 40, y - 26, 40, 32); x.strokeStyle = LINE; x.lineWidth = 2; x.strokeRect(W - M - 40, y - 26, 40, 32); }
    x.font = `700 24px ${FONT}`; x.fillStyle = INK; x.textAlign = 'right'; x.fillText(label + ':', W - M - (hex ? 56 : 0), y);
    const lw = x.measureText(label + ':').width;
    x.font = `400 24px ${FONT}`; x.fillText(value, W - M - (hex ? 56 : 0) - lw - 10, y);
    this.y += 44;
  }
  /** columns from the right; widths in px */
  table(head: string[], rows: (string | number)[][], widths: number[], onNewPage: () => Page): Page {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    let pg: Page = this;
    const row = (cells: (string | number)[], bold: boolean, shade: boolean) => {
      if (pg.y > H - 140) pg = onNewPage();
      const x = pg.x;
      if (shade) { x.fillStyle = '#f2f3f4'; x.fillRect(M, pg.y - 30, W - 2 * M, 44); }
      let at = W - M - 10;
      cells.forEach((c, i) => {
        x.font = `${bold ? 700 : 400} 22px ${FONT}`; x.fillStyle = INK; x.textAlign = 'right';
        x.fillText(String(c), at, pg.y);
        at -= widths[i];
      });
      x.strokeStyle = LINE; x.lineWidth = 1; x.beginPath(); x.moveTo(M, pg.y + 14); x.lineTo(W - M, pg.y + 14); x.stroke();
      pg.y += 44;
    };
    row(head, true, true);
    rows.forEach((r) => row(r, false, false));
    return pg;
  }
}

/** an SVG drawing component as a picture, with its CSS turned into inline styles */
async function drawingImage(el: ReactElement, px: number): Promise<HTMLImageElement> {
  const host = document.createElement('div');
  host.style.cssText = `position:fixed;left:-20000px;top:0;width:${px}px;`;
  host.innerHTML = renderToStaticMarkup(el);
  document.body.appendChild(host);
  try {
    const svg = host.querySelector('svg')!;
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const props = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'opacity', 'fill-opacity', 'stroke-opacity', 'font-size', 'font-weight', 'font-family', 'text-anchor', 'dominant-baseline', 'display', 'visibility', 'vector-effect'];
    for (const e of [svg, ...Array.from(svg.querySelectorAll('*'))] as SVGElement[]) {
      const cs = getComputedStyle(e);
      e.setAttribute('style', props.map((k) => `${k}:${cs.getPropertyValue(k)}`).join(';'));
    }
    const vb = svg.viewBox.baseVal;
    const h = Math.round((px * vb.height) / vb.width);
    svg.setAttribute('width', String(px));
    svg.setAttribute('height', String(h));
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
    const img = new Image();
    await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error('svg')); img.src = url; });
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return img;
  } finally { host.remove(); }
}

async function loadImage(src: string | null): Promise<HTMLImageElement | null> {
  if (!src) return null;
  const img = new Image();
  try { await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error('img')); img.src = src; }); return img; } catch { return null; }
}

export async function buildCarpenterPdf(p: Project, prices: PriceList, picture: string | null): Promise<Blob> {
  try { await document.fonts?.ready; } catch { /* ignore */ }
  const layout: Layout = computeLayout(p);
  const f = p.finish, d = p.dims;
  const pages: Page[] = [];
  const add = (title: string) => { const pg = new Page(title, p.name, pages.length + 1); pages.push(pg); return pg; };
  const date = new Intl.DateTimeFormat('he-IL', { dateStyle: 'long' }).format(new Date());

  // 1. summary
  let pg = add('סיכום המטבח');
  pg.text(`${p.name} · ${date}`, { size: 22, color: MUTE, gap: 10 });
  const pic = await loadImage(picture);
  if (pic) pg.image(pic, 560);
  pg.h2('מבנה');
  pg.text(`צורה: ${SHAPE_NAMES[p.room.shape]}${p.room.island.enabled && p.room.shape !== 'parallel' ? (p.room.island2.enabled ? ', עם שני איים' : ', עם אי') : ''}. גובה תקרה ${p.room.ceiling}.`);
  pg.text(layout.walls.map((w) => `${WALL_NAMES[w.id]}: ${fmt(w.wall.length)}`).join(' · '));
  pg.text(`גבהים: סוקל ${d.plinth}, משטח ${d.counterTop} (עובי ${d.counterThick}), עומק תחתונים ${d.baseDepth}; עליונים ${d.upperBottom}–${d.upperTop}, עומק ${d.upperDepth}.`, { gap: 6 });
  pg.h2('גימורים');
  const named = (list: { name: string; hex: string }[], hex: string) => list.find((c) => c.hex.toLowerCase() === hex.toLowerCase())?.name ?? `גוון מותאם ${hex.slice(1).toUpperCase()}`;
  pg.swatch('חזיתות', `${f.frontName} · ${f.gloss ? 'מבריק' : 'מט'}`, f.front);
  if (f.upperFront) pg.swatch('חזיתות עליונות', named(FRONT_COLORS, f.upperFront), f.upperFront);
  if (f.islandFront) pg.swatch('חזיתות האי', named(FRONT_COLORS, f.islandFront), f.islandFront);
  pg.swatch('ידיות', HANDLE_NAMES[f.handle] + (f.handle !== 'none' ? `, ${named(HANDLE_COLORS, f.handleColor)}` : ''), f.handle !== 'none' ? f.handleColor : undefined);
  pg.swatch('משטח', counterName(f), f.counter === 'brand' ? f.stone?.hex : undefined);
  pg.swatch('חיפוי', SPLASH_NAMES[f.splash]);
  pg.swatch('רצפה', FLOOR_NAMES[f.floor]);
  pg.swatch('קירות', named(WALL_COLORS, f.wallColor), f.wallColor);

  // price
  const est = estimate(p, layout, prices);
  if (est.total > 0) {
    pg = add('מחיר משוער');
    pg.text('הערכה לפי מטרים וכמויות, ולפי המחירים שהוגדרו באפליקציה. זו לא הצעת מחיר.', { size: 22, color: MUTE, gap: 10 });
    pg = pg.table(['פריט', 'כמות', 'מחיר'], [...est.lines.map((l) => [l.label, l.detail, shekel(l.sum)]), ['סה״כ', '', shekel(est.total)]], [420, 360, 300], () => add('מחיר משוער (המשך)'));
  }

  // 2. plan
  pg = add('מבט על');
  pg.image(await drawingImage(createElement(PlanDrawing, { p, layout, fs: 12 }), 2000), H - 2 * M - 220);

  // 3. every wall
  for (const w of layout.walls) {
    pg = add(`חזית ${WALL_NAMES[w.id]}`);
    pg.text(`אורך ${fmt(w.wall.length)} · משמאל לימין כשעומדים מול הקיר`, { size: 22, color: MUTE, gap: 6 });
    pg.image(await drawingImage(createElement(WallElevation, { p, w, fs: 11 }), 2000), 820);
    const rows: (string | number)[][] = [];
    w.base.units.forEach((u, i) => rows.push([`${u.def.tall ? 'גבוה' : 'תחתון'} ${i + 1}`, u.def.name, fmt(u.cab.w), u.cab.gap ? `רווח ${fmt(u.cab.gap)} לפניו` : '']));
    if (!w.island) w.upper.units.forEach((u, i) => rows.push([`עליון ${i + 1}`, u.def.name, fmt(u.cab.w), u.cab.gap ? `רווח ${fmt(u.cab.gap)} לפניו` : '']));
    for (const o of w.wall.openings) rows.push([o.kind === 'window' ? 'חלון' : 'דלת', `${fmt(o.offset)} מתחילת הקיר`, fmt(o.width), o.kind === 'window' ? `אדן ${fmt(o.sill)}, גובה ${fmt(o.height)}` : `גובה ${fmt(o.height)}`]);
    if (rows.length) pg = pg.table(['מקום', 'סוג', 'רוחב', 'הערה'], rows, [220, 360, 140, 300], () => add(`חזית ${WALL_NAMES[w.id]} (המשך)`));
  }

  // 4. cabinet list
  pg = add('רשימת ארונות לנגר');
  const cut = cutList(p, layout);
  pg = pg.table(['קיר', 'שורה', 'סוג', 'רוחב', 'גובה', 'עומק', 'כמות'], cut.map((r) => [r.wall, r.row, r.type, r.w, r.h, r.depth, r.qty]), [150, 140, 320, 110, 110, 110, 100], () => add('רשימת ארונות (המשך)'));
  if (layout.warnings.length) { pg.h2('לתשומת לב'); for (const x of layout.warnings) pg.text('• ' + x); }
  // room for the carpenter's notes
  if (pg.y < H - 360) {
    pg.h2('הערות');
    for (let y = pg.y + 20; y < H - 110; y += 56) { pg.x.strokeStyle = LINE; pg.x.beginPath(); pg.x.moveTo(M, y); pg.x.lineTo(W - M, y); pg.x.stroke(); }
  }
  // accent line on the cover
  pages[0].x.fillStyle = ACCENT; pages[0].x.fillRect(W - M - 120, M + 52, 120, 4);

  const out: PdfPage[] = [];
  for (const x of pages) out.push(await canvasJpeg(x.c));
  return makePdf(out);
}

/** share the PDF (WhatsApp, mail, Drive) or download it */
export async function shareOrDownload(blob: Blob, name: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([blob], safeName(name), { type: 'application/pdf' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], title: name }); return 'shared'; } catch (e) { if ((e as Error).name === 'AbortError') return 'cancelled'; }
  }
  downloadBlob(blob, name);
  return 'downloaded';
}
