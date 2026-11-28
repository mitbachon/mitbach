import { lazy, Suspense, useEffect, useState } from 'react';
import { WALL_NAMES } from './model/layout';
import { shareUrl } from './model/share';
import { camTo, deleteCabinet, redo, select, setUi, toast, undo, useApp, type Panel, type View } from './store';
import { CabinetPopover, CabinetsPanel, useLayout } from './ui/CabinetEditor';
import { ExportPanel } from './ui/ExportPanel';
import { Icon, type IconName } from './ui/icons';
import { DimsPanel, FinishPanel, RoomPanel } from './ui/Panels';
import { ProjectsSheet } from './ui/Projects';
import { RenderBar } from './ui/RenderBar';
import { downloadDataUrl } from './lib/files';
import { viewer } from './three/viewerApi';

const Viewer3D = lazy(() => import('./three/Viewer3D'));
const PlanView = lazy(() => import('./views/PlanView'));
const ElevationView = lazy(() => import('./views/ElevationView'));

const PANELS: { id: Panel; label: string; icon: IconName }[] = [
  { id: 'cabinets', label: 'ארונות', icon: 'cabinets' },
  { id: 'room', label: 'חדר', icon: 'room' },
  { id: 'dims', label: 'מידות', icon: 'dims' },
  { id: 'finish', label: 'גימורים', icon: 'palette' },
  { id: 'export', label: 'ייצוא', icon: 'export' },
];

export async function shareProject() {
  const url = shareUrl(useApp.getState().project);
  const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
  if (nav.share && matchMedia('(pointer: coarse)').matches) {
    try { await nav.share({ title: useApp.getState().project.name, url }); return; } catch { /* cancelled */ }
  }
  try { await navigator.clipboard.writeText(url); toast('הקישור הועתק. כל הסידור שמור בתוכו.'); }
  catch { prompt('העתיקו את הקישור:', url); }
}

function Header({ onProjects }: { onProjects: () => void }) {
  const name = useApp((s) => s.project.name);
  const canUndo = useApp((s) => s.past.length > 0);
  const canRedo = useApp((s) => s.future.length > 0);
  return (
    <header className="topbar">
      <button type="button" className="brand" onClick={onProjects} aria-label={`הפרויקטים שלי. פתוח: ${name}`}>
        <Icon name="folder" />
        <span className="brand-t"><small>מתכנן המטבח</small><b>{name}</b></span>
      </button>
      <span className="grow" />
      <button type="button" className="icon-btn on-dark" onClick={undo} disabled={!canUndo} aria-label="ביטול" title="ביטול (Ctrl+Z)"><Icon name="undo" /></button>
      <button type="button" className="icon-btn on-dark" onClick={redo} disabled={!canRedo} aria-label="ביצוע מחדש" title="ביצוע מחדש (Ctrl+Y)"><Icon name="redo" /></button>
      <button type="button" className="icon-btn on-dark" onClick={() => void shareProject()} aria-label="שיתוף בקישור" title="שיתוף בקישור"><Icon name="share" /></button>
    </header>
  );
}

function SketchCard() {
  const sketch = useApp((s) => s.sketch);
  const show = useApp((s) => s.showSketch);
  const [big, setBig] = useState(false);
  if (!sketch || !show) return null;
  return (
    <figure className={big ? 'sketch big' : 'sketch'}>
      <button type="button" className="sketch-img" onClick={() => setBig(!big)} aria-label={big ? 'הקטנת השרטוט' : 'הגדלת השרטוט'}>
        <img src={sketch} alt="שרטוט היד להשוואה" />
      </button>
      <button type="button" className="icon-btn sketch-x" aria-label="הסתרת השרטוט" onClick={() => setUi({ showSketch: false })}><Icon name="close" size={18} /></button>
    </figure>
  );
}

