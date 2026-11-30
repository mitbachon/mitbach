/** Colours and stones of real products: search, filter by brand, recently used. */
import { useMemo, useState } from 'react';
import { BRANDS, CATALOG_ITEMS, itemLabel, type CatalogItem, type CatalogKind } from '../model/brands';
import { stonePreview } from '../lib/stone';
import { storage } from '../lib/storage';
import { Sheet } from './controls';
import { Icon } from './icons';

const TITLES: Record<CatalogKind, string> = { front: 'קטלוג חזיתות', counter: 'קטלוג משטחים', wall: 'צבעי קיר', handle: 'צבעי ידיות' };

export function swatchStyle(i: CatalogItem): React.CSSProperties {
  return i.kind === 'counter' && i.vein && i.pattern
    ? { backgroundImage: `url(${stonePreview(i.hex, i.vein, i.pattern)})`, backgroundSize: 'cover' }
    : { background: i.hex };
}

export function CatalogSheet({ kind, current, onPick, onClose }: {
  kind: CatalogKind; current?: string; onPick: (i: CatalogItem) => void; onClose: () => void;
}) {
  const [brand, setBrand] = useState<string>('all');
  const [q, setQ] = useState('');
  const recentIds = storage.pref<string[]>('recent:' + kind, []);
  const items = useMemo(() => CATALOG_ITEMS.filter((i) => i.kind === kind), [kind]);
  const recent = recentIds.map((id) => items.find((i) => i.id === id)).filter(Boolean) as CatalogItem[];
  const needle = q.trim().toLowerCase();
  const shown = items.filter((i) => (brand === 'all' || i.brand === brand)
    && (!needle || [i.brand, i.code, i.name, i.he].some((t) => t?.toLowerCase().includes(needle))));
  const pick = (i: CatalogItem) => {
    storage.setPref('recent:' + kind, [i.id, ...recentIds.filter((x) => x !== i.id)].slice(0, 8));
    onPick(i);
    onClose();
  };
  const card = (i: CatalogItem) => (
    <button key={i.id} type="button" className={'cat-i' + (current === i.id || current?.toLowerCase() === i.hex.toLowerCase() ? ' on' : '')} onClick={() => pick(i)} aria-label={itemLabel(i)}>
      <span className="cat-sw" style={swatchStyle(i)} />
      <span className="cat-t">
        <b>{i.he ?? i.name}</b>
        <span>{[i.brand !== 'צבע קיר' && i.brand !== 'ידיות' ? i.brand : '', i.code, i.he ? i.name : ''].filter(Boolean).join(' · ')}</span>
      </span>
    </button>
  );
  return (
    <Sheet title={TITLES[kind]} onClose={onClose} wide>
      {(kind === 'front' || kind === 'counter') && (
        <>
          <label className="cat-search">
            <Icon name="search" size={18} />
            <input type="search" placeholder="חיפוש לפי שם או קוד (למשל 5131, Fenix, אלון)" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <div className="cat-brands" role="group" aria-label="מותג">
            {['all', ...BRANDS[kind]].map((b) => (
              <button key={b} type="button" className="chip" aria-pressed={brand === b} onClick={() => setBrand(b)}>{b === 'all' ? 'הכול' : b}</button>
            ))}
          </div>
        </>
      )}
      {recent.length > 0 && !needle && brand === 'all' && (
        <>
          <h4>בשימוש לאחרונה</h4>
          <div className="cat-grid">{recent.map(card)}</div>
          <h4>הכול</h4>
        </>
      )}
      <div className="cat-grid">{shown.map(card)}</div>
      {shown.length === 0 && <p className="mute">לא נמצא. נסו שם אחר או קוד.</p>}
      <p className="mute small">הגוונים במסך קרובים למקור, אבל מסכים משנים צבעים. לפני הזמנה כדאי לראות דוגמה אמיתית.</p>
    </Sheet>
  );
}
