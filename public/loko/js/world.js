'use strict';
/* world.js — the city of נווה־זהב: map, collisions and drawing */

const CELL = 640, ROAD = 120, NB = 6, SWK = 26;
const MAPW = NB * CELL + ROAD;          // 3960
const SEA_Y = 4380, MAPH = 4800;

const W = {
  solids: [], grid: new Map(), GS: 192, stamp: 1,
  buildings: [], interiors: [], trees: [], lamps: [], blocks: [], props: [],
  containers: [], cranes: [], stores: [], packages: [], parked: [], labels: [],
  poi: {},
};

/* ---------- spatial grid ---------- */
function cellsOf(s, f) {
  const GS = W.GS;
  const x0 = Math.floor(s.x / GS), x1 = Math.floor((s.x + s.w) / GS);
  const y0 = Math.floor(s.y / GS), y1 = Math.floor((s.y + s.h) / GS);
  for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) f((cx + 64) * 8192 + (cy + 64));
}
function addSolid(s) {
  if (s.blocks === undefined) s.blocks = true;
  if (s.H === undefined) s.H = 20;
  W.solids.push(s);
  cellsOf(s, k => { let a = W.grid.get(k); if (!a) W.grid.set(k, (a = [])); a.push(s); });
  return s;
}
function removeSolid(s) {
  if (s.dead) return;
  s.dead = true;
  cellsOf(s, k => { const a = W.grid.get(k); if (a) { const i = a.indexOf(s); if (i >= 0) a.splice(i, 1); } });
}
function querySolids(x0, y0, x1, y1, out) {
  out.length = 0;
  const GS = W.GS, st = ++W.stamp;
  const cx0 = Math.floor(x0 / GS), cx1 = Math.floor(x1 / GS), cy0 = Math.floor(y0 / GS), cy1 = Math.floor(y1 / GS);
  for (let cx = cx0; cx <= cx1; cx++) for (let cy = cy0; cy <= cy1; cy++) {
    const a = W.grid.get((cx + 64) * 8192 + (cy + 64));
    if (!a) continue;
    for (let i = 0; i < a.length; i++) {
      const s = a[i];
      if (s._q === st) continue;
      s._q = st;
      if (s.x < x1 && s.x + s.w > x0 && s.y < y1 && s.y + s.h > y0) out.push(s);
    }
  }
  return out;
}
const _qc = [];
/* push a circle (object with x,y) out of solids; returns last contact normal or null */
function pushCircle(o, r, skipWater) {
  let hit = null;
  for (let it = 0; it < 2; it++) {
    querySolids(o.x - r, o.y - r, o.x + r, o.y + r, _qc);
    for (const s of _qc) {
      if (skipWater && s.kind === 'water') continue;
      const cx = clamp(o.x, s.x, s.x + s.w), cy = clamp(o.y, s.y, s.y + s.h);
      let dx = o.x - cx, dy = o.y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 >= r * r) continue;
      if (d2 < 1e-6) {
        const l = o.x - s.x, rr = s.x + s.w - o.x, t = o.y - s.y, b = s.y + s.h - o.y, m = Math.min(l, rr, t, b);
        if (m === l) { o.x = s.x - r; hit = { nx: -1, ny: 0, s }; }
        else if (m === rr) { o.x = s.x + s.w + r; hit = { nx: 1, ny: 0, s }; }
        else if (m === t) { o.y = s.y - r; hit = { nx: 0, ny: -1, s }; }
        else { o.y = s.y + s.h + r; hit = { nx: 0, ny: 1, s }; }
        continue;
      }
      const d = Math.sqrt(d2), p = r - d;
      o.x += (dx / d) * p; o.y += (dy / d) * p;
      hit = { nx: dx / d, ny: dy / d, s };
    }
  }
  return hit;
}
const _qs = [];
/* first solid crossed by segment (only bullet-blocking solids when shots=true) */
function segHit(x0, y0, x1, y1, shots) {
  querySolids(Math.min(x0, x1) - 1, Math.min(y0, y1) - 1, Math.max(x0, x1) + 1, Math.max(y0, y1) + 1, _qs);
  let best = 1, bs = null, bnx = 0, bny = 0;
  const dx = x1 - x0, dy = y1 - y0;
  for (const s of _qs) {
    if (shots && !s.blocks) continue;
    let tmin = 0, tmax = best, nx = 0, ny = 0;
    if (Math.abs(dx) < 1e-9) { if (x0 < s.x || x0 > s.x + s.w) continue; }
    else {
      let t1 = (s.x - x0) / dx, t2 = (s.x + s.w - x0) / dx, n = -1;
      if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; n = 1; }
      if (t1 > tmin) { tmin = t1; nx = n; ny = 0; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) continue;
    }
    if (Math.abs(dy) < 1e-9) { if (y0 < s.y || y0 > s.y + s.h) continue; }
    else {
      let t1 = (s.y - y0) / dy, t2 = (s.y + s.h - y0) / dy, n = -1;
      if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; n = 1; }
      if (t1 > tmin) { tmin = t1; nx = 0; ny = n; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) continue;
    }
    if (tmin < best) { best = tmin; bs = s; bnx = nx; bny = ny; }
  }
  return bs ? { t: best, s: bs, nx: bnx, ny: bny } : null;
}
const los = (ax, ay, bx, by) => !segHit(ax, ay, bx, by, true);
function pointInSolid(x, y, pad = 0) {
  querySolids(x - pad, y - pad, x + pad, y + pad, _qs);
  for (const s of _qs) if (x > s.x - pad && x < s.x + s.w + pad && y > s.y - pad && y < s.y + s.h + pad) return s;
  return null;
}

/* ---------- road graph ---------- */
const nodePos = (i, j) => ({ x: i * CELL + ROAD / 2, y: j * CELL + ROAD / 2 });
function nearestNode(x, y) {
  return { i: clamp(Math.round((x - ROAD / 2) / CELL), 0, NB), j: clamp(Math.round((y - ROAD / 2) / CELL), 0, NB) };
}
function nodeNeighbors(i, j) {
  const n = [];
  if (i > 0) n.push({ i: i - 1, j }); if (i < NB) n.push({ i: i + 1, j });
  if (j > 0) n.push({ i, j: j - 1 }); if (j < NB) n.push({ i, j: j + 1 });
  return n;
}
function onRoad(x, y) {
  const mx = ((x % CELL) + CELL) % CELL, my = ((y % CELL) + CELL) % CELL;
  return x >= 0 && y >= 0 && x <= MAPW && y <= MAPW && (mx < ROAD || my < ROAD);
}
function blockAt(x, y) {
  const bi = Math.floor((x - ROAD) / CELL), bj = Math.floor((y - ROAD) / CELL);
  if (bi < 0 || bj < 0 || bi >= NB || bj >= NB) return null;
  const b = W.blocks[bj * NB + bi];
  if (x < b.x || y < b.y || x > b.x + b.w || y > b.y + b.h) return null;
  return b;
}

