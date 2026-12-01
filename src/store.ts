import { create } from 'zustand';
import { CATALOG } from './model/catalog';
import { arrangeWall, type ArrangeOptions } from './model/arrange';
import { normalizePrices, type PriceList } from './model/price';
import { blankProject, cab, emptyProject, islandStarter, sampleProject, uid } from './model/defaults';
import { normalizeProject } from './model/normalize';
import { insertIntoSlot, type Slot } from './model/placement';
import { autoFitWidths, computeLayout } from './model/layout';
import { readShareHash } from './model/share';
import type { Cabinet, CabType, IslandId, Opening, OpeningSel, Project, Row, Selection, Shape, TextureSlot, WallId } from './model/types';

/** where a new item goes; `grow` = the row is full, the wall gets longer at that end to make room */
export interface AddTarget { wall: WallId; row: Row; slot: Slot; grow?: 'start' | 'end' }
export const WALL_MAX = 1200;

export type Photos = Partial<Record<TextureSlot, string>>;
import { saveHealth, storage, type Backup, type ProjectMeta, type TrashItem } from './lib/storage';

export type View = 'walls' | '3d' | 'plan' | 'elev';
export type Panel = 'cabinets' | 'room' | 'dims' | 'finish' | 'export';
export type CamView = 'hero' | 'top' | 'walk' | `wall:${WallId}`;

const HISTORY = 120;

interface State {
  ready: boolean;
  project: Project;
  past: Project[];
  future: Project[];
  coalesceKey: string | null;
  coalesceAt: number;
  sel: Selection | null;
  view: View;
  elevWall: WallId;
  panel: Panel;
  editWall: WallId;
  night: boolean;
  showDims: boolean;
  showSketch: boolean;
  cam: { name: CamView; n: number };
  pathTrace: boolean;
  sketch: string | null;
  photos: Photos;
  projects: ProjectMeta[];
  toast: { text: string; n: number; undo?: boolean } | null;
  aiImport: 'sketch' | 'room' | null;
  ptQuality: 'fast' | 'high';
  exposure: number;
  /** phones: how much of the screen the editing panel takes */
  /** phones: 'closed' = the editing tabs are hidden behind the ☰ button */
  panelSize: 'closed' | 'peek' | 'half' | 'full';
  /** the side toolbar is open (☰) */
  toolsOpen: boolean;
  /** home screen (project cards) or the editor */
  screen: 'home' | 'editor';
  /** project thumbnails for the home screen */
  thumbs: Record<string, string>;
  /** a cabinet is being dragged in 3D */
  dragging: boolean;
  /** a new version of the site is waiting: calling this reloads into it */
  updateReady: (() => void) | null;
  /** 'error' = the last save did not reach storage */
  saveStatus: 'saved' | 'saving' | 'error';
  trash: TrashItem[];
  /** simple mode: bigger text, fewer options */
  simple: boolean;
  /** the first-time walkthrough is showing */
  tour: boolean;
  /** height (px) of the cabinet editor covering the bottom of the view */
  popH: number;
  /** selected window / door */
  selOp: OpeningSel | null;
  /** the island being edited (tap on its top) */
  selIsland: IslandId | null;
  /** full-screen view of the kitchen (no tools), to look and take pictures */
  present: boolean;
  /** a + was tapped: what to add there */
  addTarget: AddTarget | null;
  /** 3D: free rotation (otherwise the camera faces a wall and stays put) */
  freeCam: boolean;
  /** price list for the estimate (shared by all kitchens) */
  prices: PriceList;
}

const rememberScreen = (screen: 'home' | 'editor') => storage.setPref('screen', screen);

export const useApp = create<State>(() => ({
  ready: false,
  project: emptyProject('L'),
  past: [],
  future: [],
  coalesceKey: null,
  coalesceAt: 0,
  sel: null,
  view: '3d',
  elevWall: 'A',
  panel: 'cabinets',
  editWall: 'A',
  night: false,
  showDims: storage.pref('dims', true),
  showSketch: false,
  cam: { name: 'hero', n: 0 },
  pathTrace: false,
  sketch: null,
  photos: {},
  projects: [],
  toast: null,
  aiImport: null,
  ptQuality: storage.pref('ptq', 'high'),
  exposure: storage.pref('exposure', 1.15),
  panelSize: 'half',
  screen: 'home',
  thumbs: {},
  dragging: false,
  updateReady: null,
  saveStatus: 'saved',
  trash: [],
  simple: storage.pref('simple', false),
  tour: !storage.pref('tourDone', false),
  popH: 0,
  selOp: null,
  selIsland: null,
  present: false,
  addTarget: null,
  freeCam: storage.pref('freeCam', false),
  toolsOpen: storage.pref('toolsOpen', false),
  prices: normalizePrices(storage.pref('prices', null)),
}));

const S = () => useApp.getState();
const setS = useApp.setState;

/** short message at the bottom; with `undo` it offers a one-tap undo */
export function toast(text: string, undo = false) {
  setS({ toast: { text, n: Date.now(), undo } });
}

// ------------------------------------------------------------------ history

/**
 * Apply a change to the project. Changes with the same `key` within a short time
 * (dragging a slider, typing a number) are merged into one undo step.
 */
