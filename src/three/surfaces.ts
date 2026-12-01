/** More floors and backsplashes, drawn on a canvas. Each returns [canvas, metres the canvas covers]. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
function canvas(n = 1024) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  return [c, c.getContext('2d')!] as const;
}
function grain(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, dark: string, r: () => number, along: 'x' | 'y') {
  for (let k = 0; k < 10; k++) {
    g.globalAlpha = 0.06 + r() * 0.12;
    g.strokeStyle = dark;
    g.lineWidth = 0.6 + r() * 1.6;
    g.beginPath();
    if (along === 'x') { const yy = y + r() * h; g.moveTo(x, yy); g.bezierCurveTo(x + w / 3, yy + (r() - 0.5) * 6, x + (2 * w) / 3, yy + (r() - 0.5) * 6, x + w, yy + (r() - 0.5) * 4); }
    else { const xx = x + r() * w; g.moveTo(xx, y); g.bezierCurveTo(xx + (r() - 0.5) * 6, y + h / 3, xx + (r() - 0.5) * 6, y + (2 * h) / 3, xx + (r() - 0.5) * 4, y + h); }
    g.stroke();
  }
  g.globalAlpha = 1;
}

/**
 * Real herringbone: planks W × L (L = 4W) laid as a staircase of horizontal and vertical planks.
 * The pattern repeats every 2L both ways, so with 2L = 1024 px the canvas tiles seamlessly.
 */
function herringLayout(W: number, L: number, draw: (x: number, y: number, w: number, h: number, vertical: boolean) => void) {
  for (let m = -4; m <= 4; m++) {
    for (let k = -24; k <= 24; k++) {
      const hx = k * W + m * L, hy = k * W - m * L;
      for (const [x, y, w, h, v] of [[hx, hy, L, W, false], [hx + L, hy - L + W, W, L, true]] as [number, number, number, number, boolean][]) {
        for (const ox of [-1024, 0, 1024]) for (const oy of [-1024, 0, 1024]) {
          const X = x + ox, Y = y + oy;
          if (X < 1024 && X + w > 0 && Y < 1024 && Y + h > 0) draw(X, Y, w, h, v);
        }
      }
    }
  }
}

/** oak herringbone parquet: planks 10 × 40 cm */
function herringbone(): [HTMLCanvasElement, number] {
  const [c, g] = canvas();
  const r = rng(31);
  g.fillStyle = '#6e4a2a';
  g.fillRect(0, 0, 1024, 1024);
  herringLayout(128, 512, (x, y, w, h, v) => {
    g.fillStyle = `hsl(${29 + r() * 7}, ${36 + r() * 12}%, ${54 + r() * 14}%)`;
    g.fillRect(x + 1, y + 1, w - 2, h - 2);
    grain(g, x + 1, y + 1, w - 2, h - 2, '#5a3a1e', r, v ? 'y' : 'x');
  });
  return [c, 0.8];
}

/** dark walnut planks */
function walnut(): [HTMLCanvasElement, number] {
  const [c, g] = canvas();
  const r = rng(41);
  const ph = 1024 / 6;
  for (let i = 0; i < 6; i++) {
    const y = i * ph;
    g.fillStyle = `hsl(${24 + r() * 6}, ${32 + r() * 8}%, ${22 + r() * 7}%)`;
    g.fillRect(0, y, 1024, ph);
    grain(g, 0, y, 1024, ph, '#1f130a', r, 'x');
    grain(g, 0, y, 1024, ph, '#7a5232', r, 'x');
    g.fillStyle = 'rgba(10,5,2,.6)';
    g.fillRect(0, y, 1024, 1.5);
    g.fillRect(r() * 1024, y, 1.5, ph);
  }
  return [c, 1.4];
}

/** terrazzo: chips of stone in a light base */
function terrazzo(seed: number, base: string, chips: string[], metres: number): [HTMLCanvasElement, number] {
  const [c, g] = canvas();
  const r = rng(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = chips[Math.floor(r() * chips.length)];
    g.globalAlpha = 0.65 + r() * 0.35;
    const x = r() * 1024, y = r() * 1024, s = 2 + Math.pow(r(), 3) * 26;
    g.beginPath();
    const n = 5 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, rr = s * (0.6 + r() * 0.5);
      if (k) g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.fill();
  }
  g.globalAlpha = 1;
  return [c, metres];
}