/* ---------- city generation ---------- */
const SPECIAL = {
  '1,3': 'garage', '3,2': 'bank', '4,1': 'jewel', '2,4': 'gunshop', '2,1': 'police', '0,2': 'hospital',
  '5,0': 'prison', '0,0': 'store', '4,4': 'store', '5,3': 'store', '3,4': 'park', '1,1': 'park',
  '0,4': 'parking', '3,0': 'parking',
};
const SNAKE_BLOCKS = new Set(['5,2', '5,4', '4,5', '5,5']);
const ROOF_STYLES = [
  [30, 6, 62], [36, 28, 66], [14, 42, 48], [186, 22, 46], [40, 10, 80], [210, 10, 55], [24, 18, 54], [160, 15, 50], [0, 0, 70],
];
let R = rng(20261219);

function building(x, y, w, h, H, opts = {}) {
  const st = opts.style || ROOF_STYLES[Math.floor(R() * ROOF_STYLES.length)];
  const [hh, ss, ll] = st;
  const b = {
    x, y, w, h, H,
    roof: opts.roof || `hsl(${hh},${ss}%,${ll}%)`,
    wallA: opts.wallA || `hsl(${hh},${ss}%,${ll - 20}%)`,
    wallB: opts.wallB || `hsl(${hh},${ss}%,${ll - 30}%)`,
    rim: `hsl(${hh},${ss}%,${ll + 8}%)`,
    floors: Math.max(2, Math.round(H / 26)),
    lit: Math.floor(R() * 1000),
    details: [], label: opts.label || null, labelColor: opts.labelColor || '#fff',
  };
  const n = opts.noDetails ? 0 : 2 + Math.floor(R() * 4);
  for (let i = 0; i < n; i++) {
    const t = R() < 0.45 ? 'solar' : R() < 0.6 ? 'ac' : 'tank';
    b.details.push({ t, u: 0.12 + R() * 0.7, v: 0.12 + R() * 0.7 });
  }
  if (opts.extra) b.details.push(...opts.extra);
  W.buildings.push(b);
  b.solid = addSolid({ x, y, w, h, kind: 'bld', H, b });
  return b;
}

function interior(o) {
  const T = 12;
  o.walls = []; o.fade = 0; o.H = o.H || 44;
  const wallCol = o.wall || '#6d655c';
  const doorsOn = side => (o.doors || []).filter(d => d.side === side);
  const sideSeg = (side, a0, a1, mk) => {
    let cuts = doorsOn(side).map(d => [d.c - d.w / 2, d.c + d.w / 2]).sort((p, q) => p[0] - q[0]);
    let cur = a0;
    for (const [c0, c1] of cuts) { if (c0 > cur) mk(cur, c0); cur = Math.max(cur, c1); }
    if (cur < a1) mk(cur, a1);
  };
  const add = (x, y, w, h) => o.walls.push(addSolid({ x, y, w, h, kind: 'wall', H: o.H, col: wallCol }));
  sideSeg('n', o.x, o.x + o.w, (a, b) => add(a, o.y, b - a, T));
  sideSeg('s', o.x, o.x + o.w, (a, b) => add(a, o.y + o.h - T, b - a, T));
  sideSeg('w', o.y + T, o.y + o.h - T, (a, b) => add(o.x, a, T, b - a));
  sideSeg('e', o.y + T, o.y + o.h - T, (a, b) => add(o.x + o.w - T, a, T, b - a));
  for (const r of o.inner || []) add(r[0], r[1], r[2], r[3]);
  o.props = o.props || [];
  for (const p of o.props) {
    p.kind = 'prop';
    if (p.solid !== false) addSolid(p);
  }
  W.interiors.push(o);
  return o;
}

function lampsFor(b) {
  const pts = [[b.x + 10, b.y + 10], [b.x + b.w - 10, b.y + 10], [b.x + 10, b.y + b.h - 10], [b.x + b.w - 10, b.y + b.h - 10],
    [b.x + b.w / 2, b.y + 10], [b.x + b.w / 2, b.y + b.h - 10], [b.x + 10, b.y + b.h / 2], [b.x + b.w - 10, b.y + b.h / 2]];
  for (const [x, y] of pts) W.lamps.push({ x, y });
}

function tree(x, y, r = 22 + R() * 14) {
  W.trees.push({ x, y, r, H: 50 + R() * 30, hue: 95 + R() * 40 });
  addSolid({ x: x - 5, y: y - 5, w: 10, h: 10, kind: 'tree', H: 30, blocks: true });
}

function parkedCar(x, y, a, model, color) { W.parked.push({ x, y, a, model, color }); }

function genGeneric(b) {
  const L = b.lot;
  const c = dist(b.x + b.w / 2, b.y + b.h / 2, MAPW / 2, MAPW / 2);
  const tall = 1 - clamp(c / 2200, 0, 1);
  const p = R();
  const rects = [];
  if (p < 0.25) rects.push([L.x + 24, L.y + 24, L.w - 48, L.h - 48]);
  else if (p < 0.6) {
    const g = 40, m = 0.38 + R() * 0.24;
    if (R() < 0.5) { const w1 = L.w * m; rects.push([L.x + 8, L.y + 8, w1 - g / 2 - 8, L.h - 16], [L.x + w1 + g / 2, L.y + 8, L.w - w1 - g / 2 - 8, L.h - 16]); }
    else { const h1 = L.h * m; rects.push([L.x + 8, L.y + 8, L.w - 16, h1 - g / 2 - 8], [L.x + 8, L.y + h1 + g / 2, L.w - 16, L.h - h1 - g / 2 - 8]); }
  } else {
    const g = 40, mx = L.w * (0.4 + R() * 0.2), my = L.h * (0.4 + R() * 0.2);
    rects.push([L.x + 8, L.y + 8, mx - g / 2 - 8, my - g / 2 - 8], [L.x + mx + g / 2, L.y + 8, L.w - mx - g / 2 - 8, my - g / 2 - 8],
      [L.x + 8, L.y + my + g / 2, mx - g / 2 - 8, L.h - my - g / 2 - 8], [L.x + mx + g / 2, L.y + my + g / 2, L.w - mx - g / 2 - 8, L.h - my - g / 2 - 8]);
  }
  for (const r of rects) {
    const sh = [R() * 20, R() * 20, R() * 20, R() * 20];
    const H = 46 + R() * 50 + tall * (40 + R() * 170);
    building(r[0] + sh[0], r[1] + sh[1], r[2] - sh[0] - sh[2], r[3] - sh[1] - sh[3], H, H > 200 && R() < 0.5 ? { extra: [{ t: 'heli', u: 0.5, v: 0.5 }] } : {});
  }
  if (R() < 0.6) { // a dumpster in an alley
    const x = L.x + 10 + R() * (L.w - 50), y = L.y + L.h - 30;
    if (!pointInSolid(x + 16, y + 9, 4)) addSolid({ x, y, w: 32, h: 18, kind: 'prop', H: 14, draw: 'dumpster', blocks: false });
  }
}

