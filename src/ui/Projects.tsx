import { useEffect, useState } from 'react';
import type { Backup } from '../lib/storage';
import { duplicateProject, listBackups, renameProject, restoreBackup, useApp } from '../store';
import { Sheet } from './controls';
import { Icon } from './icons';

/** Inside a project: rename it or make a copy. The list of projects lives on the home screen. */
export function RenameSheet({ onClose }: { onClose: () => void }) {
  const current = useApp((s) => s.project);
  const [name, setName] = useState(current.name);
  const save = () => { renameProject(name); onClose(); };
  const [backups, setBackups] = useState<Backup[] | null>(null);
  useEffect(() => { void listBackups().then(setBackups); }, []);
  const fmt = new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return (
    <Sheet title="הפרויקט" onClose={onClose}>
      <label className="nf" htmlFor="pname">
        <span className="lab">שם הפרויקט</span>
        <div className="nf-row">
          <input id="pname" className="wide" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') save(); }} />
          <button type="button" className="btn pri" onClick={save}>שמירה</button>
        </div>
      </label>
      <div className="btns">
        <button type="button" className="btn" onClick={() => { void duplicateProject(); onClose(); }}><Icon name="copy" size={20} /> שכפול הפרויקט</button>
      </div>
      <section className="card">
        <h3>גרסאות קודמות</h3>
        <p className="mute small">כל כמה דקות של עבודה נשמרת גרסה. אפשר לחזור לכל אחת מהן, וגם לבטל את החזרה.</p>
        {backups === null ? <p className="mute small">טוען…</p> : backups.length === 0 ? <p className="mute small">עוד אין גרסאות שמורות.</p> : (
          <ul className="ver-list">
            {backups.map((b) => (
              <li key={b.at}>
                <span>{fmt.format(b.at)}</span>
                <button type="button" className="btn sm" onClick={() => { restoreBackup(b); onClose(); }}>חזרה לגרסה הזו</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Sheet>
  );
}