export function update(fn: (p: Project) => void, key?: string) {
  const s = S();
  const next = structuredClone(s.project);
  fn(next);
  next.updatedAt = Date.now();
  const now = performance.now();
  const merge = key && s.coalesceKey === key && now - s.coalesceAt < 1200;
  setS({
    project: next,
    past: merge ? s.past : [...s.past.slice(-HISTORY), s.project],
    future: [],
    coalesceKey: key ?? null,
    coalesceAt: now,
  });
}

export function undo() {
  const s = S();
  const prev = s.past[s.past.length - 1];
  if (!prev) return;
  setS({ project: prev, past: s.past.slice(0, -1), future: [s.project, ...s.future], coalesceKey: null });
  validateSel();
}

export function redo() {
  const s = S();
  const next = s.future[0];
  if (!next) return;
  setS({ project: next, future: s.future.slice(1), past: [...s.past, s.project], coalesceKey: null });
  validateSel();
}

function validateSel() {
  const { sel, project } = S();
  if (sel && !findCab(project, sel)) setS({ sel: null });
}

// ------------------------------------------------------------------ selection & ui

export function findCab(p: Project, sel: Selection | null): Cabinet | undefined {
  if (!sel) return undefined;
  return p.walls[sel.wall]?.[sel.row]?.find((c) => c.id === sel.id);
}

let panelBeforeEdit: State['panelSize'] | null = null;

export function select(sel: Selection | null) {
  if (sel && S().sel?.id !== sel.id) { try { navigator.vibrate?.(8); } catch { /* not supported */ } }
  // phones: while editing a cabinet, give the 3D view the room (the panel comes back on close)
  const phone = typeof matchMedia !== 'undefined' && matchMedia('(max-width: 899px)').matches;
  if (phone && sel && !S().sel && !S().selOp && (S().panelSize === 'half' || S().panelSize === 'full')) { panelBeforeEdit = S().panelSize; setS({ panelSize: 'peek' }); }
  if (!sel && panelBeforeEdit) { setS({ panelSize: panelBeforeEdit }); panelBeforeEdit = null; }
  setS(sel ? { sel, selOp: null, selIsland: null, editWall: sel.wall } : { sel: null });
}

/** open the island's editor (tap on the island top, or "island options" on one of its cabinets) */
export function selectIsland(id: IslandId | null) {
  const phone = typeof matchMedia !== 'undefined' && matchMedia('(max-width: 899px)').matches;
  if (phone && id && (S().panelSize === 'half' || S().panelSize === 'full')) setS({ panelSize: 'peek' });
  setS(id ? { selIsland: id, sel: null, selOp: null } : { selIsland: null });
}

export function setUi(patch: Partial<Pick<State, 'view' | 'elevWall' | 'panel' | 'editWall' | 'night' | 'showDims' | 'showSketch' | 'pathTrace' | 'aiImport' | 'ptQuality' | 'exposure' | 'panelSize'>>) {
  setS(patch);
  if (patch.ptQuality) storage.setPref('ptq', patch.ptQuality);
  if (patch.exposure !== undefined) storage.setPref('exposure', patch.exposure);
  if (patch.showDims !== undefined) storage.setPref('dims', patch.showDims);
  if (patch.panelSize !== undefined) storage.setPref('panelOpen', patch.panelSize !== 'closed');
}

export function setSimple(on: boolean) {
  storage.setPref('simple', on);
  setS({ simple: on });
  if (on && S().panel === 'dims') setS({ panel: 'cabinets' });
}

export function setPrices(patch: Partial<PriceList>) {
  const prices = normalizePrices({ ...S().prices, ...patch });
  storage.setPref('prices', prices);
  setS({ prices });
}

export function setToolsOpen(on: boolean) {
  storage.setPref('toolsOpen', on);
  setS({ toolsOpen: on });
}

export function setFreeCam(on: boolean) {
  storage.setPref('freeCam', on);
  setS({ freeCam: on });
  if (!on) camTo(S().cam.name === 'top' ? 'hero' : S().cam.name);
}

export function startTour() {
  setS({ tour: true });
}

export function camTo(name: CamView) {
  setS((s) => ({ cam: { name, n: s.cam.n + 1 } }));
}

// ------------------------------------------------------------------ cabinet actions

export function addCabinet(wall: WallId, row: Row, type: CabType, at?: number) {
  const c = cab(type);
  const def = CATALOG[type];
  // fit into the space that is left when possible
  const w = computeLayout(S().project).walls.find((x) => x.id === wall);
  const r = w && (row === 'base' ? w.base : w.upper);
  const free = r ? Math.max(0, r.free) : 0;
  let full = false;
  if (r && !def.tall) {
    if (free >= def.minW && free < c.w) c.w = Math.round(free * 2) / 2;
    else if (free < def.minW) full = true;
  }
  update((p) => {
    const list = p.walls[wall][row];
    list.splice(at ?? list.length, 0, c);
  });
  select({ wall, row, id: c.id });
  if (full) toast('הקיר כמעט מלא, אז הארון חורג. אפשר להקטין רוחב או ללחוץ ״סידור״.');
}