function genPark(b) {
  b.ground = '#3d6a33';
  const L = b.lot, cx = L.x + L.w / 2, cy = L.y + L.h / 2;
  b.paths = [[L.x, cy - 18, L.w, 36], [cx - 18, L.y, 36, L.h]];
  W.props.push({ x: cx - 40, y: cy - 40, w: 80, h: 80, draw: 'fountain' });
  addSolid({ x: cx - 34, y: cy - 34, w: 68, h: 68, kind: 'prop', H: 12, blocks: false, draw: 'none' });
  for (let i = 0; i < 18; i++) {
    const x = L.x + 30 + R() * (L.w - 60), y = L.y + 30 + R() * (L.h - 60);
    if (Math.abs(x - cx) < 50 || Math.abs(y - cy) < 50) continue;
    tree(x, y);
  }
  for (const [x, y] of [[cx - 120, cy - 30], [cx + 80, cy + 22], [cx - 30, cy - 130], [cx + 22, cy + 90]])
    W.props.push({ x, y, w: 40, h: 10, draw: 'bench' });
}

function genParking(b) {
  b.ground = '#34363b';
  b.stalls = true;
  const L = b.lot;
  for (let k = 0; k < 6; k++) {
    if (R() < 0.35) continue;
    const x = L.x + 40 + k * 70, y = L.y + 60;
    parkedCar(x, y, Math.PI / 2, pick(['sedan', 'sport', 'van', 'taxi', 'pickup']));
  }
  for (let k = 0; k < 6; k++) {
    if (R() < 0.4) continue;
    parkedCar(L.x + 40 + k * 70, L.y + L.h - 60, -Math.PI / 2, pick(['sedan', 'sport', 'van', 'pickup']));
  }
  building(L.x + L.w / 2 - 40, L.y + L.h / 2 - 25, 80, 50, 34, { style: [210, 10, 60] });
}

function genSpecial(b, kind) {
  const L = b.lot;
  if (kind === 'garage') {
    interior({ x: 800, y: 2090, w: 340, h: 230, H: 46, name: 'המוסך של S', doors: [{ side: 's', c: 970, w: 96 }],
      floor: '#3b3833', roof: '#5b4636', wall: '#6a5847',
      props: [
        { x: 925, y: 2165, w: 90, h: 46, H: 14, draw: 'table', blocks: false },
        { x: 820, y: 2108, w: 90, h: 28, H: 12, draw: 'sofa', blocks: false },
        { x: 1090, y: 2106, w: 36, h: 70, H: 16, draw: 'shelf' },
        { x: 820, y: 2250, w: 50, h: 50, H: 16, draw: 'crate' },
      ] });
    W.props.push({ x: 1040, y: 2190, w: 80, h: 110, draw: 'lift' });
    building(1160, 2090, 80, 230, 70);
    W.poi.garage = { x: 970, y: 2440 };
    W.poi.garageIn = { x: 970, y: 2240 };
    W.poi.garageCar = { x: 1010, y: 2652, a: 0 };
    W.props.push({ x: 1080, y: 2350, w: 160, h: 150, draw: 'yard' });
    b.ground = '#4a4540';
  } else if (kind === 'bank') {
    const vault = [[2200, 1462, 12, 98], [2388, 1462, 12, 98], [2200, 1548, 80, 12], [2320, 1548, 80, 12]];
    const bank = interior({ x: 2100, y: 1450, w: 400, h: 310, H: 58, name: 'בנק נווה־זהב', doors: [{ side: 's', c: 2300, w: 84 }],
      floor: '#d8d0c0', roof: '#7f8c99', wall: '#9aa0a8', tiles: true, inner: vault,
      props: [
        { x: 2112, y: 1600, w: 128, h: 16, H: 18, draw: 'counter', blocks: false },
        { x: 2360, y: 1600, w: 128, h: 16, H: 18, draw: 'counter', blocks: false },
        { x: 2140, y: 1690, w: 50, h: 14, H: 10, draw: 'bench', blocks: false },
        { x: 2410, y: 1690, w: 50, h: 14, H: 10, draw: 'bench', blocks: false },
      ] });
    W.vaultDoor = addSolid({ x: 2280, y: 1548, w: 40, h: 12, kind: 'prop', H: 30, draw: 'vaultdoor', blocks: true });
    bank.vaultFloor = [2212, 1462, 176, 86];
    W.poi.bankFront = { x: 2300, y: 1835 };
    W.poi.bankDoor = { x: 2300, y: 1790 };
    W.poi.bankIn = { x: 2300, y: 1700 };
    W.poi.vault = { x: 2300, y: 1580 };
    W.poi.bankCar = { x: 2240, y: 1990, a: Math.PI };
    W.labels.push({ x: 2300, y: 1780, text: 'בנק נווה־זהב', color: '#ffe08a', size: 18 });
    b.ground = '#8c867b';
  } else if (kind === 'jewel') {
    interior({ x: 2780, y: 990, w: 280, h: 200, H: 46, name: 'יהלומי זוהר', doors: [{ side: 's', c: 2920, w: 72 }],
      floor: '#2c2238', roof: '#6b5a80', wall: '#7c6a8e', inner: [[2792, 1040, 158, 12], [3010, 1040, 38, 12]],
      props: [] });
    W.vitrines = [
      { x: 2805, y: 1080, w: 56, h: 22, H: 14, draw: 'vitrine', blocks: false },
      { x: 2980, y: 1080, w: 56, h: 22, H: 14, draw: 'vitrine', blocks: false },
      { x: 2805, y: 1135, w: 56, h: 22, H: 14, draw: 'vitrine', blocks: false },
      { x: 2980, y: 1135, w: 56, h: 22, H: 14, draw: 'vitrine', blocks: false },
    ];
    for (const v of W.vitrines) { v.kind = 'prop'; addSolid(v); }
    building(2720, 800, 430, 150, 96);
    W.poi.jewelFront = { x: 2920, y: 1232 };
    W.poi.jewelDoor = { x: 2920, y: 1205 };
    W.poi.jewelIn = { x: 2920, y: 1160 };
    W.poi.jewelBack = { x: 2870, y: 1015 };
    W.labels.push({ x: 2920, y: 1222, text: 'יהלומי זוהר', color: '#e9b8ff', size: 16 });
    b.ground = '#55514c';
  } else if (kind === 'gunshop') {
    building(1540, 2740, 240, 160, 64, { style: [12, 20, 40], label: 'הנשקייה של ג׳וג׳ו', labelColor: '#ffcf4d' });
    building(1440, 2730, 80, 420, 110);
    building(1800, 2730, 80, 420, 90);
    building(1540, 3010, 240, 140, 74);
    W.poi.gunshop = { x: 1660, y: 2940 };
    b.ground = '#4f4b47';
  } else if (kind === 'police') {
    building(1450, 800, 400, 250, 84, { roof: '#2f3e5c', wallA: '#26324a', wallB: '#1d2639', label: 'משטרה', labelColor: '#bcd3ff', noDetails: true,
      extra: [{ t: 'heli', u: 0.8, v: 0.5 }] });
    for (let k = 0; k < 4; k++) parkedCar(1480 + k * 90, 1150, -Math.PI / 2, 'police');
    b.ground = '#3a3c42'; b.stalls = true;
  } else if (kind === 'hospital') {
    building(160, 1440, 320, 300, 96, { roof: '#e8ecef', wallA: '#b7c0c7', wallB: '#98a3ab', noDetails: true, extra: [{ t: 'cross', u: 0.5, v: 0.5 }] });
    W.poi.hospital = { x: 320, y: 1860 };
    parkedCar(420, 1820, 0, 'ambulance');
    b.ground = '#56585a';
  } else if (kind === 'prison') {
    building(3360, 170, 440, 330, 66, { roof: '#6f7174', wallA: '#55575a', wallB: '#46484b', noDetails: true, label: 'בית הסוהר', labelColor: '#ddd' });
    W.poi.prison = { x: 3580, y: 590 };
    W.props.push({ x: 3340, y: 150, w: 480, h: 380, draw: 'fence' });
    b.ground = '#4c4e4f';
  } else if (kind === 'store') {
    const sx = L.x + (L.w - 180) / 2, sy = L.y + L.h - 150;
    const names = ['פיצוציית הלילה', 'מכולת השכונה', 'קיוסק 24/7'];
    const st = interior({ x: sx, y: sy, w: 180, h: 128, H: 40, name: names[W.stores.length], doors: [{ side: 's', c: sx + 90, w: 60 }],
      floor: '#e6e0d2', roof: '#a5462f', wall: '#b06a4f',
      props: [
        { x: sx + 24, y: sy + 44, w: 132, h: 14, H: 16, draw: 'counter', blocks: false },
        { x: sx + 18, y: sy + 80, w: 14, h: 34, H: 18, draw: 'shelf' },
        { x: sx + 148, y: sy + 80, w: 14, h: 34, H: 18, draw: 'shelf' },
      ] });
    W.stores.push({ x: sx, y: sy, w: 180, h: 128, name: st.name, cashier: { x: sx + 90, y: sy + 30 }, door: { x: sx + 90, y: sy + 150 }, cool: 0 });
    W.labels.push({ x: sx + 90, y: sy + 140, text: st.name, color: '#7dffb2', size: 14 });
    building(L.x + 10, L.y + 10, L.w - 20, L.h - 200, 60 + R() * 60);
    b.ground = '#4f4b47';
  } else if (kind === 'park') genPark(b);
  else if (kind === 'parking') genParking(b);
}

