import type { WallId } from './model/types';
import { shekel } from './model/price';
import { usePrice } from './ui/PriceCard';
import { ArrangeSheet } from './ui/ArrangeSheet';
import { IslandPopover } from './ui/IslandPopover';
import { PresentOverlay } from './ui/Present';
import { AddMenu, MaterialsMenu } from './ui/SideMenus';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { WALL_NAMES } from './model/layout';
import { camTo, setToolsOpen, deleteCabinet, update, goHome, redo, select, setFreeCam, setUi, undo, useApp, type CamView, type Panel, type View } from './store';
import { shareProject } from './lib/shareProject';
import { CabinetPopover, CabinetsPanel, useLayout } from './ui/CabinetEditor';
import { ExportPanel, PrintRoot } from './ui/ExportPanel';
import { AiImportSheet } from './ui/AiImport';
import { AddSheet } from './ui/AddSheet';
import { Welcome } from './ui/Welcome';
import { Tour } from './ui/Help';
import { OpeningPopover } from './ui/OpeningEditor';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { Icon, type IconName } from './ui/icons';
import { DimsPanel, FinishPanel, RoomPanel } from './ui/Panels';
import { RenameSheet, SettingsSheet } from './ui/Projects';
import { Home } from './ui/Home';
import { RenderBar } from './ui/RenderBar';
import { viewer } from './three/viewerApi';

const Viewer3D = lazy(() => import('./three/Viewer3D'));
const PlanView = lazy(() => import('./views/PlanView'));
const WallEditor = lazy(() => import('./views/WallEditor'));

const PANELS: { id: Panel; label: string; icon: IconName }[] = [
  { id: 'cabinets', label: 'ארונות', icon: 'cabinets' },
  { id: 'room', label: 'חדר', icon: 'room' },
  { id: 'dims', label: 'מידות', icon: 'dims' },
  { id: 'finish', label: 'גימורים', icon: 'palette' },
  { id: 'export', label: 'מחיר ושליחה', icon: 'export' },
];

function Header({ onProjects }: { onProjects: () => void }) {
  const name = useApp((s) => s.project.name);
  const canUndo = useApp((s) => s.past.length > 0);
  const canRedo = useApp((s) => s.future.length > 0);
  const screen = useApp((s) => s.screen);
  const variant = useApp((s) => s.project.variant);
  if (screen === 'home') {
    return (
      <header className="topbar">
        <span className="brand"><img src="./icons/icon-192.png" alt="" width="32" height="32" className="logo" /><span className="brand-t"><b>מתכנן המטבח</b></span></span>
        <span className="grow" />
        <button type="button" className="icon-btn on-dark" aria-label="הגדרות" title="הגדרות" onClick={onProjects}><Icon name="settings" /></button>
      </header>
    );
  }
  return (
    <header className="topbar">
      <button type="button" className="icon-btn on-dark" onClick={() => void goHome()} aria-label="למסך הבית" title="למסך הבית"><Icon name="home" /></button>
      <button type="button" className="brand" onClick={onProjects} aria-label={`שם הפרויקט: ${name}. לחיצה לשינוי`}>
        <span className="brand-t"><small>{variant ? `אפשרות ${variant}` : 'מתכנן המטבח'}</small><b>{name}</b></span>
        <Icon name="edit" size={16} />
      </button>
      <SaveBadge />
      <span className="grow" />
      <button type="button" className="icon-btn on-dark" data-tour="undo" onClick={undo} disabled={!canUndo} aria-label="ביטול" title="ביטול (Ctrl+Z)"><Icon name="undo" /></button>
      <button type="button" className="icon-btn on-dark" onClick={redo} disabled={!canRedo} aria-label="ביצוע מחדש" title="ביצוע מחדש (Ctrl+Y)"><Icon name="redo" /></button>
      <button type="button" className="icon-btn on-dark" onClick={() => void shareProject()} aria-label="שיתוף בקישור" title="שיתוף בקישור"><Icon name="share" /></button>
    </header>
  );
}

