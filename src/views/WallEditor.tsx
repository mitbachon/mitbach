/**
 * The main editor: one wall at a time, drawn flat (light and fast on any phone).
 * "+" buttons sit in every free space; tap a cabinet to edit it, drag it sideways to move it.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { BASE_TYPES, CATALOG, TALL_TYPES, UPPER_TYPES, type CabDef } from '../model/catalog';
import { fmt, WALL_NAMES, type WallLayout } from '../model/layout';
import { freeSlots, placeCabinet, type Slot } from '../model/placement';
import type { CabType, Project, Row, Selection, WallId } from '../model/types';
import { addInSlot, addOpening, applyPlacement, select, selectOpening, setUi, toast, updateOpening, useApp } from '../store';
import { ArrangeButton, useLayout, WallTabs } from '../ui/CabinetEditor';
import { Sheet } from '../ui/controls';
import { Icon } from '../ui/icons';
import { Glyph } from './draw';
import { elevationBox, WallElevation } from './drawings';

const isNarrow = () => typeof matchMedia !== 'undefined' && matchMedia('(max-width: 700px)').matches;

function useNarrow() {
  const [n, setN] = useState(isNarrow);
  useEffect(() => {
    const mq = matchMedia('(max-width: 700px)');
    const f = () => setN(mq.matches);
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, []);
  return n;
}

interface AddTarget { wall: WallId; row: Row; slot: Slot }

const GROUPS: { row: Row; title: string; defs: CabDef[] }[] = [
  { row: 'base', title: 'ארונות תחתונים', defs: BASE_TYPES },
  { row: 'base', title: 'גבוהים ומכשירים', defs: TALL_TYPES },
  { row: 'upper', title: 'ארונות עליונים ומדפים', defs: UPPER_TYPES },
];

function AddSheet({ target, onClose }: { target: AddTarget; onClose: () => void }) {
  const project = useApp((s) => s.project);
  const room = target.slot.u1 - target.slot.u0;
  const groups = GROUPS.filter((g) => g.row === target.row);
  const pick = (t: CabType) => { addInSlot(target.wall, target.row, t, target.slot); onClose(); };
  return (
    <Sheet title={target.row === 'base' ? 'מה להוסיף למטה?' : 'מה להוסיף למעלה?'} onClose={onClose}>
      <p className="mute small">יש כאן מקום של {fmt(room)} ס״מ. הארון יתאים את עצמו למקום.</p>
      {groups.map((g) => (
        <div key={g.title} className="tgroup">
          <h4>{g.title}</h4>
          <div className="tg-items">
            {g.defs.filter((d) => !d.empty).map((d) => {
              const w = room >= d.minW ? Math.min(d.defW, room) : d.defW;
              const tight = room < d.minW;
              return (
                <button type="button" key={d.id} className={'tg' + (tight ? ' tight' : '')} onClick={() => pick(d.id)}>
                  <Glyph type={d.id} dims={project.dims} handle={project.finish.handle} size={52} />
                  <span>{d.name}</span>
                  <span className="tg-w">{tight ? `צריך ${d.minW}+` : `${fmt(w)} ס״מ`}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </Sheet>
  );
}

/** Where the "+" buttons go: every free space of each row, as % of the drawing. */
function slotButtons(p: Project, w: WallLayout, fs: number) {
  const { x0, x1, top, bottom } = elevationBox(p, w, fs);
  const d = p.dims;
  const W = x1 - x0, H = top + bottom;
  const rows: { row: Row; h: number }[] = [{ row: 'base', h: (d.plinth + d.counterTop) / 2 }];
  if (!w.island) rows.push({ row: 'upper', h: (d.upperBottom + d.upperTop) / 2 });
  const out: { key: string; row: Row; slot: Slot; left: number; top: number; wide: boolean }[] = [];
  for (const { row, h } of rows) {
    const r = row === 'base' ? w.base : w.upper;
    for (const s of freeSlots(r, 10)) {
      const xc = (s.u0 + s.u1) / 2;
      out.push({ key: row + s.u0, row, slot: s, left: ((xc - x0) / W) * 100, top: ((top - h) / H) * 100, wide: s.u1 - s.u0 >= 55 });
    }
  }
  return out;
}

