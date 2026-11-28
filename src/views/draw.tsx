/**
 * SVG drawing of cabinet fronts in elevation (technical-drawing style).
 * Coordinates are centimetres; y = -height so the floor is at y = 0 and up is negative.
 */
import type { ReactNode } from 'react';
import { CATALOG } from '../model/catalog';
import type { CabType, Dims, HandleStyle } from '../model/types';

export const Y = (h: number) => -h;

interface UnitProps {
  type: CabType;
  u0: number;
  u1: number;
  h0: number;
  h1: number;
  dims: Dims;
  handle: HandleStyle;
  /** corner cabinet: put the handle on the left */
  handleLeft?: boolean;
  fill?: string;
  num?: number;
  selected?: boolean;
}

const G = 0.3;

function Front({ u0, u1, z0, z1, fill }: { u0: number; u1: number; z0: number; z1: number; fill?: string }) {
  return <rect className="fr" x={u0 + G} y={Y(z1 - G)} width={Math.max(0.1, u1 - u0 - 2 * G)} height={Math.max(0.1, z1 - z0 - 2 * G)} fill={fill} />;
}

function Pull({ uc, h, len, style, u0, u1, z0, z1, pos }: { uc: number; h: number; len: number; style: HandleStyle; u0: number; u1: number; z0: number; z1: number; pos: 'top' | 'bottom' }) {
  if (style === 'none') return null;
  if (style === 'profile') {
    const y = pos === 'top' ? z1 - 1.2 : z0 + 1.2;
    return <line className="hd" x1={u0 + 1} x2={u1 - 1} y1={Y(y)} y2={Y(y)} />;
  }
  return <line className="hd" x1={uc - len / 2} x2={uc + len / 2} y1={Y(h)} y2={Y(h)} />;
}

function doors2(u0: number, u1: number, z0: number, z1: number, pos: 'top' | 'bottom', st: HandleStyle, fill?: string) {
  const um = (u0 + u1) / 2, hw = (u1 - u0) / 2;
  const off = Math.max(5, Math.min(11, hw - 10)), len = Math.min(16, hw - 6);
  const h = pos === 'top' ? z1 - 5.5 : z0 + 5.5;
  return (
    <>
      <Front u0={u0} u1={um} z0={z0} z1={z1} fill={fill} />
      <Front u0={um} u1={u1} z0={z0} z1={z1} fill={fill} />
      <Pull style={st} uc={um - off} h={h} len={len} u0={u0} u1={um} z0={z0} z1={z1} pos={pos} />
      <Pull style={st} uc={um + off} h={h} len={len} u0={um} u1={u1} z0={z0} z1={z1} pos={pos} />
      {/* hinge-side opening marks, like a cabinet maker's drawing */}
      <polyline className="op" points={`${u0 + 1},${Y(z1 - 1)} ${um - 1},${Y((z0 + z1) / 2)} ${u0 + 1},${Y(z0 + 1)}`} />
      <polyline className="op" points={`${u1 - 1},${Y(z1 - 1)} ${um + 1},${Y((z0 + z1) / 2)} ${u1 - 1},${Y(z0 + 1)}`} />
    </>
  );
}

function drawers(u0: number, u1: number, z0: number, z1: number, n: number, st: HandleStyle, fill?: string) {
  const fr = n === 2 ? [0.55, 0.45] : n === 3 ? [0.39, 0.335, 0.275] : [0.3, 0.255, 0.23, 0.215];
  const out: ReactNode[] = [];
  let z = z0;
  fr.forEach((f, i) => {
    const zz = z + (z1 - z0) * f;
    out.push(<Front key={'f' + i} u0={u0} u1={u1} z0={z} z1={zz} fill={fill} />);
    out.push(<Pull key={'p' + i} style={st} uc={(u0 + u1) / 2} h={zz - 5.5} len={Math.min(22.4, u1 - u0 - 12)} u0={u0} u1={u1} z0={z} z1={zz} pos="top" />);
    z = zz;
  });
  return <>{out}</>;
}

function ovenBox(u0: number, u1: number, z0: number, z1: number) {
  return (
    <>
      <rect className="ap" x={u0 + 0.5} y={Y(z1)} width={u1 - u0 - 1} height={z1 - z0} />
      <rect className="apg" x={u0 + 3} y={Y(z1 - 10)} width={u1 - u0 - 6} height={z1 - z0 - 12} />
      <line className="hd" x1={u0 + 6} x2={u1 - 6} y1={Y(z1 - 13)} y2={Y(z1 - 13)} />
    </>
  );
}