function genPort() {
  // Juju's warehouse
  interior({ x: 2400, y: 4040, w: 400, h: 260, H: 62, name: 'המחסן של ג׳וג׳ו', doors: [{ side: 'n', c: 2600, w: 120 }],
    floor: '#4a423a', roof: '#7a3a28', wall: '#6e4a3a',
    props: [
      { x: 2430, y: 4200, w: 60, h: 60, H: 30, draw: 'crate' }, { x: 2500, y: 4230, w: 40, h: 40, H: 24, draw: 'crate' },
      { x: 2700, y: 4190, w: 70, h: 70, H: 30, draw: 'crate' }, { x: 2640, y: 4250, w: 40, h: 30, H: 20, draw: 'crate' },
    ] });
  W.poi.warehouse = { x: 2600, y: 4005 };
  W.poi.warehouseIn = { x: 2600, y: 4130 };
  // containers
  const cols = ['#b8412f', '#2f5fa8', '#3d7a4a', '#d07a2a', '#2c8c8c', '#8a3f7a', '#c9b23a'];
  const place = (x, y, vert, lv) => {
    const w = vert ? 34 : 120, h = vert ? 120 : 34;
    const c = { x, y, w, h, H: 34 * lv, col: pick(cols), vert, kind: 'bld', container: true };
    W.containers.push(c);
    addSolid(c);
  };
  const rr = rng(77);
  for (let gx = 0; gx < 12; gx++) for (let gy = 0; gy < 3; gy++) {
    const x = 120 + gx * 170, y = 4040 + gy * 100;
    if (x > 1150 && x < 1560) continue; // open plaza by the pier
    if (rr() < 0.25) continue;
    place(x, y, false, rr() < 0.4 ? 2 : 1);
  }
  for (let gx = 0; gx < 6; gx++) for (let gy = 0; gy < 2; gy++) {
    const x = 2950 + gx * 150, y = 4060 + gy * 150;
    if (rr() < 0.2) continue;
    place(x, y, true, rr() < 0.5 ? 2 : 1);
  }
  // M6 cover around the pier plaza
  place(1180, 4140, true, 1); place(1500, 4150, true, 2); place(1260, 4240, false, 1); place(1420, 4050, false, 1);
  W.cranes.push({ x: 1800, y: 4290 }, { x: 3400, y: 4300 });
  // sea and pier
  const P0 = 1300, P1 = 1380, PE = SEA_Y + 250;
  addSolid({ x: -400, y: SEA_Y, w: P0 + 400, h: 1000, kind: 'water', H: 0, blocks: false });
  addSolid({ x: P1, y: SEA_Y, w: MAPW + 400 - P1, h: 1000, kind: 'water', H: 0, blocks: false });
  addSolid({ x: P0, y: PE, w: P1 - P0, h: 1000, kind: 'water', H: 0, blocks: false });
  W.pier = { x: P0, y: SEA_Y, w: P1 - P0, h: PE - SEA_Y };
  W.poi.boat = { x: 1340, y: SEA_Y + 210 };
  W.poi.portPlaza = { x: 1340, y: 4200 };
  W.poi.boatDraw = { x: 1395, y: SEA_Y + 120 };
  for (let k = 0; k < 6; k++) W.lamps.push({ x: 200 + k * 700, y: 3990 });
}