export default function WallEditor() {
  const p = useApp((s) => s.project);
  const wallId = useApp((s) => s.elevWall);
  const sel = useApp((s) => s.sel);
  const selOp = useApp((s) => s.selOp);
  const layout = useLayout();
  const w = layout.walls.find((x) => x.id === wallId) ?? layout.walls[0];
  const narrow = useNarrow();
  const span = w.wall.length + 160;
  const fs = narrow ? Math.min(16, Math.max(9, span / 34)) : Math.max(9, span / 60);
  const slots = useMemo(() => slotButtons(p, w, fs), [p, w, fs]);
  const [adding, setAdding] = useState<AddTarget | null>(null);
  const [dragId, setDragId] = useState<string | undefined>();
  const wrap = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const popH = useApp((s) => (s.sel || s.selOp ? s.popH : 0));
  // the whole wall always fits: as wide as possible within the free width and height
  const box = elevationBox(p, w, fs);
  const ratio = (box.x1 - box.x0) / (box.top + box.bottom);
  const [room, setRoom] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setRoom({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const availH = Math.max(150, room.h - popH);
  const drawW = room.w ? Math.min(room.w - 16, availH * ratio) : undefined;

  // ---------------------------------------------------------------- drag a cabinet sideways
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let start: { x: number; y: number; id: string; row: Row; grab: number; base: Project; pid: number; op?: { offset: number; sill: number; window: boolean } } | null = null;
    let moved = false;
    let lastX = NaN;
    const toCm = (clientX: number, clientY = 0) => {
      const svg = el.querySelector('svg');
      const m = svg?.getScreenCTM();
      if (!svg || !m) return NaN;
      const pt = svg.createSVGPoint();
      pt.x = clientX; pt.y = clientY;
      const r = pt.matrixTransform(m.inverse());
      return clientY ? -r.y : r.x;
    };
    const down = (e: PointerEvent) => {
      const og = (e.target as Element).closest('[data-op]');
      if (og) {
        const id = og.getAttribute('data-op')!;
        const o = useApp.getState().project.walls[w.id].openings.find((x) => x.id === id);
        if (!o) return;
        start = { x: e.clientX, y: e.clientY, id, row: 'base', grab: toCm(e.clientX) - o.offset, base: useApp.getState().project, pid: e.pointerId, op: { offset: o.offset, sill: o.sill, window: o.kind === 'window' } };
        moved = false;
        lastX = NaN;
        return;
      }
      const g = (e.target as Element).closest('[data-cab]');
      if (!g) return;
      const id = g.getAttribute('data-cab')!, row = g.getAttribute('data-row') as Row;
      const lw = useApp.getState();
      const unit = (row === 'base' ? w.base : w.upper).units.find((u) => u.cab.id === id);
      if (!unit) return;
      start = { x: e.clientX, y: e.clientY, id, row, grab: toCm(e.clientX) - unit.u0, base: lw.project, pid: e.pointerId };
      moved = false;
      lastX = NaN;
    };
    const move = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.pid) return;
      if (!moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 8) return;
      if (!moved) {
        moved = true;
        setDragId(start.id);
        el.setPointerCapture?.(e.pointerId);
        try { navigator.vibrate?.(10); } catch { /* not supported */ }
      }
      e.preventDefault();
      if (start.op) {
        // windows move sideways and up/down, doors only sideways (5 cm steps)
        const dx = toCm(e.clientX) - toCm(start.x);
        const dy = start.op.window ? toCm(0, e.clientY) - toCm(0, start.y) : 0;
        const offset = Math.round((start.op.offset + dx) / 5) * 5, sill = Math.round((start.op.sill + dy) / 5) * 5;
        if (offset + sill * 1000 === lastX) return;
        lastX = offset + sill * 1000;
        updateOpening({ wall: w.id, id: start.id }, { offset, sill }, 'opdrag' + start.id);
        return;
      }
      const x = Math.round(toCm(e.clientX) - start.grab);
      if (!Number.isFinite(x) || x === lastX) return;
      lastX = x;
      const s: Selection = { wall: w.id, row: start.row, id: start.id };
      applyPlacement(placeCabinet(start.base, s, w.id, x), s, 'wdrag' + start.id);
    };
    const end = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.pid) return;
      const s = start;
      start = null;
      if (moved) {
        setDragId(undefined);
        if (useApp.getState().project !== s.base) toast(s.op ? 'הוזז' : 'הארון הוזז', true);
      } else if (s.op) selectOpening({ wall: w.id, id: s.id });
    };
    const cancel = () => { if (start && moved) setDragId(undefined); start = null; };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move, { passive: false });
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', cancel);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', end);
      el.removeEventListener('pointercancel', cancel);
    };
  }, [w]);

  const onPick = (row: Row, id: string) => {
    if (dragId) return;
    select(sel?.id === id ? null : { wall: w.id, row, id });
  };

  return (
    <div className="view2d wall-ed">
      <div className="view2d-bar" data-tour="walls">
        <WallTabs value={w.id} layout={layout} onChange={(id) => { setUi({ elevWall: id, editWall: id }); select(null); }} />
      </div>
      <div className="we-tools">
        <span className="we-fit">
          {w.base.units.length > 0 && <ArrangeButton wall={w.id} r={w.base} short label="למטה" />}
          {!w.island && w.upper.units.length > 0 && <ArrangeButton wall={w.id} r={w.upper} short label="למעלה" />}
        </span>
        {!w.island && (
          <span className="we-add-o">
            <button type="button" className="chipbtn" onClick={() => addOpening(w.id, 'window')}><Icon name="window" size={16} /> + חלון</button>
            <button type="button" className="chipbtn" onClick={() => addOpening(w.id, 'door')}><Icon name="door" size={16} /> + דלת</button>
          </span>
        )}
      </div>
      <div className="we-area" ref={area}>
      <div className="we-draw" ref={wrap} style={drawW ? { width: drawW } : undefined}>
        <WallElevation p={p} w={w} fs={fs} selectedId={sel?.id ?? selOp?.id} onPick={onPick} onPickOpening={() => {}} draggingId={dragId} />
        <div className="we-slots" aria-label="מקומות פנויים">
          {!dragId && slots.map((s) => (
            <button key={s.key} type="button" className={'slot-plus' + (s.wide ? ' wide' : '')} style={{ left: `${s.left}%`, top: `${s.top}%` }}
              aria-label={`הוספה ${s.row === 'base' ? 'למטה' : 'למעלה'} במקום של ${fmt(s.slot.u1 - s.slot.u0)} ס״מ`}
              onClick={() => setAdding({ wall: w.id, row: s.row, slot: s.slot })}>
              <Icon name="plus" size={22} />{s.wide && <span>{fmt(s.slot.u1 - s.slot.u0)}</span>}
            </button>
          ))}
        </div>
      </div>
      </div>
      <p className="mute small view2d-note">
        {w.base.units.length + w.upper.units.length === 0
          ? 'הקיר ריק. לוחצים על + כדי להוסיף ארון.'
          : 'לוחצים על + כדי להוסיף. לוחצים על ארון כדי לשנות אותו, וגוררים אותו הצידה כדי להזיז.'}
        {' '}{WALL_NAMES[w.id]} · {fmt(w.wall.length)} ס״מ
      </p>
      {adding && <AddSheet target={adding} onClose={() => setAdding(null)} />}
    </div>
  );
}

export { CATALOG };
