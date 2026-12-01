/** Side toolbar menus: "add" (wall, island, window, door) and quick materials (floor, backsplash, countertop). */
import { useState } from 'react';
import { CATALOG_ITEMS, itemLabel } from '../model/brands';
import { COUNTER_NAMES, FLOOR_NAMES, SPLASH_NAMES } from '../model/describe';
import type { Finish, WallId } from '../model/types';
import { stonePreview } from '../lib/stone';
import { addIsland, addOpening, addWall, setUi, update, useApp } from '../store';
import { surfacePreview } from '../three/surfaces';
import { NumberField, Sheet } from './controls';
import { Icon } from './icons';

type AddKind = 'corner' | 'parallel' | 'island' | 'connect';

function AddSizeSheet({ kind, onClose }: { kind: AddKind; onClose: () => void }) {
  const shape = useApp((s) => s.project.room.shape);
  const [len, setLen] = useState(kind === 'island' ? 180 : 240);
  const [galley, setGalley] = useState(300);
  const room = useApp((s) => s.project.room);
  if (kind === 'connect') {
    return (
      <Sheet title="קיר מחבר (צורת U)" onClose={onClose}>
        <p className="mute small">קיר חדש מחבר את שני הקירות שממול, והמטבח הופך לצורת U. אורכו הוא המרחק בין הקירות ({room.galley} ס״מ). הארונות שכבר יש נשארים.</p>
        <div className="btns">
          <button type="button" className="btn pri big" onClick={() => { addWall('connect', room.galley); onClose(); }}><Icon name="plus" size={20} /> להוסיף</button>
          <button type="button" className="btn" onClick={onClose}>ביטול</button>
        </div>
      </Sheet>
    );
  }
  const title = kind === 'island' ? 'אי חדש' : kind === 'parallel' ? 'קיר מקביל' : shape === 'one' ? 'קיר בפינה (מטבח בצורת L)' : 'קיר שלישי (מטבח בצורת U)';
  const go = () => {
    if (kind === 'island') addIsland(len); else addWall(kind, len, kind === 'parallel' ? galley : undefined);
    onClose();
  };
  return (
    <Sheet title={title} onClose={onClose}>
      <p className="mute small">{kind === 'island' ? 'האי מתמלא בארונות לפי האורך. אחר כך אפשר להזיז ולסובב אותו בלחיצה עליו.' : 'הקיר החדש מתחיל ריק. כל מה שכבר עשית בקירות האחרים נשאר.'}</p>
      <NumberField label={kind === 'island' ? 'אורך האי' : 'אורך הקיר החדש'} value={len} min={60} max={kind === 'island' ? 500 : 1200} onChange={setLen} />
      {kind === 'parallel' && <NumberField label="מרחק בין הקירות" value={galley} min={150} max={600} onChange={setGalley} />}
      <div className="btns">
        <button type="button" className="btn pri big" onClick={go}><Icon name="plus" size={20} /> להוסיף</button>
        <button type="button" className="btn" onClick={onClose}>ביטול</button>
      </div>
    </Sheet>
  );
}

export function AddMenu({ wall, onDone }: { wall: WallId; onDone: () => void }) {
  const room = useApp((s) => s.project.room);
  const [sheet, setSheet] = useState<AddKind | null>(null);
  const island = wall === 'I' || wall === 'J';
  if (sheet) return <AddSizeSheet kind={sheet} onClose={() => { setSheet(null); onDone(); }} />;
  return (
    <div className="side-menu" role="menu">
      {(room.shape === 'one' || room.shape === 'L') && (
        <button type="button" role="menuitem" onClick={() => setSheet('corner')}><Icon name="wall" size={18} /> {room.shape === 'one' ? 'קיר בפינה' : 'קיר שלישי'}</button>
      )}
      {room.shape === 'one' && <button type="button" role="menuitem" onClick={() => setSheet('parallel')}><Icon name="wall" size={18} /> קיר מקביל (ממול)</button>}
      {room.shape === 'parallel' && <button type="button" role="menuitem" onClick={() => setSheet('connect')}><Icon name="wall" size={18} /> קיר מחבר (צורת U)</button>}
      {room.shape !== 'parallel' && !room.island2.enabled && (
        <button type="button" role="menuitem" onClick={() => setSheet('island')}><Icon name="cabinets" size={18} /> {room.island.enabled ? 'אי שני' : 'אי'}</button>
      )}
      {!island && <button type="button" role="menuitem" aria-label="+ חלון" onClick={() => { addOpening(wall, 'window'); onDone(); }}><Icon name="window" size={18} /> חלון</button>}
      {!island && <button type="button" role="menuitem" onClick={() => { addOpening(wall, 'door'); onDone(); }}><Icon name="door" size={18} /> דלת</button>}
      <p className="side-note">ארונות מוסיפים ב־+ שעל הקיר</p>
    </div>
  );
}

