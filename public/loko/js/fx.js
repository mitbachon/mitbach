'use strict';
/* The look of the city: sun shadows that follow the hour, rain, a soft vignette.
   Everything here is drawn with plain canvas calls that stay cheap on a phone. */

/* ---------------- sun ---------------- */
// Shadows swing from west in the morning to east in the evening: long at sunrise and sunset, short at noon.
const Sun = { x: 0, y: 0.3, a: 0.3 };
function updateSun() {
  const day = clamp((G.hour - 5.5) / 13.5, 0, 1); // 5:30 → 19:00
  const el = Math.sin(day * Math.PI);
  const L = clamp(0.45 / Math.max(el, 0.22), 0.45, 1.6);
  Sun.x = -Math.cos(day * Math.PI) * 0.85 * L;
  Sun.y = 0.45 * L;
  const night = clamp(G.darkness / 0.66, 0, 1);
  Sun.a = (0.34 - 0.24 * night) * (1 - Weather.rain * 0.6);
}

// the shadow of a box: its footprint swept along the sun vector, as one convex polygon
const _hp = new Float64Array(16), _hi = [0, 1, 2, 3, 4, 5, 6, 7], _hull = [];
function addBoxShadow(ctx, x, y, w, h, ox, oy) {
  const P = _hp;
  P[0] = x; P[1] = y; P[2] = x + w; P[3] = y; P[4] = x + w; P[5] = y + h; P[6] = x; P[7] = y + h;
  for (let k = 0; k < 4; k++) { P[8 + k * 2] = P[k * 2] + ox; P[9 + k * 2] = P[k * 2 + 1] + oy; }
  _hi.sort((a, b) => P[a * 2] - P[b * 2] || P[a * 2 + 1] - P[b * 2 + 1]);
  const H = _hull; H.length = 0;
  const cross = (o, a, b) => (P[a * 2] - P[o * 2]) * (P[b * 2 + 1] - P[o * 2 + 1]) - (P[a * 2 + 1] - P[o * 2 + 1]) * (P[b * 2] - P[o * 2]);
  for (const i of _hi) { while (H.length >= 2 && cross(H[H.length - 2], H[H.length - 1], i) <= 0) H.pop(); H.push(i); }
  const lo = H.length + 1;
  for (let k = 6; k >= 0; k--) { const i = _hi[k]; while (H.length >= lo && cross(H[H.length - 2], H[H.length - 1], i) <= 0) H.pop(); H.push(i); }
  H.pop();
  // every polygon is wound the same way as ctx.arc, so one fill() unites them without dark overlaps
  ctx.moveTo(P[H[0] * 2], P[H[0] * 2 + 1]);
  for (let k = 1; k < H.length; k++) ctx.lineTo(P[H[k] * 2], P[H[k] * 2 + 1]);
  ctx.closePath();
}

function drawShadows(ctx, v) {
  if (Sun.a < 0.02 || G.lowFx >= 2) return;
  const [x0, y0, x1, y1] = v, pad = 420;
  ctx.beginPath();
  for (const b of W.buildings) {
    if (b.x > x1 + pad || b.y > y1 + pad || b.x + b.w < x0 - pad || b.y + b.h < y0 - pad) continue;
    addBoxShadow(ctx, b.x, b.y, b.w, b.h, Sun.x * b.H, Sun.y * b.H);
  }
  for (const o of W.interiors) {
    if (!o.H || o.x > x1 + pad || o.y > y1 + pad || o.x + o.w < x0 - pad || o.y + o.h < y0 - pad) continue;
    addBoxShadow(ctx, o.x, o.y, o.w, o.h, Sun.x * o.H, Sun.y * o.H);
  }
  for (const c of W.containers) {
    if (c.x > x1 + 120 || c.y > y1 + 120 || c.x + c.w < x0 - 120 || c.y + c.h < y0 - 120) continue;
    addBoxShadow(ctx, c.x, c.y, c.w, c.h, Sun.x * c.H, Sun.y * c.H);
  }
  for (const t of W.trees) {
    if (t.x < x0 - 160 || t.x > x1 + 160 || t.y < y0 - 160 || t.y > y1 + 160) continue;
    const cx = t.x + Sun.x * t.H * 0.75, cy = t.y + Sun.y * t.H * 0.75;
    ctx.moveTo(cx + t.r, cy); ctx.arc(cx, cy, t.r, 0, TAU);
  }
  for (const t of W.palms) {
    if (t.x < x0 - 200 || t.x > x1 + 200 || t.y < y0 - 200 || t.y > y1 + 200) continue;
    const cx = t.x + Sun.x * t.H * 0.85, cy = t.y + Sun.y * t.H * 0.85, r = t.r * 0.8;
    ctx.moveTo(cx + r, cy); ctx.arc(cx, cy, r, 0, TAU);
  }
  ctx.fillStyle = `rgba(12,16,34,${Sun.a.toFixed(3)})`;
  ctx.fill();
  // thin poles: lamp posts and palm trunks
  ctx.strokeStyle = `rgba(12,16,34,${(Sun.a * 0.9).toFixed(3)})`; ctx.lineWidth = 3; ctx.beginPath();
  for (const l of W.lamps) {
    if (l.x < x0 - 80 || l.x > x1 + 80 || l.y < y0 - 80 || l.y > y1 + 80) continue;
    ctx.moveTo(l.x, l.y); ctx.lineTo(l.x + Sun.x * 60, l.y + Sun.y * 60);
  }
  for (const t of W.palms) {
    if (t.x < x0 - 200 || t.x > x1 + 200 || t.y < y0 - 200 || t.y > y1 + 200) continue;
    ctx.moveTo(t.x, t.y); ctx.lineTo(t.x + Sun.x * t.H * 0.85, t.y + Sun.y * t.H * 0.85);
  }
  ctx.stroke();
}