export function updateCabinet(sel: Selection, patch: Partial<Omit<Cabinet, 'id'>>, key?: string) {
  update((p) => {
    const c = findCab(p, sel);
    if (!c) return;
    if (patch.type && patch.type !== c.type) {
      const before = CATALOG[c.type], after = CATALOG[patch.type];
      // height overrides only make sense within the same family
      if (before.group !== after.group || !!before.shortUpper !== !!after.shortUpper) delete c.h;
    }
    Object.assign(c, patch);
    // an explicit `undefined` means "back to the kitchen's default"
    for (const [k, v] of Object.entries(patch)) if (v === undefined) delete (c as unknown as Record<string, unknown>)[k];
  }, key);
}

export function moveCabinet(wall: WallId, row: Row, from: number, to: number) {
  if (from === to) return;
  update((p) => {
    const list = p.walls[wall][row];
    const [c] = list.splice(from, 1);
    list.splice(to, 0, c);
  });
}

/** move a cabinet to a position (and possibly another wall) in the same row: used by drag in 3D */
export function moveCabinetTo(sel: Selection, toWall: WallId, index: number, key?: string) {
  update((p) => {
    const from = p.walls[sel.wall][sel.row];
    const i = from.findIndex((c) => c.id === sel.id);
    if (i < 0) return;
    const [c] = from.splice(i, 1);
    const to = p.walls[toWall][sel.row];
    to.splice(Math.max(0, Math.min(index, to.length)), 0, c);
  }, key);
  setS({ sel: { ...sel, wall: toWall }, editWall: toWall });
}

/** make a row fit its wall exactly (see autoFitWidths) */
export function autoFitRow(wall: WallId, row: Row) {
  const w = computeLayout(S().project).walls.find((x) => x.id === wall);
  const widths = w && autoFitWidths(row === 'base' ? w.base : w.upper);
  if (!widths) { toast('אין ארונות שאפשר לשנות להם רוחב בשורה הזו'); return; }
  update((p) => { for (const c of p.walls[wall][row]) { const nw = widths.get(c.id); if (nw !== undefined) c.w = nw; } });
  toast('הרוחבים הותאמו לקיר', true);
}

/** "+" on the wall: a new cabinet in that free space */
export function addInSlot(wall: WallId, row: Row, type: CabType, slot: Slot, grow?: 'start' | 'end') {
  const c = cab(type);
  if (grow) {
    // a full wall: make it longer by the cabinet's width, at its open end
    update((p) => {
      const w = p.walls[wall];
      const add = Math.min(c.w, WALL_MAX - w.length);
      if (add <= 0) return;
      w.length += add;
      if (grow === 'end') { w[row].push(c); return; }
      // growing at the start: everything already there keeps its place on the wall
      for (const o of w.openings) o.offset += add;
      const other = row === 'base' ? w.upper : w.base;
      if (other.length) other[0].gap = (other[0].gap ?? 0) + add;
      w[row].unshift(c);
    });
    select({ wall, row, id: c.id });
    camTo(S().cam.name);
    return;
  }
  const next = insertIntoSlot(S().project, wall, row, c, slot);
  update((p) => { p.walls = next.walls; });
  select({ wall, row, id: c.id });
}

/** move a cabinet to the end of the same row on another wall */
export function moveToWall(sel: Selection, to: WallId) {
  const c = findCab(S().project, sel);
  if (!c || to === sel.wall) return;
  update((p) => {
    const from = p.walls[sel.wall][sel.row];
    const i = from.findIndex((x) => x.id === sel.id);
    const [cab2] = from.splice(i, 1);
    if (from[i]) from[i].gap = (from[i].gap ?? 0) + (cab2.gap ?? 0) + cab2.w;
    delete cab2.gap;
    p.walls[to][sel.row].push(cab2);
  });
  setS({ sel: { ...sel, wall: to }, editWall: to, elevWall: to });
  toast('הארון הועבר', true);
}

/** replace the cabinet rows with a computed arrangement (drag in 3D); one undo step per drag */
export function applyPlacement(next: Project, sel: Selection, key: string) {
  update((p) => { p.walls = next.walls; }, key);
  setS({ sel, editWall: sel.wall });
}

/** close the gaps in a row; if it then overflows, shrink widths to fit */
export function autoArrangeRow(wall: WallId, row: Row) {
  update((p) => {
    for (const c of p.walls[wall][row]) delete c.gap;
    const w = computeLayout(p).walls.find((x) => x.id === wall);
    const r = w && (row === 'base' ? w.base : w.upper);
    if (r && r.status === 'over') {
      const widths = autoFitWidths(r);
      if (widths) for (const c of p.walls[wall][row]) { const nw = widths.get(c.id); if (nw !== undefined) c.w = nw; }
    }
  });
  toast('הארונות סודרו', true);
}

export function duplicateCabinet(sel: Selection) {
  const id = uid();
  update((p) => {
    const list = p.walls[sel.wall][sel.row];
    const i = list.findIndex((c) => c.id === sel.id);
    if (i < 0) return;
    list.splice(i + 1, 0, { ...list[i], id });
  });
  select({ ...sel, id });
}

export function deleteCabinet(sel: Selection) {
  update((p) => {
    const list = p.walls[sel.wall][sel.row];
    const i = list.findIndex((c) => c.id === sel.id);
    if (i >= 0) list.splice(i, 1);
  });
  if (S().sel?.id === sel.id) select(null);
  toast('הארון נמחק', true);
}

// ------------------------------------------------------------------ room actions

