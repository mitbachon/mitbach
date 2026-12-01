/** Technical drawings: wall elevations and the plan, as SVG with dimension chains. */
import type { ReactNode } from 'react';
import { CATALOG } from '../model/catalog';
import { fmt, islandCfg, islandOutline, WALL_NAMES, type Layout, type WallLayout } from '../model/layout';
import { wallDims } from '../model/layout';
import type { Project } from '../model/types';
import { UnitShape, Y } from './draw';

const nice = (v: number) => fmt(v);
/** where the vertical bars of a window are, as fractions of its width */
const mullions = (style?: string) => (style === 'single' || style === 'picture' ? [] : style === 'triple' ? [1 / 3, 2 / 3] : [0.5]);
/** light tint of a front colour for the line drawings */
const tint = (hex: string | null | undefined) => (hex ? `color-mix(in srgb, ${hex} 30%, #fff)` : undefined);

/**
 * A chain of dimensions along x at height y (local coordinates).
 * `side` = -1 puts the text above the line (smaller y), +1 below.
 */
export function DimChain({ xs, y, fs, side = -1, flip = false, cls = '' }: { xs: number[]; y: number; fs: number; side?: -1 | 1; flip?: boolean; cls?: string }) {
  const pts = [...new Set(xs.map((x) => Math.round(x * 10) / 10))].sort((a, b) => a - b);
  if (pts.length < 2) return null;
  const t = fs * 0.45;
  const out: ReactNode[] = [<line key="l" className="dim" x1={pts[0] - t} x2={pts[pts.length - 1] + t} y1={y} y2={y} />];
  pts.forEach((x, i) => {
    out.push(<line key={'e' + i} className="dim" x1={x} x2={x} y1={y - t * 1.4} y2={y + t * 1.4} />);
    out.push(<line key={'t' + i} className="dim tk" x1={x - t} x2={x + t} y1={y + t} y2={y - t} />);
  });
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], w = b - a;
    const small = w < fs * 2.2;
    const size = small ? fs * 0.78 : fs;
    const ty = y + side * (fs * 0.55 + 1);
    const cx = (a + b) / 2;
    out.push(
      <text key={'x' + i} className="dimt" x={cx} y={ty} fontSize={size}
        transform={flip ? `rotate(180 ${cx} ${ty - side * size * 0.35})` : undefined}
        dominantBaseline={side < 0 ? 'auto' : 'hanging'}>{nice(w)}</text>,
    );
  }
  return <g className={'dimchain ' + cls}>{out}</g>;
}

/** vertical chain (heights) at x */
function VDim({ hs, x, fs }: { hs: number[]; x: number; fs: number }) {
  const pts = [...new Set(hs.map((h) => Math.round(h * 10) / 10))].sort((a, b) => a - b);
  const t = fs * 0.45;
  const out: ReactNode[] = [<line key="l" className="dim" x1={x} x2={x} y1={Y(pts[0])} y2={Y(pts[pts.length - 1])} />];
  pts.forEach((h, i) => {
    out.push(<line key={'e' + i} className="dim" x1={x - t * 1.4} x2={x + t * 1.4} y1={Y(h)} y2={Y(h)} />);
    out.push(<line key={'t' + i} className="dim tk" x1={x - t} x2={x + t} y1={Y(h) + t} y2={Y(h) - t} />);
    // absolute height label
    out.push(<text key={'a' + i} className="dimt abs" x={x + fs * 0.8} y={Y(h)} fontSize={fs * 0.8} dominantBaseline="central" textAnchor="start">{nice(h)}</text>);
  });
  return <g>{out}</g>;
}

/** The drawing's extent (cm): shared with overlays (+ buttons) placed on top of it. */
export function elevationBox(p: Project, w: WallLayout, fs: number) {
  const d = wallDims(p, w.id);
  const L = w.wall.length;
  const ops = w.island ? [] : w.wall.openings;
  const left = Math.min(w.startCorner ? -8 : -Math.min(w.extStart, 50), ...ops.map((o) => o.offset - 15));
  const right = Math.max(w.endCorner ? L + 8 : L + Math.min(w.extEnd, 50), ...ops.map((o) => o.offset + o.width + 15));
  const x0 = left - 20, x1 = right + fs * 6.5;
  const top = Math.max(p.room.ceiling, d.upperTop) + fs * 5.2;
  const bottom = fs * 6.4 + (w.sinkCenters.length ? fs * 2.6 : 0);
  return { left, right, x0, x1, top, bottom };
}

