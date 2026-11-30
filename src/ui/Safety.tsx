/** Keeping the kitchens safe: install warning on iPhone, backup reminder, backup / restore buttons. */
import { useEffect, useState } from 'react';
import { readBackup, saveBackup } from '../lib/backup';
import { install } from '../lib/install';
import { storage } from '../lib/storage';
import { importKitchens, toast, useApp } from '../store';
import { Icon } from './icons';
import { InstallHelp } from './Welcome';

const WEEK = 7 * 864e5;

export async function backupNow() {
  try {
    const n = await saveBackup();
    if (n >= 0) toast(`נשמר גיבוי של ${n} מטבחים`);
    return n;
  } catch { toast('לא הצלחתי ליצור את קובץ הגיבוי'); return -1; }
}

export async function restoreFile(f: File | undefined) {
  if (!f) return;
  try {
    const list = readBackup(await f.text());
    const n = await importKitchens(list);
    toast(n ? `נוספו ${n} מטבחים מהקובץ` : 'כל המטבחים בקובץ כבר נמצאים כאן');
  } catch { toast('לא הצלחתי לקרוא את הקובץ'); }
}

/** banners at the top of the home screen */
export function SafetyBanners() {
  const projects = useApp((s) => s.projects);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [showInstall, setShowInstall] = useState(false);
  const [, force] = useState(0);
  useEffect(() => { void navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null)); }, []);
  if (!projects.length) return null;
  const ios = install.isIOS();
  const standalone = install.isStandalone();
  const last = storage.pref<number>('lastBackupFile', 0);
  const newest = Math.max(...projects.map((m) => m.updatedAt));
  const snoozed = Date.now() - storage.pref<number>('backupSnooze', 0) < 3 * 864e5;
  // not on the first days: a reminder only once there is real work to lose
  const since = storage.pref<number>('firstUse', 0) || Date.now();
  if (!storage.pref<number>('firstUse', 0)) storage.setPref('firstUse', since);
  const needBackup = newest > last && Date.now() - last > WEEK && !snoozed && Date.now() - since > 2 * 864e5;
  return (
    <>
      {!standalone && (ios || persisted === false) && (
        <div className="safety warn" role="note">
          <Icon name="warn" />
          <div>
            <b>כדי שהמטבחים לא יימחקו</b>
            <p>{ios
              ? 'באייפון, ספארי מוחק נתונים של אתרים שלא נכנסו אליהם שבוע. אחרי התקנה למסך הבית זה לא קורה.'
              : 'הדפדפן עלול לפנות את הנתונים כשהזיכרון מתמלא. אחרי התקנה כאפליקציה הם שמורים טוב יותר.'}</p>
            <button type="button" className="btn sm pri" onClick={() => setShowInstall((v) => !v)}>{showInstall ? 'הסתרה' : 'איך מתקינים'}</button>
            {showInstall && <InstallHelp />}
          </div>
        </div>
      )}
      {needBackup && (
        <div className="safety" role="note">
          <Icon name="download" />
          <div>
            <b>{last ? 'עבר שבוע מהגיבוי האחרון' : 'עוד אין גיבוי של המטבחים'}</b>
            <p>קובץ גיבוי אחד שומר את כל המטבחים. אפשר לשלוח אותו לעצמך בווטסאפ או לשמור בדרייב, ולהחזיר אותו בכל טלפון.</p>
            <div className="btns" style={{ marginTop: 6 }}>
              <button type="button" className="btn sm pri" onClick={() => void backupNow().then(() => force((x) => x + 1))}>גיבוי עכשיו</button>
              <button type="button" className="btn sm" onClick={() => { storage.setPref('backupSnooze', Date.now()); force((x) => x + 1); }}>אחר כך</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** settings: backups of all kitchens */
export function BackupCard() {
  const last = storage.pref<number>('lastBackupFile', 0);
  const fmt = new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <section className="card">
      <h3>גיבוי של כל המטבחים</h3>
      <p className="mute small">המטבחים נשמרים לבד בטלפון הזה בכל שינוי. קובץ גיבוי הוא עותק נוסף, למקרה שהטלפון מתחלף או שהדפדפן נמחק.
        {last ? ` הגיבוי האחרון: ${fmt.format(last)}.` : ' עוד לא נשמר גיבוי.'}</p>
      <div className="btns">
        <button type="button" className="btn pri" onClick={() => void backupNow()}><Icon name="download" size={20} /> שמירת גיבוי</button>
        <label className="btn"><Icon name="upload" size={20} /> החזרה מגיבוי
          <input type="file" accept=".json,application/json" hidden onChange={(e) => { void restoreFile(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
      </div>
    </section>
  );
}
