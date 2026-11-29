import { useEffect, useState } from 'react';
import { useApp, select, setUi } from '../store';
import { useLayout, WallTabs } from '../ui/CabinetEditor';
import { WallElevation } from './drawings';

export default function ElevationView() {
  const p = useApp((s) => s.project);
  const wallId = useApp((s) => s.elevWall);
  const sel = useApp((s) => s.sel);
  const layout = useLayout();
  const w = layout.walls.find((x) => x.id === wallId) ?? layout.walls[0];
  const span = w.wall.length + 160;
  const [narrow, setNarrow] = useState(() => matchMedia('(max-width: 700px)').matches);
  useEffect(() => {
    const mq = matchMedia('(max-width: 700px)');
    const f = () => setNarrow(mq.matches);
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, []);
  // phones: the whole wall fits the width (pinch to zoom), with larger dimension text
  const fs = narrow ? Math.min(16, Math.max(9, span / 34)) : 9;
  return (
    <div className="view2d">
      <div className="view2d-bar">
        <WallTabs value={w.id} layout={layout} onChange={(id) => setUi({ elevWall: id, editWall: id })} />
      </div>
      <div className="drw-scroll">
        <div className="drw-wrap" style={{ width: narrow ? '100%' : `max(100%, ${Math.round(span * 1.8)}px)` }}>
          <WallElevation p={p} w={w} fs={fs} selectedId={sel?.id} onPick={(row, id) => select(sel?.id === id ? null : { wall: w.id, row, id })} />
        </div>
      </div>
      <p className="mute small view2d-note">מבט מול {w.island ? 'חזיתות האי' : 'הקיר'}, משמאל לימין. המספרים בעיגולים הם מספרי הארונות ברשימה. לוחצים על ארון כדי לבחור אותו.</p>
    </div>
  );
}