const POPULAR_STONES = ['Calacatta Nuvo', 'London Grey', 'Fresh Concrete', 'Jet Black', 'Entzo', 'Nero Marquina'];

export function MaterialsMenu() {
  const f = useApp((s) => s.project.finish);
  const set = (patch: Partial<Finish>) => update((p) => { Object.assign(p.finish, patch); });
  const floors = (Object.keys(FLOOR_NAMES) as Finish['floor'][]).filter((k) => k !== 'photo');
  const splashes = (Object.keys(SPLASH_NAMES) as Finish['splash'][]).filter((k) => k !== 'photo');
  const counters = (['quartz', 'marble', 'black', 'wood'] as Finish['counter'][]);
  const stones = CATALOG_ITEMS.filter((i) => i.kind === 'counter' && POPULAR_STONES.includes(i.name));
  const floorBg = (k: Finish['floor']) => (k === 'tile' ? 'linear-gradient(90deg,#e9e7e3 48%,#cfccc6 49% 51%,#e9e7e3 52%)' : k === 'oak' ? 'repeating-linear-gradient(0deg,#caa57a 0 8px,#b28b5f 8px 9px)' : k === 'concrete' ? 'radial-gradient(circle at 30% 40%,#b8b6b1,#a3a19c)' : surfacePreview(k));
  const splashBg = (k: Finish['splash']) => (k === 'counter' ? 'linear-gradient(135deg,#fbfbfa 40%,#d9d9d9 42%,#fbfbfa 45%)' : k === 'paint' ? f.wallColor
    : k === 'square' ? 'repeating-linear-gradient(0deg,#f3f2ef 0 11px,#d6d3cd 11px 12px),repeating-linear-gradient(90deg,#f3f2ef 0 11px,#d6d3cd 11px 12px)'
    : k === 'sand' ? '#e2d6c4' : k === 'subway' ? 'repeating-linear-gradient(0deg,#f3f2ef 0 9px,#d6d3cd 9px 10px)' : k === 'zellige' ? 'repeating-linear-gradient(90deg,#3f6e5b 0 10px,#4f7f6a 10px 19px,#e6e2d6 19px 20px)'
    : k === 'marble' ? 'linear-gradient(120deg,#f1ebe3 30%,#bfb6aa 33%,#f1ebe3 37%)' : surfacePreview(k));
  const counterBg: Record<string, string> = {
    quartz: 'linear-gradient(135deg,#fbfbfa 40%,#d9d9d9 42%,#fbfbfa 45%)', marble: 'linear-gradient(120deg,#f1ebe3 30%,#bfb6aa 33%,#f1ebe3 37%)',
    black: 'linear-gradient(135deg,#1d1d1f 40%,#6b6b6d 42%,#1d1d1f 45%)', wood: 'repeating-linear-gradient(90deg,#b98a5a 0 6px,#a77748 6px 8px,#c09566 8px 13px)',
  };
  const tile = (key: string, on: boolean, bg: string, label: string, pick: () => void) => (
    <button key={key} type="button" className={'mq-t' + (on ? ' on' : '')} onClick={pick} aria-label={label} aria-pressed={on}>
      <span style={{ background: bg }} /><small>{label}</small>
    </button>
  );
  return (
    <div className="side-menu mq" role="dialog" aria-label="חומרים">
      <h5>רצפה</h5>
      <div className="mq-row">{floors.map((k) => tile(k, f.floor === k, floorBg(k), FLOOR_NAMES[k], () => set({ floor: k })))}</div>
      <h5>חיפוי קיר</h5>
      <div className="mq-row">{splashes.map((k) => tile(k, f.splash === k, splashBg(k), SPLASH_NAMES[k], () => set({ splash: k })))}</div>
      <h5>משטח</h5>
      <div className="mq-row">
        {counters.map((k) => tile(k, f.counter === k, counterBg[k], COUNTER_NAMES[k], () => set({ counter: k })))}
        {stones.map((i) => tile(i.id, f.counter === 'brand' && f.stone?.id === i.id, `url(${stonePreview(i.hex, i.vein!, i.pattern!)}) center/cover`, itemLabel(i), () => set({ counter: 'brand', stone: { id: i.id, name: itemLabel(i), hex: i.hex, vein: i.vein!, pattern: i.pattern! } })))}
      </div>
      <button type="button" className="linkish" onClick={() => setUi({ panel: 'finish', panelSize: 'half' })}>עוד גוונים, קטלוג וצילום שלך ←</button>
    </div>
  );
}
