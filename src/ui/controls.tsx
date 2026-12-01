import { createPortal } from 'react-dom';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Icon } from './icons';

/** Number input with −/+ buttons (44px targets). Commits on blur/enter and on each button tap. */
export function NumberField({ label, value, onChange, min, max, step = 1, unit = 'ס״מ', id, disabled, hint, compact }: {
  label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; unit?: string; id?: string; disabled?: boolean; hint?: string; compact?: boolean;
}) {
  const auto = useId();
  const fid = id ?? auto;
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v * 10) / 10));
  const commit = (raw: string) => {
    const v = parseFloat(raw.replace(',', '.'));
    if (Number.isFinite(v)) {
      const c = clamp(v);
      if (c !== value) onChange(c);
      setText(String(c));
    } else setText(String(value));
  };
  return (
    <div className={compact ? 'nf compact' : 'nf'}>
      <label htmlFor={fid}>{label}{hint && <span className="nf-hint">{hint}</span>}</label>
      <div className="nf-row">
        <button type="button" className="nf-b" aria-label={`הפחתה: ${label}`} disabled={disabled || value <= min} onClick={() => onChange(clamp(value - step))}><Icon name="minus" size={18} /></button>
        <input id={fid} inputMode="decimal" type="text" value={text} disabled={disabled}
          onChange={(e) => setText(e.target.value)}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
        <button type="button" className="nf-b" aria-label={`הוספה: ${label}`} disabled={disabled || value >= max} onClick={() => onChange(clamp(value + step))}><Icon name="plus" size={18} /></button>
        {unit && <span className="unit">{unit}</span>}
      </div>
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label, small, showLabel }: {
  value: T; options: { value: T; label: ReactNode; title?: string }[]; onChange: (v: T) => void; label: string; small?: boolean; showLabel?: boolean;
}) {
  const seg = (
    <div className={small ? 'seg small' : 'seg'} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} title={o.title}
          className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
  return showLabel ? <div className="seg-q"><span className="lab">{label}</span>{seg}</div> : seg;
}

export function Swatches({ items, value, onChange, label, custom }: {
  items: { name: string; hex: string }[]; value: string; onChange: (hex: string, name: string) => void; label: string; custom?: boolean;
}) {
  const known = !value || items.some((i) => i.hex.toLowerCase() === value.toLowerCase());
  return (
    <div className="sw-row" role="radiogroup" aria-label={label}>
      {items.map((i) => (
        <button key={i.hex} type="button" role="radio" aria-checked={i.hex.toLowerCase() === value.toLowerCase()} className="sw" title={i.name} aria-label={i.name}
          style={{ background: i.hex }} onClick={() => onChange(i.hex, i.name)} />
      ))}
      {custom && (
        <label className={'sw sw-custom' + (!known ? ' on' : '')} title="צבע חופשי" style={!known ? { background: value } : undefined}>
          <span className="visually-hidden">צבע חופשי</span>
          <input type="color" value={value || '#888888'} onChange={(e) => onChange(e.target.value.toUpperCase(), 'צבע מותאם')} />
          {known && <Icon name="plus" size={18} />}
        </label>
      )}
    </div>
  );
}

/**
 * Close on Escape and on the phone's Back button (Android): opening pushes a history entry,
 * Back pops it and closes, closing any other way removes it again.
 */
/**
 * Open windows (sheets, the cabinet editor) close with Escape and with the phone's Back button.
 * All open windows share ONE browser-history entry: it is added when the first window opens and
 * removed when the last one closes, so Back never "does nothing" and never leaves the site by mistake.
 */
const backStack: { id: number; close: () => void }[] = [];
let ownEntry = false;
let ignorePops = 0;
let removeTimer: ReturnType<typeof setTimeout> | null = null;
if (typeof window !== 'undefined') {
  addEventListener('popstate', () => {
    if (ignorePops > 0) { ignorePops--; return; }
    if (!ownEntry) return;
    ownEntry = false;
    const top = backStack[backStack.length - 1];
    top?.close();
    // other windows still open: keep one entry for them
    queueMicrotask(() => { if (backStack.length && !ownEntry) { history.pushState({ kpBack: 1 }, ''); ownEntry = true; } });
  });
}

export function useBackClose(onClose: () => void, active = true, escape = true) {
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => {
    if (!active) return;
    const me = { id: Math.random(), close: () => ref.current() };
    backStack.push(me);
    if (removeTimer) { clearTimeout(removeTimer); removeTimer = null; }
    if (!ownEntry) { history.pushState({ kpBack: 1 }, ''); ownEntry = true; }
    const k = (e: KeyboardEvent) => { if (escape && e.key === 'Escape' && backStack[backStack.length - 1] === me) ref.current(); };
    addEventListener('keydown', k);
    return () => {
      removeEventListener('keydown', k);
      const i = backStack.indexOf(me);
      if (i >= 0) backStack.splice(i, 1);
      // last window closed from the UI: drop our entry (unless another window opens right away)
      if (!backStack.length && ownEntry && !removeTimer) {
        removeTimer = setTimeout(() => {
          removeTimer = null;
          if (!backStack.length && ownEntry && (history.state as { kpBack?: number } | null)?.kpBack) { ownEntry = false; ignorePops++; history.back(); }
        }, 0);
      }
    };
  }, [active, escape]);
}

export function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useBackClose(onClose);
  // always over the whole screen, wherever it was opened from
  return createPortal(
    <div className="sheet-back" onClick={onClose}>
      <div className={wide ? 'sheet wide' : 'sheet'} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-h">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" aria-label="סגירה" onClick={onClose}><Icon name="close" /></button>
        </div>
        <div className="sheet-b">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
