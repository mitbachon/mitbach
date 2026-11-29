import { useState } from 'react';
import { duplicateProject, renameProject, useApp } from '../store';
import { Sheet } from './controls';
import { Icon } from './icons';

/** Inside a project: rename it or make a copy. The list of projects lives on the home screen. */
export function RenameSheet({ onClose }: { onClose: () => void }) {
  const current = useApp((s) => s.project);
  const [name, setName] = useState(current.name);
  const save = () => { renameProject(name); onClose(); };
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
    </Sheet>
  );
}
