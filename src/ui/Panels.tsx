import { CatalogSheet } from './CatalogSheet';
import { surfacePreview } from '../three/surfaces';
import { itemLabel, type CatalogItem, type CatalogKind } from '../model/brands';
import { stonePreview } from '../lib/stone';
import { useRef, useState } from 'react';
import { DEFAULT_DIMS, FRONT_COLORS, HANDLE_COLORS, SHAPE_NAMES, WALL_COLORS } from '../model/defaults';
import { COUNTER_NAMES, FLOOR_NAMES, SPLASH_NAMES } from '../model/describe';
import { fmt, WALL_EXTENSION, WALL_NAMES } from '../model/layout';
import type { Dims, Finish, PhotoTexture, Shape, TextureSlot, WallId } from '../model/types';
import { addOpening, setIsland, setPhoto, setShape, setSketch, setUi, toast, update, useApp } from '../store';
import { NumberField, Segmented, Swatches } from './controls';
import { useLayout } from './CabinetEditor';
import { Icon } from './icons';
import { Help } from './Help';
import { IslandCard } from './IslandCard';
import { AiImportButtons } from './AiImport';

export function ShapeIcon({ shape, island }: { shape: Shape; island?: boolean }) {
  const paths: Record<Shape, string> = {
    one: 'M6 8h36v8H6z',
    L: 'M6 8h36v34h-8V16H6z',
    U: 'M6 8h36v34h-8V16H14v26H6z',
    parallel: 'M6 8h36v8H6zM6 34h36v8H6z',
  };
  return (
    <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
      <path d={paths[shape]} className="shp" />
      {island && <rect x="15" y="27" width="18" height="7" className="shp isl" />}
    </svg>
  );
}

