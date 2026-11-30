import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cutList, cutListCsv, describeProject, type CutRow } from '../model/describe';
import { computeLayout, WALL_NAMES } from '../model/layout';
import { normalizeProject } from '../model/normalize';
import { addProject, setUi, toast, useApp, type Photos } from '../store';
import { viewer } from '../three/viewerApi';
import { downloadDataUrl, downloadText } from '../lib/files';
import { PlanDrawing, WallElevation } from '../views/drawings';
import { shareProject } from '../lib/shareProject';
import { Icon, type IconName } from './icons';
import { Help } from './Help';
import { useLayout } from './CabinetEditor';
import { InstallHelp } from './Welcome';
import { PriceCard } from './PriceCard';

export function cleanPhotos(v: unknown): Photos {
  const out: Photos = {};
  if (v && typeof v === 'object') for (const k of ['floor', 'splash', 'counter'] as const) {
    const x = (v as Record<string, unknown>)[k];
    if (typeof x === 'string' && x.startsWith('data:image/')) out[k] = x;
  }
  return out;
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

function Action({ icon, title, desc, onClick, pri }: { icon: IconName; title: string; desc: string; onClick: () => void; pri?: boolean }) {
  return (
    <button type="button" className={'action' + (pri ? ' pri' : '')} onClick={onClick}>
      <span className="action-ic"><Icon name={icon} /></span>
      <span className="action-t"><b>{title}</b><span>{desc}</span></span>
    </button>
  );
}

export function CutTable({ rows }: { rows: CutRow[] }) {
  return (
    <table className="cut">
      <thead><tr><th>קיר</th><th>שורה</th><th>סוג</th><th>רוחב</th><th>גובה</th><th>עומק</th><th>כמות</th></tr></thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className={r.type.startsWith('מילוי') || r.type.startsWith('פנל') ? 'minor' : ''}>
            <td>{r.wall}</td><td>{r.row}</td><td>{r.type}</td><td>{r.w}</td><td>{r.h}</td><td>{r.depth}</td><td>{r.qty}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ------------------------------------------------------------------ printing

let setPrintState: ((s: { img: string | null } | null) => void) | null = null;

export async function printProject() {
  let img: string | null = null;
  try { img = await Promise.race([viewer.capture(), new Promise<null>((r) => setTimeout(() => r(null), 1500))]); } catch { img = null; }
  setPrintState?.({ img });
  // wait for the print sheet to render, then print
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  await new Promise((r) => setTimeout(r, 150));
  const done = () => { setPrintState?.(null); removeEventListener('afterprint', done); };
  addEventListener('afterprint', done);
  window.print();
  // Safari on iOS may not fire afterprint
  setTimeout(() => { if (!matchMedia('print').matches) done(); }, 60000);
}

export function PrintRoot() {
  const [state, setState] = useState<{ img: string | null } | null>(null);
  useEffect(() => { setPrintState = setState; return () => { setPrintState = null; }; }, []);
  const p = useApp((s) => s.project);
  const layout = useMemo(() => computeLayout(p), [p]);
  if (!state) return null;
  const rows = cutList(p, layout);
  const date = new Intl.DateTimeFormat('he-IL', { dateStyle: 'long' }).format(new Date());
  return createPortal(
    <div className="print" dir="rtl">
      <section className="pp">
        <header className="pp-h"><h1>{p.name}</h1><span>{date}</span></header>
        <div className="pp-cover">
          {state.img && <img className="pp-img" src={state.img} alt="המטבח בתלת־ממד" />}
          <pre className="pp-desc">{describeProject(p, layout)}</pre>
        </div>
      </section>
      <section className="pp">
        <header className="pp-h"><h2>מבט על</h2><span>{p.name} · מידות בס״מ</span></header>
        <PlanDrawing p={p} layout={layout} />
      </section>
      {layout.walls.map((w) => (
        <section className="pp" key={w.id}>
          <header className="pp-h"><h2>חזית {WALL_NAMES[w.id]}</h2><span>{p.name} · מידות בס״מ · משמאל לימין</span></header>
          <WallElevation p={p} w={w} />
        </section>
      ))}
      <section className="pp">
        <header className="pp-h"><h2>רשימת ארונות לנגר</h2><span>{p.name} · מידות בס״מ</span></header>
        <CutTable rows={rows} />
      </section>
    </div>,
    document.body,
  );
}

// ------------------------------------------------------------------ panel

export function ExportPanel() {
  const p = useApp((s) => s.project);
  const sketch = useApp((s) => s.sketch);
  const photos = useApp((s) => s.photos);
  const simple = useApp((s) => s.simple);
  const layout = useLayout();
  const rows = useMemo(() => cutList(p, layout), [p, layout]);
  const text = useMemo(() => describeProject(p, layout), [p, layout]);
  const [showText, setShowText] = useState(false);
  const [showCut, setShowCut] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const snapshot = async () => {
    setUi({ view: '3d' });
    // the 3D view loads on demand: wait until it has drawn the kitchen
    for (let i = 0; i < 60 && !viewer.result; i++) await new Promise((r) => setTimeout(r, 100));
    await new Promise((r) => setTimeout(r, 600));
    downloadDataUrl(await viewer.capture(), `${p.name}.png`);
  };
  const carpenterPdf = async () => {
    toast('מכין את הקובץ…');
    try {
      let pic: string | null = null;
      try { pic = await Promise.race([viewer.capture(), new Promise<null>((r) => setTimeout(() => r(null), 1500))]); } catch { pic = null; }
      pic = pic ?? useApp.getState().thumbs[p.id] ?? null;
      const { buildCarpenterPdf, shareOrDownload } = await import('../lib/carpenterPdf');
      const blob = await buildCarpenterPdf(p, useApp.getState().prices, pic);
      const r = await shareOrDownload(blob, `${p.name} - לנגר.pdf`);
      if (r === 'downloaded') toast('הקובץ נשמר בהורדות');
    } catch { toast('לא הצלחתי ליצור את הקובץ. אפשר לנסות ״הדפסה״ ולשמור כ־PDF.'); }
  };
  const exportJson = () => {
    downloadText(JSON.stringify({ app: 'kitchen-planner', version: 2, project: p, sketch, photos }, null, 1), `${p.name}.kitchen.json`, 'application/json');
    toast('קובץ הפרויקט נשמר');
  };
  const importJson = async (f: File | undefined) => {
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      await addProject(normalizeProject(data.project ?? data), typeof data.sketch === 'string' && data.sketch.startsWith('data:image/') ? data.sketch : null, cleanPhotos(data.photos));
      toast('הפרויקט נפתח');
    } catch { toast('לא הצלחתי לקרוא את הקובץ'); }
  };
  const copy = async () => {
    const ok = await copyText(text);
    toast(ok ? 'התיאור הועתק. עכשיו מדביקים בצ׳אט.' : 'לא הצלחתי להעתיק. סמנו את הטקסט והעתיקו ידנית.');
    if (!ok) setShowText(true);
  };

  return (
    <div className="panel-body">
      <PriceCard />
      <section className="card">
        <h3>תמונות</h3>
        <div className="actions">
          <Action icon="camera" title="תמונה של התלת־ממד" desc="שומר PNG של מה שרואים עכשיו" onClick={() => void snapshot()} />
          <Action icon="sparkle" pri title="הדמיה ריאליסטית" desc="תמונה מציאותית שמשתפרת בהדרגה, עם הורדה כ־PNG" onClick={() => setUi({ view: '3d', pathTrace: true })} />
        </div>
      </section>
      <section className="card">
        <h3>לנגר ולמטבחן <Help text="קובץ להדפסה עם שרטוטים ומידות, ורשימת כל הארונות. זה מה ששולחים לנגר." /></h3>
        <div className="actions">
          <Action icon="share" pri title="PDF לנגר" desc="קובץ אחד עם תמונה, גימורים, מחיר, מבט על, כל קיר עם מידות ורשימת ארונות. נשלח ישר בווטסאפ." onClick={() => void carpenterPdf()} />
          <Action icon="print" title="הדפסה" desc="מבט על, חזית של כל קיר עם מידות, ורשימת ארונות. בחלון ההדפסה בוחרים ״שמירה כ־PDF״." onClick={() => void printProject()} />
          <Action icon="list" title="רשימת ארונות" desc={`${rows.reduce((s, r) => s + r.qty, 0)} פריטים: קיר, סוג, רוחב, גובה וכמות`} onClick={() => setShowCut((v) => !v)} />
        </div>
        {showCut && (
          <div className="cut-wrap">
            <CutTable rows={rows} />
            <button type="button" className="btn" onClick={() => downloadText(cutListCsv(rows), `${p.name} - רשימת ארונות.csv`, 'text/csv;charset=utf-8')}><Icon name="download" size={20} /> הורדה לאקסל (CSV)</button>
          </div>
        )}
      </section>
      <section className="card">
        <h3>שיתוף <Help text="שולחים קישור, ומי שפותח אותו רואה בדיוק את אותו מטבח." /></h3>
        <div className="actions">
          <Action icon="text" title="העתקת תיאור" desc="טקסט מסודר של כל הסידור, להדבקה בצ׳אט או בהודעה" onClick={() => void copy()} />
          <Action icon="link" title="קישור לשיתוף" desc="כל הסידור שמור בתוך הקישור. מי שפותח אותו מקבל עותק." onClick={() => void shareProject()} />
        </div>
        <button type="button" className="linkish" onClick={() => setShowText((v) => !v)} aria-expanded={showText}>{showText ? 'הסתרת הטקסט' : 'הצגת הטקסט'}</button>
        {showText && <textarea className="desc" readOnly value={text} aria-label="תיאור הסידור" onFocus={(e) => e.target.select()} />}
      </section>
      <section className="card">
        <h3>אפליקציה בטלפון</h3>
        <p className="mute small">אחרי ההתקנה יש אייקון במסך הבית, והאתר עובד גם בלי אינטרנט.</p>
        <InstallHelp />
      </section>
      {!simple && <section className="card">
        <h3>קובץ פרויקט <Help text="גיבוי של המטבח בקובץ, כדי להעביר אותו לטלפון או למחשב אחר." /></h3>
        <div className="actions">
          <Action icon="download" title="שמירה לקובץ" desc="קובץ ‎.json‎ עם כל הסידור והשרטוט, לגיבוי או להעברה" onClick={exportJson} />
          <Action icon="upload" title="פתיחת קובץ" desc="טוען קובץ פרויקט כפרויקט חדש" onClick={() => file.current?.click()} />
        </div>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => { void importJson(e.target.files?.[0]); e.target.value = ''; }} />
      </section>}
    </div>
  );
}