function genCity() {
  R = rng(20261219);
  for (let bj = 0; bj < NB; bj++) for (let bi = 0; bi < NB; bi++) {
    const x = bi * CELL + ROAD, y = bj * CELL + ROAD, w = CELL - ROAD, h = CELL - ROAD;
    const key = bi + ',' + bj;
    const b = { bi, bj, x, y, w, h, key, type: SPECIAL[key] || 'generic', snake: SNAKE_BLOCKS.has(key), lot: { x: x + SWK, y: y + SWK, w: w - 2 * SWK, h: h - 2 * SWK }, ground: '#4d4a46' };
    W.blocks.push(b);
  }
  for (const b of W.blocks) {
    if (b.type === 'generic') genGeneric(b); else genSpecial(b, b.type);
    lampsFor(b);
    if (b.type !== 'park') for (let k = 0; k < 3; k++) {
      // street trees on sidewalks
      if (R() < 0.5) continue;
      const side = Math.floor(R() * 4), t = 0.2 + R() * 0.6;
      const x = side < 2 ? b.x + b.w * t : side === 2 ? b.x + 13 : b.x + b.w - 13;
      const y = side >= 2 ? b.y + b.h * t : side === 0 ? b.y + 13 : b.y + b.h - 13;
      W.trees.push({ x, y, r: 16 + R() * 6, H: 42, hue: 100 + R() * 30, street: true });
    }
  }
  genPort();
  // parked cars along curbs
  for (let k = 0; k < 34; k++) {
    const vertical = R() < 0.5, idx = Math.floor(R() * (NB + 1)), seg = Math.floor(R() * NB);
    const along = seg * CELL + ROAD + 60 + R() * (CELL - ROAD - 120);
    const side = R() < 0.5 ? 0 : 1;
    if (vertical) parkedCar(idx * CELL + (side ? ROAD - 12 : 12), along, side ? Math.PI / 2 : -Math.PI / 2);
    else parkedCar(along, idx * CELL + (side ? ROAD - 12 : 12), side ? 0 : Math.PI);
  }
  // map borders
  addSolid({ x: -400, y: -400, w: 400, h: MAPH + 800, kind: 'edge', H: 0, blocks: false });
  addSolid({ x: MAPW, y: -400, w: 400, h: MAPH + 800, kind: 'edge', H: 0, blocks: false });
  addSolid({ x: -400, y: -400, w: MAPW + 800, h: 400, kind: 'edge', H: 0, blocks: false });
  // hidden packages
  const rp = rng(555);
  let tries = 0;
  while (W.packages.length < 10 && tries++ < 2000) {
    const b = W.blocks[Math.floor(rp() * W.blocks.length)];
    if (['garage', 'bank', 'jewel', 'prison'].includes(b.type)) continue;
    const x = b.lot.x + 20 + rp() * (b.lot.w - 40), y = b.lot.y + 20 + rp() * (b.lot.h - 40);
    if (pointInSolid(x, y, 26)) continue;
    if (W.packages.some(p => dist(p.x, p.y, x, y) < 600)) continue;
    W.packages.push({ x, y, id: W.packages.length });
  }
  buildMinimap();
}

/* ---------- minimap (pre-rendered) ---------- */
const MM_S = 0.06;
function buildMinimap() {
  const c = document.createElement('canvas');
  c.width = Math.ceil(MAPW * MM_S) + 2; c.height = Math.ceil(MAPH * MM_S);
  const x = c.getContext('2d');
  x.scale(MM_S, MM_S);
  x.fillStyle = '#1b2a3a'; x.fillRect(0, 0, MAPW, MAPH);
  x.fillStyle = '#3a3d44'; x.fillRect(0, 0, MAPW, SEA_Y);
  x.fillStyle = '#6b6f78';
  for (let i = 0; i <= NB; i++) { x.fillRect(i * CELL, 0, ROAD, MAPW); x.fillRect(0, i * CELL, MAPW, ROAD); }
  for (const b of W.blocks) {
    if (b.type === 'park') { x.fillStyle = '#2f5a2a'; x.fillRect(b.lot.x, b.lot.y, b.lot.w, b.lot.h); }
    if (b.snake) { x.fillStyle = 'rgba(80,200,90,.28)'; x.fillRect(b.x, b.y, b.w, b.h); }
  }
  x.fillStyle = '#23252b';
  for (const b of W.buildings) x.fillRect(b.x, b.y, b.w, b.h);
  for (const o of W.interiors) { x.fillStyle = '#5a4a3a'; x.fillRect(o.x, o.y, o.w, o.h); }
  x.fillStyle = '#566';
  for (const c2 of W.containers) x.fillRect(c2.x, c2.y, c2.w, c2.h);
  x.fillStyle = '#7a5a3a'; x.fillRect(W.pier.x, W.pier.y, W.pier.w, W.pier.h);
  W.minimap = c;
}

/* ---------- drawing ---------- */
let SIDEWALK_PAT = null, TILE_PAT = null;
function patterns(ctx) {
  if (SIDEWALK_PAT) return;
  const t = document.createElement('canvas'); t.width = t.height = 26;
  const x = t.getContext('2d');
  x.fillStyle = '#7b776f'; x.fillRect(0, 0, 26, 26);
  x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 1; x.strokeRect(0.5, 0.5, 25, 25);
  x.fillStyle = 'rgba(255,255,255,.04)'; x.fillRect(2, 2, 10, 10);
  SIDEWALK_PAT = ctx.createPattern(t, 'repeat');
  const u = document.createElement('canvas'); u.width = u.height = 32;
  const y = u.getContext('2d');
  y.fillStyle = 'rgba(0,0,0,0)'; y.clearRect(0, 0, 32, 32);
  y.strokeStyle = 'rgba(0,0,0,.12)'; y.strokeRect(0.5, 0.5, 31, 31);
  TILE_PAT = ctx.createPattern(u, 'repeat');
}