export function setShape(shape: Shape) {
  update((p) => {
    p.room.shape = shape;
    if (shape === 'parallel') { p.room.island.enabled = false; p.room.island2.enabled = false; }
  });
  const w = S().editWall;
  if ((w === 'C' && shape !== 'U') || (w === 'B' && shape === 'one')) setS({ editWall: 'A', elevWall: 'A' });
  select(null);
  camTo('hero');
}

/** add a wall to a kitchen already in progress: at the corner (one → L → U) or opposite (one → galley) */
export function addWall(kind: 'corner' | 'parallel' | 'connect', length: number, galley?: number) {
  const shape = S().project.room.shape;
  if (kind === 'connect') {
    // two facing walls + a wall joining them = a U kitchen: the new wall is in the middle
    update((p) => {
      const a = p.walls.A, b = p.walls.B;
      p.walls.B = { ...structuredClone(a), id: 'B' };
      p.walls.C = { ...structuredClone(b), id: 'C' };
      p.walls.A = { id: 'A', length: p.room.galley, openings: [], base: [], upper: [] };
      p.room.shape = 'U';
    });
    select(null);
    setS({ editWall: 'A', elevWall: 'A' });
    camTo('hero');
    toast('נוסף קיר מחבר: עכשיו זה מטבח בצורת U. הקירות שכבר עשית נשארו', true);
    return;
  }
  const next: Shape = kind === 'parallel' ? 'parallel' : shape === 'one' ? 'L' : 'U';
  if (kind === 'parallel' && !galley) galley = 300;
  const wid: WallId = shape === 'L' && next === 'U' ? 'C' : 'B';
  update((p) => {
    p.room.shape = next;
    const w = p.walls[wid];
    w.length = length;
    w.base = []; w.upper = []; w.openings = [];
    if (galley) p.room.galley = galley;
    if (next === 'parallel') { p.room.island.enabled = false; p.room.island2.enabled = false; }
  });
  select(null);
  setS({ editWall: wid, elevWall: wid });
  camTo(`wall:${wid}`);
  toast('הקיר נוסף. עכשיו מוסיפים בו ארונות ב־+, והעבודה על הקירות האחרים נשארה כמו שהייתה', true);
}

/** add an island of a given length, filled with cabinets */
export function addIsland(length: number) {
  const id: 'I' | 'J' = S().project.room.island.enabled ? 'J' : 'I';
  setIsland(true, id);
  update((p) => {
    p.walls[id].length = length;
    p.walls[id].base = arrangeWall(p, id, { sink: 'none', hob: 'none', dishwasher: false, tall: 'none', uppers: false }).walls[id].base;
  });
  camTo('hero');
}

export function setIsland(on: boolean, id: 'I' | 'J' = 'I') {
  update((p) => {
    const isl = id === 'J' ? p.room.island2 : p.room.island;
    isl.enabled = on;
    // an island without cabinets would be invisible: start it with three
    if (on && !p.walls[id].base.length) { p.walls[id].base = islandStarter(); p.walls[id].length = 180; }
    // the second island needs the first one
    if (!on && id === 'I') p.room.island2.enabled = false;
  });
  const ew = S().editWall;
  if (!on && (ew === id || (id === 'I' && ew === 'J'))) setS({ editWall: 'A' });
  select(null);
  camTo('hero');
}

/** add a window or door, centred on `at` (cm from the wall's start) or on the wall */
export function addOpening(wall: WallId, kind: Opening['kind'], at?: number) {
  const id = uid();
  update((p) => {
    const w = p.walls[wall];
    const width = kind === 'door' ? 90 : 100;
    const c = at ?? w.length / 2;
    const offset = Math.round(Math.min(Math.max(0, c - width / 2), Math.max(0, w.length - width)));
    w.openings.push(kind === 'door'
      ? { id, kind, offset, width, sill: 0, height: 210, style: 'plain', color: 'white' }
      : { id, kind, offset, width, sill: 100, height: 120, style: 'double', color: 'black' });
  });
  selectOpening({ wall, id });
}

// ------------------------------------------------------------------ windows & doors

export function selectOpening(s: OpeningSel | null) {
  setS(s ? { selOp: s, sel: null, selIsland: null, editWall: s.wall } : { selOp: null });
}

/** cabinets standing in front of a window or door (ids per row) */
export function blockingCabinets(p: Project, s: OpeningSel | null): { base: string[]; upper: string[] } {
  const o = findOpening(p, s);
  const w = o && s ? computeLayout(p).walls.find((x) => x.id === s.wall) : undefined;
  if (!o || !w) return { base: [], upper: [] };
  const top = o.kind === 'door' ? o.height : o.sill + o.height;
  const hits = (u: { u0: number; u1: number; h0: number; h1: number; def: { empty?: boolean } }) =>
    !u.def.empty && Math.min(u.u1, o.offset + o.width) - Math.max(u.u0, o.offset) > 1 && Math.min(u.h1, top) - Math.max(u.h0, o.sill) > 1;
  return { base: w.base.units.filter(hits).map((u) => u.cab.id), upper: w.upper.units.filter(hits).map((u) => u.cab.id) };
}