function microBox(u0: number, u1: number, z0: number, z1: number) {
  return (
    <>
      <rect className="ap" x={u0 + 0.5} y={Y(z1)} width={u1 - u0 - 1} height={z1 - z0} />
      <rect className="apg" x={u0 + 2} y={Y(z1 - 2)} width={u1 - u0 - 16} height={z1 - z0 - 4} />
    </>
  );
}

function hobMarks(uc: number, ct: number) {
  return (
    <g className="hob">
      <rect x={uc - 30} y={Y(ct + 1.2)} width={60} height={1.2} />
      {[-21, -7, 7, 21].map((k) => <line key={k} x1={uc + k - 3} x2={uc + k + 3} y1={Y(ct + 4)} y2={Y(ct + 4)} />)}
    </g>
  );
}

function tap(uc: number, ct: number) {
  return <path className="tap" d={`M${uc - 2},${Y(ct)} L${uc - 2},${Y(ct + 27)} Q${uc - 2},${Y(ct + 38)} ${uc + 8},${Y(ct + 36)} L${uc + 9},${Y(ct + 22)}`} />;
}

export function UnitShape(p: UnitProps) {
  const { type, u0, u1, h0, h1, dims: d, handle: st, fill } = p;
  const def = CATALOG[type];
  const um = (u0 + u1) / 2;
  const parts: ReactNode[] = [];
  if (def.group === 'base') {
    const top = d.counterTop - d.counterThick;
    const z0 = d.plinth, z1 = top;
    parts.push(<rect key="pl" className="plinth" x={u0} y={Y(d.plinth)} width={u1 - u0} height={d.plinth} />);
    switch (type) {
      case 'doors2': case 'sink': case 'gas_doors': parts.push(<g key="d">{doors2(u0, u1, z0, z1, 'top', st, fill)}</g>); break;
      case 'door1': case 'corner': {
        const left = type === 'corner' && p.handleLeft;
        parts.push(<Front key="f" u0={u0} u1={u1} z0={z0} z1={z1} fill={fill} />);
        parts.push(<Pull key="p" style={st} uc={left ? u0 + 10 : u1 - 10} h={z1 - 5.5} len={Math.min(16, u1 - u0 - 12)} u0={u0} u1={u1} z0={z0} z1={z1} pos="top" />);
        if (type === 'corner') parts.push(<path key="c" className="op" d={`M${left ? u1 - 2 : u0 + 2},${Y(z0 + 3)} l${left ? -6 : 6},0 l0,-6`} />);
        break;
      }
      case 'drawers2': parts.push(<g key="d">{drawers(u0, u1, z0, z1, 2, st, fill)}</g>); break;
      case 'drawers3': case 'gas_drawers': parts.push(<g key="d">{drawers(u0, u1, z0, z1, 3, st, fill)}</g>); break;
      case 'drawers4': parts.push(<g key="d">{drawers(u0, u1, z0, z1, 4, st, fill)}</g>); break;
      case 'gas_oven': {
        const zd = z0 + 16.5;
        parts.push(<Front key="f" u0={u0} u1={u1} z0={z0} z1={zd} fill={fill} />);
        parts.push(<Pull key="p" style={st} uc={um} h={zd - 5.5} len={Math.min(22.4, u1 - u0 - 12)} u0={u0} u1={u1} z0={z0} z1={zd} pos="top" />);
        parts.push(<g key="o">{ovenBox(um - Math.min(30, (u1 - u0) / 2), um + Math.min(30, (u1 - u0) / 2), zd, z1)}</g>);
        break;
      }
      case 'dishwasher':
        parts.push(<Front key="f" u0={u0} u1={u1} z0={z0} z1={z1} fill={fill} />);
        parts.push(<Pull key="p" style={st} uc={um} h={z1 - 5.5} len={Math.min(30, u1 - u0 - 12)} u0={u0} u1={u1} z0={z0} z1={z1} pos="top" />);
        parts.push(<text key="t" className="tag" x={um} y={Y((z0 + z1) / 2)}>מדיח</text>);
        break;
    }
    if (def.sink) parts.push(<g key="s"><rect className="bowl" x={um - Math.max(15, Math.min(30, (u1 - u0 - 20) / 2))} y={Y(d.counterTop - 0.3)} width={2 * Math.max(15, Math.min(30, (u1 - u0 - 20) / 2))} height={22} />{tap(um, d.counterTop)}</g>);
    if (def.hob) parts.push(<g key="h">{hobMarks(um, d.counterTop)}</g>);
  } else if (def.group === 'tall') {
    const H = h1, i0 = u0 + 1.8, i1 = u1 - 1.8;
    const z0 = d.plinth;
    const doorsFrom = Math.max(d.upperBottom, 146);
    parts.push(<rect key="pl" className="plinth" x={i0} y={Y(d.plinth)} width={i1 - i0} height={d.plinth} />);
    parts.push(<rect key="sd" className="side" x={u0} y={Y(H)} width={u1 - u0} height={H} />);
    if (type === 'oven_col') {
      parts.push(<Front key="dr" u0={i0} u1={i1} z0={z0} z1={43.5} fill={fill} />);
      parts.push(<Pull key="drp" style={st} uc={(i0 + i1) / 2} h={43.5 - 5.5} len={22} u0={i0} u1={i1} z0={z0} z1={43.5} pos="top" />);
      parts.push(<g key="ov">{ovenBox(i0, i1, 43.7, 103.5)}</g>);
      parts.push(<g key="mw">{microBox(i0, i1, 104.8, 144.5)}</g>);
      if (H > doorsFrom + 20) parts.push(<g key="d">{doors2(i0, i1, doorsFrom, H, 'bottom', st, fill)}</g>);
      else parts.push(<Front key="f" u0={i0} u1={i1} z0={144.5} z1={H} fill={fill} />);
    } else if (type === 'pantry') {
      parts.push(<g key="d1">{doors2(i0, i1, z0, doorsFrom, 'top', st, fill)}</g>);
      if (H - doorsFrom > 10) parts.push(<g key="d2">{doors2(i0, i1, doorsFrom, H, 'bottom', st, fill)}</g>);
    } else {
      const ft = 190;
      parts.push(<rect key="fr" className="ap" x={i0 + 1} y={Y(Math.min(ft - 3, H - 2))} width={i1 - i0 - 2} height={Math.min(ft - 3, H - 2) - 1} />);
      parts.push(<line key="fl" className="apl" x1={i0 + 1} x2={i1 - 1} y1={Y(72)} y2={Y(72)} />);
      if (i1 - i0 >= 80) parts.push(<line key="fv" className="apl" x1={(i0 + i1) / 2} x2={(i0 + i1) / 2} y1={Y(72)} y2={Y(Math.min(ft - 3, H - 2))} />);
      parts.push(<text key="t" className="tag" x={(i0 + i1) / 2} y={Y(120)}>מקרר</text>);
      if (H > ft + 15) {
        parts.push(<Front key="f" u0={i0} u1={i1} z0={ft} z1={H} fill={fill} />);
        parts.push(<Pull key="p" style={st} uc={(i0 + i1) / 2} h={ft + 5.5} len={22} u0={i0} u1={i1} z0={ft} z1={H} pos="bottom" />);
      }
    }
  } else {
    // upper
    if (type === 'up_none') {
      parts.push(<rect key="n" className="empty" x={u0} y={Y(h1)} width={u1 - u0} height={h1 - h0} />);
    } else if (type === 'up_doors2') parts.push(<g key="d">{doors2(u0, u1, h0, h1, 'bottom', st, fill)}</g>);
    else if (type === 'up_door1') {
      parts.push(<Front key="f" u0={u0} u1={u1} z0={h0} z1={h1} fill={fill} />);
      parts.push(<Pull key="p" style={st} uc={u1 - 9} h={h0 + 5.5} len={Math.min(16, u1 - u0 - 12)} u0={u0} u1={u1} z0={h0} z1={h1} pos="bottom" />);
    } else if (type === 'up_glass') {
      const n = u1 - u0 > 60 ? 2 : 1, w = (u1 - u0) / n;
      for (let i = 0; i < n; i++) {
        const a = u0 + i * w, b = a + w;
        parts.push(<Front key={'f' + i} u0={a} u1={b} z0={h0} z1={h1} fill={fill} />);
        parts.push(<rect key={'g' + i} className="glass" x={a + 5} y={Y(h1 - 5)} width={w - 10} height={h1 - h0 - 10} />);
        parts.push(<line key={'s' + i} className="apl" x1={a + 5} x2={b - 5} y1={Y(h0 + (h1 - h0) / 3)} y2={Y(h0 + (h1 - h0) / 3)} />);
        parts.push(<line key={'s2' + i} className="apl" x1={a + 5} x2={b - 5} y1={Y(h0 + (2 * (h1 - h0)) / 3)} y2={Y(h0 + (2 * (h1 - h0)) / 3)} />);
      }
    } else if (type === 'up_shelves') {
      parts.push(<rect key="o" className="open" x={u0} y={Y(h1)} width={u1 - u0} height={h1 - h0} />);
      for (const k of [1, 2]) parts.push(<line key={k} className="shelf" x1={u0 + 1.8} x2={u1 - 1.8} y1={Y(h0 + ((h1 - h0) * k) / 3)} y2={Y(h0 + ((h1 - h0) * k) / 3)} />);
    } else {
      parts.push(<Front key="f" u0={u0} u1={u1} z0={h0} z1={h1} fill={fill} />);
      parts.push(<Pull key="p" style={st} uc={um} h={h0 + 5.5} len={Math.min(22.4, u1 - u0 - 12)} u0={u0} u1={u1} z0={h0} z1={h1} pos="bottom" />);
      if (type === 'up_lift') parts.push(<path key="l" className="op" d={`M${u0 + 2},${Y(h0 + 2)} L${um},${Y(h1 - 2)} L${u1 - 2},${Y(h0 + 2)}`} />);
      if (type === 'up_short_hood') {
        const cw = Math.min(u1 - u0 - 4, 40);
        parts.push(<g key="hood" className="hood"><rect x={um - cw / 2} y={Y(h0)} width={cw} height={21} /><rect x={u0} y={Y(h0 - 21)} width={u1 - u0} height={8} /></g>);
      }
    }
  }
  if (p.num !== undefined) {
    const cy = def.group === 'upper' ? (h0 + h1) / 2 : def.group === 'tall' ? h1 - 20 : (d.plinth + d.counterTop) / 2;
    const r = Math.min(5.5, (u1 - u0) / 2 - 1);
    if (r > 2.5) parts.push(<g key="num" className="num"><circle cx={um} cy={Y(cy)} r={r} /><text x={um} y={Y(cy)}>{p.num}</text></g>);
  }
  return <g className={p.selected ? 'unit sel' : 'unit'}>{parts}</g>;
}