export function RoomPanel() {
  const p = useApp((s) => s.project);
  const sketch = useApp((s) => s.sketch);
  const showSketch = useApp((s) => s.showSketch);
  const layout = useLayout();
  const file = useRef<HTMLInputElement>(null);
  const walls = layout.walls.filter((w) => !w.island);
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const url = await downscale(f, 1400);
    await setSketch(url);
    toast('השרטוט נשמר לפרויקט');
  };
  return (
    <div className="panel-body">
      <section className="card">
        <h3>יצירת מטבח מתמונה <Help text="מצלמים שרטוט יד או את החדר, Claude קורא את התמונה, והאתר בונה ממנה מטבח שאפשר לתקן." /></h3>
        <AiImportButtons />
      </section>
      <section className="card">
        <h3>צורת המטבח <Help text="בוחרים איך הארונות מסודרים: על קיר אחד, בפינה (L), בשלושה קירות (U) או בשני קירות מקבילים." /></h3>
        <div className="shapes" role="radiogroup" aria-label="צורת המטבח">
          {(['one', 'L', 'U', 'parallel'] as Shape[]).map((s) => (
            <button key={s} type="button" role="radio" aria-checked={p.room.shape === s} className={'shape' + (p.room.shape === s ? ' on' : '')} onClick={() => setShape(s)}>
              <ShapeIcon shape={s} island={p.room.island.enabled && s !== 'parallel'} />
              <span>{SHAPE_NAMES[s]}</span>
            </button>
          ))}
        </div>
        <label className="switch">
          <input type="checkbox" checked={p.room.island.enabled && p.room.shape !== 'parallel'} disabled={p.room.shape === 'parallel'}
            onChange={(e) => setIsland(e.target.checked)} />
          <span>עם אי {p.room.shape === 'parallel' && <span className="mute">(לא במטבח מקביל)</span>}</span>
        </label>
        {p.room.island.enabled && p.room.shape !== 'parallel' && (
          <label className="switch">
            <input type="checkbox" checked={p.room.island2.enabled} onChange={(e) => setIsland(e.target.checked, 'J')} />
            <span>עם אי שני</span>
          </label>
        )}
      </section>

      <section className="card">
        <h3>מידות החדר <Help text="אורך כל קיר בס״מ, מהפינה עד הקצה. כדאי למדוד במטר ולהקליד כאן." /></h3>
        <div className="grid2">
          {walls.map((w) => (
            <NumberField key={w.id} label={`אורך ${WALL_NAMES[w.id]}`} value={w.wall.length} min={60} max={1200}
              onChange={(v) => update((d) => { d.walls[w.id].length = v; }, 'len' + w.id)} />
          ))}
          <NumberField label="גובה תקרה" value={p.room.ceiling} min={200} max={400} onChange={(v) => update((d) => { d.room.ceiling = v; }, 'ceil')} />
          {p.room.shape === 'parallel' && (
            <NumberField label="מרחק בין הקירות" value={p.room.galley} min={150} max={600} onChange={(v) => update((d) => { d.room.galley = v; }, 'galley')} />
          )}
        </div>
      </section>

      {p.room.island.enabled && p.room.shape !== 'parallel' && <IslandCard />}

      <section className="card">
        <h3>חלונות ודלתות <Help text="מסמנים איפה יש חלון או דלת, והאתר מזהיר אם ארון מסתיר אותם." /></h3>
        <p className="mute small">המרחק נמדד מהקצה השמאלי של הקיר, כשעומדים מולו.</p>
        {walls.map((w) => (
          <div key={w.id} className="openings">
            <div className="op-h">
              <b>{WALL_NAMES[w.id]}</b>
              <button type="button" className="btn sm" onClick={() => addOpening(w.id, 'window')}><Icon name="window" size={18} /> חלון</button>
              <button type="button" className="btn sm" onClick={() => addOpening(w.id, 'door')}><Icon name="door" size={18} /> דלת</button>
            </div>
            {w.wall.openings.map((o, i) => (
              <div key={o.id} className="op-item">
                <div className="op-t"><Icon name={o.kind} size={18} /> {o.kind === 'window' ? 'חלון' : 'דלת'} {i + 1}
                  <button type="button" className="icon-btn danger" aria-label="מחיקה" onClick={() => update((d) => { d.walls[w.id].openings = d.walls[w.id].openings.filter((x) => x.id !== o.id); })}><Icon name="trash" size={18} /></button>
                </div>
                <div className="grid2">
                  <NumberField label="מרחק מההתחלה" value={o.offset} min={w.startCorner ? 0 : -WALL_EXTENSION} max={w.wall.length + (w.endCorner ? 0 : WALL_EXTENSION) - 20}
                    onChange={(v) => setOp(w.id, o.id, { offset: v })} />
                  <NumberField label="רוחב" value={o.width} min={20} max={600} onChange={(v) => setOp(w.id, o.id, { width: v })} />
                  {o.kind === 'window' && <NumberField label="גובה אדן" value={o.sill} min={0} max={250} onChange={(v) => setOp(w.id, o.id, { sill: v })} />}
                  <NumberField label="גובה" value={o.height} min={20} max={p.room.ceiling} onChange={(v) => setOp(w.id, o.id, { height: v })} />
                </div>
              </div>
            ))}
          </div>
        ))}
      </section>

      <section className="card">
        <h3>שרטוט יד להשוואה <Help text="תמונה של השרטוט שלכם שמוצגת ליד המודל, כדי לבדוק שהכול תואם." /></h3>
        <p className="mute small">מעלים צילום של שרטוט, והוא מוצג ליד המודל כדי להשוות.</p>
        {sketch && <img className="sk-thumb" src={sketch} alt="השרטוט שהועלה" />}
        <div className="btns">
          <button type="button" className="btn" onClick={() => file.current?.click()}><Icon name="upload" size={20} /> {sketch ? 'החלפת תמונה' : 'העלאת תמונה'}</button>
          {sketch && <button type="button" className="btn" aria-pressed={showSketch} onClick={() => setUi({ showSketch: !showSketch })}><Icon name="eye" size={20} /> {showSketch ? 'הסתרה' : 'הצגה ליד המודל'}</button>}
          {sketch && <button type="button" className="btn danger" onClick={() => setSketch(null)}><Icon name="trash" size={20} /> הסרה</button>}
        </div>
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
      </section>
    </div>
  );
}

function setOp(wall: WallId, id: string, patch: Partial<{ offset: number; width: number; sill: number; height: number }>) {
  update((d) => {
    const o = d.walls[wall].openings.find((x) => x.id === id);
    if (o) Object.assign(o, patch);
  }, 'op' + id + Object.keys(patch)[0]);
}