/* ---------------- weather: rain ---------------- */
// Now and then it rains for a minute or two: the picture darkens, the roads get slippery,
// lights reflect on the wet asphalt and most people on the street open an umbrella.
const Weather = { rain: 0, target: 0, t: 150, wet: 0, drops: [], sndT: 0 };
function setWeather(r) { Weather.target = Weather.rain = r; Weather.wet = r > 0.1 ? 1 : 0; Weather.t = 400; };
function updateWeather(dt) {
  const ok = G.save.story > 0 && !(G.mission && G.mission.def && G.mission.def.dry);
  Weather.t -= dt;
  if (Weather.t <= 0) {
    if (Weather.target > 0) { Weather.target = 0; Weather.t = rand(260, 480); }
    else if (ok && Math.random() < 0.5) {
      Weather.target = rand(0.55, 1); Weather.t = rand(80, 160);
      G.toast(G.player.inCar ? 'מתחיל לרדת גשם — הכביש חלק, תיזהר בסיבובים' : 'מתחיל לרדת גשם');
    } else Weather.t = rand(140, 280);
  }
  Weather.rain += clamp(Weather.target - Weather.rain, -dt * 0.07, dt * 0.07);
  // the road stays wet a while after the rain stops
  Weather.wet = Weather.rain > 0.15 ? Math.min(1, Weather.wet + dt * 0.1) : Math.max(0, Weather.wet - dt * 0.02);
  const r = Weather.rain;
  if (r > 0.04) {
    const D = Weather.drops, fall = dt * 1.7;
    for (const d of D) { d.y += fall * d.s; d.x -= fall * d.s * 0.12; if (d.y > 1.05) { d.y -= 1.1; d.x = Math.random() * 1.1; } if (d.x < -0.05) d.x += 1.1; }
    // little splash rings on the ground around the camera
    const v = G.view;
    for (let n = r * 60 * dt; n > 1 || Math.random() < n; n -= 1) addP({ x: rand(v[0], v[2]), y: rand(v[1], v[3]), vx: 0, vy: 0, life: 0.35, size: rand(3, 6), type: 'ring' });
  }
  if ((Weather.sndT -= dt) <= 0) { Weather.sndT = 0.5; rainSound(); }
}
function rainSound() {
  const S = Snd, c = S.ctx;
  if (!c) return;
  if (!S.rainG) {
    const s = c.createBufferSource(); s.buffer = S.noise; s.loop = true;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 700;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6000;
    const g = c.createGain(); g.gain.value = 0;
    s.connect(hp); hp.connect(lp); lp.connect(g); g.connect(S.sfx); s.start();
    S.rainG = g;
  }
  const on = S.sfxOn && G.state === 'play';
  S.rainG.gain.setTargetAtTime(on ? Weather.rain * (G.player && G.player.inCar ? 0.06 : 0.11) : 0, c.currentTime, 0.6);
}
// wet roads: a darker, slightly blue cast
function drawWetGround(ctx, v) {
  if (Weather.wet < 0.02) return;
  ctx.fillStyle = `rgba(20,30,52,${(0.16 * Weather.wet).toFixed(3)})`;
  ctx.fillRect(v[0] - 200, v[1] - 200, v[2] - v[0] + 400, v[3] - v[1] + 400);
}
// streaks in screen space, one stroke for all of them
function drawRain(ctx, W2, H2) {
  const r = Weather.rain;
  if (r < 0.03) return;
  const n = Math.round((G.lowFx >= 2 ? 60 : 150) * r), D = Weather.drops;
  if (D.length > n) D.length = n;
  while (D.length < n) D.push({ x: Math.random() * 1.1, y: Math.random() * 1.1 - 0.05, s: rand(0.75, 1.3) });
  const len = 26 * DPR;
  ctx.strokeStyle = 'rgba(200,214,240,.34)'; ctx.lineWidth = 1.3 * DPR; ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const d = D[i], x = d.x * W2, y = d.y * H2, l = len * d.s;
    ctx.moveTo(x, y); ctx.lineTo(x - l * 0.12, y + l);
  }
  ctx.stroke();
}

/* ---------------- vignette ---------------- */
// a CSS layer (#vig) over the canvas: darker at night and in the rain
let _vigA = -1;
function drawVignette() {
  const night = clamp(G.darkness / 0.66, 0, 1);
  const a = G.state === 'title' ? 0 : Math.round((0.55 + night * 0.3 + Weather.rain * 0.15) * 20) / 20;
  if (a !== _vigA) { _vigA = a; document.getElementById('vig').style.opacity = a; }
}