/** big rectangular tiles with thin grout (120 × 60 cm grey porcelain) */
function bigTile(): [HTMLCanvasElement, number] {
  const [c, g] = canvas();
  const r = rng(51);
  g.fillStyle = '#7d7d7b';
  g.fillRect(0, 0, 1024, 1024);
  const tw = 1024, th = 512;
  for (let row = 0; row < 2; row++) for (let col = -1; col < 2; col++) {
    const x = col * tw + (row % 2 ? tw / 2 : 0), y = row * th;
    g.fillStyle = `hsl(40, 3%, ${58 + r() * 4}%)`;
    g.fillRect(x + 2, y + 2, tw - 4, th - 4);
    for (let i = 0; i < 400; i++) { g.globalAlpha = 0.04; g.fillStyle = r() > 0.5 ? '#fff' : '#000'; g.beginPath(); g.arc(x + r() * tw, y + r() * th, 6 + r() * 40, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }
  return [c, 1.2];
}

/** black and white checkerboard, 30 cm tiles */
function checker(): [HTMLCanvasElement, number] {
  const [c, g] = canvas();
  const r = rng(61);
  const t = 256;
  g.fillStyle = '#bdbab3';
  g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const dark = (i + j) % 2 === 1;
    const l = dark ? 12 + r() * 4 : 92 + r() * 3;
    g.fillStyle = `hsl(40, 6%, ${l}%)`;
    g.fillRect(i * t + 2, j * t + 2, t - 4, t - 4);
  }
  return [c, 1.2];
}

/** hexagon tiles (about 10 cm across) */
function hexTiles(): [HTMLCanvasElement, number] {
  const [c, g] = canvas();
  const r = rng(71);
  g.fillStyle = '#cfccc6';
  g.fillRect(0, 0, 1024, 1024);
  const R = 64, w = Math.sqrt(3) * R;
  for (let row = -1; row < 1024 / (R * 1.5) + 1; row++) for (let col = -1; col < 1024 / w + 1; col++) {
    const cx = col * w + (row % 2 ? w / 2 : 0), cy = row * R * 1.5;
    g.beginPath();
    for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3; const px = cx + Math.cos(a) * (R - 3), py = cy + Math.sin(a) * (R - 3); if (k) g.lineTo(px, py); else g.moveTo(px, py); }
    g.closePath();
    const v = 243 - r() * 7;
    g.fillStyle = `rgb(${v},${v},${v - 2})`;
    g.fill();
  }
  // the pattern repeats cleanly over 1024 px only approximately: use a size where it does
  return [c, 0.8];
}

/** glazed rectangular tiles in rows: white herringbone or coloured subway */
function glazed(kind: 'herringw' | 'green'): [HTMLCanvasElement, number] {
  const [c, g] = canvas();
  const r = rng(kind === 'green' ? 81 : 91);
  g.fillStyle = kind === 'green' ? '#d9ddd6' : '#d8d6d1';
  g.fillRect(0, 0, 1024, 1024);
  const tile = (x: number, y: number, w: number, h: number) => {
    g.fillStyle = kind === 'green' ? `hsl(${148 + r() * 10}, ${20 + r() * 10}%, ${36 + r() * 10}%)` : `rgb(${246 - r() * 7},${246 - r() * 7},${244 - r() * 7})`;
    g.fillRect(x, y, w, h);
    const grd = g.createLinearGradient(x, y, x + w, y + h);
    grd.addColorStop(0, 'rgba(255,255,255,0.18)'); grd.addColorStop(0.6, 'rgba(255,255,255,0)'); grd.addColorStop(1, 'rgba(0,0,0,0.08)');
    g.fillStyle = grd;
    g.fillRect(x, y, w, h);
  };
  if (kind === 'green') {
    const tw = 256, th = 85;
    for (let row = 0; row < 13; row++) for (let col = -1; col < 5; col++) tile(col * tw + (row % 2 ? tw / 2 : 0) + 2, row * th + 2, tw - 4, th - 4);
    return [c, 0.6];
  }
  herringLayout(64, 256, (x, y, w, h) => tile(x + 1.5, y + 1.5, w - 3, h - 3));
  return [c, 0.5];
}

export function makeSurface(kind: string): [HTMLCanvasElement, number] | null {
  switch (kind) {
    case 'herring': return herringbone();
    case 'walnut': return walnut();
    case 'terrazzo': return terrazzo(101, '#ece8e1', ['#b9b2a6', '#8c8579', '#d7cfc2', '#6f6a62', '#c9a98c'], 0.9);
    case 'greytile': return bigTile();
    case 'checker': return checker();
    case 'hex': return hexTiles();
    case 'herringw': return glazed('herringw');
    case 'green': return glazed('green');
    case 'terrazzoS': return terrazzo(103, '#f1ede6', ['#c3a38a', '#8f8a82', '#e0d6c8', '#a9b1a4'], 0.6);
    default: return null;
  }
}

const previews = new Map<string, string>();
/** a small picture of a surface, for the choice buttons */
export function surfacePreview(kind: string): string {
  let u = previews.get(kind);
  if (u === undefined) {
    const made = makeSurface(kind);
    u = '';
    if (made) {
      const c = document.createElement('canvas');
      c.width = c.height = 96;
      // show about 40 cm of the surface
      const part = Math.min(1024, (1024 * 0.4) / made[1]);
      c.getContext('2d')!.drawImage(made[0], 0, 0, part, part, 0, 0, 96, 96);
      u = `url(${c.toDataURL('image/jpeg', 0.8)}) center/cover`;
    }
    previews.set(kind, u);
  }
  return u;
}
