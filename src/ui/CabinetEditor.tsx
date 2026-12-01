import { CatalogSheet } from './CatalogSheet';
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BASE_TYPES, CATALOG, TALL_TYPES, UPPER_TYPES, type CabDef } from '../model/catalog';
import { computeLayout, fitText, fmt, unitHeights, WALL_NAMES, type RowLayout, type WallLayout } from '../model/layout';
import { wallDims } from '../model/layout';
import type { Cabinet, CabType, HandleStyle, Project, Row, Selection, WallId } from '../model/types';
import { FRONT_COLORS, HANDLE_COLORS } from '../model/defaults';
import { addCabinet, autoArrangeRow, autoFitRow, deleteCabinet, moveToWall, duplicateCabinet, findCab, moveCabinet, select, setUi, update, updateCabinet, useApp } from '../store';
import { selectIsland } from '../store';
import { Glyph } from '../views/draw';
import { viewer } from '../three/viewerApi';
import { NumberField, Segmented, Sheet, Swatches, useBackClose } from './controls';
import { Icon } from './icons';
import { Help } from './Help';

export function useLayout() {
  const p = useApp((s) => s.project);
  return useMemo(() => computeLayout(p), [p]);
}

const ROW_TITLE: Record<Row, string> = { base: 'ארונות תחתונים וגבוהים', upper: 'ארונות עליונים' };

function orderHint(w: WallLayout) {
  if (w.island) return 'משמאל לימין, מול חזיתות האי';
  if (w.startCorner && w.endCorner) return 'משמאל לימין, מפינה לפינה';
  if (w.endCorner) return 'משמאל לימין, מהקצה הפתוח עד הפינה';
  if (w.startCorner) return 'משמאל לימין, מהפינה עד הקצה';
  return 'משמאל לימין';
}

/**
 * One button that tidies a row: with gaps or an overflow it slides the cabinets together
 * (and shrinks widths if they still do not fit); with only free space it can stretch them to fit.
 */
export function ArrangeButton({ wall, r, short, label }: { wall: WallId; r: RowLayout; short?: boolean; label?: string }) {
  const gaps = r.units.some((u) => (u.cab.gap ?? 0) > 0);
  const suffix = label ? ` ${label}` : '';
  if (gaps || r.status === 'over') {
    return <button type="button" className="chipbtn" onClick={() => autoArrangeRow(wall, r.row)}><Icon name="ruler" size={16} /> {short ? 'סידור' : 'סידור אוטומטי'}{suffix}</button>;
  }
  if (r.status === 'free') {
    return <button type="button" className="chipbtn" onClick={() => autoFitRow(wall, r.row)}><Icon name="ruler" size={16} /> {short ? 'מתיחה' : 'מתיחה לרוחב הקיר'}{suffix}</button>;
  }
  return null;
}

/** Proportional bar: cabinets, fillers, tall units, free space and overflow. */
export function FitMeter({ r, wall }: { r: RowLayout; wall?: WallId }) {
  const last = r.units.length ? Math.max(...r.units.map((u) => u.u1)) : r.start;
  const span = Math.max(r.end, last) - r.start || 1;
  const pct = (v: number) => `${((v - r.start) / span) * 100}%`;
  const wid = (a: number, b: number) => `${((b - a) / span) * 100}%`;
  const f = fitText(r);
  return (
    <div className="fit">
      <div className="fit-bar" aria-hidden="true">
        {r.blocked.map((b, i) => <span key={'b' + i} className="seg-tall" style={{ insetInlineEnd: pct(b.u0), width: wid(Math.max(b.u0, r.start), Math.min(b.u1, Math.max(r.end, last))) }} />)}
        {r.units.map((u) => <span key={u.cab.id} className={u.def.empty ? 'seg-unit empty' : 'seg-unit'} style={{ insetInlineEnd: pct(u.u0), width: wid(u.u0, Math.min(u.u1, r.end)) }} />)}
        {r.units.filter((u) => u.u1 > r.end + 0.05).map((u) => <span key={'o' + u.cab.id} className="seg-over" style={{ insetInlineEnd: pct(Math.max(u.u0, r.end)), width: wid(Math.max(u.u0, r.end), u.u1) }} />)}
        {r.fillers.map((x, i) => <span key={'f' + i} className="seg-fill" style={{ insetInlineEnd: pct(x.u0), width: wid(x.u0, x.u1) }} />)}
        <span className="seg-end" style={{ insetInlineEnd: pct(r.end) }} />
      </div>
      <div className="fit-row">
        <span className={'fit-t ' + f.cls} role="status">{f.text}</span>
        {wall && <ArrangeButton wall={wall} r={r} />}
      </div>
    </div>
  );
}

