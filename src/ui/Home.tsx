import { useEffect, useMemo, useRef, useState } from 'react';
import type { Project } from '../model/types';
import { computeLayout } from '../model/layout';
import { storage } from '../lib/storage';
import { PlanDrawing } from '../views/drawings';
import { SHAPE_NAMES } from '../model/defaults';
import { normalizeProject } from '../model/normalize';
import type { Shape } from '../model/types';
import { type RoomSizes, deleteForever, deleteProject, groupOf, duplicateStored, newProject, openProject, renameStored, restoreFromTrash, setUi, useApp } from '../store';
import { NumberField, Segmented, Sheet } from './controls';
import { Icon } from './icons';
import { ShapeIcon } from './Panels';
import { CompareSheet } from './Compare';
import { backupNow, restoreFile, SafetyBanners } from './Safety';

const dateFmt = new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const WALL_HINT: Record<Shape, string> = {
  one: 'הקיר שעליו המטבח.',
  L: 'קיר A הוא הקיר הראשי, וקיר B יוצא ממנו בפינה.',
  U: 'קיר A באמצע, וקירות B ו־C יוצאים משני הצדדים.',
  parallel: 'שני קירות זה מול זה.',
};

function NewProjectSheet({ onClose }: { onClose: () => void }) {
  const [island, setIsland] = useState(false);
  const [starter, setStarter] = useState<'empty' | 'basic'>('empty');
  const [shape, setShape] = useState<Shape | null>(null);
  const [sz, setSz] = useState<RoomSizes>({ A: 360, B: 240, C: 240, galley: 300, island: 180, ceiling: 260 });
  const set = (patch: Partial<RoomSizes>) => setSz((x) => ({ ...x, ...patch }));
  if (shape) {
    const withIsland = island && shape !== 'parallel';
    return (
      <Sheet title="מה אורך הקירות?" onClose={onClose}>
        <p className="mute small">מודדים כל קיר מפינה לפינה (או עד הסוף שלו), בס״מ. {WALL_HINT[shape]} אפשר לשנות אחר כך בלשונית ״חדר״.</p>
        <div className="sizes">
          <span className="sizes-ic"><ShapeIcon shape={shape} island={withIsland} /></span>
          <div className="sizes-f">
            <NumberField label={shape === 'one' ? 'אורך הקיר' : 'אורך קיר A'} value={sz.A} min={60} max={1200} onChange={(v) => set({ A: v })} />
            {shape !== 'one' && <NumberField label="אורך קיר B" value={sz.B ?? 240} min={60} max={1200} onChange={(v) => set({ B: v })} />}
            {shape === 'U' && <NumberField label="אורך קיר C" value={sz.C ?? 240} min={60} max={1200} onChange={(v) => set({ C: v })} />}
            {shape === 'parallel' && <NumberField label="מרחק בין הקירות" value={sz.galley ?? 300} min={150} max={600} onChange={(v) => set({ galley: v })} />}
            {withIsland && <NumberField label="אורך האי" value={sz.island ?? 180} min={60} max={500} onChange={(v) => set({ island: v })} />}
            <NumberField label="גובה התקרה" value={sz.ceiling ?? 260} min={200} max={400} onChange={(v) => set({ ceiling: v })} />
          </div>
        </div>
        <div className="btns">
          <button type="button" className="btn pri big" onClick={() => { onClose(); void newProject(shape, withIsland, starter, sz); }}><Icon name="check" size={20} /> יצירת המטבח</button>
          <button type="button" className="btn" onClick={() => setShape(null)}>חזרה</button>
        </div>
      </Sheet>
    );
  }
  return (
    <Sheet title="מטבח חדש" onClose={onClose}>
      <Segmented label="נקודת התחלה" value={starter} onChange={setStarter}
        options={[{ value: 'empty', label: 'קירות ריקים' }, { value: 'basic', label: 'עם ארונות בסיס' }]} />
      <p className="mute small">{starter === 'empty' ? 'מתחילים מאפס ומוסיפים ארונות בעצמכם.' : 'מקבלים סידור התחלתי שמתאים לאורך הקירות (כיור, כיריים, מדיח ועוד), ומשנים הכול.'} בשלב הבא מכניסים את אורך הקירות.</p>
      <div className="newshapes">
        {(['one', 'L', 'U', 'parallel'] as Shape[]).map((sh) => (
          <button key={sh} type="button" className="shape big" onClick={() => { setShape(sh); if (sh === 'L') set({ A: 360, B: 240 }); if (sh === 'U') set({ A: 300, B: 240, C: 240 }); if (sh === 'parallel') set({ A: 300, B: 300 }); if (sh === 'one') set({ A: 360 }); }}>
            <ShapeIcon shape={sh} island={island && sh !== 'parallel'} />
            <span>{SHAPE_NAMES[sh]}</span>
          </button>
        ))}
      </div>
      <label className="switch"><input type="checkbox" checked={island} onChange={(e) => setIsland(e.target.checked)} /><span>עם אי</span></label>
    </Sheet>
  );
}