/** take away the cabinets in front of a window; the others stay where they are */
export function clearOpening(s: OpeningSel) {
  const ids = blockingCabinets(S().project, s);
  if (!ids.base.length && !ids.upper.length) return;
  update((p) => {
    for (const row of ['base', 'upper'] as const) {
      const list = p.walls[s.wall][row];
      for (let i = 0; i < list.length; i++) {
        if (!ids[row].includes(list[i].id)) continue;
        const [c] = list.splice(i, 1);
        if (list[i]) list[i].gap = (list[i].gap ?? 0) + (c.gap ?? 0) + c.w;
        i--;
      }
    }
  });
  toast('המקום מול החלון פונה', true);
}

export function findOpening(p: Project, s: OpeningSel | null): Opening | undefined {
  return s ? p.walls[s.wall]?.openings.find((o) => o.id === s.id) : undefined;
}

export function updateOpening(s: OpeningSel, patch: Partial<Omit<Opening, 'id' | 'kind'>>, key?: string) {
  update((p) => {
    const o = findOpening(p, s);
    if (!o) return;
    Object.assign(o, patch);
    const L = p.walls[s.wall].length;
    o.width = Math.max(20, Math.min(600, o.width));
    o.offset = Math.max(-100, Math.min(L + 100 - o.width, o.offset));
    if (o.kind === 'window') o.sill = Math.max(0, Math.min(p.room.ceiling - o.height - 2, o.sill));
    o.height = Math.max(20, Math.min(p.room.ceiling - o.sill - 2, o.height));
  }, key);
}

export function deleteOpening(s: OpeningSel) {
  update((p) => { p.walls[s.wall].openings = p.walls[s.wall].openings.filter((o) => o.id !== s.id); });
  setS({ selOp: null });
  toast('הוסר', true);
}

// ------------------------------------------------------------------ projects

let saveTimer: ReturnType<typeof setTimeout> | null = null;
// the blank kitchen the app starts with is not a real project: never save it
let lastSaved: Project | null = useApp.getState().project;

async function writeIndexEntry(p: Project) {
  const list = S().projects.filter((m) => m.id !== p.id);
  const meta: ProjectMeta = { id: p.id, name: p.name, updatedAt: p.updatedAt, shape: p.room.shape, ...(p.group ? { group: p.group, variant: p.variant } : {}) };
  const projects = [meta, ...list].sort((a, b) => b.updatedAt - a.updatedAt);
  setS({ projects });
  await storage.setIndex(projects);
}

let lastBackupAt = 0;
const BACKUP_EVERY = 3 * 60 * 1000;
const BACKUP_KEEP = 20;

export async function flushSave() {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  const p = S().project;
  if (p === lastSaved) { if (S().saveStatus === 'saving') setS({ saveStatus: 'saved' }); return; }
  lastSaved = p;
  await storage.saveProject(p);
  await writeIndexEntry(p);
  // a restore point every few minutes of work
  if (Date.now() - lastBackupAt > BACKUP_EVERY) {
    lastBackupAt = Date.now();
    const list = await storage.backups(p.id);
    list.unshift({ at: Date.now(), project: structuredClone(p) });
    await storage.saveBackups(p.id, list.slice(0, BACKUP_KEEP));
  }
  const ok = saveHealth.ok;
  if (!ok && S().saveStatus !== 'error') toast('השמירה בדפדפן נכשלה (אולי הזיכרון מלא). כדאי לשמור קובץ: ייצוא ← שמירה לקובץ.');
  setS({ saveStatus: ok ? 'saved' : 'error' });
}

export async function listBackups(): Promise<Backup[]> {
  return storage.backups(S().project.id);
}

/** bring back an earlier version (undo can still return to the current one) */
export function restoreBackup(b: Backup) {
  const cur = S().project;
  update((p) => { Object.assign(p, structuredClone(b.project), { id: cur.id, name: cur.name }); });
  select(null);
  toast('הגרסה הקודמת שוחזרה', true);
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  if (S().saveStatus !== 'saving') setS({ saveStatus: 'saving' });
  saveTimer = setTimeout(() => { void flushSave(); }, 600);
}

async function load(p: Project, sketch: string | null | undefined, photos: Photos = {}) {
  lastBackupAt = 0;
  scheduleThumb();
  // phones: the editing tabs start closed (☰ opens them), unless the user left them open
  if (typeof matchMedia !== 'undefined' && matchMedia('(max-width: 899px)').matches) setS({ panelSize: storage.pref('panelOpen', false) ? 'peek' : 'closed' });
  setS({ project: p, past: [], future: [], sel: null, sketch: sketch ?? null, photos, editWall: 'A', elevWall: 'A', showSketch: false, pathTrace: false, cam: { name: 'wall:A', n: S().cam.n + 1 }, screen: 'editor' });
  lastSaved = null;
  storage.setCurrentId(p.id);
  await flushSave();
}

export async function openProject(id: string) {
  await flushSave();
  const raw = await storage.project(id);
  if (!raw) return;
  await load(normalizeProject(raw), await storage.sketch(id), await storage.photos(id));
}

/** a new project from scratch: walls only */
export interface RoomSizes { A: number; B?: number; C?: number; galley?: number; island?: number; ceiling?: number }

