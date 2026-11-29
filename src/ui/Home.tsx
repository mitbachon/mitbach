import { useRef, useState } from 'react';
import { SHAPE_NAMES } from '../model/defaults';
import { normalizeProject } from '../model/normalize';
import type { Shape } from '../model/types';
import { addProject, deleteForever, deleteProject, duplicateStored, newProject, openProject, renameStored, restoreFromTrash, setUi, toast, useApp } from '../store';
import { cleanPhotos } from './ExportPanel';
import { Segmented, Sheet } from './controls';
import { Icon } from './icons';
import { ShapeIcon } from './Panels';

const dateFmt = new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function NewProjectSheet({ onClose }: { onClose: () => void }) {
  const [island, setIsland] = useState(false);
  const [starter, setStarter] = useState<'empty' | 'basic'>('empty');
  return (
    <Sheet title="מטבח חדש" onClose={onClose}>
      <Segmented label="נקודת התחלה" value={starter} onChange={setStarter}
        options={[{ value: 'empty', label: 'קירות ריקים' }, { value: 'basic', label: 'עם ארונות בסיס' }]} />
      <p className="mute small">{starter === 'empty' ? 'מתחילים מאפס ומוסיפים ארונות בעצמכם.' : 'מקבלים סידור התחלתי שמתאים לקירות (כיור, כיריים, מדיח ועוד), ומשנים הכול.'} את האורכים משנים בלשונית ״חדר״.</p>
      <div className="newshapes">
        {(['one', 'L', 'U', 'parallel'] as Shape[]).map((s) => (
          <button key={s} type="button" className="shape big" onClick={() => { onClose(); void newProject(s, island && s !== 'parallel', starter); }}>
            <ShapeIcon shape={s} island={island && s !== 'parallel'} />
            <span>{SHAPE_NAMES[s]}</span>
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
      <p className="mute small">מטבחים שנמחקו נשמרים כאן 30 יום, ואז נמחקים לגמרי.</p>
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
          ? <button type="button" className="btn danger" onClick={() => { void deleteProject(id); onClose(); }}><Icon name="trash" size={20} /> כן, להעביר לסל המחזור</button>
          : <button type="button" className="btn danger" onClick={() => setConfirm(true)}><Icon name="trash" size={20} /> מחיקה</button>}
      </div>
    </Sheet>
  );
}

/** Start screen: every saved kitchen as a card with its picture. */
export function Home() {
  const projects = useApp((s) => s.projects);
  const thumbs = useApp((s) => s.thumbs);
  const [creating, setCreating] = useState(false);
  const [menu, setMenu] = useState<{ id: string; name: string } | null>(null);
  const [trashOpen, setTrashOpen] = useState(false);
  const trashCount = useApp((s) => s.trash.length);
  const file = useRef<HTMLInputElement>(null);
  const importFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      await addProject(normalizeProject(data.project ?? data), typeof data.sketch === 'string' && data.sketch.startsWith('data:image/') ? data.sketch : null, cleanPhotos(data.photos));
      toast('הפרויקט נפתח');
    } catch { toast('לא הצלחתי לקרוא את הקובץ'); }
  };
  return (
    <main className="home">
      <div className="home-in">
        <h1>המטבחים שלי</h1>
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
          {projects.map((m) => (
            <div key={m.id} className="pcard">
              <button type="button" className="pcard-open" onClick={() => void openProject(m.id)} aria-label={`פתיחת ${m.name}`}>
                <span className="pcard-img">{thumbs[m.id] ? <img src={thumbs[m.id]} alt="" /> : <ShapeIcon shape={m.shape as Shape} />}</span>
                <b>{m.name}</b>
                <span className="mute small">{SHAPE_NAMES[m.shape as Shape] ?? ''} · {dateFmt.format(m.updatedAt)}</span>
              </button>
              <button type="button" className="icon-btn pcard-more" aria-label={`אפשרויות: ${m.name}`} onClick={() => setMenu({ id: m.id, name: m.name })}><Icon name="more" /></button>
            </div>
          ))}
        </div>
        <div className="home-foot">
          <button type="button" className="btn" onClick={() => file.current?.click()}><Icon name="upload" size={20} /> פתיחת קובץ פרויקט</button>
          {trashCount > 0 && <button type="button" className="trash-link" onClick={() => setTrashOpen(true)}><Icon name="trash" size={18} /> סל המחזור ({trashCount})</button>}
          <a className="linkish" href="./v1/">הגרסה הקודמת של האתר</a>
        </div>
        <p className="mute small">הכול נשמר אוטומטית בדפדפן הזה, בלי הרשמה. כדי להעביר מטבח למכשיר אחר: בתוך הפרויקט ← ״ייצוא״ ← קישור או קובץ.</p>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => { void importFile(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      {creating && <NewProjectSheet onClose={() => setCreating(false)} />}
      {trashOpen && <TrashSheet onClose={() => setTrashOpen(false)} />}
      {menu && <ProjectMenu id={menu.id} name={menu.name} onClose={() => setMenu(null)} />}
    </main>
  );
}