export function WallElevation({ p, w, fs = 9, selectedId, onPick, onPickOpening, draggingId }: { p: Project; w: WallLayout; fs?: number; selectedId?: string; onPick?: (row: 'base' | 'upper', id: string) => void; onPickOpening?: (id: string) => void; draggingId?: string }) {
  const d = wallDims(p, w.id);
  const L = w.wall.length;
  const ceil = p.room.ceiling;
  const { left, right, x0, x1, top, bottom } = elevationBox(p, w, fs);
  const fill = p.finish.front;
  const ct = d.counterTop;
  const tallTops = w.base.units.filter((u) => u.def.tall).map((u) => u.h1);
  const heights = [0, d.plinth, ct, ...(w.island ? [] : [d.upperBottom, d.upperTop]), ...tallTops, ...(w.upper.units.some((u) => u.def.shortUpper) ? [d.upperTop - d.shortHeight] : [])];
  const pick = (row: 'base' | 'upper', id: string) => onPick && (() => onPick(row, id));
  return (
    <svg className="drw" viewBox={`${x0} ${-top} ${x1 - x0} ${top + bottom}`} role="img" aria-label={`חזית ${WALL_NAMES[w.id]}`}
      style={{ ['--df' as string]: `color-mix(in srgb, ${fill} 18%, #fff)` }}>
      <rect className="paper" x={x0} y={-top} width={x1 - x0} height={top + bottom} />
      {/* wall, floor and ceiling */}
      {!w.island && <rect className="wallbg" x={left} y={Y(ceil)} width={right - left} height={ceil} />}
      {!w.island && <line className="ceil" x1={left} x2={right} y1={Y(ceil)} y2={Y(ceil)} />}
      <line className="floor" x1={left - 10} x2={right + 10} y1={0} y2={0} />
      {!w.island && w.wall.openings.map((o) => (
        <g key={o.id} className={'opening ' + o.kind + (onPickOpening ? ' pickable' : '') + (o.id === selectedId ? ' sel' : '')} data-op={o.id}
          onClick={onPickOpening ? () => onPickOpening(o.id) : undefined}>
          <rect x={o.offset} y={Y(o.sill + o.height)} width={o.width} height={o.height} />
          {o.kind === 'window' && <>
            {mullions(o.style).map((f) => <line key={f} x1={o.offset + o.width * f} x2={o.offset + o.width * f} y1={Y(o.sill)} y2={Y(o.sill + o.height)} />)}
            {o.style === 'transom' && <line x1={o.offset} x2={o.offset + o.width} y1={Y(o.sill + o.height * 0.72)} y2={Y(o.sill + o.height * 0.72)} />}
            <text className="tag" x={o.offset + o.width / 2} y={Y(o.sill + o.height / 2)} fontSize={fs * 0.8}>חלון</text></>}
          {o.kind === 'door' && <text className="tag" x={o.offset + o.width / 2} y={Y(o.height / 2)} fontSize={fs * 0.8}>דלת</text>}
        </g>
      ))}
      {/* backsplash */}
      {!w.island && p.finish.splash !== 'paint' && w.counter.map((c, i) => (
        <rect key={'sp' + i} className="splash" x={Math.max(c.u0, w.startCorner ? 0 : c.u0)} y={Y(d.upperBottom)} width={Math.min(c.u1, L) - Math.max(c.u0, 0)} height={d.upperBottom - ct} />
      ))}
      {/* corner zones */}
      {w.cornerBase.end && <rect className="cornerz" x={w.base.end} y={Y(ct - d.counterThick)} width={L - w.base.end} height={ct - d.counterThick} />}
      {w.cornerBase.start && <rect className="cornerz" x={0} y={Y(ct - d.counterThick)} width={w.base.start} height={ct - d.counterThick} />}
      {!w.island && w.cornerUpper.end && <rect className="cornerz" x={w.upper.end} y={Y(d.upperTop)} width={L - w.upper.end} height={d.upperTop - d.upperBottom} />}
      {!w.island && w.cornerUpper.start && <rect className="cornerz" x={0} y={Y(d.upperTop)} width={w.upper.start} height={d.upperTop - d.upperBottom} />}
      {/* fillers and end panels */}
      {w.base.fillers.map((f, i) => <rect key={'bf' + i} className="filler" x={f.u0} y={Y(ct - d.counterThick)} width={f.u1 - f.u0} height={ct - d.counterThick - d.plinth} />)}
      {w.upper.fillers.map((f, i) => <rect key={'uf' + i} className="filler" x={f.u0} y={Y(d.upperTop)} width={f.u1 - f.u0} height={d.upperTop - d.upperBottom} />)}
      {w.endPanels.map((e, i) => <rect key={'ep' + i} className="side" x={e.u0} y={Y(ct - d.counterThick)} width={e.u1 - e.u0} height={ct - d.counterThick} />)}
      {/* countertop */}
      {w.counter.map((c, i) => <rect key={'ct' + i} className="ct" x={Math.max(c.u0, -2)} y={Y(ct)} width={Math.min(c.u1, L + 2) - Math.max(c.u0, -2)} height={d.counterThick} />)}
      {/* cabinets */}
      {w.base.units.map((u) => (
        <g key={u.cab.id} onClick={pick('base', u.cab.id)} className={(onPick ? 'pickable' : '') + (u.cab.id === draggingId ? ' dragging' : '')} data-cab={u.cab.id} data-row="base">
          <UnitShape type={u.cab.type} u0={u.u0} u1={u.u1} h0={u.h0} h1={u.h1} dims={d} handle={u.cab.handle ?? p.finish.handle} num={u.index + 1}
            fill={tint(u.cab.color ?? (w.island ? p.finish.islandFront : null))}
            handleLeft={w.endCorner && u.index === w.base.units.length - 1} selected={u.cab.id === selectedId} />
        </g>
      ))}
      {w.upper.units.map((u) => (
        <g key={u.cab.id} onClick={pick('upper', u.cab.id)} className={(onPick ? 'pickable' : '') + (u.cab.id === draggingId ? ' dragging' : '')} data-cab={u.cab.id} data-row="upper">
          <UnitShape type={u.cab.type} u0={u.u0} u1={u.u1} h0={u.h0} h1={u.h1} dims={d} handle={u.cab.handle ?? p.finish.handle} num={u.index + 1}
            fill={tint(u.cab.color ?? p.finish.upperFront)} selected={u.cab.id === selectedId} />
        </g>
      ))}
      {/* dimension chains */}
      {!w.island && w.upper.units.length > 0 && (
        <DimChain fs={fs} y={Y(Math.max(d.upperTop, ...tallTops) + fs * 1.6)} xs={[w.upper.start, ...w.upper.units.flatMap((u) => [u.u0, u.u1]), ...w.upper.fillers.flatMap((f) => [f.u0, f.u1]), w.upper.end]} />
      )}
      <DimChain fs={fs} cls="total" y={Y(Math.max(d.upperTop, ...tallTops) + fs * 3.9)} xs={[0, L]} />
      <DimChain fs={fs} side={1} y={fs * 1.6} xs={[w.base.start, ...w.base.units.flatMap((u) => [u.u0, u.u1]), ...w.base.fillers.flatMap((f) => [f.u0, f.u1]), w.base.end]} />
      {w.sinkCenters.map((c, i) => (
        <g key={'sc' + i}>
          <DimChain fs={fs} side={1} cls="sinkc" y={fs * 4.6 + i * fs * 2.4} xs={[0, c]} />
          <line className="cl" x1={c} x2={c} y1={Y(ct + 2)} y2={fs * 4.6 + i * fs * 2.4} />
          <text className="dimt small" x={c / 2} y={fs * 4.6 + i * fs * 2.4 + fs * 1.7} fontSize={fs * 0.75} dominantBaseline="hanging">מרכז הכיור</text>
        </g>
      ))}
      <VDim fs={fs} x={right + fs * 1.2} hs={heights.filter((h) => h <= ceil + 1)} />
    </svg>
  );
}