export async function newProject(shape: Shape, island = false, starter: 'empty' | 'basic' = 'empty', sizes?: RoomSizes) {
  await flushSave();
  let p: Project = starter === 'basic' ? { ...blankProject(shape, island), name: 'מטבח חדש' } : emptyProject(shape, island);
  if (sizes) {
    p.walls.A.length = sizes.A;
    if (sizes.B) p.walls.B.length = sizes.B;
    if (sizes.C) p.walls.C.length = sizes.C;
    if (sizes.galley) p.room.galley = sizes.galley;
    if (sizes.ceiling) p.room.ceiling = sizes.ceiling;
    if (sizes.island) p.walls.I.length = sizes.island;
  }
  // starter cabinets follow the real wall lengths, arranged the way a kitchen designer would
  if (starter === 'basic') {
    const all: ArrangeOptions = { sink: 'none', hob: 'none', dishwasher: false, tall: 'none', uppers: true };
    const plan: Partial<Record<WallId, Partial<ArrangeOptions>>> =
      shape === 'one' ? { A: { sink: 'center', hob: 'oven', dishwasher: true, tall: 'fridge' } }
      : shape === 'L' ? { A: { sink: 'center', dishwasher: true }, B: { hob: 'oven', tall: 'fridge' } }
      : shape === 'U' ? { A: { sink: 'center', dishwasher: true }, B: { hob: 'oven' }, C: { tall: 'fridge' } }
      : { A: { sink: 'center', dishwasher: true }, B: { hob: 'oven', tall: 'fridge' } };
    for (const [wid, o] of Object.entries(plan) as [WallId, Partial<ArrangeOptions>][]) p = arrangeWall(p, wid, { ...all, ...o });
    if (island && shape !== 'parallel') p = arrangeWall(p, 'I', { ...all, uppers: false });
  }
  await load(p, null);
  setS({ panel: 'cabinets' });
  toast(starter === 'basic' ? 'פרויקט חדש עם ארונות בסיס. משנים כל מה שרוצים.' : 'מטבח חדש: לוחצים על + בקיר כדי להוסיף ארון');
}

export async function addProject(p: Project, sketch?: string | null, photos: Photos = {}) {
  await flushSave();
  const np = normalizeProject({ ...p, id: uid(), updatedAt: Date.now(), group: undefined, variant: undefined });
  if (sketch) await storage.saveSketch(np.id, sketch);
  for (const [k, v] of Object.entries(photos)) if (v) await storage.savePhoto(np.id, k, v);
  await load(np, sketch, photos);
}

/** bring kitchens back from a backup file; ones already here (same id, same or newer save) are skipped */
export async function importKitchens(list: { project: Project; sketch: string | null; photos: Photos }[]) {
  await flushSave();
  let added = 0;
  for (const k of list) {
    const have = S().projects.find((m) => m.id === k.project.id);
    if (have && have.updatedAt >= k.project.updatedAt) continue;
    const p = have ? { ...k.project, id: uid(), name: k.project.name + ' (מגיבוי)' } : k.project;
    await storage.saveProject(p);
    if (k.sketch) await storage.saveSketch(p.id, k.sketch);
    for (const [slot, v] of Object.entries(k.photos)) if (v) await storage.savePhoto(p.id, slot, v);
    await writeIndexEntry(p);
    added++;
  }
  void loadThumbs();
  return added;
}

// ------------------------------------------------------------------ options (A / B) of one kitchen

const LETTERS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ז׳', 'ח׳', 'ט׳', 'י׳'];
export const groupOf = (m: { id: string; group?: string }) => m.group ?? m.id;

/** a new option of this kitchen: a copy to try something else, side by side with the original */
export async function addVariant() {
  await flushSave();
  const cur = S().project;
  const group = groupOf(cur);
  if (!cur.group) { update((p) => { p.group = group; p.variant = LETTERS[0]; }); await flushSave(); }
  const used = new Set(S().projects.filter((m) => groupOf(m) === group).map((m) => m.variant));
  const variant = LETTERS.find((l) => !used.has(l)) ?? `${used.size + 1}`;
  const np: Project = { ...structuredClone(S().project), id: uid(), group, variant, updatedAt: Date.now() };
  const { sketch, photos } = S();
  await storage.saveProject(np);
  if (sketch) await storage.saveSketch(np.id, sketch);
  for (const [k, v] of Object.entries(photos)) if (v) await storage.savePhoto(np.id, k, v);
  await writeIndexEntry(np);
  await load(np, sketch, photos);
  toast(`נוספה אפשרות ${variant}. משנים בה מה שרוצים, והמקור נשאר כמו שהוא.`);
}

export function renameVariant(label: string) {
  const v = label.trim().slice(0, 20);
  if (v) update((p) => { p.variant = v; });
}

/** copy of the open project (the hand sketch stays with the original) */
export async function duplicateProject() {
  const { project, photos } = S();
  await addProject({ ...structuredClone(project), name: project.name + ' (עותק)' }, null, photos);
  toast('הפרויקט שוכפל');
}