function drawGround(ctx, v) {
  patterns(ctx);
  const [x0, y0, x1, y1] = v;
  // wasteland beyond the map
  ctx.fillStyle = '#20281f'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  // asphalt
  ctx.fillStyle = '#2b2d32';
  ctx.fillRect(Math.max(0, x0), Math.max(0, y0), Math.min(MAPW, x1) - Math.max(0, x0), Math.min(MAPW, y1) - Math.max(0, y0));
  // port concrete and sea
  if (y1 > MAPW) {
    ctx.fillStyle = '#56585c'; ctx.fillRect(x0, MAPW, x1 - x0, SEA_Y - MAPW);
    ctx.strokeStyle = 'rgba(255,210,60,.5)'; ctx.lineWidth = 4; ctx.setLineDash([30, 20]);
    ctx.beginPath(); ctx.moveTo(x0, SEA_Y - 30); ctx.lineTo(x1, SEA_Y - 30); ctx.stroke(); ctx.setLineDash([]);
    if (y1 > SEA_Y) {
      ctx.fillStyle = '#123b55'; ctx.fillRect(x0, SEA_Y, x1 - x0, y1 - SEA_Y);
      ctx.strokeStyle = 'rgba(160,220,255,.18)'; ctx.lineWidth = 2;
      const t = G.time * 0.8;
      for (let yy = SEA_Y + 20; yy < y1; yy += 34) {
        ctx.beginPath();
        for (let xx = Math.floor(x0 / 40) * 40; xx < x1; xx += 40) {
          const o = Math.sin(xx * 0.02 + yy * 0.05 + t) * 5;
          ctx.moveTo(xx, yy + o); ctx.lineTo(xx + 18, yy + o + 2);
        }
        ctx.stroke();
      }
      const p = W.pier;
      ctx.fillStyle = '#6f5134'; ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 1;
      for (let yy = p.y; yy < p.y + p.h; yy += 12) { ctx.beginPath(); ctx.moveTo(p.x, yy); ctx.lineTo(p.x + p.w, yy); ctx.stroke(); }
      drawBoat(ctx, W.poi.boatDraw.x, W.poi.boatDraw.y);
    }
  }
  // blocks
  for (const b of W.blocks) {
    if (b.x > x1 || b.y > y1 || b.x + b.w < x0 || b.y + b.h < y0) continue;
    ctx.fillStyle = SIDEWALK_PAT; ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = b.ground; ctx.fillRect(b.lot.x, b.lot.y, b.lot.w, b.lot.h);
    ctx.strokeStyle = '#9a958c'; ctx.lineWidth = 3; ctx.strokeRect(b.x + 1.5, b.y + 1.5, b.w - 3, b.h - 3);
    if (b.paths) { ctx.fillStyle = '#a89c80'; for (const p of b.paths) ctx.fillRect(p[0], p[1], p[2], p[3]); }
    if (b.stalls) {
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.beginPath();
      for (let k = 0; k <= 6; k++) { const xx = b.lot.x + 5 + k * 70; ctx.moveTo(xx, b.lot.y + 20); ctx.lineTo(xx, b.lot.y + 100); ctx.moveTo(xx, b.lot.y + b.lot.h - 100); ctx.lineTo(xx, b.lot.y + b.lot.h - 20); }
      ctx.stroke();
    }
    if (b.snake) {
      ctx.save(); ctx.globalAlpha = 0.55; ctx.fillStyle = '#4bdc6a'; ctx.font = 'bold 44px "Secular One", sans-serif';
      ctx.textAlign = 'center'; ctx.translate(b.x + b.w / 2, b.y + b.h - 50); ctx.rotate(-0.12);
      ctx.fillText('הנחשים', 0, 0); ctx.restore();
    }
  }
  // lane markings
  const ix0 = Math.max(0, Math.floor(x0 / CELL) - 1), ix1 = Math.min(NB, Math.ceil(x1 / CELL));
  const iy0 = Math.max(0, Math.floor(y0 / CELL) - 1), iy1 = Math.min(NB, Math.ceil(y1 / CELL));
  ctx.lineWidth = 2;
  for (let i = ix0; i <= ix1; i++) for (let j = iy0; j <= iy1; j++) {
    const rx = i * CELL, ry = j * CELL;
    // vertical road segment below node (i,j)
    if (j < NB) {
      const ya = ry + ROAD, yb = ry + CELL;
      ctx.strokeStyle = '#d9b43a'; ctx.beginPath();
      ctx.moveTo(rx + 58, ya + 10); ctx.lineTo(rx + 58, yb - 10); ctx.moveTo(rx + 62, ya + 10); ctx.lineTo(rx + 62, yb - 10); ctx.stroke();
      ctx.strokeStyle = 'rgba(230,230,230,.55)'; ctx.setLineDash([22, 22]); ctx.beginPath();
      ctx.moveTo(rx + 30, ya + 20); ctx.lineTo(rx + 30, yb - 20); ctx.moveTo(rx + 90, ya + 20); ctx.lineTo(rx + 90, yb - 20); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(235,235,235,.6)';
      for (let k = 0; k < 7; k++) { ctx.fillRect(rx + 6 + k * 16, ya + 4, 9, 18); ctx.fillRect(rx + 6 + k * 16, yb - 22, 9, 18); }
    }
    if (i < NB) {
      const xa = rx + ROAD, xb = rx + CELL;
      ctx.strokeStyle = '#d9b43a'; ctx.beginPath();
      ctx.moveTo(xa + 10, ry + 58); ctx.lineTo(xb - 10, ry + 58); ctx.moveTo(xa + 10, ry + 62); ctx.lineTo(xb - 10, ry + 62); ctx.stroke();
      ctx.strokeStyle = 'rgba(230,230,230,.55)'; ctx.setLineDash([22, 22]); ctx.beginPath();
      ctx.moveTo(xa + 20, ry + 30); ctx.lineTo(xb - 20, ry + 30); ctx.moveTo(xa + 20, ry + 90); ctx.lineTo(xb - 20, ry + 90); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(235,235,235,.6)';
      for (let k = 0; k < 7; k++) { ctx.fillRect(xa + 4, ry + 6 + k * 16, 18, 9); ctx.fillRect(xb - 22, ry + 6 + k * 16, 18, 9); }
    }
  }
  // interiors floors and props
  for (const o of W.interiors) {
    if (o.x > x1 || o.y > y1 || o.x + o.w < x0 || o.y + o.h < y0) continue;
    ctx.fillStyle = o.floor; ctx.fillRect(o.x, o.y, o.w, o.h);
    ctx.fillStyle = TILE_PAT; ctx.fillRect(o.x, o.y, o.w, o.h);
    if (o.vaultFloor) { const v = o.vaultFloor; ctx.fillStyle = '#6f6a5e'; ctx.fillRect(v[0], v[1], v[2], v[3]); }
    for (const p of o.props) drawProp(ctx, p);
  }
  if (W.vitrines) for (const p of W.vitrines) drawProp(ctx, p);
  if (W.vaultDoor && !W.vaultDoor.dead) drawProp(ctx, W.vaultDoor);
  for (const p of W.props) if (!(p.x > x1 || p.y > y1 || p.x + p.w < x0 || p.y + p.h < y0)) drawProp(ctx, p);
  for (const s of W.solids) if (s.draw === 'dumpster' && !(s.x > x1 || s.y > y1 || s.x + s.w < x0 || s.y + s.h < y0)) drawProp(ctx, s);
  // labels painted on the ground
  ctx.textAlign = 'center';
  for (const l of W.labels) {
    if (l.x < x0 - 200 || l.x > x1 + 200 || l.y < y0 - 50 || l.y > y1 + 50) continue;
    ctx.font = `${l.size}px "Secular One", sans-serif`;
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillText(l.text, l.x + 1.5, l.y + 1.5);
    ctx.fillStyle = l.color; ctx.fillText(l.text, l.x, l.y);
  }
}

function drawBoat(ctx, x, y) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(44, 72, 38, 80, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f2f2f2'; ctx.beginPath();
  ctx.moveTo(40, -10); ctx.quadraticCurveTo(80, 30, 76, 140); ctx.lineTo(4, 140); ctx.quadraticCurveTo(0, 30, 40, -10); ctx.fill();
  ctx.fillStyle = '#c4312b'; ctx.fillRect(4, 124, 72, 14);
  ctx.fillStyle = '#1f3c5a'; ctx.fillRect(18, 40, 44, 36);
  ctx.fillStyle = '#8b6a46'; ctx.fillRect(14, 84, 52, 36);
  ctx.restore();
}

