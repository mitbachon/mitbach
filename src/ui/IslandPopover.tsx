/** Tap the island: move and turn it right there, with every island option one tap away. */
import { useEffect, useRef, useState } from 'react';
import { selectIsland, update, useApp } from '../store';
import { viewer } from '../three/viewerApi';
import { useBackClose } from './controls';
import { Icon } from './icons';
import { IslandCard } from './IslandCard';

export function IslandPopover() {
  const id = useApp((s) => s.selIsland);
  const isl = useApp((s) => (id === 'J' ? s.project.room.island2 : s.project.room.island));
  const two = useApp((s) => s.project.room.island2.enabled);
  useBackClose(() => selectIsland(null), !!id);
  const ref = useRef<HTMLDivElement | null>(null);
  const [all, setAll] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => { const h = el.offsetHeight + 8; viewer.bottomInset = h; viewer.invalidate?.(); useApp.setState({ popH: h }); });
    ro.observe(el);
    return () => { ro.disconnect(); viewer.bottomInset = 0; viewer.invalidate?.(); useApp.setState({ popH: 0 }); };
  }, [id]);
  if (!id) return null;
  const set = (patch: Partial<typeof isl>, key: string) => update((d) => { Object.assign(id === 'J' ? d.room.island2 : d.room.island, patch); }, key + id);
  const move = (dx: number, dy: number) => set({ offset: Math.max(-600, Math.min(600, isl.offset + dx)), gap: Math.max(30, Math.min(800, isl.gap + dy)) }, 'move');
  const turn = (deg: number) => set({ angle: (((isl.angle + deg) % 360) + 360) % 360 }, 'turn');
  return (
    <div className="pop isl-pop" ref={ref} role="dialog" aria-label="עריכת האי">
      <div className="pop-h">
        <b>{two ? (id === 'J' ? 'אי 2' : 'אי 1') : 'האי'}</b>
        <button type="button" className="icon-btn" aria-label="סגירה" onClick={() => selectIsland(null)}><Icon name="close" /></button>
      </div>
      <div className="pop-s">
        <div className="op-arrows" role="group" aria-label="הזזת האי (10 ס״מ בכל לחיצה)">
          <button type="button" className="nf-b" aria-label="הזזה ימינה" onClick={() => move(10, 0)}><Icon name="arrowR" /></button>
          <button type="button" className="nf-b" aria-label="הזזה שמאלה" onClick={() => move(-10, 0)}><Icon name="arrowL" /></button>
          <button type="button" className="nf-b" aria-label="הזזה אחורה (רחוק מקיר A)" onClick={() => move(0, 10)}><Icon name="arrowUp" /></button>
          <button type="button" className="nf-b" aria-label="הזזה קדימה (קרוב לקיר A)" onClick={() => move(0, -10)}><Icon name="arrowDown" /></button>
          <button type="button" className="nf-b" aria-label="סיבוב שמאלה 15°" onClick={() => turn(-15)}><Icon name="undo" /></button>
          <button type="button" className="nf-b" aria-label="סיבוב ימינה 15°" onClick={() => turn(15)}><Icon name="redo" /></button>
          <span className="op-step mute small">10 ס״מ · 15°</span>
        </div>
        <p className="mute small isl-pos">מעבר מקיר A: {Math.round(isl.gap)} ס״מ · הזזה הצידה: {Math.round(isl.offset)} · זווית: {Math.round(isl.angle)}°</p>
        {!all
          ? <button type="button" className="linkish op-more" onClick={() => setAll(true)}><Icon name="settings" size={18} /> כל האפשרויות: צורה, גודל, כיסאות</button>
          : <IslandCard fixed={id} noMove />}
      </div>
    </div>
  );
}