/** home screen: copy a saved project without opening it */
export async function duplicateStored(id: string) {
  await flushSave();
  const raw = await storage.project(id);
  if (!raw) return;
  const np = normalizeProject({ ...raw, id: uid(), name: raw.name + ' (עותק)', updatedAt: Date.now(), group: undefined, variant: undefined });
  await storage.saveProject(np);
  const photos = await storage.photos(id);
  for (const [k, v] of Object.entries(photos)) await storage.savePhoto(np.id, k, v);
  const th = S().thumbs[id];
  if (th) { await storage.saveThumb(np.id, th); setS({ thumbs: { ...S().thumbs, [np.id]: th } }); }
  const meta: ProjectMeta = { id: np.id, name: np.name, updatedAt: np.updatedAt, shape: np.room.shape };
  const projects = [meta, ...S().projects];
  setS({ projects });
  await storage.setIndex(projects);
  toast('הפרויקט שוכפל');
}

export async function renameStored(id: string, name: string) {
  const clean = name.trim().slice(0, 60);
  if (!clean) return;
  if (S().project.id === id) { renameProject(clean); await flushSave(); return; }
  const raw = await storage.project(id);
  if (!raw) return;
  await storage.saveProject({ ...raw, name: clean });
  const projects = S().projects.map((m) => (m.id === id ? { ...m, name: clean } : m));
  setS({ projects });
  await storage.setIndex(projects);
}

const TRASH_DAYS = 90;

/** deleting moves a kitchen to the trash; it can be restored for 30 days */
export async function deleteProject(id: string, quiet = false) {
  const meta = S().projects.find((m) => m.id === id);
  if (S().project.id === id) await flushSave();
  const projects = S().projects.filter((m) => m.id !== id);
  const trash = meta ? [{ meta, deletedAt: Date.now() }, ...S().trash.filter((t) => t.meta.id !== id)] : S().trash;
  setS({ projects, trash });
  await storage.setIndex(projects);
  await storage.setTrash(trash);
  if (S().project.id === id) {
    lastSaved = S().project; // don't resurrect it
    setS({ screen: 'home' });
  }
  if (!quiet) toast('המטבח הועבר לסל המחזור');
}

export async function restoreFromTrash(id: string, quiet = false) {
  const item = S().trash.find((t) => t.meta.id === id);
  if (!item) return;
  const trash = S().trash.filter((t) => t.meta.id !== id);
  const projects = [{ ...item.meta }, ...S().projects];
  setS({ trash, projects });
  await storage.setTrash(trash);
  await storage.setIndex(projects);
  if (!quiet) toast('המטבח שוחזר');
}

export async function deleteForever(id: string) {
  await storage.deleteProject(id);
  const trash = S().trash.filter((t) => t.meta.id !== id);
  const thumbs = { ...S().thumbs };
  delete thumbs[id];
  setS({ trash, thumbs });
  await storage.setTrash(trash);
}

/** back to the project cards; keeps a small picture of the kitchen for its card */
export async function goHome() {
  // instant: the card's picture is kept up to date in the background (scheduleThumb)
  setS({ screen: 'home', sel: null, pathTrace: false });
  await flushSave();
}

let thumbTimer: ReturnType<typeof setTimeout> | null = null;
/** refresh the project's card picture a little after the user stops editing */
export function scheduleThumb() {
  if (thumbTimer) clearTimeout(thumbTimer);
  thumbTimer = setTimeout(() => { thumbTimer = null; if (!S().dragging && !S().pathTrace) void saveThumb(); }, 2500);
}

export async function saveThumb() {
  const { project, screen } = S();
  if (screen !== 'editor') return;
  try {
    const { viewer } = await import('./three/viewerApi');
    if (!viewer.result) return;
    const full = await Promise.race([viewer.capture(), new Promise<null>((r) => setTimeout(() => r(null), 1200))]);
    if (!full) return;
    const img = new Image();
    img.src = full;
    await img.decode();
    const w = 800, h = Math.round((img.height / img.width) * w);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d')!.drawImage(img, 0, 0, w, h);
    const url = c.toDataURL('image/jpeg', 0.78);
    setS({ thumbs: { ...S().thumbs, [project.id]: url } });
    await storage.saveThumb(project.id, url);
  } catch { /* no picture this time */ }
}

export async function loadThumbs() {
  const thumbs: Record<string, string> = {};
  for (const m of S().projects) { const t = await storage.thumb(m.id); if (t) thumbs[m.id] = t; }
  setS({ thumbs });
}

export function renameProject(name: string) {
  update((p) => { p.name = name.trim().slice(0, 60) || p.name; }, 'rename');
  // the other options of this kitchen carry the same name
  const cur = S().project;
  if (!cur.group) return;
  void (async () => {
    for (const m of S().projects.filter((x) => x.group === cur.group && x.id !== cur.id)) {
      const raw = await storage.project(m.id);
      if (!raw) continue;
      const q = normalizeProject({ ...raw, name: cur.name });
      await storage.saveProject(q);
      await writeIndexEntry(q);
    }
  })();
}

export async function setSketch(dataUrl: string | null) {
  setS({ sketch: dataUrl, showSketch: !!dataUrl });
  await storage.saveSketch(S().project.id, dataUrl);
}

/** photo of a real tile / stone for a surface; null removes it */
export async function setPhoto(slot: TextureSlot, dataUrl: string | null) {
  const photos = { ...S().photos };
  if (dataUrl) photos[slot] = dataUrl; else delete photos[slot];
  setS({ photos });
  await storage.savePhoto(S().project.id, slot, dataUrl);
}

