import type { IslandShape, StoolStyle } from '../model/types';
import { STOOL_COLORS } from '../model/defaults';
import { update, useApp } from '../store';
import { NumberField, Segmented, Swatches } from './controls';

const SHAPES: { id: IslandShape; name: string; d: string }[] = [
  { id: 'rect', name: 'ישר', d: 'M6 14h36v20H6z' },
  { id: 'rounded', name: 'פינות מעוגלות', d: 'M12 14h24a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6v-8a6 6 0 0 1 6-6z' },
  { id: 'semi', name: 'קצה עגול', d: 'M4 14h26a10 10 0 0 1 0 20H4z' },
  { id: 'oval', name: 'אובלי', d: 'M14 14h20a10 10 0 0 1 0 20H14a10 10 0 0 1 0-20z' },
];

/** Island settings: shape, size, position, waterfall and stools. */
export function IslandCard() {
  const isl = useApp((s) => s.project.room.island);
  const len = useApp((s) => s.project.walls.I.length);
  const set = (patch: Partial<typeof isl>, key?: string) => update((d) => { Object.assign(d.room.island, patch); }, key);
  return (
    <section className="card">
      <h3>האי</h3>
      <div className="shapes" role="radiogroup" aria-label="צורת האי">
        {SHAPES.map((s) => (
          <button key={s.id} type="button" role="radio" aria-checked={isl.shape === s.id} className={'shape' + (isl.shape === s.id ? ' on' : '')} onClick={() => set({ shape: s.id })}>
            <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true"><path d={s.d} className="shp" /></svg>
            <span>{s.name}</span>
          </button>
        ))}
      </div>
      <div className="grid2" style={{ marginTop: 10 }}>
        <NumberField label="אורך הארונות באי" value={len} min={60} max={500} onChange={(v) => update((d) => { d.walls.I.length = v; }, 'lenI')} />
        <NumberField label="מעבר עד האי" value={isl.gap} min={60} max={300} onChange={(v) => set({ gap: v }, 'gap')} />
        <NumberField label="בליטה לישיבה" value={isl.overhang} min={0} max={60} onChange={(v) => set({ overhang: v }, 'over')} />
        <NumberField label="משטח מעבר לארונות" hint=" (בכל צד)" value={isl.extend} min={0} max={120} onChange={(v) => set({ extend: v }, 'ext')} />
        <NumberField label="הזזה ימינה / שמאלה" hint=" (+ ימינה)" value={isl.offset} min={-400} max={400} onChange={(v) => set({ offset: v }, 'off')} />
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
      <p className="mute small">את הארונות של האי עורכים בלשונית ״ארונות״ ← ״אי״.</p>
    </section>
  );
}
