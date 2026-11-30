import { useMemo, useRef, useState } from 'react';
import { buildPrompt, claudeLink, parseAiReply, type ImportMode } from '../model/aiImport';
import { SHAPE_NAMES } from '../model/defaults';
import { computeLayout, fitText, fmt, WALL_NAMES } from '../model/layout';
import { addProject, setUi, toast, useApp } from '../store';
import { Sheet } from './controls';
import { Icon } from './icons';

const isDesktop = () => typeof matchMedia !== 'undefined' && !matchMedia('(pointer: coarse)').matches && /Mac|Win|Linux/i.test(navigator.platform || navigator.userAgent);

async function toDataUrl(f: File, max = 1400): Promise<string> {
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
    return c.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Three steps: pick the photo, send it to Claude with ready instructions, paste the answer back. */
export function AiImportSheet() {
  const mode = useApp((s) => s.aiImport);
  const [img, setImg] = useState<string | null>(null);
  const [answer, setAnswer] = useState('');
  const [showPrompt, setShowPrompt] = useState(false);
  const [copied, setCopied] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const prompt = useMemo(() => (mode ? buildPrompt(mode) : ''), [mode]);
  const parsed = useMemo(() => (answer.trim() ? parseAiReply(answer) : null), [answer]);
  const layout = useMemo(() => (parsed && 'project' in parsed ? computeLayout(parsed.project) : null), [parsed]);
  if (!mode) return null;
  const desktop = isDesktop();
  const close = () => setUi({ aiImport: null });

  const send = async () => {
    try { await navigator.clipboard.writeText(prompt); setCopied(true); } catch { setShowPrompt(true); }
    const link = claudeLink(prompt, desktop);
    if (desktop) location.href = link;
    else window.open(link, '_blank', 'noopener');
  };
  const paste = async () => {
    try { setAnswer(await navigator.clipboard.readText()); } catch { toast('הדביקו ידנית: לחיצה ארוכה בתיבה ← הדבקה'); }
  };
  const create = async () => {
    if (!parsed || !('project' in parsed)) return;
    await addProject(parsed.project, img);
    close();
    setUi({ view: 'walls', panel: 'cabinets', showSketch: !!img });
    toast('המטבח נבנה. בדקו את המידות ותקנו מה שצריך.');
  };

  return (
    <Sheet title={mode === 'sketch' ? 'מטבח משרטוט יד' : 'מטבח מצילום של החדר'} onClose={close} wide>
      <ol className="ai-steps">
        <li>
          <h3>בוחרים תמונה</h3>
          <p className="mute small">{mode === 'sketch'
            ? 'צילום ישר של השרטוט, כשכל המספרים קריאים.'
            : 'צילום של החדר מהפינה, כשרואים את כל הקירות. אם אפשר, שימו בתמונה משהו בגודל ידוע (דלת, מטר מתקפל) או כתבו מידה אחת שמדדתם.'}</p>
          <div className="btns">
            <button type="button" className="btn" onClick={() => file.current?.click()}><Icon name="camera" size={20} /> {img ? 'תמונה אחרת' : 'צילום או בחירת תמונה'}</button>
          </div>
          {img && <img className="ai-img" src={img} alt="התמונה שנבחרה" />}
          <input ref={file} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setImg(await toDataUrl(f)); e.target.value = ''; }} />
        </li>
        <li>
          <h3>שולחים ל־Claude</h3>
          <button type="button" className="btn pri" onClick={() => void send()}><Icon name="sparkle" size={20} /> העתקת ההוראות ופתיחת Claude</button>
          {copied && <span className="ok-t"> ההוראות הועתקו ✓</span>}
          <p className="mute small">{desktop
            ? 'נפתחת אפליקציית Claude במחשב עם ההוראות כבר כתובות. מצרפים את התמונה (גוררים אותה לחלון) ושולחים. אם האפליקציה לא נפתחה, פתחו את claude.ai והדביקו (Cmd+V).'
            : 'ב־Claude פותחים צ׳אט חדש, לוחצים לחיצה ארוכה ← ״הדבקה״, מצרפים את התמונה (+) ושולחים.'}</p>
          <button type="button" className="linkish" onClick={() => setShowPrompt((v) => !v)} aria-expanded={showPrompt}>{showPrompt ? 'הסתרת ההוראות' : 'הצגת ההוראות (להעתקה ידנית)'}</button>
          {showPrompt && <textarea className="desc" readOnly value={prompt} onFocus={(e) => e.target.select()} aria-label="ההוראות ל־Claude" />}
        </li>
        <li>
          <h3>מדביקים כאן את התשובה</h3>
          <p className="mute small">מעתיקים את כל התשובה של Claude (כולל הקוד) ומדביקים.</p>
          <textarea className="desc ai-answer" value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="הדביקו כאן את התשובה…" aria-label="התשובה של Claude" dir="auto" />
          <div className="btns">
            <button type="button" className="btn" onClick={() => void paste()}><Icon name="copy" size={20} /> הדבקה</button>
          </div>
          {parsed && 'error' in parsed && <p className="warn-t" role="alert">{parsed.error}</p>}
          {parsed && 'project' in parsed && layout && (
            <div className="ai-preview" role="status">
              <b>{parsed.project.name} · {SHAPE_NAMES[parsed.project.room.shape]}{parsed.project.room.island.enabled ? ' עם אי' : ''}</b>
              <ul>
                {layout.walls.map((w) => (
                  <li key={w.id}>
                    {WALL_NAMES[w.id]} {fmt(w.wall.length)} ס״מ: {w.base.units.length} תחתונים <span className={'fit-t ' + fitText(w.base).cls}>({fitText(w.base).text})</span>
                    {!w.island && <> · {w.upper.units.length} עליונים <span className={'fit-t ' + fitText(w.upper).cls}>({fitText(w.upper).text})</span></>}
                  </li>
                ))}
              </ul>
              {parsed.notes.length > 0 && <ul className="mute small">{parsed.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>}
              <button type="button" className="btn pri" onClick={() => void create()}><Icon name="check" size={20} /> בניית המטבח כפרויקט חדש</button>
            </div>
          )}
        </li>
      </ol>
      <p className="mute small">Claude מעריך מידות מתמונה, ולכן כדאי תמיד לבדוק ולתקן מול מדידה אמיתית. שום דבר לא נשלח אוטומטית: אתם שולחים בעצמכם, מהחשבון שלכם.</p>
    </Sheet>
  );
}

export function AiImportButtons() {
  return (
    <div className="ai-btns">
      <button type="button" className="action pri" onClick={() => setUi({ aiImport: 'sketch' })}>
        <span className="action-ic"><Icon name="sketch" /></span>
        <span className="action-t"><b>משרטוט יד</b><span>מצלמים שרטוט עם מידות, ו־Claude בונה ממנו מטבח</span></span>
      </button>
      <button type="button" className="action" onClick={() => setUi({ aiImport: 'room' })}>
        <span className="action-ic"><Icon name="camera" /></span>
        <span className="action-t"><b>מצילום של החדר</b><span>מצלמים את החדר, ו־Claude מציע מטבח שמתאים לו</span></span>
      </button>
    </div>
  );
}

export type { ImportMode };
