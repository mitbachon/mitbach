import { BackupCard } from './Safety';
import { useEffect, useState } from 'react';
import type { Backup } from '../lib/storage';
import { addVariant, duplicateProject, listBackups, openProject, renameProject, renameVariant, restoreBackup, setSimple, startTour, useApp } from '../store';
import { CompareSheet } from './Compare';
import { Help } from './Help';
import { InstallHelp } from './Welcome';
import { Sheet } from './controls';
import { Icon } from './icons';

/** Options A / B of the same kitchen: switch, add, rename, compare. */
function VariantsCard({ onClose }: { onClose: () => void }) {
  const current = useApp((s) => s.project);
  const projects = useApp((s) => s.projects);
  const [cmp, setCmp] = useState(false);
  const [label, setLabel] = useState(current.variant ?? '');
  const list = current.group ? projects.filter((m) => m.group === current.group).sort((a, b) => (a.variant ?? '').localeCompare(b.variant ?? '', 'he')) : [];
  const other = list.find((m) => m.id !== current.id);
  return (
    <section className="card">
      <h3>אפשרויות לאותו מטבח <Help text="רוצים לנסות סידור או צבע אחר בלי לקלקל את מה שיש? יוצרים אפשרות נוספת, ועוברים ביניהן בלחיצה." /></h3>
      {list.length > 1 && (
        <div className="var-chips" role="group" aria-label="אפשרויות">
          {list.map((m) => (
            <button key={m.id} type="button" className="chip" aria-pressed={m.id === current.id} onClick={() => { if (m.id !== current.id) { void openProject(m.id); onClose(); } }}>אפשרות {m.variant}</button>
          ))}
        </div>
      )}
      <div className="btns">
        <button type="button" className="btn pri" onClick={() => { void addVariant(); onClose(); }}><Icon name="plus" size={20} /> אפשרות חדשה (מתחילה כהעתק של זו)</button>
        {other && <button type="button" className="btn" onClick={() => setCmp(true)}><Icon name="compare" size={20} /> השוואה</button>}
      </div>
      {current.group && (
        <label className="nf" htmlFor="vname">
          <span className="lab">שם האפשרות</span>
          <div className="nf-row">
            <input id="vname" value={label} maxLength={20} onChange={(e) => setLabel(e.target.value)} />
            <button type="button" className="btn" onClick={() => renameVariant(label)}>שמירה</button>
          </div>
        </label>
      )}
      {cmp && other && <CompareSheet ids={[current.id, other.id]} onClose={() => setCmp(false)} />}
    </section>
  );
}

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
      <VariantsCard onClose={onClose} />
      <div className="btns">
        <button type="button" className="btn" onClick={() => { void duplicateProject(); onClose(); }}><Icon name="copy" size={20} /> שכפול כמטבח נפרד</button>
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

/** Home screen settings: simple mode, the walkthrough, installing the app. */
export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const simple = useApp((s) => s.simple);
  return (
    <Sheet title="הגדרות" onClose={onClose}>
      <section className="card">
        <label className="switch big">
          <input type="checkbox" checked={simple} onChange={(e) => setSimple(e.target.checked)} />
          <span><b>מצב פשוט</b><br /><span className="mute small">טקסט גדול יותר, ורק האפשרויות החשובות. מתאים למי שמשתמש פעם ראשונה.</span></span>
        </label>
      </section>
      <BackupCard />
      <section className="card">
        <h3>סיור קצר</h3>
        <p className="mute small">הסבר של דקה על המסך: איך מסובבים, מוסיפים ארון ומשנים צבע.</p>
        <button type="button" className="btn" onClick={() => { startTour(); onClose(); }}>להראות שוב את הסיור</button>
        <p className="mute small">הסיור מתחיל כשנכנסים למטבח.</p>
      </section>
      <section className="card">
        <h3>התקנה בטלפון</h3>
        <InstallHelp />
      </section>
    </Sheet>
  );
}