function Item({ wall, row, index, cabId, project, selected }: { wall: WallId; row: Row; index: number; cabId: string; project: Project; selected: boolean }) {
  const cab = project.walls[wall][row].find((c) => c.id === cabId)!;
  const def = CATALOG[cab.type];
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: cabId });
  const ref = useRef<HTMLLIElement | null>(null);
  useEffect(() => {
    if (selected) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [selected]);
  const sel: Selection = { wall, row, id: cabId };
  return (
    <li ref={(el) => { setNodeRef(el); ref.current = el; }} className={'ci' + (selected ? ' sel' : '') + (isDragging ? ' drag' : '')}
      style={{ transform: CSS.Transform.toString(transform), transition }}>
      <button type="button" className="ci-grip" ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label={`גרירה לשינוי הסדר: ארון ${index + 1}`}>
        <Icon name="grip" size={20} />
      </button>
      <button type="button" className="ci-main" onClick={() => select(selected ? null : sel)} aria-pressed={selected}>
        <span className="ci-n">{index + 1}</span>
        <Glyph type={cab.type} dims={project.dims} handle={project.finish.handle} size={40} />
        <span className="ci-t">
          <b>{def.name}</b>
          <span>{fmt(cab.w)} ס״מ{cab.h ? ` · גובה ${fmt(cab.h)}` : ''}{cab.gap ? ` · רווח לפניו ${fmt(cab.gap)}` : ''}</span>
        </span>
      </button>
      <button type="button" className="icon-btn" aria-label={`שכפול ארון ${index + 1}`} onClick={() => duplicateCabinet(sel)}><Icon name="copy" size={20} /></button>
      <button type="button" className="icon-btn danger" aria-label={`מחיקת ארון ${index + 1}`} onClick={() => deleteCabinet(sel)}><Icon name="trash" size={20} /></button>
    </li>
  );
}

function RowList({ w, r, project }: { w: WallLayout; r: RowLayout; project: Project }) {
  const sel = useApp((s) => s.sel);
  const [adding, setAdding] = useState(false);
  const list = project.walls[w.id][r.row];
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = list.findIndex((c) => c.id === e.active.id), to = list.findIndex((c) => c.id === e.over!.id);
    if (from >= 0 && to >= 0) moveCabinet(w.id, r.row, from, to);
  };
  return (
    <section className="rowgrp" aria-label={ROW_TITLE[r.row]}>
      <div className="rowgrp-h">
        <h3>{ROW_TITLE[r.row]} <Help text="הפס מראה איך הארונות ממלאים את הקיר: ירוק כשמתאים בדיוק, כתום כשנשאר מקום, אדום כשחורגים." /></h3>
        <span className="mute">{orderHint(w)}</span>
      </div>
      <FitMeter r={r} wall={w.id} />
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onEnd}>
        <SortableContext items={list.map((c) => c.id)} strategy={verticalListSortingStrategy}>
          <ol className="clist">
            {list.map((c, i) => <Item key={c.id} wall={w.id} row={r.row} index={i} cabId={c.id} project={project} selected={sel?.id === c.id} />)}
          </ol>
        </SortableContext>
      </DndContext>
      <button type="button" className="btn add" onClick={() => setAdding(true)}><Icon name="plus" size={20} /> הוספת ארון {r.row === 'base' ? 'תחתון או גבוה' : 'עליון'}</button>
      {adding && (
        <Sheet title={`הוספת ארון · ${WALL_NAMES[w.id]}`} onClose={() => setAdding(false)}>
          <TypeGrid row={r.row} current={null} project={project} onPick={(t) => { addCabinet(w.id, r.row, t); setAdding(false); }} />
        </Sheet>
      )}
    </section>
  );
}