/** Version 8 saved an empty "new kitchen" in the background when the first kitchen was created. */
async function removePhantomKitchens() {
  if (storage.pref('phantomGone', false)) return;
  storage.setPref('phantomGone', true);
  const blank = emptyProject('L');
  const key = (x: Project) => JSON.stringify([x.name, x.room, Object.values(x.walls).map((w) => [w.length, w.base.length, w.upper.length, w.openings.length]), x.dims]);
  const ref = key(normalizeProject(blank));
  for (const m of [...S().projects]) {
    if (m.name !== blank.name || m.shape !== 'L' || m.group) continue;
    const raw = await storage.project(m.id);
    if (raw && key(normalizeProject(raw)) === ref) await deleteProject(m.id, true);
  }
}

/** Version 8 compared only the cabinets: a sample kitchen with other colours or an island went to the trash. Bring those back. */
async function rescueEditedSample() {
  if (storage.pref('sampleRescue', false)) return;
  storage.setPref('sampleRescue', true);
  const ref = sampleProject();
  const strip = (x: Project) => {
    const c = structuredClone(x);
    for (const w of Object.values(c.walls)) for (const r of [w.base, w.upper, w.openings] as { id: string }[][]) r.forEach((o) => { o.id = ''; });
    return JSON.stringify([c.room, c.walls, c.dims, c.finish]);
  };
  const refKey = strip(normalizeProject(ref));
  for (const t of [...S().trash]) {
    if (t.meta.name !== ref.name) continue;
    const raw = await storage.project(t.meta.id);
    if (raw && strip(normalizeProject(raw)) !== refKey) await restoreFromTrash(t.meta.id, true);
  }
}

/** The example kitchen used to open on the first visit. If it was never changed, it goes to the trash once. */
async function removeUntouchedSample() {
  await rescueEditedSample();
  await removePhantomKitchens();
  if (storage.pref('sampleGone', false)) return;
  storage.setPref('sampleGone', true);
  // compare what matters, without the ids (they differ per copy)
  const key = (x: Project) => {
    const c = structuredClone(x);
    for (const w of Object.values(c.walls)) for (const r of [w.base, w.upper, w.openings] as { id: string }[][]) r.forEach((o) => { o.id = ''; });
    return JSON.stringify([c.room, c.walls, c.dims, c.finish]);
  };
  const ref = sampleProject();
  const refKey = key(normalizeProject(ref));
  for (const m of [...S().projects]) {
    if (m.name !== ref.name) continue;
    const raw = await storage.project(m.id);
    if (raw && key(normalizeProject(raw)) === refKey) await deleteProject(m.id, true);
  }
}

async function sampleSketch(): Promise<string | null> {
  try {
    const r = await fetch(import.meta.env.BASE_URL + 'sample/sketch.jpg');
    if (!r.ok) return null;
    const b = await r.blob();
    return await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result as string); fr.onerror = () => res(null); fr.readAsDataURL(b); });
  } catch { return null; }
}

export async function init() {
  const projects = (await storage.index()) ?? [];
  // empty the trash of kitchens deleted more than 30 days ago
  let trash = await storage.trash();
  const old = trash.filter((t) => Date.now() - t.deletedAt > TRASH_DAYS * 864e5);
  for (const t of old) await storage.deleteProject(t.meta.id);
  if (old.length) { trash = trash.filter((t) => !old.includes(t)); await storage.setTrash(trash); }
  setS({ projects, trash });
  void storage.persist();
  const shared = readShareHash();
  if (shared) {
    history.replaceState(null, '', location.pathname + location.search);
    await addProject({ ...shared, name: shared.name + ' (מקישור)' });
    toast('נפתח פרויקט מקישור משותף');
  } else {
    await removeUntouchedSample();
    const projects2 = S().projects;
    const demo = new URLSearchParams(location.search).has('demo');
    const cur = storage.currentId();
    const id = projects2.find((m) => m.id === cur)?.id ?? projects2[0]?.id;
    const raw = id ? await storage.project(id) : undefined;
    if (demo) {
      // hidden example kitchen (for checks and demos only; never offered in the app)
      history.replaceState(null, '', location.pathname);
      const p = sampleProject();
      const sk = await sampleSketch();
      if (sk) await storage.saveSketch(p.id, sk);
      await load(p, sk);
    } else if (raw) {
      await load(normalizeProject(raw), await storage.sketch(raw.id), await storage.photos(raw.id));
      // opening the app starts at the home screen; only a reload a moment ago (an update,
      // the phone dropping the page while switching apps) comes back to the open kitchen
      const recent = Date.now() - storage.pref<number>('lastSeen', 0) < 90_000;
      if (!(recent && storage.pref<'home' | 'editor'>('screen', 'home') === 'editor')) setS({ screen: 'home' });
    } else {
      setS({ screen: 'home' });
    }
  }
  setS({ ready: true });
  void loadThumbs();
  useApp.subscribe((s, prev) => { if (s.screen !== prev.screen) rememberScreen(s.screen); });
  rememberScreen(S().screen);
  useApp.subscribe((s, prev) => { if (s.project !== prev.project) { scheduleSave(); if (s.screen === 'editor') scheduleThumb(); } });
  const seen = () => storage.setPref('lastSeen', Date.now());
  addEventListener('pagehide', () => { seen(); void flushSave(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { seen(); void flushSave(); void saveThumb(); } });
}