/** small "saved" status, so it is always clear the work is kept */
function SaveBadge() {
  const st = useApp((s) => s.saveStatus);
  return (
    <span className={'save-badge ' + st} role="status" aria-live="polite">
      {st === 'saved' ? <><Icon name="check" size={14} /> נשמר</> : st === 'saving' ? 'שומר…' : 'לא נשמר!'}
    </span>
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
  const selOp = useApp((s) => s.selOp);
  const selIsland = useApp((s) => s.selIsland);
  const present = useApp((s) => s.present);
  const toolsOpen = useApp((s) => s.toolsOpen);
  const panelSize = useApp((s) => s.panelSize);
  const cam = useApp((s) => s.cam.name);
  const freeCam = useApp((s) => s.freeCam);
  const props = useApp((s) => s.project.finish.props);
  const price = usePrice();
  const [arrange, setArrange] = useState<WallId | null>(null);
  const [menu, setMenu] = useState<'walls' | 'more' | 'add' | 'mat' | null>(null);
  useEffect(() => { if (sel || selOp || selIsland) setMenu(null); }, [sel, selOp, selIsland]);
  const camLabel = cam === 'hero' ? 'כללי' : cam === 'top' ? 'מלמעלה' : cam === 'walk' ? 'סיור' : WALL_NAMES[cam.slice(5) as WallId];
  // the wall the camera faces (windows go there)
  const wallNow = (cam.startsWith('wall:') ? cam.slice(5) : 'A') as WallId;
  const pt = useApp((s) => s.pathTrace);
  const ready = useApp((s) => s.ready);
  const layout = useLayout();
  const [hint, setHint] = useState(true);
  useEffect(() => { if (sel) setHint(false); }, [sel]);
  useEffect(() => { const t = setTimeout(() => setHint(false), 5000); return () => clearTimeout(t); }, []);
  useEffect(() => { if (cam !== 'walk') return; setHint(true); const t = setTimeout(() => setHint(false), 5000); return () => clearTimeout(t); }, [cam]);
  return (
    <section className={sel || selOp || selIsland ? 'stage editing' : 'stage'} aria-label="תצוגה" data-tour="stage" onPointerDown={() => hint && setTimeout(() => setHint(false), 2500)}>
      {view === '3d' && (
        <div className="stage-3d">
          {ready ? <ErrorBoundary label="התצוגה"><Suspense fallback={<div className="loading">טוען את התלת־ממד…</div>}><Viewer3D /></Suspense></ErrorBoundary> : <div className="loading">טוען…</div>}
        </div>
      )}
      {view !== '3d' && (
        <div className="stage-2d" data-tour="move">
          <ErrorBoundary label="התצוגה">
            <Suspense fallback={<div className="loading">טוען…</div>}>{view === 'plan' ? <PlanView /> : <WallEditor />}</Suspense>
          </ErrorBoundary>
        </div>
      )}

      {!pt && (
        <div className="viewtabs" role="tablist" aria-label="סוג תצוגה">
          {([['3d', 'תלת־ממד', 'cube'], ['walls', 'שרטוט', 'wall'], ['plan', 'מבט על', 'plan']] as [View, string, IconName][]).map(([v, l, ic]) => (
            <button key={v} type="button" role="tab" data-tour={v === '3d' ? 'tab-3d' : undefined} aria-selected={view === v || (v === 'walls' && view === 'elev')} className={view === v || (v === 'walls' && view === 'elev') ? 'on' : ''} onClick={() => setUi({ view: v })}>
              <Icon name={ic} size={18} /> {l}
            </button>
          ))}
        </div>
      )}

      {view === '3d' && !pt && (
        <>
          {hint && !sel && <div className="hint">{cam === 'walk' ? 'גוררים באצבע כדי להסתכל מסביב · קדימה ואחורה בכפתורים' : freeCam ? 'גוררים באצבע כדי להסתובב · צובטים לזום' : 'לוחצים על + כדי להוסיף · על ארון כדי לשנות'}</div>}
          {price.total > 0 && (
            <button type="button" className="price-pill" onClick={() => setUi({ panel: 'export', panelSize: 'half' })} aria-label={`מחיר משוער ${shekel(price.total)}`}>
              <span>מחיר</span><b>{shekel(price.total)}</b>
            </button>
          )}
          <button type="button" className="render-cta" data-tour="render" onClick={() => { select(null); setUi({ pathTrace: true }); }}>
            <Icon name="sparkle" size={20} /><span className="cta-l">הדמיה ריאליסטית</span><span className="cta-s">הדמיה</span>
          </button>
          {/* the tools, in one tidy column at the side: the kitchen itself stays free for the + buttons */}
          <div className="side3d" role="toolbar" aria-label="כלים">
            <button type="button" className="side-b side-toggle" aria-label={toolsOpen ? 'סגירת הכלים' : 'פתיחת הכלים'} aria-expanded={toolsOpen} onClick={() => { setMenu(null); setToolsOpen(!toolsOpen); }}>
              <Icon name={toolsOpen ? 'close' : 'menu'} /><span>כלים</span>
            </button>
            {toolsOpen && <>
            <div className="side-wrap">
              <button type="button" className="side-b" data-tour="walls" aria-label="בחירת קיר" aria-expanded={menu === 'walls'} onClick={() => setMenu(menu === 'walls' ? null : 'walls')}>
                <Icon name="wall" /><span>{camLabel}</span>
              </button>
              {menu === 'walls' && (
                <div className="side-menu" role="menu">
                  {([['hero', 'מבט כללי'], ...layout.walls.map((w) => [`wall:${w.id}`, WALL_NAMES[w.id]]), ['top', 'מלמעלה'], ['walk', 'סיור בפנים']] as [CamView, string][]).map(([k, l]) => (
                    <button key={k} type="button" role="menuitemradio" aria-checked={cam === k} onClick={() => { camTo(k); setMenu(null); }}>{l}</button>
                  ))}
                </div>
              )}
            </div>
            {cam !== 'walk' && (
              <button type="button" className="side-b" data-tour="free" aria-pressed={freeCam} aria-label={freeCam ? 'לנעול' : 'לסובב'} onClick={() => setFreeCam(!freeCam)}>
                <Icon name={freeCam ? 'lockOpen' : 'lock'} /><span>{freeCam ? 'חופשי' : 'נעול'}</span>
              </button>
            )}
            <button type="button" className="side-b" aria-label="סידור אוטומטי" onClick={() => setArrange(wallNow)}>
              <Icon name="sparkle" /><span>סידור</span>
            </button>
            <div className="side-wrap">
              <button type="button" className="side-b" aria-label="הוספה" aria-expanded={menu === 'add'} onClick={() => setMenu(menu === 'add' ? null : 'add')}>
                <Icon name="plus" /><span>הוספה</span>
              </button>
              {menu === 'add' && <AddMenu wall={wallNow} onDone={() => setMenu(null)} />}
            </div>
            <div className="side-wrap mat">
              <button type="button" className="side-b" aria-label="חומרים" aria-expanded={menu === 'mat'} onClick={() => setMenu(menu === 'mat' ? null : 'mat')}>
                <Icon name="palette" /><span>חומרים</span>
              </button>
              {menu === 'mat' && <MaterialsMenu />}
            </div>
            <button type="button" className="side-b" aria-label="תצוגה" onClick={() => { select(null); setMenu(null); useApp.setState({ present: true }); }}>
              <Icon name="expand" /><span>תצוגה</span>
            </button>
            <div className="side-wrap">
              <button type="button" className="side-b" aria-label="עוד" aria-expanded={menu === 'more'} onClick={() => setMenu(menu === 'more' ? null : 'more')}>
                <Icon name="more" /><span>עוד</span>
              </button>
              {menu === 'more' && (
                <div className="side-menu" role="menu">
                  <button type="button" role="menuitemcheckbox" aria-checked={night} onClick={() => setUi({ night: !night })}><Icon name={night ? 'sun' : 'moon'} size={18} /> {night ? 'מצב יום' : 'מצב ערב'}</button>
                  <button type="button" role="menuitemcheckbox" aria-checked={props} aria-label="אביזרים על המשטח" onClick={() => update((d) => { d.finish.props = !d.finish.props; })}><Icon name="plant" size={18} /> אביזרים על המשטח</button>
                  <button type="button" role="menuitemcheckbox" aria-checked={showDims} onClick={() => setUi({ showDims: !showDims })}><Icon name="ruler" size={18} /> מידות</button>
                  {sketch && <button type="button" role="menuitemcheckbox" aria-checked={showSketch} onClick={() => setUi({ showSketch: !showSketch })}><Icon name="sketch" size={18} /> שרטוט היד</button>}
                  <button type="button" role="menuitem" onClick={() => { setMenu(null); setUi({ panel: 'export', panelSize: 'half' }); }}><Icon name="export" size={18} /> מחיר ו־PDF לנגר</button>
                </div>
              )}
            </div>
            </>}
          </div>
          {/* phones: the editing tabs open and close here */}
          <button type="button" className={'menu-fab' + (panelSize !== 'closed' ? ' on' : '')} aria-label={panelSize === 'closed' ? 'פתיחת תפריט העריכה' : 'סגירת תפריט העריכה'} aria-expanded={panelSize !== 'closed'}
            onClick={() => setUi({ panelSize: panelSize === 'closed' ? 'peek' : 'closed' })}>
            <Icon name={panelSize === 'closed' ? 'menu' : 'close'} /><span>עריכה</span>
          </button>
          {/* walking inside / free rotation: a small pad at the bottom */}
          {!sel && cam === 'walk' && (
            <div className="pad3d" role="group" aria-label="הליכה במטבח">
              <button type="button" className="rail-b" aria-label="פנייה שמאלה" onClick={() => viewer.turn?.(1)}><Icon name="undo" /></button>
              <button type="button" className="pad-t" aria-label="צעד אחורה" onClick={() => viewer.walk?.(-0.5)}><Icon name="arrowDown" size={20} /><span>אחורה</span></button>
              <button type="button" className="pad-t" aria-label="צעד קדימה" onClick={() => viewer.walk?.(0.5)}><Icon name="arrowUp" size={20} /><span>קדימה</span></button>
              <button type="button" className="rail-b" aria-label="פנייה ימינה" onClick={() => viewer.turn?.(-1)}><Icon name="redo" /></button>
            </div>
          )}
          {!sel && cam !== 'walk' && freeCam && (
            <div className="pad3d" role="group" aria-label="שליטה במצלמה">
              <button type="button" className="rail-b" aria-label="סיבוב שמאלה" onClick={() => viewer.orbit?.(-1)}><Icon name="undo" /></button>
              <button type="button" className="rail-b" aria-label="התרחקות" onClick={() => viewer.zoom?.(1.2)}><Icon name="minus" /></button>
              <button type="button" className="rail-b" aria-label="התקרבות" onClick={() => viewer.zoom?.(1 / 1.2)}><Icon name="plus" /></button>
              <button type="button" className="rail-b" aria-label="סיבוב ימינה" onClick={() => viewer.orbit?.(1)}><Icon name="redo" /></button>
            </div>
          )}
        </>
      )}
      {!pt && sel && <CabinetPopover />}
      {!pt && !sel && <OpeningPopover />}
      {!pt && !sel && !selOp && <IslandPopover />}
      {pt && <RenderBar />}
      {present && view === '3d' && <PresentOverlay />}
      {arrange && <ArrangeSheet wall={arrange} onClose={() => setArrange(null)} />}
      {!pt && <SketchCard />}
    </section>
  );
}

/** Phones: drag (or tap) the handle to give the 3D view or the panel more room. */
function PanelGrabber() {
  const size = useApp((s) => s.panelSize);
  const start = useRef<number | null>(null);
  const order = ['peek', 'half', 'full'] as const;
  if (size === 'closed') return null;
  const step = (dir: 1 | -1) => setUi({ panelSize: order[Math.max(0, Math.min(2, order.indexOf(size) + dir))] });
  return (
    <button type="button" className="grab" aria-label={size === 'full' ? 'הקטנת הלוח' : 'הגדלת הלוח'}
      onPointerDown={(e) => { start.current = e.clientY; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); }}
      onPointerUp={(e) => {
        const dy = start.current === null ? 0 : e.clientY - start.current;
        start.current = null;
        if (dy < -30) step(1);
        else if (dy > 30) step(-1);
        else setUi({ panelSize: size === 'half' ? 'full' : 'half' });
      }}>
      <span />
    </button>
  );
}