/** Small icon of a cabinet type for lists and pickers. */
export function Glyph({ type, dims, handle, size = 44 }: { type: CabType; dims: Dims; handle: HandleStyle; size?: number }) {
  const def = CATALOG[type];
  const w = def.group === 'tall' ? 60 : def.defW > 90 ? 90 : Math.max(45, def.defW);
  let h0: number, h1: number;
  if (def.group === 'base') { h0 = 0; h1 = dims.counterTop + (def.sink ? 38 : def.hob ? 6 : 0); }
  else if (def.group === 'tall') { h0 = 0; h1 = dims.upperTop; }
  else { h1 = dims.upperTop; h0 = def.shortUpper ? h1 - dims.shortHeight : dims.upperBottom; }
  const top = def.group === 'upper' ? dims.upperTop : h1;
  const bot = def.group === 'upper' ? (type === 'up_short_hood' ? h0 - 32 : h0) : 0;
  const pad = 3;
  const vb = `${-pad} ${-top - pad} ${w + 2 * pad} ${top - bot + 2 * pad}`;
  return (
    <svg className="glyph" viewBox={vb} width={size} height={size} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      {def.group === 'base' && <rect className="ct" x={-1} y={Y(dims.counterTop)} width={w + 2} height={dims.counterThick} />}
      <UnitShape type={type} u0={0} u1={w} h0={def.group === 'upper' ? h0 : dims.plinth} h1={def.group === 'tall' ? dims.upperTop : def.group === 'upper' ? dims.upperTop : dims.counterTop - dims.counterThick} dims={dims} handle={handle} />
    </svg>
  );
}