function drawProp(ctx, p) {
  const { x, y, w, h } = p;
  switch (p.draw) {
    case 'table':
      ctx.fillStyle = '#6b4a2e'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#e8e1c8'; ctx.fillRect(x + 10, y + 6, w - 20, h - 12);
      ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 16, y + 12); ctx.lineTo(x + 50, y + 30); ctx.lineTo(x + 70, y + 14); ctx.stroke();
      break;
    case 'sofa': ctx.fillStyle = '#7a2e2e'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#933'; ctx.fillRect(x + 4, y + 8, w - 8, h - 10); break;
    case 'shelf': ctx.fillStyle = '#5a4632'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#b9a27a';
      for (let k = 4; k < h - 4; k += 9) ctx.fillRect(x + 3, y + k, w - 6, 4); break;
    case 'crate': ctx.fillStyle = '#8a6a3c'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = '#5c4422'; ctx.lineWidth = 3;
      ctx.strokeRect(x + 2, y + 2, w - 4, h - 4); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.stroke(); break;
    case 'counter': ctx.fillStyle = '#5b3f2a'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#c9b89a'; ctx.fillRect(x, y, w, 5); break;
    case 'bench': ctx.fillStyle = '#6b4b2b'; ctx.fillRect(x, y, w, h); break;
    case 'vitrine':
      ctx.fillStyle = '#2a2a33'; ctx.fillRect(x, y, w, h);
      if (p.broken) { ctx.fillStyle = 'rgba(200,230,255,.25)'; ctx.fillRect(x + 3, y + 3, w - 6, h - 6); ctx.strokeStyle = '#cde'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 5, y + 4); ctx.lineTo(x + 20, y + 16); ctx.lineTo(x + 34, y + 6); ctx.stroke(); }
      else {
        ctx.fillStyle = 'rgba(150,210,255,.55)'; ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
        ctx.fillStyle = '#ffe680'; for (let k = 0; k < 4; k++) ctx.fillRect(x + 8 + k * 11, y + 8, 5, 5);
        ctx.fillStyle = '#e9f6ff'; ctx.fillRect(x + 12, y + 13, 4, 4); ctx.fillRect(x + 34, y + 13, 4, 4);
      }
      break;
    case 'vaultdoor':
      ctx.fillStyle = '#9ea4aa'; ctx.fillRect(x - 6, y - 4, w + 12, h + 8);
      ctx.fillStyle = '#5c6268'; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 9, 0, TAU); ctx.fill();
      break;
    case 'dumpster': ctx.fillStyle = '#2e6b45'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#255a3a'; ctx.fillRect(x + 2, y + 2, w - 4, 6); break;
    case 'fountain':
      ctx.fillStyle = '#9aa0a3'; ctx.beginPath(); ctx.arc(x + 40, y + 40, 38, 0, TAU); ctx.fill();
      ctx.fillStyle = '#3d86b8'; ctx.beginPath(); ctx.arc(x + 40, y + 40, 30, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + 40, y + 40, 8 + (G.time * 20) % 20, 0, TAU); ctx.stroke();
      break;
    case 'lift': ctx.strokeStyle = '#d7b33a'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.strokeRect(x, y, w, h); ctx.setLineDash([]); break;
    case 'yard':
      ctx.fillStyle = '#5a4f3f'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#7a6440'; for (let k = 0; k < 3; k++) ctx.fillRect(x + 20 + k * 46, y + 18, 26, 18);
      break;
    case 'fence':
      ctx.strokeStyle = '#a9abad'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.strokeRect(x, y, w, h); ctx.setLineDash([]);
      break;
  }
}

/* perspective helper: lift a ground point to height H around the camera */
function proj(x, y, H) {
  const f = 1 + H * PERSP;
  return [G.cam.x + (x - G.cam.x) * f, G.cam.y + (y - G.cam.y) * f];
}
const PERSP = 0.0011;

function drawBox(ctx, x, y, w, h, H, wallA, wallB, roof, rim, night, b) {
  const cx = G.cam.x, cy = G.cam.y;
  const f = 1 + H * PERSP;
  const rx0 = cx + (x - cx) * f, ry0 = cy + (y - cy) * f, rx1 = cx + (x + w - cx) * f, ry1 = cy + (y + h - cy) * f;
  // visible walls
  const wall = (ax, ay, bx, by, cx2, cy2, dx, dy, col) => {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx2, cy2); ctx.lineTo(dx, dy); ctx.closePath(); ctx.fill();
    if (b && H > 40) {
      const fl = b.floors;
      ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = 1; ctx.beginPath();
      for (let k = 1; k < fl; k++) {
        const t = k / fl;
        ctx.moveTo(lerp(ax, dx, t), lerp(ay, dy, t)); ctx.lineTo(lerp(bx, cx2, t), lerp(by, cy2, t));
      }
      ctx.stroke();
      if (night > 0.15) {
        ctx.strokeStyle = `rgba(255,214,130,${0.55 * night})`; ctx.lineWidth = 3;
        ctx.setLineDash([4, 9 + (b.lit % 7)]); ctx.lineDashOffset = b.lit % 13; ctx.beginPath();
        for (let k = 0; k < fl; k++) {
          if ((b.lit >> (k % 9)) & 1) continue;
          const t = (k + 0.5) / fl;
          ctx.moveTo(lerp(ax, dx, t), lerp(ay, dy, t)); ctx.lineTo(lerp(bx, cx2, t), lerp(by, cy2, t));
        }
        ctx.stroke(); ctx.setLineDash([]);
      }
    }
  };
  if (cy < y) wall(x, y, x + w, y, rx1, ry0, rx0, ry0, wallB);
  if (cy > y + h) wall(x, y + h, x + w, y + h, rx1, ry1, rx0, ry1, wallA);
  if (cx < x) wall(x, y, x, y + h, rx0, ry1, rx0, ry0, wallA);
  if (cx > x + w) wall(x + w, y, x + w, y + h, rx1, ry1, rx1, ry0, wallB);
  if (roof) {
    ctx.fillStyle = roof; ctx.fillRect(rx0, ry0, rx1 - rx0, ry1 - ry0);
    if (rim) { ctx.strokeStyle = rim; ctx.lineWidth = 3 * f; ctx.strokeRect(rx0 + 2, ry0 + 2, rx1 - rx0 - 4, ry1 - ry0 - 4); }
  }
  return [rx0, ry0, rx1, ry1, f];
}

