/** "Arrange my wall": a few questions, then the wall is filled the way a kitchen designer would start. */
import { useState } from 'react';
import { arrangeWall, type ArrangeOptions } from '../model/arrange';
import { WALL_NAMES } from '../model/layout';
import { storage } from '../lib/storage';
import { camTo, select, toast, update, useApp } from '../store';
import type { WallId } from '../model/types';
import { Segmented, Sheet } from './controls';
import { Icon } from './icons';

const DEF: ArrangeOptions = { sink: 'window', hob: 'oven', dishwasher: true, tall: 'none', uppers: true };

export function ArrangeSheet({ wall, onClose }: { wall: WallId; onClose: () => void }) {
  const project = useApp((s) => s.project);
  const island = wall === 'I' || wall === 'J';
  const hasWindow = project.walls[wall].openings.some((o) => o.kind === 'window');
  const [o, setO] = useState<ArrangeOptions>(() => ({ ...DEF, ...storage.pref<Partial<ArrangeOptions>>('arrange', {}) }));
  const set = (patch: Partial<ArrangeOptions>) => setO((x) => ({ ...x, ...patch }));
  const filled = project.walls[wall].base.length + project.walls[wall].upper.length > 0;
  const go = () => {
    const opts = { ...o, sink: o.sink === 'window' && !hasWindow ? 'center' : o.sink } as ArrangeOptions;
    storage.setPref('arrange', o);
    select(null);
    update((p) => { const q = arrangeWall(p, wall, opts); p.walls = q.walls; });
    camTo(`wall:${wall}`);
    toast('הקיר סודר. אפשר לשנות כל ארון, או לבטל', true);
    onClose();
  };
  return (
    <Sheet title={`סידור אוטומטי: ${WALL_NAMES[wall]}`} onClose={onClose}>
      <p className="mute small">עונים על כמה שאלות, והאפליקציה ממלאת את הקיר לפי כללים של מטבחנים. אחר כך משנים מה שרוצים.</p>
      <Segmented showLabel label="איפה הכיור?" value={o.sink} onChange={(v) => set({ sink: v })}
        options={[...(hasWindow ? [{ value: 'window' as const, label: 'מתחת לחלון' }] : []), { value: 'center', label: hasWindow ? 'באמצע' : 'באמצע הקיר' }, { value: 'none', label: 'לא בקיר הזה' }]} />
      <Segmented showLabel label="כיריים" value={o.hob} onChange={(v) => set({ hob: v })}
        options={[{ value: 'oven', label: 'עם תנור מתחת' }, { value: 'drawers', label: 'עם מגירות מתחת' }, { value: 'none', label: 'לא בקיר הזה' }]} />
      <Segmented showLabel label="מדיח כלים" value={o.dishwasher ? 'y' : 'n'} onChange={(v) => set({ dishwasher: v === 'y' })}
        options={[{ value: 'y', label: 'כן' }, { value: 'n', label: 'לא' }]} />
      {!island && (
        <>
          <Segmented showLabel label="ארון גבוה בקצה" value={o.tall} onChange={(v) => set({ tall: v })}
            options={[{ value: 'none', label: 'בלי' }, { value: 'fridge', label: 'מקרר' }, { value: 'oven', label: 'תנור ומיקרו' }, { value: 'both', label: 'שניהם' }]} />
          <Segmented showLabel label="ארונות עליונים" value={o.uppers ? 'y' : 'n'} onChange={(v) => set({ uppers: v === 'y' })}
            options={[{ value: 'y', label: 'כן, עם קולט מעל הכיריים' }, { value: 'n', label: 'בלי' }]} />
        </>
      )}
      <ul className="arr-rules mute small">
        <li>הכיור {hasWindow ? 'מתחת לחלון, ' : ''}והמדיח צמוד אליו (צנרת קצרה).</li>
        <li>בין הכיור לכיריים יש לפחות 60 ס״מ של משטח עבודה.</li>
        <li>מגירות ליד הכיריים, לסירים ולמחבתות.</li>
        {!island && <li>ארון גבוה בקצה הפתוח, כדי שלא יחסום את המשטח. אין ארונות מול החלון.</li>}
      </ul>
      {filled && <p className="small warn-t">הארונות שכבר בקיר הזה יוחלפו. אפשר לבטל בחץ ״ביטול״.</p>}
      <div className="btns">
        <button type="button" className="btn pri big" onClick={go}><Icon name="sparkle" size={20} /> לסדר את הקיר</button>
        <button type="button" className="btn" onClick={onClose}>ביטול</button>
      </div>
    </Sheet>
  );
}
