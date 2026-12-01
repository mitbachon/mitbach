/** "View": the kitchen alone on the whole screen. Close with ✕, take a picture, look freely or from a wall. */
import { useState } from 'react';
import { downloadDataUrl } from '../lib/files';
import { WALL_NAMES } from '../model/layout';
import { camTo, setFreeCam, toast, useApp } from '../store';
import { viewer } from '../three/viewerApi';
import { useLayout } from './CabinetEditor';
import { useBackClose } from './controls';
import { Icon } from './icons';

async function savePicture(name: string) {
  const url = await viewer.capture();
  const file = await (await fetch(url)).blob().then((b) => new File([b], `${name}.png`, { type: 'image/png' }));
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], title: name }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
  }
  downloadDataUrl(url, `${name}.png`);
  toast('התמונה נשמרה');
}

export function PresentOverlay() {
  const close = () => useApp.setState({ present: false });
  useBackClose(close, true);
  const cam = useApp((s) => s.cam.name);
  const freeCam = useApp((s) => s.freeCam);
  const name = useApp((s) => s.project.name);
  const layout = useLayout();
  const [flash, setFlash] = useState(false);
  const shoot = () => { setFlash(true); setTimeout(() => setFlash(false), 350); void savePicture(name); };
  return (
    <div className="present-ui">
      {flash && <div className="flash" aria-hidden="true" />}
      <button type="button" className="present-x" aria-label="יציאה מהתצוגה" onClick={close}><Icon name="close" size={26} /></button>
      <div className="present-bottom">
        <div className="present-chips" role="group" aria-label="איך מסתכלים">
          <button type="button" className="chip" aria-pressed={freeCam} onClick={() => setFreeCam(true)}>חופשי</button>
          <button type="button" className="chip" aria-pressed={!freeCam && cam === 'hero'} onClick={() => { setFreeCam(false); camTo('hero'); }}>כללי</button>
          {layout.walls.map((w) => (
            <button key={w.id} type="button" className="chip" aria-pressed={!freeCam && cam === `wall:${w.id}`} onClick={() => { setFreeCam(false); camTo(`wall:${w.id}`); }}>{WALL_NAMES[w.id]}</button>
          ))}
        </div>
        <button type="button" className="shutter" aria-label="צילום תמונה" onClick={shoot}><span /></button>
      </div>
    </div>
  );
}