function drawBuildings(ctx, v, night) {
  const [x0, y0, x1, y1] = v;
  const pad = 260;
  const list = [];
  for (const b of W.buildings) if (!(b.x > x1 + pad || b.y > y1 + pad || b.x + b.w < x0 - pad || b.y + b.h < y0 - pad)) list.push(b);
  for (const c of W.containers) if (!(c.x > x1 + 80 || c.y > y1 + 80 || c.x + c.w < x0 - 80 || c.y + c.h < y0 - 80)) list.push(c);
  for (const o of W.interiors) if (!(o.x > x1 + 100 || o.y > y1 + 100 || o.x + o.w < x0 - 100 || o.y + o.h < y0 - 100)) list.push(o);
  list.sort((a, b) => a.H - b.H);
  for (const b of list) {
    if (b.walls) { drawInterior(ctx, b, night); continue; }
    if (b.container) {
      const r = drawBox(ctx, b.x, b.y, b.w, b.h, b.H, shade(b.col, -0.25), shade(b.col, -0.4), b.col, null, 0, null);
      ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1.5; ctx.beginPath();
      if (b.vert) for (let k = r[1] + 6; k < r[3]; k += 7) { ctx.moveTo(r[0] + 2, k); ctx.lineTo(r[2] - 2, k); }
      else for (let k = r[0] + 6; k < r[2]; k += 7) { ctx.moveTo(k, r[1] + 2); ctx.lineTo(k, r[3] - 2); }
      ctx.stroke();
      continue;
    }
    const r = drawBox(ctx, b.x, b.y, b.w, b.h, b.H, b.wallA, b.wallB, b.roof, b.rim, night, b);
    const [rx0, ry0, rx1, ry1, f] = r, rw = rx1 - rx0, rh = ry1 - ry0;
    for (const d of b.details) {
      const px = rx0 + rw * d.u, py = ry0 + rh * d.v;
      if (d.t === 'solar') {
        ctx.fillStyle = '#28405e'; ctx.fillRect(px - 13 * f, py - 8 * f, 22 * f, 14 * f);
        ctx.strokeStyle = 'rgba(160,200,255,.4)'; ctx.lineWidth = 1; ctx.strokeRect(px - 13 * f, py - 8 * f, 22 * f, 14 * f);
        ctx.fillStyle = '#e8e8e2'; ctx.beginPath(); ctx.arc(px + 15 * f, py, 6 * f, 0, TAU); ctx.fill();
      } else if (d.t === 'ac') {
        ctx.fillStyle = '#b9bcbf'; ctx.fillRect(px - 9 * f, py - 7 * f, 18 * f, 14 * f);
        ctx.fillStyle = '#6d7175'; ctx.beginPath(); ctx.arc(px, py, 5 * f, 0, TAU); ctx.fill();
      } else if (d.t === 'tank') {
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(px + 3, py + 3, 10 * f, 0, TAU); ctx.fill();
        ctx.fillStyle = '#d9d4c7'; ctx.beginPath(); ctx.arc(px, py, 10 * f, 0, TAU); ctx.fill();
      } else if (d.t === 'heli') {
        ctx.strokeStyle = '#e9e9e9'; ctx.lineWidth = 3 * f; ctx.beginPath(); ctx.arc(px, py, 30 * f, 0, TAU); ctx.stroke();
        ctx.fillStyle = '#e9e9e9'; ctx.font = `bold ${30 * f}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('H', px, py);
      } else if (d.t === 'cross') {
        ctx.fillStyle = '#d23b3b'; ctx.fillRect(px - 36 * f, py - 12 * f, 72 * f, 24 * f); ctx.fillRect(px - 12 * f, py - 36 * f, 24 * f, 72 * f);
      }
    }
    if (b.label) {
      ctx.save(); ctx.translate((rx0 + rx1) / 2, (ry0 + ry1) / 2); ctx.scale(f, f);
      ctx.font = '28px "Secular One", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillText(b.label, 2, 2); ctx.fillStyle = b.labelColor; ctx.fillText(b.label, 0, 0);
      ctx.restore();
    }
  }
  ctx.textBaseline = 'alphabetic';
  // trees on top
  for (const t of W.trees) {
    if (t.x < x0 - 80 || t.x > x1 + 80 || t.y < y0 - 80 || t.y > y1 + 80) continue;
    const [px, py] = proj(t.x, t.y, t.H);
    const f = 1 + t.H * PERSP;
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(t.x + 6, t.y + 8, t.r, 0, TAU); ctx.fill();
    ctx.fillStyle = `hsl(${t.hue},38%,${24 + night * -6}%)`; ctx.beginPath(); ctx.arc(px, py, t.r * f, 0, TAU); ctx.fill();
    ctx.fillStyle = `hsl(${t.hue},42%,${33 - night * 8}%)`; ctx.beginPath(); ctx.arc(px - t.r * 0.25, py - t.r * 0.25, t.r * 0.62 * f, 0, TAU); ctx.fill();
  }
  // lamp heads
  ctx.fillStyle = '#2a2a2a';
  for (const l of W.lamps) {
    if (l.x < x0 - 40 || l.x > x1 + 40 || l.y < y0 - 40 || l.y > y1 + 40) continue;
    const [px, py] = proj(l.x, l.y, 60);
    ctx.strokeStyle = '#3c3c3c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(px, py); ctx.stroke();
    ctx.fillStyle = night > 0.2 ? '#ffe9a8' : '#cfcfcf'; ctx.beginPath(); ctx.arc(px, py, 4, 0, TAU); ctx.fill();
  }
  // cranes
  for (const c of W.cranes) {
    if (c.x < x0 - 300 || c.x > x1 + 300 || c.y < y0 - 400 || c.y > y1 + 300) continue;
    const legs = [[c.x - 60, c.y - 70], [c.x + 60, c.y - 70], [c.x - 60, c.y + 70], [c.x + 60, c.y + 70]];
    ctx.strokeStyle = '#d8a32a'; ctx.lineWidth = 6;
    for (const [lx, ly] of legs) { const [px, py] = proj(lx, ly, 180); ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(px, py); ctx.stroke(); }
    const [ax, ay] = proj(c.x - 70, c.y - 200, 190), [bx, by] = proj(c.x + 70, c.y + 160, 190);
    ctx.fillStyle = '#e0ad31'; ctx.fillRect(ax, ay, bx - ax, by - ay);
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2; ctx.strokeRect(ax, ay, bx - ax, by - ay);
  }
}

function drawInterior(ctx, o, night) {
  const T = 12;
  for (const w of o.walls) {
    if (w.dead) continue;
    drawBox(ctx, w.x, w.y, w.w, w.h, o.H, shade(o.wall || '#6d655c', -0.15), shade(o.wall || '#6d655c', -0.3), o.wall || '#6d655c', null, 0, null);
  }
  const a = 1 - o.fade;
  if (a > 0.02) {
    ctx.globalAlpha = a;
    const f = 1 + (o.H + 2) * PERSP;
    const cx = G.cam.x, cy = G.cam.y;
    const rx0 = cx + (o.x - cx) * f, ry0 = cy + (o.y - cy) * f, rx1 = cx + (o.x + o.w - cx) * f, ry1 = cy + (o.y + o.h - cy) * f;
    ctx.fillStyle = o.roof; ctx.fillRect(rx0, ry0, rx1 - rx0, ry1 - ry0);
    ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = 2; ctx.strokeRect(rx0 + T * f / 2, ry0 + T * f / 2, rx1 - rx0 - T * f, ry1 - ry0 - T * f);
    ctx.fillStyle = 'rgba(255,255,255,.07)';
    for (let k = 1; k < 4; k++) ctx.fillRect(rx0 + (rx1 - rx0) * k / 4 - 1, ry0, 2, ry1 - ry0);
    if (o.name) {
      ctx.save(); ctx.translate((rx0 + rx1) / 2, (ry0 + ry1) / 2); ctx.scale(f, f);
      ctx.font = '22px "Secular One", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillText(o.name, 2, 2); ctx.fillStyle = '#fff3d6'; ctx.fillText(o.name, 0, 0); ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}

const _shadeCache = new Map();
function shade(hex, amt) {
  const k = hex + amt;
  let v = _shadeCache.get(k);
  if (v) return v;
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = amt < 0 ? 1 + amt : 1;
  const add = amt > 0 ? 255 * amt : 0;
  r = clamp(Math.round(r * f + add), 0, 255); g = clamp(Math.round(g * f + add), 0, 255); b = clamp(Math.round(b * f + add), 0, 255);
  v = `rgb(${r},${g},${b})`;
  _shadeCache.set(k, v);
  return v;
}
