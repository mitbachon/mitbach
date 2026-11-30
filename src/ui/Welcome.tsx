import { useEffect, useState } from 'react';
import { install } from '../lib/install';
import { storage } from '../lib/storage';
import { setSimple, setUi, toast, useApp } from '../store';
import { Sheet } from './controls';
import { Icon, type IconName } from './icons';

const TIPS: [IconName, string, string][] = [
  ['plus', 'מוסיפים בלחיצה', 'בכל מקום פנוי בקיר יש +. לוחצים ובוחרים ארון, מדף, חלון או דלת.'],
  ['cabinets', 'לוחצים על ארון', 'מחליפים לסוג אחר, משנים רוחב וצבע, מזיזים או מסירים.'],
  ['cube', 'לסובב', 'המבט קבוע. כפתור "לסובב" מאפשר להסתכל מכל הכיוונים.'],
  ['ruler', 'הכול נמדד', 'הפס הצבעוני מראה כמה ס״מ נשארו בכל קיר.'],
  ['sparkle', 'הדמיה ריאליסטית', 'כפתור אחד, ותמונה שנראית כמו צילום.'],
];

/** Install as an app: native prompt on Android, short instructions on iPhone. */
export function InstallHelp({ onDone }: { onDone?: () => void }) {
  const [can, setCan] = useState(install.canPrompt());
  useEffect(() => install.onChange(() => setCan(install.canPrompt())), []);
  if (install.isStandalone()) return <p className="mute small">האפליקציה כבר מותקנת ✓</p>;
  if (can) {
    return (
      <button type="button" className="btn pri" onClick={async () => { if (await install.prompt()) { toast('האפליקציה הותקנה'); onDone?.(); } }}>
        <Icon name="download" size={20} /> התקנה כאפליקציה
      </button>
    );
  }
  if (install.isIOS()) {
    return (
      <ol className="install-steps">
        <li>פותחים את האתר ב־<b>Safari</b>.</li>
        <li>לוחצים על כפתור השיתוף <Icon name="share" size={16} /> (למטה במסך).</li>
        <li>גוללים ובוחרים <b>״הוספה למסך הבית״</b>, ואז <b>״הוספה״</b>.</li>
      </ol>
    );
  }
  return (
    <ol className="install-steps">
      <li>בדפדפן (Chrome או Samsung Internet) פותחים את התפריט <b>⋮</b> או <b>≡</b>.</li>
      <li>בוחרים <b>״התקנת אפליקציה״</b> או <b>״הוספה למסך הבית״</b>.</li>
    </ol>
  );
}

export function Welcome() {
  const ready = useApp((s) => s.ready);
  const [open, setOpen] = useState(() => !storage.pref('welcomed', false));
  const simple = useApp((s) => s.simple);
  if (!ready || !open) return null;
  const close = () => { storage.setPref('welcomed', true); setOpen(false); };
  return (
    <Sheet title="ברוכים הבאים למתכנן המטבח" onClose={close}>
      <ul className="tips">
        {TIPS.map(([ic, t, d]) => (
          <li key={t}><span className="action-ic"><Icon name={ic} /></span><span><b>{t}</b><br /><span className="mute small">{d}</span></span></li>
        ))}
      </ul>
      <label className="switch big">
        <input type="checkbox" checked={simple} onChange={(e) => setSimple(e.target.checked)} />
        <span><b>מצב פשוט</b> <span className="mute small">טקסט גדול ופחות אפשרויות (אפשר לשנות בהגדרות)</span></span>
      </label>
      <div className="btns">
        <button type="button" className="btn pri" onClick={close}>להתחיל</button>
        <button type="button" className="btn" onClick={() => { close(); setUi({ aiImport: 'sketch' }); }}><Icon name="camera" size={20} /> מטבח משרטוט או מצילום</button>
      </div>
      <details className="install-box">
        <summary>להתקין כאפליקציה בטלפון</summary>
        <InstallHelp onDone={close} />
      </details>
      <p className="mute small">הכול נשמר אצלכם בטלפון או במחשב, בלי הרשמה ובחינם.</p>
    </Sheet>
  );
}
