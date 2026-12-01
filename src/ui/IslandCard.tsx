import type { IslandShape, StoolStyle } from '../model/types';
import { STOOL_COLORS } from '../model/defaults';
import { update, useApp } from '../store';
import { wallDims } from '../model/layout';
import { useState } from 'react';
import { NumberField, Segmented, Swatches } from './controls';
import { Icon } from './icons';
import { Help } from './Help';

const SHAPES: { id: IslandShape; name: string; d: string }[] = [
  { id: 'rect', name: 'ישר', d: 'M6 14h36v20H6z' },
  { id: 'rounded', name: 'פינות מעוגלות', d: 'M12 14h24a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6v-8a6 6 0 0 1 6-6z' },
  { id: 'semi', name: 'קצה עגול', d: 'M4 14h26a10 10 0 0 1 0 20H4z' },
  { id: 'oval', name: 'אובלי', d: 'M14 14h20a10 10 0 0 1 0 20H14a10 10 0 0 1 0-20z' },
];

/** Island settings: shape, size, position, waterfall and stools. */
export function IslandCard({ fixed, noMove }: { fixed?: 'I' | 'J'; noMove?: boolean } = {}) {
  const second = useApp((s) => s.project.room.island2.enabled);
  const [which, setWhich] = useState<'I' | 'J'>('I');
  const id = fixed ?? (second ? which : 'I');
  const isl = useApp((s) => (id === 'J' ? s.project.room.island2 : s.project.room.island));
  const len = useApp((s) => s.project.walls[id].length);
  const wd = wallDims(useApp((s) => s.project), id);
  const set = (patch: Partial<typeof isl>, key?: string) => update((d) => { Object.assign(id === 'J' ? d.room.island2 : d.room.island, patch); }, key + id);
  const move = (dx: number, dy: number) => set({ offset: Math.max(-600, Math.min(600, isl.offset + dx)), gap: Math.max(30, Math.min(800, isl.gap + dy)) }, 'move');
  const turn = (deg: number) => set({ angle: (((isl.angle + deg) % 360) + 360) % 360 }, 'turn');
  return (
    <section className="card">
      <div className="isl-h">
        <h3>{second ? 'האיים' : 'האי'}</h3>
        {second && !fixed && (
          <Segmented small label="איזה אי" value={id} onChange={(v) => setWhich(v)} options={[{ value: 'I', label: 'אי 1' }, { value: 'J', label: 'אי 2' }]} />
        )}
      </div>
      {!noMove && <>
      <h4>מיקום וסיבוב <Help text="החצים מזיזים את האי ב־10 ס״מ. כפתורי הסיבוב מסובבים אותו סביב המרכז שלו." /></h4>
      <div className="isl-move">
        <div className="pad" role="group" aria-label="הזזת האי">
          <span />
          <button type="button" className="nf-b" aria-label="הזזה אחורה (רחוק מקיר A)" onClick={() => move(0, 10)}><Icon name="arrowUp" /></button>
          <span />
          <button type="button" className="nf-b" aria-label="הזזה שמאלה" onClick={() => move(-10, 0)}><Icon name="arrowL" /></button>
          <span className="pad-c" aria-hidden="true">10 ס״מ</span>
          <button type="button" className="nf-b" aria-label="הזזה ימינה" onClick={() => move(10, 0)}><Icon name="arrowR" /></button>
          <span />
          <button type="button" className="nf-b" aria-label="הזזה קדימה (קרוב לקיר A)" onClick={() => move(0, -10)}><Icon name="arrowDown" /></button>
          <span />
        </div>
        <div className="turns" role="group" aria-label="סיבוב האי">
          <button type="button" className="btn sm" onClick={() => turn(-15)}><Icon name="undo" size={18} /> 15°</button>
          <button type="button" className="btn sm" onClick={() => turn(15)}><Icon name="redo" size={18} /> 15°</button>
          <button type="button" className="btn sm" onClick={() => turn(90)}>סיבוב 90°</button>
          <span className="mute small">כרגע: {Math.round(isl.angle)}°</span>
        </div>
      </div>
      </>}
      <h4>צורה</h4>
      <div className="shapes" role="radiogroup" aria-label="צורת האי">
        {SHAPES.map((s) => (
          <button key={s.id} type="button" role="radio" aria-checked={isl.shape === s.id} className={'shape' + (isl.shape === s.id ? ' on' : '')} onClick={() => set({ shape: s.id })}>
            <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true"><path d={s.d} className="shp" /></svg>
            <span>{s.name}</span>
          </button>
        ))}
      </div>
      <div className="grid2" style={{ marginTop: 10 }}>
        <NumberField label="אורך הארונות באי" value={len} min={60} max={500} onChange={(v) => update((d) => { d.walls[id].length = v; }, 'len' + id)} />
        <NumberField label="גובה המשטח של האי" hint=" (בר: 105)" value={wd.counterTop} min={70} max={115} onChange={(v) => update((d) => { d.walls[id].counterTop = v; }, 'ctop' + id)} />
        <NumberField label="עומק הארונות באי" value={wd.baseDepth} min={30} max={120} onChange={(v) => update((d) => { d.walls[id].baseDepth = v; }, 'bd' + id)} />
        <NumberField label="מעבר מקיר A" value={isl.gap} min={30} max={800} onChange={(v) => set({ gap: v }, 'gap')} />
        <NumberField label="בליטה לישיבה" value={isl.overhang} min={0} max={60} onChange={(v) => set({ overhang: v }, 'over')} />
        <NumberField label="משטח מעבר לארונות" hint=" (בכל צד)" value={isl.extend} min={0} max={120} onChange={(v) => set({ extend: v }, 'ext')} />
        <NumberField label="הזזה ימינה / שמאלה" hint=" (+ ימינה)" value={isl.offset} min={-600} max={600} onChange={(v) => set({ offset: v }, 'off')} />
        <NumberField label="זווית" value={Math.round(isl.angle)} min={0} max={359} unit="°" onChange={(v) => set({ angle: v }, 'ang')} />
      </div>
      <h4>כיסאות</h4>
      <Segmented label="סוג כיסא" value={isl.stools > 0 ? isl.stoolStyle : 'none'}
        onChange={(v) => set(v === 'none' ? { stools: 0 } : { stoolStyle: v as StoolStyle, stools: isl.stools || 3 })}
        options={[{ value: 'none', label: 'בלי' }, { value: 'bar', label: 'בר' }, { value: 'back', label: 'עם משענת' }, { value: 'wood', label: 'עץ' }, { value: 'square', label: 'מרופד' }]} />
      {isl.stools > 0 && (
        <>
          <div className="grid2" style={{ marginTop: 8 }}>
            <NumberField label="כמה כיסאות" value={isl.stools} min={1} max={8} unit="" onChange={(v) => set({ stools: v }, 'stools')} />
          </div>
          <Swatches label="צבע הכיסאות" items={STOOL_COLORS} value={isl.stoolColor} custom onChange={(hex) => set({ stoolColor: hex }, 'stcol')} />
          {isl.overhang < 15 && <p className="warn-t small">כדי שיהיה מקום לרגליים, צריך בליטה לישיבה של 15 ס״מ לפחות.</p>}
        </>
      )}
      <label className="switch">
        <input type="checkbox" checked={isl.waterfall} disabled={isl.shape === 'semi' || isl.shape === 'oval'} onChange={(e) => set({ waterfall: e.target.checked })} />
        <span>משטח ״מפל״ שיורד עד הרצפה בצדדים {(isl.shape === 'semi' || isl.shape === 'oval') && <span className="mute">(רק באי ישר)</span>}</span>
      </label>
      <p className="mute small">את הארונות של האי עורכים בלשונית ״ארונות״ ← ״{id === 'J' ? 'אי 2' : 'אי'}״.</p>
    </section>
  );
}
