import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { storage } from '../lib/storage';
import { useApp } from '../store';
import { Icon } from './icons';

/** ⓘ next to a title: one short sentence that explains it. */
export function Help({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    addEventListener('pointerdown', close);
    return () => removeEventListener('pointerdown', close);
  }, [open]);
  return (
    <span className="help" ref={ref}>
      <button type="button" className="help-b" aria-label="הסבר" aria-expanded={open} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M12 11v6M12 7.5h.01" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
      </button>
      {open && <span className="help-t" role="note">{text}</span>}
    </span>
  );
}

// ------------------------------------------------------------------ guided tour

interface Step { target: string; title: string; text: string }

const STEPS: Step[] = [
  { target: '[data-tour="stage"]', title: 'המטבח שלך', text: 'כל "+ להוסיף" הוא מקום פנוי. לוחצים עליו ובוחרים ארון, מדף, חלון או דלת, והוא נכנס בדיוק למקום.' },
  { target: '[data-tour="stage"]', title: 'שינוי, החלפה והסרה', text: 'לוחצים על ארון או חלון: אפשר להחליף לסוג אחר, לשנות רוחב וצבע, להזיז או להסיר.' },
  { target: '[data-tour="walls"]', title: 'בחירת קיר', text: 'כאן עוברים בין הקירות. המבט קבוע ולא זז בטעות.' },
  { target: '[data-tour="free"]', title: 'לסובב בחופשיות', text: 'רוצים להסתכל מכל הכיוונים? לוחצים "לסובב" וגוררים באצבע. "לנעול" מחזיר למבט הקבוע.' },
  { target: '[data-tour="tab-finish"]', title: 'צבעים וחומרים', text: 'כאן בוחרים צבע חזיתות, ידיות, משטח, חיפוי ורצפה.' },
  { target: '[data-tour="undo"]', title: 'טעות? אין בעיה', text: 'החץ הזה מבטל את הפעולה האחרונה. הכול נשמר לבד.' },
];

/** Short first-time walkthrough with a highlighted spot and a speech bubble. */
export function Tour() {
  const screen = useApp((s) => s.screen);
  const ready = useApp((s) => s.ready);
  const tour = useApp((s) => s.tour);
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [blocked, setBlocked] = useState(true);
  const step = STEPS[i];
  // wait until no other window (welcome, sheets) is open
  useEffect(() => {
    if (!tour) return;
    const t = setInterval(() => setBlocked(!!document.querySelector('.sheet-back')), 300);
    return () => clearInterval(t);
  }, [tour]);
  const active = ready && screen === 'editor' && tour && !blocked;
  useLayoutEffect(() => {
    if (!active) return;
    const find = () => {
      const el = document.querySelector(step.target);
      setRect(el && (el as HTMLElement).offsetParent !== null ? el.getBoundingClientRect() : null);
    };
    find();
    const t = setInterval(find, 400);
    addEventListener('resize', find);
    return () => { clearInterval(t); removeEventListener('resize', find); };
  }, [active, step]);
  if (!active) return null;
  const end = () => { storage.setPref('tourDone', true); useApp.setState({ tour: false }); setI(0); };
  const next = () => (i < STEPS.length - 1 ? setI(i + 1) : end());
  const vh = typeof innerHeight === 'number' ? innerHeight : 800;
  const below = rect ? rect.top + rect.height / 2 < vh / 2 : true;
  const pad = 6;
  return (
    <div className="tour" role="dialog" aria-label="סיור קצר">
      {rect
        ? <div className="tour-spot" style={{ top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }} />
        : <div className="tour-dim" />}
      <div className="tour-bubble" style={rect ? (below ? { top: Math.min(rect.bottom + 14, vh - 190) } : { bottom: Math.min(vh - rect.top + 14, vh - 190) }) : { top: '35%' }}>
        <b>{step.title}</b>
        <p>{step.text}</p>
        <div className="tour-a">
          <span className="mute small">{i + 1} מתוך {STEPS.length}</span>
          <span className="grow" />
          <button type="button" className="btn sm" onClick={end}>דילוג</button>
          <button type="button" className="btn sm pri" onClick={next}>{i < STEPS.length - 1 ? 'הבא' : 'סיום'} <Icon name="arrowL" size={16} /></button>
        </div>
      </div>
    </div>
  );
}
