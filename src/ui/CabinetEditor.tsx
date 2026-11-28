import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BASE_TYPES, CATALOG, TALL_TYPES, UPPER_TYPES, type CabDef } from '../model/catalog';
import { computeLayout, fitText, fmt, unitHeights, WALL_NAMES, type RowLayout, type WallLayout } from '../model/layout';
import type { CabType, Project, Row, Selection, WallId } from '../model/types';
import { addCabinet, deleteCabinet, duplicateCabinet, findCab, moveCabinet, select, setUi, update, updateCabinet, useApp } from '../store';
import { Glyph } from '../views/draw';
import { NumberField, Sheet } from './controls';
import { Icon } from './icons';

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

/** Proportional bar: cabinets, fillers, tall units, free space and overflow. */
export function FitMeter({ r }: { r: RowLayout }) {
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
      <span className={'fit-t ' + f.cls} role="status">{f.text}</span>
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
          <span>{fmt(cab.w)} ס״מ{cab.h ? ` · גובה ${fmt(cab.h)}` : ''}</span>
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
        <h3>{ROW_TITLE[r.row]}</h3>
        <span className="mute">{orderHint(w)}</span>
      </div>
      <FitMeter r={r} />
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
export function CabinetPopover() {
  const sel = useApp((s) => s.sel);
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
  const defH = def.group === 'tall' ? project.dims.upperTop : def.shortUpper ? project.dims.shortHeight : project.dims.upperTop - project.dims.upperBottom;
  const curH = def.group === 'tall' ? h1 : h1 - h0;
  const row = wl ? (sel.row === 'base' ? wl.base : wl.upper) : null;
  return (
    <div className="pop" role="dialog" aria-label="עריכת ארון">
      <div className="pop-h">
        <b>{WALL_NAMES[sel.wall]} · {sel.row === 'base' ? (def.tall ? 'גבוה' : 'תחתון') : 'עליון'} · ארון {i + 1}</b>
        {row && <span className={'fit-t ' + fitText(row).cls}>{fitText(row).text}</span>}
        <button type="button" className="icon-btn" aria-label="סגירה" onClick={() => select(null)}><Icon name="close" /></button>
      </div>
      <TypeGrid row={sel.row} current={cab.type} project={project} compact onPick={(t) => updateCabinet(sel, { type: t })} />
      <div className="pop-f">
        <NumberField compact label="רוחב" value={cab.w} min={10} max={400} step={0.5} onChange={(v) => updateCabinet(sel, { w: v }, 'w' + cab.id)} />
        {hasH && (
          <NumberField compact label="גובה" value={curH} min={def.group === 'tall' ? 120 : 15} max={def.group === 'tall' ? Math.max(project.room.ceiling, 240) : 150} step={1}
            onChange={(v) => updateCabinet(sel, { h: v === defH ? undefined : v }, 'h' + cab.id)} />
        )}
        <div className="pop-a">
          <button type="button" className="icon-btn" disabled={i <= 0} aria-label="הזזה שמאלה" title="הזזה שמאלה" onClick={() => moveCabinet(sel.wall, sel.row, i, i - 1)}><Icon name="arrowL" /></button>
          <button type="button" className="icon-btn" disabled={i >= list.length - 1} aria-label="הזזה ימינה" title="הזזה ימינה" onClick={() => moveCabinet(sel.wall, sel.row, i, i + 1)}><Icon name="arrowR" /></button>
          <button type="button" className="icon-btn" aria-label="שכפול" title="שכפול" onClick={() => duplicateCabinet(sel)}><Icon name="copy" /></button>
          <button type="button" className="icon-btn danger" aria-label="מחיקה" title="מחיקה" onClick={() => deleteCabinet(sel)}><Icon name="trash" /></button>
        </div>
      </div>
    </div>
  );
}
