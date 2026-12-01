import { useEffect, useState } from 'react';
import { downloadDataUrl } from '../lib/files';
import { setUi, useApp } from '../store';
import { viewer } from '../three/viewerApi';
import { Segmented } from './controls';
import { Icon } from './icons';

/** Controls shown over the 3D view while the path tracer refines the image. */
export function RenderBar() {
  const night = useApp((s) => s.night);
  const quality = useApp((s) => s.ptQuality);
  const exposure = useApp((s) => s.exposure);
  const [st, setSt] = useState({ samples: 0, ready: false, fallback: false, target: 1 });
  const [more, setMore] = useState(false);
  useEffect(() => {
    const id = setInterval(() => setSt({ samples: Math.floor(viewer.samples), ready: viewer.ptReady, fallback: viewer.ptFallback, target: viewer.ptTarget || 1 }), 250);
    return () => clearInterval(id);
  }, []);
  const done = st.fallback || st.samples >= st.target;
  const pct = st.fallback ? 100 : Math.min(100, Math.round((st.samples / st.target) * 100));
  const save = async () => {
    const url = await viewer.capture();
    downloadDataUrl(url, `${useApp.getState().project.name} - הדמיה.png`);
  };
  return (
    <div className="renderbar" role="region" aria-label="הדמיה ריאליסטית">
      <div className="rb-top">
        <b><Icon name="sparkle" size={18} /> הדמיה ריאליסטית</b>
        <span className="rb-pct">{!st.ready ? 'מכין…' : done ? 'מוכן ✓' : `${pct}%`}</span>
        <button type="button" className="icon-btn" aria-label="הגדרות" aria-expanded={more} onClick={() => setMore(!more)}><Icon name="more" /></button>
        <button type="button" className="icon-btn" aria-label="סגירת ההדמיה" onClick={() => setUi({ pathTrace: false })}><Icon name="close" /></button>
      </div>
      <div className="rb-prog" aria-hidden="true"><span style={{ width: `${st.ready ? Math.max(3, pct) : 3}%` }} /></div>
      <p className="rb-t">
        {st.fallback
          ? 'המכשיר הזה לא תומך בהדמיה המלאה, אז מוצגת תמונה ברזולוציה גבוהה. במחשב ההדמיה המלאה תעבוד.'
          : !st.ready ? 'מכין את הסצנה…' : done ? 'ההדמיה מוכנה. אפשר להוריד. סיבוב מתחיל אותה מחדש.'
          : st.samples < viewer.ptShowAt ? 'מחשב את האור והצללים… התמונה הריאליסטית תופיע כשהיא נקייה. כדאי לא לסובב.'
          : 'התמונה הריאליסטית מוצגת ומשתפרת עוד. כדאי לא לסובב עד שהיא מוכנה.'}
      </p>
      {more && (
        <div className="rb-more">
          <Segmented small label="איכות" value={quality} onChange={(v) => setUi({ ptQuality: v })}
            options={[{ value: 'fast', label: 'מהירה' }, { value: 'high', label: 'גבוהה (לאט יותר)' }]} />
          <label className="rb-exp">
            <span>בהירות</span>
            <input type="range" min={0.6} max={1.8} step={0.05} value={exposure} onChange={(e) => setUi({ exposure: +e.target.value })} aria-label="בהירות" />
          </label>
        </div>
      )}
      <div className="rb-a">
        <button type="button" className="btn" aria-pressed={night} onClick={() => setUi({ night: !night })}><Icon name={night ? 'sun' : 'moon'} size={20} /> {night ? 'יום' : 'ערב'}</button>
        <button type="button" className="btn pri" disabled={!st.ready || (!st.fallback && st.samples < 1)} onClick={() => void save()}><Icon name="download" size={20} /> הורדת תמונה</button>
      </div>
    </div>
  );
}
