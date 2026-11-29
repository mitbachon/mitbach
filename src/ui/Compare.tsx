import { useEffect, useMemo, useState } from 'react';
import { SHAPE_NAMES } from '../model/defaults';
import { COUNTER_NAMES, FLOOR_NAMES, HANDLE_NAMES, SPLASH_NAMES } from '../model/describe';
import { computeLayout, fmt, WALL_NAMES } from '../model/layout';
import { normalizeProject } from '../model/normalize';
import type { Project } from '../model/types';
import { storage } from '../lib/storage';
import { openProject, useApp } from '../store';
import { PlanDrawing } from '../views/drawings';
import { Sheet } from './controls';

interface Row { label: string; a: React.ReactNode; b: React.ReactNode; same: boolean }

function rows(a: Project, b: Project): Row[] {
  const la = computeLayout(a), lb = computeLayout(b);
  const out: Row[] = [];
  const add = (label: string, va: string, vb: string, na?: React.ReactNode, nb?: React.ReactNode) => out.push({ label, a: na ?? va, b: nb ?? vb, same: va === vb });
  const islands = (p: Project) => (p.room.shape === 'parallel' || !p.room.island.enabled ? 'בלי' : p.room.island2.enabled ? 'שני איים' : 'אי אחד');
  add('צורה', SHAPE_NAMES[a.room.shape], SHAPE_NAMES[b.room.shape]);
  add('איים', islands(a), islands(b));
  const ids = [...new Set([...la.walls, ...lb.walls].map((w) => w.id))];
  for (const id of ids) {
    const wa = la.walls.find((w) => w.id === id), wb = lb.walls.find((w) => w.id === id);
    const txt = (w: typeof wa) => (w ? `${fmt(w.wall.length)} ס״מ · ${w.base.units.length} תחתונים${w.island ? '' : ` · ${w.upper.units.filter((u) => !u.def.empty).length} עליונים`}` : '—');
    add(WALL_NAMES[id], txt(wa), txt(wb));
  }
  const count = (l: typeof la) => l.walls.reduce((s, w) => s + w.base.units.length + w.upper.units.filter((u) => !u.def.empty).length, 0);
  add('סה״כ ארונות', String(count(la)), String(count(lb)));
  const sw = (hex: string, name: string) => <span className="cmp-sw"><i style={{ background: hex }} />{name}</span>;
  add('חזיתות', a.finish.front + a.finish.gloss, b.finish.front + b.finish.gloss, sw(a.finish.front, `${a.finish.frontName}${a.finish.gloss ? ', מבריק' : ''}`), sw(b.finish.front, `${b.finish.frontName}${b.finish.gloss ? ', מבריק' : ''}`));
  add('ידיות', HANDLE_NAMES[a.finish.handle] + a.finish.handleColor, HANDLE_NAMES[b.finish.handle] + b.finish.handleColor,
    a.finish.handle === 'none' ? HANDLE_NAMES.none : sw(a.finish.handleColor, HANDLE_NAMES[a.finish.handle]), b.finish.handle === 'none' ? HANDLE_NAMES.none : sw(b.finish.handleColor, HANDLE_NAMES[b.finish.handle]));
  add('משטח', COUNTER_NAMES[a.finish.counter], COUNTER_NAMES[b.finish.counter]);
  add('חיפוי', SPLASH_NAMES[a.finish.splash], SPLASH_NAMES[b.finish.splash]);
  add('רצפה', FLOOR_NAMES[a.finish.floor], FLOOR_NAMES[b.finish.floor]);
  add('גובה משטח', `${a.dims.counterTop} ס״מ`, `${b.dims.counterTop} ס״מ`);
  const warn = (l: typeof la) => (l.warnings.length ? `${l.warnings.length} הערות` : 'הכול מתאים');
  add('התאמה לקירות', warn(la), warn(lb));
  return out;
}

/** Two kitchens side by side: picture, plan and every difference. */
export function CompareSheet({ ids, onClose }: { ids: [string, string]; onClose: () => void }) {
  const thumbs = useApp((s) => s.thumbs);
  const [pa, setPa] = useState<Project | null>(null);
  const [pb, setPb] = useState<Project | null>(null);
  const [onlyDiff, setOnlyDiff] = useState(true);
  useEffect(() => {
    void storage.project(ids[0]).then((x) => setPa(x ? normalizeProject(x) : null));
    void storage.project(ids[1]).then((x) => setPb(x ? normalizeProject(x) : null));
  }, [ids]);
  const table = useMemo(() => (pa && pb ? rows(pa, pb) : []), [pa, pb]);
  const la = useMemo(() => (pa ? computeLayout(pa) : null), [pa]);
  const lb = useMemo(() => (pb ? computeLayout(pb) : null), [pb]);
  const shown = onlyDiff ? table.filter((r) => !r.same) : table;
  return (
    <Sheet title="השוואה בין מטבחים" onClose={onClose} wide>
      {!pa || !pb || !la || !lb ? <p className="mute">טוען…</p> : (
        <>
          <div className="cmp-cols">
            {[[pa, la, ids[0]], [pb, lb, ids[1]]].map(([p, l, id]) => {
              const pr = p as Project;
              return (
                <div key={id as string} className="cmp-col">
                  <b className="cmp-name">{pr.name}</b>
                  <div className="cmp-img">{thumbs[id as string] ? <img src={thumbs[id as string]} alt={`תמונה של ${pr.name}`} /> : <span className="mute small">אין עדיין תמונה. היא נוצרת כשעובדים על המטבח.</span>}</div>
                  <div className="cmp-plan"><PlanDrawing p={pr} layout={l as ReturnType<typeof computeLayout>} fs={14} /></div>
                  <button type="button" className="btn sm" onClick={() => { onClose(); void openProject(id as string); }}>פתיחה</button>
                </div>
              );
            })}
          </div>
          <div className="cmp-h">
            <h3>{onlyDiff ? `ההבדלים (${shown.length})` : 'כל הפרטים'}</h3>
            <button type="button" className="linkish" onClick={() => setOnlyDiff(!onlyDiff)}>{onlyDiff ? 'הצגת הכול' : 'רק ההבדלים'}</button>
          </div>
          {shown.length === 0 ? <p className="mute">אין הבדלים בפרטים העיקריים.</p> : (
            <table className="cut cmp-t">
              <thead><tr><th /><th>{pa.name}</th><th>{pb.name}</th></tr></thead>
              <tbody>{shown.map((r) => <tr key={r.label} className={r.same ? '' : 'diff'}><th>{r.label}</th><td>{r.a}</td><td>{r.b}</td></tr>)}</tbody>
            </table>
          )}
        </>
      )}
    </Sheet>
  );
}