function TrashSheet({ onClose }: { onClose: () => void }) {
  const trash = useApp((s) => s.trash);
  const fmt = new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'short' });
  return (
    <Sheet title="סל המחזור" onClose={onClose}>
      <p className="mute small">מטבחים שנמחקו נשמרים כאן 90 יום, ואז נמחקים לגמרי.</p>
      {trash.length === 0 ? <p className="mute">הסל ריק.</p> : (
        <ul className="ver-list">
          {trash.map((t) => (
            <li key={t.meta.id}>
              <span><b>{t.meta.name}</b> <span className="mute small">· נמחק ב־{fmt.format(t.deletedAt)}</span></span>
              <span className="btns" style={{ marginTop: 0 }}>
                <button type="button" className="btn sm pri" onClick={() => void restoreFromTrash(t.meta.id)}>שחזור</button>
                <button type="button" className="btn sm danger" onClick={() => void deleteForever(t.meta.id)}>מחיקה סופית</button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}

function ProjectMenu({ id, name, onClose }: { id: string; name: string; onClose: () => void }) {
  const [value, setValue] = useState(name);
  const [confirm, setConfirm] = useState(false);
  return (
    <Sheet title={name} onClose={onClose}>
      <label className="nf" htmlFor="rn">
        <span className="lab">שם הפרויקט</span>
        <div className="nf-row">
          <input id="rn" className="wide" value={value} maxLength={60} onChange={(e) => setValue(e.target.value)} />
          <button type="button" className="btn" onClick={() => { void renameStored(id, value); onClose(); }}>שמירה</button>
        </div>
      </label>
      <div className="btns">
        <button type="button" className="btn" onClick={() => { void duplicateStored(id); onClose(); }}><Icon name="copy" size={20} /> שכפול</button>
        {confirm
          ? <button type="button" className="btn danger" onClick={() => { void (async () => { const g = useApp.getState().projects.find((m) => m.id === id); const all = useApp.getState().projects.filter((m) => g && groupOf(m) === groupOf(g)); for (const m of all) await deleteProject(m.id); })(); onClose(); }}><Icon name="trash" size={20} /> כן, להעביר לסל המחזור</button>
          : <button type="button" className="btn danger" onClick={() => setConfirm(true)}><Icon name="trash" size={20} /> מחיקה</button>}
      </div>
    </Sheet>
  );
}

/** A card without a 3D picture shows the kitchen's plan (light SVG, no 3D needed). */
function PlanThumb({ id, shape }: { id: string; shape: Shape }) {
  const [p, setP] = useState<Project | null>(null);
  useEffect(() => { void storage.project(id).then((x) => x && setP(normalizeProject(x))); }, [id]);
  const layout = useMemo(() => (p ? computeLayout(p) : null), [p]);
  if (!p || !layout) return <ShapeIcon shape={shape} />;
  return <span className="plan-thumb"><PlanDrawing p={p} layout={layout} fs={16} /></span>;
}

/** Start screen: every saved kitchen as a card with its picture. */
export function Home() {
  const projects = useApp((s) => s.projects);
  const thumbs = useApp((s) => s.thumbs);
  const [creating, setCreating] = useState(false);
  const [menu, setMenu] = useState<{ id: string; name: string } | null>(null);
  const [trashOpen, setTrashOpen] = useState(false);
  // compare: pick two cards
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [comparing, setComparing] = useState<[string, string] | null>(null);
  const pick = (id: string) => {
    const next = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id].slice(-2);
    setPicked(next);
    if (next.length === 2) { setComparing([next[0], next[1]]); setPicking(false); setPicked([]); }
  };
  const trashCount = useApp((s) => s.trash.length);
  // options of one kitchen show as one card (the most recent one opens)
  const counts = new Map<string, number>();
  for (const m of projects) counts.set(groupOf(m), (counts.get(groupOf(m)) ?? 0) + 1);
  const cards = projects.filter((m, i) => projects.findIndex((x) => groupOf(x) === groupOf(m)) === i);
  const file = useRef<HTMLInputElement>(null);
  return (
    <main className="home">
      <div className="home-in">
        <div className="home-h">
          <h1>המטבחים שלי</h1>
          {projects.length >= 2 && (
            <button type="button" className={'btn sm' + (picking ? ' pri' : '')} aria-pressed={picking} onClick={() => { setPicking(!picking); setPicked([]); }}>
              <Icon name="compare" size={18} /> {picking ? 'ביטול השוואה' : 'השוואה'}
            </button>
          )}
        </div>
        <SafetyBanners />
        {picking && <p className="pick-hint" role="status">בוחרים שני מטבחים להשוואה ({picked.length} מתוך 2)</p>}
        <div className="cards">
          <button type="button" className="pcard new" onClick={() => setCreating(true)}>
            <span className="pcard-img"><Icon name="plus" size={40} /></span>
            <b>מטבח חדש</b>
            <span className="mute small">מתחילים מקירות ריקים</span>
          </button>
          <button type="button" className="pcard new" onClick={() => setUi({ aiImport: 'sketch' })}>
            <span className="pcard-img"><Icon name="camera" size={40} /></span>
            <b>מטבח מתמונה</b>
            <span className="mute small">משרטוט יד או מצילום של החדר</span>
          </button>
          {cards.map((m) => (
            <div key={m.id} className="pcard">
              <button type="button" className={'pcard-open' + (picked.includes(m.id) ? ' picked' : '')} onClick={() => (picking ? pick(m.id) : void openProject(m.id))} aria-label={picking ? `בחירה להשוואה: ${m.name}` : `פתיחת ${m.name}`} aria-pressed={picking ? picked.includes(m.id) : undefined}>
                <span className="pcard-img">{thumbs[m.id] ? <img src={thumbs[m.id]} alt="" /> : <PlanThumb id={m.id} shape={m.shape as Shape} />}</span>
                <b>{m.name}</b>
                <span className="mute small">{SHAPE_NAMES[m.shape as Shape] ?? ''} · {dateFmt.format(m.updatedAt)}</span>
                {(counts.get(groupOf(m)) ?? 1) > 1 && <span className="var-badge">{counts.get(groupOf(m))} אפשרויות</span>}
              </button>
              <button type="button" className="icon-btn pcard-more" aria-label={`אפשרויות: ${m.name}`} onClick={() => setMenu({ id: m.id, name: m.name })}><Icon name="more" /></button>
            </div>
          ))}
        </div>
        <div className="home-foot">
          {projects.length > 0 && <button type="button" className="btn" onClick={() => void backupNow()}><Icon name="download" size={20} /> גיבוי כל המטבחים</button>}
          <button type="button" className="btn" onClick={() => file.current?.click()}><Icon name="upload" size={20} /> פתיחת קובץ או גיבוי</button>
          {trashCount > 0 && <button type="button" className="trash-link" onClick={() => setTrashOpen(true)}><Icon name="trash" size={18} /> סל המחזור ({trashCount})</button>}
          <details className="old-versions">
            <summary className="linkish">גרסאות קודמות של האתר</summary>
            <a className="linkish" href="./v9/">גרסה 9 (לפני העיצוב החדש)</a>
            <a className="linkish" href="./v1/">גרסה 1 (הראשונה)</a>
            <p className="mute small">לכל גרסה יש שמירה משלה. כדי לפתוח שם מטבח: כאן ״גיבוי כל המטבחים״, ושם ״פתיחת קובץ או גיבוי״.</p>
          </details>
        </div>
        <p className="mute small">כל שינוי נשמר לבד בטלפון הזה, בלי הרשמה. מטבח שנמחק נשאר בסל המחזור 90 יום. ״גיבוי כל המטבחים״ יוצר קובץ אחד שאפשר להחזיר בכל טלפון.</p>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => { void restoreFile(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      {creating && <NewProjectSheet onClose={() => setCreating(false)} />}
      {comparing && <CompareSheet ids={comparing} onClose={() => setComparing(null)} />}
      {trashOpen && <TrashSheet onClose={() => setTrashOpen(false)} />}
      {menu && <ProjectMenu id={menu.id} name={menu.name} onClose={() => setMenu(null)} />}
    </main>
  );
}
