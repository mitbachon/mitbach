import { useRef, useState } from 'react';
import { SHAPE_NAMES } from '../model/defaults';
import { normalizeProject } from '../model/normalize';
import type { Shape } from '../model/types';
import { addProject, deleteProject, duplicateProject, newProject, openProject, renameProject, toast, useApp } from '../store';
import { Sheet } from './controls';
import { Icon } from './icons';
import { cleanPhotos } from './ExportPanel';
import { AiImportButtons } from './AiImport';

const dateFmt = new Intl.DateTimeFormat('he-IL', { dateStyle: 'short', timeStyle: 'short' });

export function ProjectsSheet({ onClose }: { onClose: () => void }) {
  const projects = useApp((s) => s.projects);
  const current = useApp((s) => s.project);
  const [name, setName] = useState(current.name);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const importFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      const p = normalizeProject(data.project ?? data);
      await addProject(p, typeof data.sketch === 'string' && data.sketch.startsWith('data:image/') ? data.sketch : null, cleanPhotos(data.photos));
      toast('הפרויקט יובא');
      onClose();
    } catch {
      toast('לא הצלחתי לקרוא את הקובץ. צריך קובץ פרויקט ‎.json‎ מהאתר הזה.');
    }
  };

  return (
    <Sheet title="הפרויקטים שלי" onClose={onClose}>
      <section className="card">
        <label className="nf" htmlFor="pname">
          <span className="lab">שם הפרויקט הפתוח</span>
          <div className="nf-row">
            <input id="pname" className="wide" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} onBlur={() => renameProject(name)}
              onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
          </div>
        </label>
        <div className="btns">
          <button type="button" className="btn" onClick={() => { void duplicateProject(); onClose(); }}><Icon name="copy" size={20} /> שכפול הפרויקט</button>
          <button type="button" className="btn pri" onClick={() => setCreating((v) => !v)} aria-expanded={creating}><Icon name="plus" size={20} /> פרויקט חדש</button>
          <button type="button" className="btn" onClick={() => file.current?.click()}><Icon name="upload" size={20} /> ייבוא קובץ</button>
        </div>
        {creating && (
          <div className="newp" role="group" aria-label="צורת המטבח החדש">
            {(['one', 'L', 'U', 'parallel'] as Shape[]).map((s) => (
              <button key={s} type="button" className="btn" onClick={() => { void newProject(s); onClose(); }}>{SHAPE_NAMES[s]}</button>
            ))}
            <button type="button" className="btn" onClick={() => { void newProject('L', true); onClose(); }}>L עם אי</button>
          </div>
        )}
        <h4>או מתמונה</h4>
        <div onClickCapture={() => onClose()}><AiImportButtons /></div>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => { void importFile(e.target.files?.[0]); e.target.value = ''; }} />
        <p className="mute small"><a href="./v1/" className="linkish">פתיחת הגרסה הקודמת של האתר (גרסה 1)</a>. יש לה רשימת פרויקטים נפרדת, כך שהיא לא משנה כלום כאן.</p>
        <p className="mute small">הכול נשמר אוטומטית בדפדפן הזה. כדי להעביר למכשיר אחר: ״ייצוא״ ← קובץ פרויקט או קישור לשיתוף.</p>
      </section>
      <ul className="plist">
        {projects.map((m) => (
          <li key={m.id} className={m.id === current.id ? 'on' : ''}>
            <button type="button" className="plist-main" onClick={() => { void openProject(m.id); onClose(); }} aria-current={m.id === current.id}>
              <b>{m.id === current.id ? current.name : m.name}</b>
              <span className="mute">{SHAPE_NAMES[m.shape as Shape] ?? ''} · {dateFmt.format(m.updatedAt)}</span>
            </button>
            {confirm === m.id ? (
              <>
                <button type="button" className="btn danger sm" onClick={() => { void deleteProject(m.id); setConfirm(null); }}>למחוק?</button>
                <button type="button" className="btn sm" onClick={() => setConfirm(null)}>ביטול</button>
              </>
            ) : (
              <button type="button" className="icon-btn danger" aria-label={`מחיקת ${m.name}`} onClick={() => setConfirm(m.id)}><Icon name="trash" size={20} /></button>
            )}
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
