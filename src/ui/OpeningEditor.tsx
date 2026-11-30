import { useEffect, useRef } from 'react';
import type { DoorStyle, FrameColor, OpeningSel, WindowStyle } from '../model/types';
import { deleteOpening, findOpening, selectOpening, updateOpening, useApp } from '../store';
import { NumberField, useBackClose } from './controls';
import { Icon } from './icons';

const WINDOWS: { id: WindowStyle; name: string; d: string }[] = [
  { id: 'double', name: 'שתי כנפיים', d: 'M4 4h40v40H4zM24 4v40' },
  { id: 'single', name: 'כנף אחת', d: 'M4 4h40v40H4z' },
  { id: 'triple', name: 'שלוש כנפיים', d: 'M4 4h40v40H4zM17 4v40M31 4v40' },
  { id: 'sliding', name: 'הזזה', d: 'M4 4h40v40H4zM21 4v40M27 4v40' },
  { id: 'transom', name: 'עם צוהר', d: 'M4 4h40v40H4zM4 15h40M24 15v29' },
  { id: 'picture', name: 'קבוע (ויטרינה)', d: 'M6 6h36v36H6z' },
];
const DOORS: { id: DoorStyle; name: string; d: string }[] = [
  { id: 'plain', name: 'דלת רגילה', d: 'M12 4h24v40H12zM31 25h.01' },
  { id: 'glass', name: 'דלת זכוכית', d: 'M12 4h24v40H12zM17 9h14v30H17z' },
  { id: 'opening', name: 'פתח בלי דלת', d: 'M12 44V4h24v40' },
];
const COLORS: { id: FrameColor; name: string; hex: string }[] = [
  { id: 'black', name: 'שחור', hex: '#3C3E41' },
  { id: 'white', name: 'לבן', hex: '#F2F1EE' },
  { id: 'wood', name: 'עץ', hex: '#B28B5F' },
];

/** Edit the selected window or door: style, colour, size, and move it along / up the wall. */
export function OpeningPopover() {
  const s = useApp((st) => st.selOp) as OpeningSel | null;
  const project = useApp((st) => st.project);
  const o = findOpening(project, s);
  useBackClose(() => selectOpening(null), !!s);
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => useApp.setState({ popH: el.offsetHeight + 8 }));
    ro.observe(el);
    return () => { ro.disconnect(); useApp.setState({ popH: 0 }); };
  }, [s?.id]);
  if (!s || !o) return null;
  const win = o.kind === 'window';
  const set = (patch: Parameters<typeof updateOpening>[1], key?: string) => updateOpening(s, patch, key);
  const styles = win ? WINDOWS : DOORS;
  return (
    <div className="pop op-pop" ref={ref} role="dialog" aria-label={win ? 'עריכת חלון' : 'עריכת דלת'}>
      <div className="pop-h">
        <b>{win ? 'חלון' : 'דלת'}</b>
        <button type="button" className="icon-btn" aria-label="סגירה" onClick={() => selectOpening(null)}><Icon name="close" /></button>
      </div>
      <div className="pop-s">
      <div className="op-styles" role="radiogroup" aria-label="סגנון">
        {styles.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={(o.style ?? styles[0].id) === x.id} className={'tg' + ((o.style ?? styles[0].id) === x.id ? ' on' : '')} onClick={() => set({ style: x.id })}>
            <svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true"><path d={x.d} fill="none" stroke="currentColor" strokeWidth="2.5" /></svg>
            <span>{x.name}</span>
          </button>
        ))}
      </div>
      {!(o.kind === 'door' && o.style === 'opening') && (
        <div className="cs-row">
          <span className="lab">צבע</span>
          {COLORS.map((c) => (
            <button key={c.id} type="button" className={'chipbtn' + ((o.color ?? (win ? 'black' : 'white')) === c.id ? ' on' : '')} onClick={() => set({ color: c.id })}>
              <i className="dot" style={{ background: c.hex }} /> {c.name}
            </button>
          ))}
        </div>
      )}
      <div className="op-move">
        <div className="pad" role="group" aria-label="הזזה">
          <span />
          {win ? <button type="button" className="nf-b" aria-label="למעלה" onClick={() => set({ sill: o.sill + 5 }, 'opmove')}><Icon name="arrowUp" /></button> : <span />}
          <span />
          <button type="button" className="nf-b" aria-label="שמאלה" onClick={() => set({ offset: o.offset - 5 }, 'opmove')}><Icon name="arrowL" /></button>
          <span className="pad-c" aria-hidden="true">5 ס״מ</span>
          <button type="button" className="nf-b" aria-label="ימינה" onClick={() => set({ offset: o.offset + 5 }, 'opmove')}><Icon name="arrowR" /></button>
          <span />
          {win ? <button type="button" className="nf-b" aria-label="למטה" onClick={() => set({ sill: o.sill - 5 }, 'opmove')}><Icon name="arrowDown" /></button> : <span />}
          <span />
        </div>
        <div className="op-fields">
          <NumberField compact label="רוחב" value={o.width} min={20} max={600} onChange={(v) => set({ width: v }, 'opw')} />
          <NumberField compact label="גובה" value={o.height} min={20} max={project.room.ceiling} onChange={(v) => set({ height: v }, 'oph')} />
          {win && <NumberField compact label="מהרצפה" value={o.sill} min={0} max={250} onChange={(v) => set({ sill: v }, 'ops')} />}
        </div>
      </div>
      <div className="pop-a2">
        <button type="button" className="btn danger" onClick={() => deleteOpening(s)}><Icon name="trash" size={20} /> הסרה</button>
      </div>
      </div>
    </div>
  );
}
