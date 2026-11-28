import { lazy, Suspense } from 'react';
import { camTo, useApp } from './store';
const Viewer3D = lazy(() => import('./three/Viewer3D'));
export default function App() {
  const ready = useApp((s) => s.ready);
  return (
    <div style={{ position: 'fixed', inset: 0 }}>
      {ready && <Suspense fallback={null}><Viewer3D /></Suspense>}
      <div style={{ position: 'absolute', bottom: 10, left: 10, display: 'flex', gap: 6 }}>
        {(['hero', 'wall:A', 'wall:B', 'top'] as const).map((v) => <button key={v} data-cam={v} onClick={() => camTo(v)}>{v}</button>)}
        <button data-night onClick={() => useApp.setState((s) => ({ night: !s.night }))}>night</button>
        <button data-pt onClick={() => useApp.setState((s) => ({ pathTrace: !s.pathTrace }))}>pt</button>
      </div>
    </div>
  );
}