function Stage() {
  const view = useApp((s) => s.view);
  const night = useApp((s) => s.night);
  const showDims = useApp((s) => s.showDims);
  const sketch = useApp((s) => s.sketch);
  const showSketch = useApp((s) => s.showSketch);
  const sel = useApp((s) => s.sel);
  const cam = useApp((s) => s.cam.name);
  const pt = useApp((s) => s.pathTrace);
  const ready = useApp((s) => s.ready);
  const layout = useLayout();
  const [hint, setHint] = useState(true);
  useEffect(() => { if (sel) setHint(false); }, [sel]);
  const snapshot = async () => {
    const url = await viewer.capture();
    downloadDataUrl(url, `${useApp.getState().project.name}.png`);
  };
  return (
    <section className="stage" aria-label="תצוגה" onPointerDown={() => hint && setTimeout(() => setHint(false), 2500)}>
      <div className="stage-3d" aria-hidden={view !== '3d'} style={{ visibility: view === '3d' ? 'visible' : 'hidden' }}>
        {ready ? <Suspense fallback={<div className="loading">טוען את המטבח…</div>}><Viewer3D /></Suspense> : <div className="loading">טוען את המטבח…</div>}
      </div>
      {view !== '3d' && (
        <div className="stage-2d">
          <Suspense fallback={<div className="loading">טוען…</div>}>{view === 'plan' ? <PlanView /> : <ElevationView />}</Suspense>
        </div>
      )}

      {!pt && (
        <div className="viewtabs" role="tablist" aria-label="סוג תצוגה">
          {([['3d', 'תלת־ממד', 'cube'], ['plan', 'מבט על', 'plan'], ['elev', 'חזיתות', 'wall']] as [View, string, IconName][]).map(([v, l, ic]) => (
            <button key={v} type="button" role="tab" aria-selected={view === v} className={view === v ? 'on' : ''} onClick={() => setUi({ view: v })}>
              <Icon name={ic} size={18} /> {l}
            </button>
          ))}
        </div>
      )}

      {view === '3d' && !pt && (
        <>
          {hint && !sel && <div className="hint">גוררים לסיבוב · צובטים לזום · לוחצים על ארון כדי לשנות אותו</div>}
          <div className="rail" role="toolbar" aria-label="כלי תצוגה">
            <button type="button" className="rail-b" aria-pressed={night} onClick={() => setUi({ night: !night })} title={night ? 'מצב יום' : 'מצב ערב'}>
              <Icon name={night ? 'sun' : 'moon'} /><span>{night ? 'יום' : 'ערב'}</span>
            </button>
            <button type="button" className="rail-b" aria-pressed={showDims} onClick={() => setUi({ showDims: !showDims })} title="מידות">
              <Icon name="ruler" /><span>מידות</span>
            </button>
            {sketch && (
              <button type="button" className="rail-b" aria-pressed={showSketch} onClick={() => setUi({ showSketch: !showSketch })} title="שרטוט היד">
                <Icon name="sketch" /><span>שרטוט</span>
              </button>
            )}
            <button type="button" className="rail-b" onClick={() => void snapshot()} title="שמירת תמונה">
              <Icon name="camera" /><span>תמונה</span>
            </button>
          </div>
          <button type="button" className="render-cta" onClick={() => { select(null); setUi({ pathTrace: true }); }}>
            <Icon name="sparkle" size={20} /> הדמיה ריאליסטית
          </button>
          {sel ? <CabinetPopover /> : (
            <div className="chips" role="group" aria-label="זוויות מבט">
              <button type="button" className="chip" aria-pressed={cam === 'hero'} onClick={() => camTo('hero')}>מבט כללי</button>
              {layout.walls.map((w) => (
                <button key={w.id} type="button" className="chip" aria-pressed={cam === `wall:${w.id}`} onClick={() => camTo(`wall:${w.id}`)}>{WALL_NAMES[w.id]}</button>
              ))}
              <button type="button" className="chip" aria-pressed={cam === 'top'} onClick={() => camTo('top')}>מלמעלה</button>
            </div>
          )}
        </>
      )}
      {pt && <RenderBar />}
      {!pt && <SketchCard />}
    </section>
  );
}

function Toast() {
  const t = useApp((s) => s.toast);
  const [shown, setShown] = useState<string | null>(null);
  useEffect(() => {
    if (!t) return;
    setShown(t.text);
    const id = setTimeout(() => setShown(null), 3200);
    return () => clearTimeout(id);
  }, [t]);
  return <div className={'toast' + (shown ? ' on' : '')} role="status" aria-live="polite">{shown}</div>;
}

export default function App() {
  const panel = useApp((s) => s.panel);
  const [projects, setProjects] = useState(false);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      else if (mod && e.key.toLowerCase() === 'y' && !typing) { e.preventDefault(); redo(); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && !typing) {
        const s = useApp.getState().sel;
        if (s) { e.preventDefault(); deleteCabinet(s); }
      } else if (e.key === 'Escape' && !typing) {
        if (useApp.getState().pathTrace) setUi({ pathTrace: false });
        else select(null);
      }
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, []);

  return (
    <div className="app">
      <Header onProjects={() => setProjects(true)} />
      <main className="main">
        <Stage />
        <aside className="panel" aria-label="עריכה">
          <nav className="ptabs" role="tablist" aria-label="לשוניות עריכה">
            {PANELS.map((p) => (
              <button key={p.id} type="button" role="tab" aria-selected={panel === p.id} className={panel === p.id ? 'on' : ''} onClick={() => setUi({ panel: p.id })}>
                <Icon name={p.icon} /><span>{p.label}</span>
              </button>
            ))}
          </nav>
          <div className="panel-scroll">
            {panel === 'cabinets' && <CabinetsPanel />}
            {panel === 'room' && <RoomPanel />}
            {panel === 'dims' && <DimsPanel />}
            {panel === 'finish' && <FinishPanel />}
            {panel === 'export' && <ExportPanel />}
          </div>
        </aside>
      </main>
      {projects && <ProjectsSheet onClose={() => setProjects(false)} />}
      <Toast />
    </div>
  );
}
