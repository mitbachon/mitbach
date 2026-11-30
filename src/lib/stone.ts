/** Stone, concrete and wood surfaces drawn from two colours (for catalog countertops). */
import type { StonePattern } from '../model/brands';

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; };
}
const hash = (t: string) => { let h = 2166136261; for (const ch of t) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };

export function stoneCanvas(base: string, vein: string, pattern: StonePattern, size = 1024): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const r = rng(hash(base + vein + pattern));
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  // a soft cloudy variation everywhere
  for (let i = 0; i < 40; i++) {
    const x = r() * size, y = r() * size, rad = size * (0.08 + r() * 0.25);
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, r() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  if (pattern === 'speckle' || pattern === 'concrete') {
    const n = pattern === 'speckle' ? 26000 : 9000;
    for (let i = 0; i < n; i++) {
      g.globalAlpha = pattern === 'speckle' ? 0.25 + r() * 0.5 : 0.05 + r() * 0.12;
      g.fillStyle = r() < 0.6 ? vein : r() < 0.5 ? '#ffffff' : '#000000';
      const s = pattern === 'speckle' ? 0.8 + r() * 2.4 : 1 + r() * 5;
      g.fillRect(r() * size, r() * size, s, s);
    }
    g.globalAlpha = 1;
  }
  if (pattern === 'veined' || pattern === 'bold') {
    const lines = pattern === 'bold' ? 7 : 14;
    g.strokeStyle = vein;
    g.lineCap = 'round';
    for (let i = 0; i < lines; i++) {
      let x = r() * size, y = -20;
      const drift = (r() - 0.3) * 1.6;
      const width = pattern === 'bold' ? 2 + r() * 7 : 0.6 + r() * 1.8;
      g.globalAlpha = pattern === 'bold' ? 0.45 + r() * 0.4 : 0.25 + r() * 0.35;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(x, y);
      while (y < size + 20) {
        x += drift * 30 + (r() - 0.5) * 60; y += 20 + r() * 40;
        g.lineTo(x, y);
      }
      g.stroke();
      // thin side branches
      if (pattern === 'bold') {
        g.lineWidth = width * 0.3;
        g.globalAlpha *= 0.6;
        g.stroke();
      }
    }
    g.globalAlpha = 1;
    // a light blur keeps veins natural
    const tmp = document.createElement('canvas');
    tmp.width = tmp.height = size;
    const t = tmp.getContext('2d')!;
    t.filter = 'blur(1.2px)';
    t.drawImage(c, 0, 0);
    g.drawImage(tmp, 0, 0);
  }
  if (pattern === 'wood') {
    // staves of a butcher-block worktop
    const staves = 12;
    for (let i = 0; i < staves; i++) {
      const y0 = (i / staves) * size, h = size / staves;
      g.globalAlpha = 0.08 + r() * 0.14;
      g.fillStyle = r() < 0.5 ? vein : '#ffffff';
      g.fillRect(0, y0, size, h);
      g.globalAlpha = 0.35;
      g.strokeStyle = vein;
      for (let k = 0; k < 6; k++) {
        g.lineWidth = 0.6 + r();
        g.beginPath();
        const yy = y0 + r() * h;
        g.moveTo(0, yy);
        for (let x = 0; x <= size; x += 64) g.lineTo(x, yy + Math.sin(x / 90 + r()) * 3);
        g.stroke();
      }
      g.globalAlpha = 0.5;
      g.fillStyle = vein;
      g.fillRect(0, y0, size, 1.5);
    }
    g.globalAlpha = 1;
  }
  return c;
}

const previews = new Map<string, string>();
/** small picture for the catalog */
export function stonePreview(base: string, vein: string, pattern: StonePattern): string {
  const k = base + vein + pattern;
  let u = previews.get(k);
  if (!u) {
    const big = stoneCanvas(base, vein, pattern, 512);
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    c.getContext('2d')!.drawImage(big, 0, 0, 512, 512, 0, 0, 128, 128);
    u = c.toDataURL('image/jpeg', 0.8);
    previews.set(k, u);
  }
  return u;
}
