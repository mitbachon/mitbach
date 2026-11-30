/** "How much will it cost?": a live estimate from an editable price list. */
import { useMemo, useState } from 'react';
import { estimate, PRICE_FIELDS, shekel } from '../model/price';
import { setPrices, useApp } from '../store';
import { useLayout } from './CabinetEditor';
import { NumberField, Sheet } from './controls';
import { Help } from './Help';
import { Icon } from './icons';

export function usePrice() {
  const p = useApp((s) => s.project);
  const prices = useApp((s) => s.prices);
  const layout = useLayout();
  return useMemo(() => estimate(p, layout, prices), [p, layout, prices]);
}

function PriceListSheet({ onClose }: { onClose: () => void }) {
  const prices = useApp((s) => s.prices);
  return (
    <Sheet title="המחירים שלי" onClose={onClose}>
      <p className="mute small">אלה מחירים לדוגמה. כדאי לשים כאן את המחירים מהצעת המחיר של הנגר או של חברת המטבחים. המחירים נשמרים לכל המטבחים.</p>
      <div className="price-fields">
        {PRICE_FIELDS.filter((f) => !f.app).map((f) => (
          <NumberField key={f.k} label={f.label} hint={` (${f.unit})`} unit="₪" value={prices[f.k]} min={0} max={1000000} step={50} onChange={(v) => setPrices({ [f.k]: v })} />
        ))}
      </div>
      <label className="switch"><input type="checkbox" checked={prices.appliances} onChange={(e) => setPrices({ appliances: e.target.checked })} /><span>לכלול מכשירי חשמל (כיריים, תנור, מדיח, קולט)</span></label>
      {prices.appliances && (
        <div className="price-fields">
          {PRICE_FIELDS.filter((f) => f.app).map((f) => (
            <NumberField key={f.k} label={f.label} hint={` (${f.unit})`} unit="₪" value={prices[f.k]} min={0} max={1000000} step={50} onChange={(v) => setPrices({ [f.k]: v })} />
          ))}
        </div>
      )}
    </Sheet>
  );
}

export function PriceCard() {
  const { lines, total } = usePrice();
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState(false);
  return (
    <section className="card price-card">
      <h3>מחיר משוער <Help text="חישוב לפי מטרים וכמויות במטבח שלך, ולפי המחירים שאפשר לשנות. זה הערכה, לא הצעת מחיר." /></h3>
      <div className="price-total">
        <b>{shekel(total)}</b>
        <span className="mute small">מתעדכן בכל שינוי</span>
      </div>
      <button type="button" className="linkish" onClick={() => setOpen((v) => !v)} aria-expanded={open}>{open ? 'הסתרת הפירוט' : 'פירוט המחיר'}</button>
      {open && (
        <table className="price-table">
          <tbody>
            {lines.map((l) => <tr key={l.label}><td>{l.label}</td><td className="mute">{l.detail}</td><td>{shekel(l.sum)}</td></tr>)}
            <tr className="sum"><td>סה״כ</td><td /><td>{shekel(total)}</td></tr>
          </tbody>
        </table>
      )}
      <button type="button" className="btn" onClick={() => setEdit(true)}><Icon name="edit" size={20} /> שינוי המחירים</button>
      {edit && <PriceListSheet onClose={() => setEdit(false)} />}
    </section>
  );
}