function UpdateBanner() {
  const ready = useApp((s) => s.updateReady);
  if (!ready) return null;
  return (
    <div className="update-banner" role="status">
      <span>יש גרסה חדשה של האתר</span>
      <button type="button" className="btn sm pri" onClick={ready}>עדכון</button>
      <button type="button" className="icon-btn" aria-label="אחר כך" onClick={() => useApp.setState({ updateReady: null })}><Icon name="close" size={18} /></button>
    </div>
  );
}

function Toast() {
  const t = useApp((s) => s.toast);
  const [shown, setShown] = useState<{ text: string; undo?: boolean } | null>(null);
  useEffect(() => {
    if (!t) return;
    setShown({ text: t.text, undo: t.undo });
    const id = setTimeout(() => setShown(null), t.undo ? 5000 : 3200);
    return () => clearTimeout(id);
  }, [t]);
  return (
    <div className={'toast' + (shown ? ' on' : '') + (shown?.undo ? ' has-undo' : '')} role="status" aria-live="polite">
      {shown?.text}
      {shown?.undo && <button type="button" className="toast-undo" onClick={() => { undo(); setShown(null); }}>ביטול</button>}
    </div>
  );
}

export default function App() {
  const panel = useApp((s) => s.panel);
  const pt = useApp((s) => s.pathTrace);
  const ready = useApp((s) => s.ready);
  const panelSize = useApp((s) => s.panelSize);
  const simple = useApp((s) => s.simple);
  const [projects, setProjects] = useState(false);
  const screen = useApp((s) => s.screen);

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

  // a new tab starts at its top
  const panelScroll = useRef<HTMLDivElement>(null);
  const presentMode = useApp((s) => s.present && s.view === '3d' && s.screen === 'editor');
  // sheets open on the page body: simple mode's bigger text must reach them too
  useEffect(() => { document.body.classList.toggle('simple-mode', simple); }, [simple]);
  useEffect(() => { panelScroll.current?.scrollTo({ top: 0 }); }, [panel]);

  return (
    <div className={`app panel-${panelSize}${pt ? ' pt' : ''}${simple ? ' simple' : ''}${presentMode ? ' present' : ''}`}>
      <Header onProjects={() => setProjects(true)} />
      {screen === 'home' ? <Home /> : <main className="main">
        <Stage />
        <aside className="panel" aria-label="עריכה">
          <PanelGrabber />
          <nav className="ptabs" role="tablist" aria-label="לשוניות עריכה">
            {PANELS.filter((p) => !(simple && p.id === 'dims')).map((p) => (
              <button key={p.id} type="button" role="tab" data-tour={'tab-' + p.id} aria-selected={panel === p.id} className={panel === p.id ? 'on' : ''}
                onClick={() => setUi(panelSize === 'peek' ? { panel: p.id, panelSize: 'half' } : { panel: p.id })}>
                <Icon name={p.icon} /><span>{p.label}</span>
              </button>
            ))}
          </nav>
          <div className="panel-scroll" ref={panelScroll}><ErrorBoundary label="הלוח">
            {!ready && <div className="panel-body mute">טוען את הפרויקט…</div>}
            {ready && panel === 'cabinets' && <CabinetsPanel />}
            {ready && panel === 'room' && <RoomPanel />}
            {ready && panel === 'dims' && <DimsPanel />}
            {ready && panel === 'finish' && <FinishPanel />}
            {ready && panel === 'export' && <ExportPanel />}
          </ErrorBoundary></div>
        </aside>
      </main>}
      {projects && (screen === 'home' ? <SettingsSheet onClose={() => setProjects(false)} /> : <RenameSheet onClose={() => setProjects(false)} />)}
      <Toast />
      <UpdateBanner />
      <PrintRoot />
      <AiImportSheet />
      <AddSheet />
      <Welcome />
      <Tour />
    </div>
  );
}