async function downscale(f: File, max: number): Promise<string> {
  const url = URL.createObjectURL(f);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

const DIM_FIELDS: { k: keyof Dims; label: string; min: number; max: number; hint?: string }[] = [
  { k: 'plinth', label: 'גובה סוקל', min: 0, max: 25 },
  { k: 'counterTop', label: 'גובה המשטח', min: 70, max: 110, hint: ' (עד הפני העליונים)' },
  { k: 'counterThick', label: 'עובי המשטח', min: 1, max: 10 },
  { k: 'baseDepth', label: 'עומק ארונות תחתונים', min: 30, max: 80 },
  { k: 'upperDepth', label: 'עומק ארונות עליונים', min: 20, max: 60 },
  { k: 'upperBottom', label: 'תחתית הארונות העליונים', min: 110, max: 220 },
  { k: 'upperTop', label: 'ראש הארונות העליונים', min: 150, max: 300 },
  { k: 'shortHeight', label: 'גובה ארון קטן', min: 20, max: 80, hint: ' (מעל פתוח / קולט)' },
];

export function DimsPanel() {
  const d = useApp((s) => s.project.dims);
  const ceiling = useApp((s) => s.project.room.ceiling);
  const changed = (Object.keys(DEFAULT_DIMS) as (keyof Dims)[]).some((k) => DEFAULT_DIMS[k] !== d[k]);
  return (
    <div className="panel-body">
      <section className="card">
        <h3>מידות הארונות <Help text="מידות שחלות על כל הארונות יחד. אם לא בטוחים, משאירים את הסטנדרט." /></h3>
        <div className="grid2">
          {DIM_FIELDS.map((f) => (
            <NumberField key={f.k} label={f.label} hint={f.hint} value={d[f.k]} min={f.min} max={f.k === 'upperTop' ? Math.min(f.max, ceiling) : f.max} step={f.k === 'counterThick' ? 0.5 : 1}
              onChange={(v) => update((p) => {
                p.dims[f.k] = v;
                if (p.dims.upperTop < p.dims.upperBottom + 20) p.dims.upperTop = p.dims.upperBottom + 20;
              }, 'dim' + f.k)} />
          ))}
        </div>
        <p className="mute small">ארון קטן שמתחתיו פתוח: {fmt(d.upperTop - d.shortHeight)}–{fmt(d.upperTop)} ס״מ. גוף ארון תחתון: {fmt(d.counterTop - d.counterThick - d.plinth)} ס״מ.</p>
        {changed && <button type="button" className="btn" onClick={() => update((p) => { p.dims = { ...DEFAULT_DIMS }; })}>חזרה למידות הסטנדרטיות</button>}
      </section>
    </div>
  );
}

const COUNTER_TILES = { quartz: COUNTER_NAMES.quartz, marble: COUNTER_NAMES.marble, black: COUNTER_NAMES.black, wood: COUNTER_NAMES.wood, photo: COUNTER_NAMES.photo } as Record<Finish['counter'], string>;
const COUNTER_SW: Record<Finish['counter'], string> = {
  quartz: 'linear-gradient(135deg,#fbfbfa 40%,#d9d9d9 42%,#fbfbfa 45%)',
  marble: 'linear-gradient(120deg,#f1ebe3 30%,#bfb6aa 33%,#f1ebe3 37%,#f1ebe3 70%,#cfc6ba 72%,#f1ebe3 75%)',
  black: 'linear-gradient(135deg,#1d1d1f 40%,#6b6b6d 42%,#1d1d1f 45%)',
  wood: 'repeating-linear-gradient(90deg,#b98a5a 0 6px,#a77748 6px 8px,#c09566 8px 13px)',
  photo: '',
  brand: '',
};
const SPLASH_SW: Record<Finish['splash'], string> = {
  hex: '', herringw: '', green: '', terrazzoS: '', marble: 'linear-gradient(120deg,#f1ebe3 30%,#bfb6aa 33%,#f1ebe3 37%,#f1ebe3 70%,#cfc6ba 72%,#f1ebe3 75%)',
  counter: '', square: 'repeating-linear-gradient(0deg,#f3f2ef 0 11px,#d6d3cd 11px 12px),repeating-linear-gradient(90deg,#f3f2ef 0 11px,#d6d3cd 11px 12px)', sand: 'linear-gradient(90deg,transparent 0 21px,#cfc6b8 21px 22px) 0 0/22px 22px,linear-gradient(0deg,#e2d6c4 0 21px,#cfc6b8 21px 22px) 0 0/22px 22px', subway: 'repeating-linear-gradient(0deg,#f3f2ef 0 9px,#d6d3cd 9px 10px)', zellige: 'repeating-linear-gradient(90deg,#3f6e5b 0 10px,#4f7f6a 10px 19px,#e6e2d6 19px 20px)', paint: '', photo: '',
};
const FLOOR_SW: Record<Finish['floor'], string> = {
  herring: '', walnut: '', greytile: '', terrazzo: '', checker: '',
  tile: 'linear-gradient(90deg,#e9e7e3 48%,#cfccc6 49% 51%,#e9e7e3 52%)', oak: 'repeating-linear-gradient(0deg,#caa57a 0 8px,#b28b5f 8px 9px)', concrete: 'radial-gradient(circle at 30% 40%,#b8b6b1,#a3a19c)', photo: '',
};

const SLOT_OF = { counter: 'counter', splash: 'splash', floor: 'floor' } as const;
const DEFAULT_TILE: Record<TextureSlot, PhotoTexture> = {
  floor: { w: 60, h: 60, grout: true },
  splash: { w: 20, h: 20, grout: true },
  counter: { w: 120, h: 120, grout: false },
};

/** A row of finish tiles, the last one being "your own photo". */
function SurfaceTiles<K extends string>({ slot, label, names, swatch, value, onPick }: {
  slot: TextureSlot; label: string; names: Record<K, string>; swatch: (k: K) => string; value: K; onPick: (k: K) => void;
}) {
  const photo = useApp((s) => s.photos[slot]);
  const spec = useApp((s) => s.project.finish.photo[slot]) ?? DEFAULT_TILE[slot];
  const file = useRef<HTMLInputElement>(null);
  const setSpec = (patch: Partial<PhotoTexture>) => update((p) => { p.finish.photo[slot] = { ...spec, ...patch }; }, 'ph' + slot + Object.keys(patch)[0]);
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const url = await downscale(f, 1200);
    await setPhoto(slot, url);
    update((p) => { p.finish.photo[slot] = p.finish.photo[slot] ?? DEFAULT_TILE[slot]; (p.finish as unknown as Record<string, string>)[SLOT_OF[slot]] = 'photo'; });
    toast('התמונה הוחלה. אפשר לכוון את גודל האריח.');
  };
  return (
    <>
      <div className="tiles" role="radiogroup" aria-label={label}>
        {(Object.keys(names) as K[]).map((k) => {
          const isPhoto = k === 'photo';
          return (
            <button key={k} type="button" role="radio" aria-checked={value === k} className={'tile' + (value === k ? ' on' : '')}
              onClick={() => { if (isPhoto && !photo) file.current?.click(); else onPick(k); }}>
              {isPhoto
                ? <span className="tile-sw photo" style={photo ? { backgroundImage: `url(${photo})` } : undefined}>{!photo && <Icon name="camera" />}</span>
                : <span className="tile-sw" style={{ background: swatch(k) }} />}
              <span>{isPhoto && !photo ? 'צילום שלך' : names[k]}</span>
            </button>
          );
        })}
      </div>
      {value === ('photo' as K) && photo && (
        <div className="photo-ctl">
          <div className="grid2">
            <NumberField label="רוחב אריח" value={spec.w} min={2} max={400} onChange={(v) => setSpec({ w: v })} />
            <NumberField label="גובה אריח" value={spec.h} min={2} max={400} onChange={(v) => setSpec({ h: v })} />
          </div>
          <label className="switch"><input type="checkbox" checked={spec.grout} onChange={(e) => setSpec({ grout: e.target.checked })} /><span>להוסיף קווי רובה בין האריחים</span></label>
          <div className="btns">
            <button type="button" className="btn" onClick={() => file.current?.click()}><Icon name="camera" size={20} /> צילום אחר</button>
            <button type="button" className="btn danger" onClick={() => { void setPhoto(slot, null); update((p) => { (p.finish as unknown as Record<string, string>)[SLOT_OF[slot]] = slot === 'floor' ? 'tile' : slot === 'splash' ? 'counter' : 'quartz'; }); }}><Icon name="trash" size={20} /> הסרה</button>
          </div>
          <p className="mute small">צלמו אריח אחד (או חלק מהאבן) ישר מלמעלה, באור טבעי. מכוונים את הגודל כדי שהאריחים בהדמיה יהיו בגודל האמיתי.</p>
        </div>
      )}
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
    </>
  );
}

