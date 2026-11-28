import { useEffect, useState } from 'react';
import { downloadDataUrl } from '../lib/files';
import { setUi, useApp } from '../store';
import { viewer } from '../three/viewerApi';
import { Icon } from './icons';

/** Controls shown over the 3D view while the path tracer refines the image. */
export function RenderBar() {
  const night = useApp((s) => s.night);
  const [samples, setSamples] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = setInterval(() => { setSamples(Math.floor(viewer.samples)); setReady(viewer.ptReady); }, 250);
    return () => clearInterval(id);
  }, []);
  const quality = Math.min(100, Math.round((Math.log2(1 + samples) / Math.log2(1 + 256)) * 100));
  const save = async () => {
    const url = await viewer.capture();
    downloadDataUrl(url, `${useApp.getState().project.name} - הדמיה.png`);
  };
  return (
    <div className="renderbar" role="region" aria-label="הדמיה ריאליסטית">
      <div className="rb-top">
        <b><Icon name="sparkle" size={18} /> הדמיה ריאליסטית</b>
        <button type="button" className="icon-btn" aria-label="סגירת ההדמיה" onClick={() => setUi({ pathTrace: false })}><Icon name="close" /></button>
      </div>
      <div className="rb-prog" aria-label={`איכות ${quality}%`}>
        <span style={{ width: `${ready ? quality : 3}%` }} />
      </div>
      <p className="rb-t">
        {ready ? `${samples} דגימות · התמונה מתחדדת עם הזמן. סיבוב מתחיל אותה מחדש.` : 'מכין את הסצנה…'}
      </p>
      <div className="rb-a">
        <button type="button" className="btn" aria-pressed={night} onClick={() => setUi({ night: !night })}><Icon name={night ? 'sun' : 'moon'} size={20} /> {night ? 'יום' : 'ערב'}</button>
        <button type="button" className="btn pri" disabled={!ready || samples < 1} onClick={() => void save()}><Icon name="download" size={20} /> הורדת PNG</button>
      </div>
    </div>
  );
}