export function PlanDrawing({ p, layout, fs = 10, selectedId, onPick }: { p: Project; layout: Layout; fs?: number; selectedId?: string; onPick?: (wall: WallLayout['id'], row: 'base' | 'upper', id: string) => void }) {
  const d = p.dims;
  const b = layout.bounds;
  const pad = fs * 8;
  const x0 = b.minX - pad, y0 = b.minY - pad, x1 = b.maxX + pad, y1 = b.maxY + pad * 0.6;
  const WT = 12;
  return (
    <svg className="drw plan" viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`} role="img" aria-label="תוכנית המטבח במבט על"
      style={{ ['--df' as string]: `color-mix(in srgb, ${p.finish.front} 18%, #fff)` }}>
      <rect className="paper" x={x0} y={y0} width={x1 - x0} height={y1 - y0} />
      {layout.walls.map((w) => {
        const f = w.frame;
        const L = w.wall.length;
        const flip = f.dx < -0.5 || f.dy > 0.5;
        const off = w.island ? -islandCfg(p, w.id).overhang : -WT;
        const m = `matrix(${f.dx} ${f.dy} ${f.nx} ${f.ny} ${f.sx} ${f.sy})`;
        const a = -w.extStart, e = L + w.extEnd + (w.endCorner ? WT : 0);
        // wall pieces with gaps for openings
        const gaps = w.wall.openings.map((o) => [o.offset, o.offset + o.width]).sort((q, r) => q[0] - r[0]);
        const pieces: [number, number][] = [];
        let s = a;
        for (const [g0, g1] of gaps) { if (g0 > s) pieces.push([s, Math.min(g0, e)]); s = Math.max(s, g1); }
        if (s < e) pieces.push([s, e]);
        return (
          <g key={w.id} transform={m}>
            {!w.island && pieces.map(([u0, u1], i) => <rect key={'w' + i} className="pwall" x={u0} y={-WT} width={u1 - u0} height={WT} />)}
            {!w.island && w.wall.openings.map((o) => o.kind === 'window' ? (
              <g key={o.id} className="pwin"><rect x={o.offset} y={-WT} width={o.width} height={WT} /><line x1={o.offset} x2={o.offset + o.width} y1={-WT / 2} y2={-WT / 2} /></g>
            ) : (
              <g key={o.id} className="pdoor"><path d={`M${o.offset},0 L${o.offset},${o.width} A${o.width},${o.width} 0 0 0 ${o.offset + o.width},0`} /></g>
            ))}
            {/* counter outline */}
            {w.counter.map((c, i) => w.island
              ? <polygon key={'c' + i} className="pct" points={islandOutline(c, islandCfg(p, w.id).shape).map(([u, dd]) => `${u},${dd}`).join(' ')} />
              : <rect key={'c' + i} className="pct" x={c.u0} y={c.d0} width={c.u1 - c.u0} height={c.d1 - c.d0} />)}
            {/* base & tall */}
            {w.base.units.map((u) => (
              <g key={u.cab.id} className={'pu' + (u.def.tall ? ' tall' : '') + (u.cab.id === selectedId ? ' sel' : '') + (onPick ? ' pickable' : '')} onClick={onPick ? () => onPick(w.id, 'base', u.cab.id) : undefined}>
                <rect x={u.u0} y={0} width={u.u1 - u.u0} height={wallDims(p, w.id).baseDepth} />
                {u.def.tall && <path d={`M${u.u0},0 L${u.u1},${wallDims(p, w.id).baseDepth} M${u.u1},0 L${u.u0},${wallDims(p, w.id).baseDepth}`} />}
                {u.def.sink && <><rect className="psink" x={(u.u0 + u.u1) / 2 - Math.max(15, Math.min(30, (u.u1 - u.u0 - 20) / 2))} y={10} width={2 * Math.max(15, Math.min(30, (u.u1 - u.u0 - 20) / 2))} height={40} rx={3} /><circle className="psink" cx={(u.u0 + u.u1) / 2} cy={30} r={2.5} /></>}
                {u.def.hob && [[-14, -9, 4.5], [-14, 11, 5.5], [14, -9, 6], [14, 11, 4]].map(([bu, bd, r], k) => <circle key={k} className="phob" cx={(u.u0 + u.u1) / 2 + bu} cy={31 + bd} r={r} />)}
                <text className="pnum" x={(u.u0 + u.u1) / 2} y={wallDims(p, w.id).baseDepth - fs * 0.9} fontSize={fs * 0.9}
                  transform={flip ? `rotate(180 ${(u.u0 + u.u1) / 2} ${wallDims(p, w.id).baseDepth - fs * 0.9})` : undefined}>{u.index + 1}</text>
              </g>
            ))}
            {w.base.fillers.map((x, i) => <rect key={'f' + i} className="pfill" x={x.u0} y={0} width={x.u1 - x.u0} height={wallDims(p, w.id).baseDepth} />)}
            {/* uppers dashed */}
            {w.upper.units.filter((u) => !u.def.empty).map((u) => (
              <rect key={u.cab.id} className={'pup' + (u.cab.id === selectedId ? ' sel' : '')} x={u.u0 + 0.6} y={0.6} width={u.u1 - u.u0 - 1.2} height={d.upperDepth - 1.2} />
            ))}
            {/* dimension chains behind the wall */}
            <DimChain fs={fs} flip={flip} y={off - fs * 1.4} xs={[w.base.start, ...w.base.units.flatMap((u) => [u.u0, u.u1]), ...w.base.fillers.flatMap((x) => [x.u0, x.u1]), w.base.end]} />
            <DimChain fs={fs} flip={flip} cls="total" y={off - fs * 3.8} xs={[0, L]} />
            <text className="pwname" x={L / 2} y={off - fs * 5.9} fontSize={fs * 1.05}
              transform={flip ? `rotate(180 ${L / 2} ${off - fs * 6.2})` : undefined}>{WALL_NAMES[w.id]}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function typeLabel(t: keyof typeof CATALOG) { return CATALOG[t].short; }
