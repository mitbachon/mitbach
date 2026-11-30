import { BASE_TYPES, TALL_TYPES, UPPER_TYPES, type CabDef } from '../model/catalog';
import { fmt } from '../model/layout';
import type { CabType, Row } from '../model/types';
import { addInSlot, addOpening, useApp, type AddTarget } from '../store';
import { Icon } from './icons';
import { Glyph } from '../views/draw';
import { Sheet } from './controls';


const GROUPS: { row: Row; title: string; defs: CabDef[] }[] = [
  { row: 'base', title: 'ארונות תחתונים', defs: BASE_TYPES },
  { row: 'base', title: 'גבוהים ומכשירים', defs: TALL_TYPES },
  { row: 'upper', title: 'ארונות עליונים ומדפים', defs: UPPER_TYPES },
];

function AddSheetInner({ target, onClose }: { target: AddTarget; onClose: () => void }) {
  const project = useApp((s) => s.project);
  const room = target.slot.u1 - target.slot.u0;
  const groups = GROUPS.filter((g) => g.row === target.row);
  const pick = (t: CabType) => { addInSlot(target.wall, target.row, t, target.slot, target.grow); onClose(); };
  return (
    <Sheet title={target.row === 'base' ? 'מה להוסיף למטה?' : 'מה להוסיף למעלה?'} onClose={onClose}>
      {target.grow
        ? <p className="mute small">הקיר מלא. הקיר יתארך בדיוק ברוחב הארון שתבחרו (אפשר לשנות את האורך גם בלשונית ״חדר״).</p>
        : <p className="mute small">יש כאן מקום של {fmt(room)} ס״מ. הארון יתאים את עצמו למקום.</p>}
      {groups.map((g) => (
        <div key={g.title} className="tgroup">
          <h4>{g.title}</h4>
          <div className="tg-items">
            {g.defs.filter((d) => !d.empty).map((d) => {
              const w = target.grow ? d.defW : room >= d.minW ? Math.min(d.defW, room) : d.defW;
              const tight = !target.grow && room < d.minW;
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
      {target.wall !== 'I' && target.wall !== 'J' && !target.grow && (
        <div className="tgroup">
          <h4>חלון או דלת בקיר</h4>
          <div className="tg-items">
            {(['window', 'door'] as const).map((k) => (
              <button type="button" key={k} className="tg" onClick={() => { addOpening(target.wall, k, (target.slot.u0 + target.slot.u1) / 2); onClose(); }}>
                <Icon name={k} size={44} />
                <span>{k === 'window' ? 'חלון' : 'דלת'}</span>
                <span className="tg-w">אפשר להזיז אחר כך</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </Sheet>
  );
}


/** "What goes here?": opened from a + on the wall (drawing or 3D). */
export function AddSheet() {
  const target = useApp((s) => s.addTarget);
  if (!target) return null;
  return <AddSheetInner target={target} onClose={() => useApp.setState({ addTarget: null })} />;
}