export function TypeGrid({ row, current, project, onPick, compact }: { row: Row; current: CabType | null; project: Project; onPick: (t: CabType) => void; compact?: boolean }) {
  const groups: [string, CabDef[]][] = row === 'base' ? [['תחתונים', BASE_TYPES], ['גבוהים', TALL_TYPES]] : [['עליונים', UPPER_TYPES]];
  return (
    <div className={compact ? 'tgrid compact' : 'tgrid'}>
      {groups.map(([name, defs]) => (
        <div key={name} className="tgroup" role="group" aria-label={name}>
          {!compact && <h4>{name}</h4>}
          <div className="tg-items">
            {defs.map((d) => (
              <button type="button" key={d.id} className={'tg' + (d.id === current ? ' on' : '')} aria-pressed={d.id === current} onClick={() => onPick(d.id)}>
                <Glyph type={d.id} dims={project.dims} handle={project.finish.handle} size={compact ? 38 : 52} />
                <span>{compact ? d.short : d.name}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function WallTabs({ value, onChange, layout }: { value: WallId; onChange: (w: WallId) => void; layout: ReturnType<typeof computeLayout> }) {
  return (
    <div className="walltabs" role="tablist" aria-label="קיר">
      {layout.walls.map((w) => {
        const bad = w.base.status === 'over' || w.upper.status === 'over';
        return (
          <button key={w.id} type="button" role="tab" aria-selected={w.id === value} className={w.id === value ? 'on' : ''} onClick={() => onChange(w.id)}>
            {WALL_NAMES[w.id]} <span className="mute">{fmt(w.wall.length)}</span>{bad && <span className="dot-bad" aria-label="חריגה" />}
          </button>
        );
      })}
    </div>
  );
}

export function CabinetsPanel() {
  const project = useApp((s) => s.project);
  const editWall = useApp((s) => s.editWall);
  const layout = useLayout();
  const w = layout.walls.find((x) => x.id === editWall) ?? layout.walls[0];
  return (
    <div className="panel-body">
      <WallTabs value={w.id} onChange={(id) => { setUi({ editWall: id, elevWall: id }); select(null); }} layout={layout} />
      <div className="wall-len">
        <NumberField label={`אורך ${WALL_NAMES[w.id]}`} value={w.wall.length} min={60} max={1200} step={1}
          onChange={(v) => update((p) => { p.walls[w.id].length = v; }, 'len' + w.id)} />
      </div>
      <RowList w={w} r={w.base} project={project} />
      {!w.island && <RowList w={w} r={w.upper} project={project} />}
      {layout.warnings.length > 0 && (
        <div className="warns" role="note">
          <Icon name="warn" size={20} />
          <ul>{layout.warnings.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </div>
      )}
    </div>
  );
}

/** Floating editor over the 3D view for the selected cabinet. */
let swipeY: number | null = null;
const swipeStart = (e: React.PointerEvent) => { swipeY = e.clientY; };
const swipeEnd = (e: React.PointerEvent) => {
  // swipe down on the header closes the editor
  if (swipeY !== null && e.clientY - swipeY > 50) select(null);
  swipeY = null;
};

export function CabinetPopover() {
  const sel = useApp((s) => s.sel);
  useBackClose(() => select(null), !!sel);
  // tell the 3D view how much of it is covered, so the selected cabinet stays visible
  const popRef = useRef<HTMLDivElement | null>(null);
  const hasPop = !!sel;
  useEffect(() => {
    const el = popRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const h = el.offsetHeight + 8;
      if (Math.abs(h - viewer.bottomInset) > 2) { viewer.bottomInset = h; viewer.invalidate?.(); useApp.setState({ popH: h }); }
    });
    ro.observe(el);
    return () => { ro.disconnect(); viewer.bottomInset = 0; viewer.invalidate?.(); useApp.setState({ popH: 0 }); };
  }, [hasPop]);
  const project = useApp((s) => s.project);
  const layout = useLayout();
  const cab = findCab(project, sel);
  if (!sel || !cab) return null;
  const def = CATALOG[cab.type];
  const list = project.walls[sel.wall][sel.row];
  const i = list.findIndex((c) => c.id === cab.id);
  const wl = layout.walls.find((w) => w.id === sel.wall);
  const [h0, h1] = unitHeights(def, cab, project.dims);
  const hasH = def.group !== 'base' && !def.empty;
  // this wall's (or island's) own measurements
  const wd = wallDims(project, sel.wall);
  const isl = sel.wall === 'I' || sel.wall === 'J';
  const defH = def.group === 'tall' ? project.dims.upperTop : def.shortUpper ? project.dims.shortHeight : project.dims.upperTop - project.dims.upperBottom;
  const curH = def.group === 'tall' ? h1 : h1 - h0;
  const row = wl ? (sel.row === 'base' ? wl.base : wl.upper) : null;
  return (
    <div className="pop" role="dialog" aria-label="עריכת ארון" ref={popRef}>
      <div className="pop-h" onPointerDown={swipeStart} onPointerUp={swipeEnd}>
        <span className="grabber" aria-hidden="true" />
        <b>{WALL_NAMES[sel.wall]} · {sel.row === 'base' ? (def.tall ? 'גבוה' : 'תחתון') : 'עליון'} · ארון {i + 1}</b>
        {row && <span className={'fit-t ' + fitText(row).cls}>{fitText(row).text}</span>}
        {row && <ArrangeButton wall={sel.wall} r={row} short />}
        <button type="button" className="icon-btn" aria-label="סגירה" onClick={() => select(null)}><Icon name="close" /></button>
      </div>
      {/* the scrolling lives inside: a scrolling .pop makes phones stop drawing the 3D above it */}
      <div className="pop-s">
      <TypeGrid row={sel.row} current={cab.type} project={project} compact onPick={(t) => updateCabinet(sel, { type: t })} />
      <div className="pop-f">
        <NumberField compact label="רוחב" value={cab.w} min={10} max={400} step={1} onChange={(v) => updateCabinet(sel, { w: v }, 'w' + cab.id)} />
        {hasH && (
          <NumberField compact label="גובה" value={curH} min={def.group === 'tall' ? 120 : 15} max={def.group === 'tall' ? Math.max(project.room.ceiling, 240) : 150} step={1}
            onChange={(v) => updateCabinet(sel, { h: v === defH ? undefined : v }, 'h' + cab.id)} />
        )}
        {/* base cabinets stand under the counter: their height is the counter's, the same for all of them */}
        {def.group === 'base' && (
          <NumberField compact label="גובה" hint={isl ? ' (גובה המשטח של האי)' : ' (גובה המשטח בקיר הזה)'} value={wd.counterTop} min={70} max={115} step={1}
            onChange={(v) => update((p) => { p.walls[sel.wall].counterTop = v; }, 'ctop' + sel.wall)} />
        )}
        {/* depth (front to wall): the same for the whole row of this wall (or island) */}
        <NumberField compact label="עומק" hint={sel.row === 'upper' ? ' (לכל העליונים)' : isl ? ' (של האי)' : ' (של הקיר הזה)'}
          value={sel.row === 'upper' ? project.dims.upperDepth : wd.baseDepth} min={sel.row === 'upper' ? 20 : 30} max={sel.row === 'upper' ? 60 : 120} step={1}
          onChange={(v) => update((p) => { if (sel.row === 'upper') p.dims.upperDepth = v; else p.walls[sel.wall].baseDepth = v; }, 'depth' + sel.row + sel.wall)} />
        {sel.row === 'base' && (project.walls[sel.wall].counterTop !== undefined || project.walls[sel.wall].baseDepth !== undefined) && (
          <button type="button" className="linkish small-l" onClick={() => update((p) => {
            const w = p.walls[sel.wall];
            for (const id of ['A', 'B', 'C', 'I', 'J'] as const) { if (w.counterTop !== undefined) p.walls[id].counterTop = w.counterTop; if (w.baseDepth !== undefined) p.walls[id].baseDepth = w.baseDepth; }
          })}>להחיל את הגובה והעומק על כל הקירות</button>
        )}
        <div className="pop-a">
          <button type="button" className="icon-btn" disabled={i <= 0} aria-label="הזזה שמאלה" title="הזזה שמאלה" onClick={() => moveCabinet(sel.wall, sel.row, i, i - 1)}><Icon name="arrowL" /></button>
          <button type="button" className="icon-btn" disabled={i >= list.length - 1} aria-label="הזזה ימינה" title="הזזה ימינה" onClick={() => moveCabinet(sel.wall, sel.row, i, i + 1)}><Icon name="arrowR" /></button>
          <button type="button" className="icon-btn" aria-label="שכפול" title="שכפול" onClick={() => duplicateCabinet(sel)}><Icon name="copy" /></button>
          <button type="button" className="btn sm danger" aria-label="מחיקה" title="מחיקה" onClick={() => deleteCabinet(sel)}><Icon name="trash" size={18} /> הסרה</button>
        </div>
      </div>
      {(sel.wall === 'I' || sel.wall === 'J') && (
        <button type="button" className="btn isl-open" onClick={() => selectIsland(sel.wall as 'I' | 'J')}><Icon name="settings" size={18} /> אפשרויות האי: להזיז, לסובב, צורה וכיסאות</button>
      )}
      <MoveToWall sel={sel} />
      <CabinetStyle sel={sel} />
      </div>
    </div>
  );
}

/** Send the cabinet to another wall (to the end of the same row there). */
function MoveToWall({ sel }: { sel: Selection }) {
  const layout = useLayout();
  const targets = layout.walls.filter((w) => w.id !== sel.wall && !(sel.row === 'upper' && w.island));
  if (!targets.length) return null;
  return (
    <div className="cs-row move-wall">
      <span className="lab">העברה ל</span>
      {targets.map((w) => <button key={w.id} type="button" className="chipbtn" onClick={() => moveToWall(sel, w.id)}>{WALL_NAMES[w.id]}</button>)}
    </div>
  );
}

/** Per-cabinet design: its own colour, handles, sink and cooktop options. */
function CabinetStyle({ sel }: { sel: Selection }) {
  const project = useApp((s) => s.project);
  const [open, setOpen] = useState(false);
  const [cat, setCat] = useState(false);
  const cab = findCab(project, sel);
  if (!cab) return null;
  const def = CATALOG[cab.type];
  if (def.empty) return null;
  const f = project.finish;
  const custom = cab.color || cab.handle || cab.handleColor || cab.sink || cab.sinkColor || cab.tap || cab.hob;
  const set = (patch: Partial<Cabinet>, key?: string) => updateCabinet(sel, patch, key);
  return (
    <div className="cstyle">
      <button type="button" className="linkish" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="palette" size={18} /> עיצוב הארון הזה {custom ? <span className="tag-on">מותאם</span> : null}
      </button>
      {open && (
        <div className="cstyle-b">
          <div className="cs-row">
            <span className="lab">צבע</span>
            <button type="button" className={'chipbtn' + (!cab.color ? ' on' : '')} onClick={() => set({ color: undefined })}>כמו המטבח</button>
            <Swatches label="צבע הארון" items={FRONT_COLORS} value={cab.color ?? ''} custom onChange={(hex) => set({ color: hex }, 'col' + cab.id)} />
            <button type="button" className="chipbtn" onClick={() => setCat(true)}><Icon name="palette" size={16} /> קטלוג</button>
            {cat && <CatalogSheet kind="front" current={cab.color} onPick={(i) => set({ color: i.hex })} onClose={() => setCat(false)} />}
          </div>
          {!def.empty && (
            <div className="cs-row">
              <span className="lab">ידית</span>
              <Segmented small label="ידית לארון הזה" value={cab.handle ?? 'inherit'} onChange={(v) => set({ handle: v === 'inherit' ? undefined : (v as HandleStyle) })}
                options={[{ value: 'inherit', label: 'כמו המטבח' }, { value: 'bar', label: 'מוט' }, { value: 'profile', label: 'פרופיל' }, { value: 'none', label: 'בלי' }]} />
            </div>
          )}
          {(cab.handle ?? f.handle) !== 'none' && (
            <div className="cs-row">
              <span className="lab">צבע ידית</span>
              <button type="button" className={'chipbtn' + (!cab.handleColor ? ' on' : '')} onClick={() => set({ handleColor: undefined })}>כמו המטבח</button>
              <Swatches label="צבע הידית" items={HANDLE_COLORS} value={cab.handleColor ?? ''} custom onChange={(hex) => set({ handleColor: hex }, 'hc' + cab.id)} />
            </div>
          )}
          {def.sink && (
            <>
              <div className="cs-row">
                <span className="lab">כיור</span>
                <Segmented small label="סוג כיור" value={cab.sink ?? 'single'} onChange={(v) => set({ sink: v === 'single' ? undefined : v })}
                  options={[{ value: 'single', label: 'קערה אחת' }, { value: 'double', label: 'שתי קערות' }]} />
              </div>
              <div className="cs-row">
                <span className="lab">צבע כיור</span>
                <Segmented small label="צבע הכיור" value={cab.sinkColor ?? 'steel'} onChange={(v) => set({ sinkColor: v === 'steel' ? undefined : v })}
                  options={[{ value: 'steel', label: 'נירוסטה' }, { value: 'black', label: 'גרניט שחור' }, { value: 'white', label: 'גרניט לבן' }]} />
              </div>
              <div className="cs-row">
                <span className="lab">ברז</span>
                <Segmented small label="צבע הברז" value={cab.tap ?? 'steel'} onChange={(v) => set({ tap: v === 'steel' ? undefined : v })}
                  options={[{ value: 'steel', label: 'כרום' }, { value: 'black', label: 'שחור' }, { value: 'gold', label: 'זהב' }]} />
              </div>
            </>
          )}
          {def.hob && (
            <div className="cs-row">
              <span className="lab">כיריים</span>
              <Segmented small label="סוג כיריים" value={cab.hob ?? 'gas'} onChange={(v) => set({ hob: v === 'gas' ? undefined : v })}
                options={[{ value: 'gas', label: 'גז' }, { value: 'induction', label: 'אינדוקציה' }]} />
            </div>
          )}
          {custom && <button type="button" className="btn sm" onClick={() => set({ color: undefined, handle: undefined, handleColor: undefined, sink: undefined, sinkColor: undefined, tap: undefined, hob: undefined })}>החזרת הכול לברירת המחדל</button>}
        </div>
      )}
    </div>
  );
}