export function FinishPanel() {
  const f = useApp((s) => s.project.finish);
  const hasIsland = useApp((s) => s.project.room.island.enabled && s.project.room.shape !== 'parallel');
  const simple = useApp((s) => s.simple);
  const set = (patch: Partial<Finish>, key?: string) => update((p) => { Object.assign(p.finish, patch); }, key);
  const [cat, setCat] = useState<{ kind: CatalogKind; current?: string; apply: (i: CatalogItem) => void } | null>(null);
  return (
    <div className="panel-body">
      {cat && <CatalogSheet kind={cat.kind} current={cat.current} onPick={cat.apply} onClose={() => setCat(null)} />}
      <section className="card">
        <h3>חזיתות <span className="mute">· {f.frontName}</span> <Help text="הצבע של דלתות הארונות והמגירות. מט או מבריק." /></h3>
        <Swatches label="צבע החזיתות" items={FRONT_COLORS} value={f.front} custom onChange={(hex, name) => set({ front: hex, frontName: name }, 'front')} />
        <button type="button" className="btn cat-open" onClick={() => setCat({ kind: 'front', apply: (i) => set({ front: i.hex, frontName: itemLabel(i), ...(i.finish ? { gloss: i.finish === 'gloss' } : {}) }) })}><Icon name="palette" size={20} /> קטלוג: Fenix, Egger, RAL ועץ</button>
        <Segmented label="גימור" value={f.gloss ? 'gloss' : 'matte'} onChange={(v) => set({ gloss: v === 'gloss' })}
          options={[{ value: 'matte', label: 'מט' }, { value: 'gloss', label: 'מבריק' }]} />
        {!simple && <>
        <h4>מטבח בשני גוונים</h4>
        <label className="switch"><input type="checkbox" checked={f.upperFront !== null} onChange={(e) => set({ upperFront: e.target.checked ? '#F2F1EE' : null })} /><span>צבע אחר לארונות העליונים</span></label>
        {f.upperFront !== null && <Swatches label="צבע העליונים" items={FRONT_COLORS} value={f.upperFront} custom onChange={(hex) => set({ upperFront: hex }, 'ufront')} />}
        {f.upperFront !== null && <button type="button" className="linkish" onClick={() => setCat({ kind: 'front', apply: (i) => set({ upperFront: i.hex }) })}>לעליונים מהקטלוג</button>}
        {hasIsland && <label className="switch"><input type="checkbox" checked={f.islandFront !== null} onChange={(e) => set({ islandFront: e.target.checked ? '#2F3B4C' : null })} /><span>צבע אחר לאי</span></label>}
        {hasIsland && f.islandFront !== null && <Swatches label="צבע האי" items={FRONT_COLORS} value={f.islandFront} custom onChange={(hex) => set({ islandFront: hex }, 'ifront')} />}
        {hasIsland && f.islandFront !== null && <button type="button" className="linkish" onClick={() => setCat({ kind: 'front', apply: (i) => set({ islandFront: i.hex }) })}>לאי מהקטלוג</button>}
        </>}
        <p className="mute small">אפשר גם לצבוע ארון בודד: לוחצים עליו ← ״עיצוב הארון הזה״.</p>
      </section>
      <section className="card">
        <h3>ידיות <Help text="הסוג והצבע של הידיות בכל המטבח. לארון בודד משנים בלחיצה עליו." /></h3>
        <Segmented label="סוג ידית" value={f.handle} onChange={(v) => set({ handle: v })}
          options={[{ value: 'bar', label: 'מוט' }, { value: 'profile', label: 'פרופיל' }, { value: 'none', label: 'בלי (לחיצה)' }]} />
        {f.handle !== 'none' && <Swatches label="צבע הידיות" items={HANDLE_COLORS} value={f.handleColor} custom onChange={(hex) => set({ handleColor: hex }, 'hcol')} />}
        {f.handle !== 'none' && <button type="button" className="linkish" onClick={() => setCat({ kind: 'handle', apply: (i) => set({ handleColor: i.hex }) })}>עוד צבעי ידיות</button>}
      </section>
      <section className="card">
        <h3>משטח <Help text="החומר של משטח העבודה. אפשר גם לצלם אבן אמיתית." /></h3>
        <SurfaceTiles slot="counter" label="משטח" names={COUNTER_TILES} swatch={(k) => COUNTER_SW[k]} value={f.counter === 'brand' ? ('none' as Finish['counter']) : f.counter} onPick={(k) => set({ counter: k })} />
        {f.counter === 'brand' && f.stone && (
          <div className="cat-chosen"><span className="cat-sw" style={{ backgroundImage: `url(${stonePreview(f.stone.hex, f.stone.vein, f.stone.pattern)})` }} /><b>{f.stone.name}</b></div>
        )}
        <button type="button" className="btn cat-open" onClick={() => setCat({ kind: 'counter', current: f.stone?.id, apply: (i) => set({ counter: 'brand', stone: { id: i.id, name: itemLabel(i), hex: i.hex, vein: i.vein ?? i.hex, pattern: i.pattern ?? 'solid' } }) })}><Icon name="palette" size={20} /> קטלוג: Caesarstone, Dekton, שיש ועץ</button>
      </section>
      <section className="card">
        <h3>חיפוי קיר <Help text="מה שעל הקיר בין המשטח לארונות העליונים." /></h3>
        <SurfaceTiles slot="splash" label="חיפוי קיר" names={SPLASH_NAMES} value={f.splash} onPick={(k) => set({ splash: k })}
          swatch={(k) => (k === 'counter' ? COUNTER_SW[f.counter] : k === 'paint' ? f.wallColor : SPLASH_SW[k] || surfacePreview(k))} />
      </section>
      <section className="card">
        <h3>רצפה <Help text="אפשר לבחור, או לצלם אריח אמיתי ולקבל אותו בגודל האמיתי." /></h3>
        <SurfaceTiles slot="floor" label="רצפה" names={FLOOR_NAMES} swatch={(k) => FLOOR_SW[k] || surfacePreview(k)} value={f.floor} onPick={(k) => set({ floor: k })} />
      </section>
      <section className="card">
        <h3>צבע הקירות</h3>
        <Swatches label="צבע הקירות" items={WALL_COLORS} value={f.wallColor} custom onChange={(hex) => set({ wallColor: hex }, 'wcol')} />
        <button type="button" className="linkish" onClick={() => setCat({ kind: 'wall', apply: (i) => set({ wallColor: i.hex }) })}>עוד צבעי קיר</button>
      </section>
      <section className="card">
        <h3>תאורה <Help text="פס לד מתחת לארונות העליונים, צבע האור, ומנורות תלויות מעל האי. רואים הכי טוב במצב ערב (כפתור הירח)." /></h3>
        <label className="switch"><input type="checkbox" checked={f.light.led} onChange={(e) => set({ light: { ...f.light, led: e.target.checked } })} /><span>פס לד מתחת לארונות העליונים</span></label>
        <Segmented showLabel label="צבע האור" value={f.light.temp} onChange={(v) => set({ light: { ...f.light, temp: v } })}
          options={[{ value: 'warm', label: 'חם (צהבהב)' }, { value: 'neutral', label: 'ניטרלי' }, { value: 'cool', label: 'קר (לבן)' }]} />
        {hasIsland ? (
          <>
            <Segmented showLabel label="מנורות מעל האי" value={f.light.pendants} onChange={(v) => set({ light: { ...f.light, pendants: v } })}
              options={[{ value: 'none', label: 'בלי' }, { value: 'globe', label: 'כדור' }, { value: 'dome', label: 'כיפה' }, { value: 'cone', label: 'קונוס' }, { value: 'linear', label: 'גוף ארוך' }]} />
            {f.light.pendants !== 'none' && f.light.pendants !== 'globe' && (
              <Segmented showLabel label="צבע המנורות" value={f.light.pendantColor} onChange={(v) => set({ light: { ...f.light, pendantColor: v } })}
                options={[{ value: 'black', label: 'שחור' }, { value: 'white', label: 'לבן' }, { value: 'brass', label: 'פליז' }]} />
            )}
          </>
        ) : <p className="mute small">מנורות תלויות אפשר להוסיף כשיש אי.</p>}
        <button type="button" className="btn" onClick={() => setUi({ view: '3d', night: true })}><Icon name="moon" size={20} /> לראות בערב</button>
      </section>
      {!simple && <section className="card">
        <h3>אווירה</h3>
        <label className="switch"><input type="checkbox" checked={f.props} onChange={(e) => set({ props: e.target.checked })} /><span>אביזרים על המשטח: עציץ, קערת פירות, קרשי חיתוך</span></label>
      </section>}
    </div>
  );
}
