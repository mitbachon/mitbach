'use strict';
/* extra.js — fire, new weapons, healing, street robbery, side jobs, the casino, voices and the phone.
   Loaded after story.js and before game.js; everything here runs only once the game has booted. */

/* ================= new weapons ================= */
Object.assign(WEAP, {
  bat: { name: 'מחבט בייסבול', dmg: 46, rate: 0.42, spread: 0, mag: 1, reload: 0, speed: 0, range: 52, pellets: 1, snd: 'swing', shake: 0.12, len: 20, melee: true },
  flame: { name: 'להביור', dmg: 6, rate: 0.05, spread: 0.12, mag: 120, reload: 2.2, speed: 420, range: 240, pellets: 1, snd: 'flame', shake: 0.02, len: 16, flame: true },
  homing: { name: 'משגר טילים מונחים', dmg: 0, rate: 1.0, spread: 0.02, mag: 3, reload: 2.4, speed: 620, range: 1500, pellets: 1, snd: 'rocket', shake: 0.55, len: 22, rocket: true, homing: true },
});
WEAP_ORDER.unshift('bat');
WEAP_ORDER.splice(WEAP_ORDER.indexOf('mg') + 1, 0, 'flame');
WEAP_ORDER.push('homing');
Object.assign(WEAP_SHORT, { bat: 'מחבט', flame: 'להביור', homing: 'טיל מונחה' });

/* swing: hits everyone in a short arc in front */
function meleeSwing(h, ang) {
  const p = isP(h);
  const mul = h === G.player && G.rageT > 0 ? 2.2 : 1;
  let hit = false;
  for (const o of G.humans) {
    if (!o.alive || o === h || o.inCar || o.down) continue;
    if (p && isP(o)) continue;
    if (dist2(h.x, h.y, o.x, o.y) > 54 * 54) continue;
    if (Math.abs(angDiff(ang, Math.atan2(o.y - h.y, o.x - h.x))) > 1.15) continue;
    damage(o, WEAP.bat.dmg * mul, h, Math.cos(ang) * 4, Math.sin(ang) * 4);
    hit = true;
  }
  for (const c of G.cars) if (!c.wreck && c !== h.inCar && dist2(h.x, h.y, c.x, c.y) < 52 * 52) { damageCar(c, 10, h); hit = true; }
  slashes().push({ x: h.x, y: h.y, a: ang, t: 0.16 });
  if (hit) { Snd.punch(); G.hitStop = Math.max(G.hitStop, 0.035); if (h === G.player) G.trauma = Math.min(1, G.trauma + 0.16); }
  else Snd.click();
  if (h === G.player) G.noise = { x: h.x, y: h.y, t: 0.15, p: true };
}
function slashes() { return G.slashes || (G.slashes = []); }

/* ================= fire ================= */
function fires() { return G.fires || (G.fires = []); }
function flames() { return G.flames || (G.flames = []); }
/* a patch of burning ground */
function ignite(x, y, r, src, t = 6, quiet) {
  const F = fires();
  if (F.length > 50) F.shift();
  if (W.solids && pointInSolid(x, y, 2) && !quiet) return;
  F.push({ x, y, r, t, max: t, src, tick: 0 });
}
function setBurning(h, src) {
  if (!h.alive || h.inCar || h.god || h.down) return;
  if (h === G.player && G.debugGod) return;
  if (src && isP(src) && isP(h) && h !== G.player) return; // never set your own crew on fire
  if (!(h.burnT > 0) && h !== G.player && h.team === 'civ' && Math.random() < 0.6) say(h, pick(['אאאאה! אני נשרף!', 'מים! מים!', 'הצילו!', 'זה שורף!']), 1.6);
  h.burnT = h === G.player ? 1.4 : 4; h.burnBy = src;
}
function flameShot(h, ang, fromCar) {
  const off = fromCar ? 30 : 24;
  for (let k = 0; k < 2; k++) {
    const a = ang + rand(-0.13, 0.13), sp = rand(360, 460);
    flames().push({ x: h.x + Math.cos(ang) * off, y: h.y + Math.sin(ang) * off, vx: Math.cos(a) * sp + (h.inCar ? h.inCar.vx : h.vx || 0) * 0.5, vy: Math.sin(a) * sp + (h.inCar ? h.inCar.vy : h.vy || 0) * 0.5, life: rand(0.42, 0.56), max: 0.5, src: h, p: isP(h) });
  }
  if ((G.flameSndT || 0) < G.time) { G.flameSndT = G.time + 0.12; if (Snd.ok()) Snd.burst(0.16, 700, 0.6, 0.25 * Snd.vol(h.x, h.y), 'lowpass'); }
  if (h === G.player) G.trauma = Math.min(0.25, G.trauma + 0.02);
}
function updateFlames(dt) {
  const F = flames();
  for (let i = F.length - 1; i >= 0; i--) {
    const f = F[i];
    f.life -= dt;
    const nx = f.x + f.vx * dt, ny = f.y + f.vy * dt;
    const hw = segHit(f.x, f.y, nx, ny, true);
    if (hw) { f.vx *= 0.1; f.vy *= 0.1; if (hw.s.explosive) hitBarrel(hw.s, 4, f.src); }
    else { f.x = nx; f.y = ny; }
    f.vx *= 1 - Math.min(1, 1.4 * dt); f.vy *= 1 - Math.min(1, 1.4 * dt);
    if (f.life <= 0) {
      if (Math.random() < 0.1 && !pointInSolid(f.x, f.y, 4) && f.y < SEA_Y) ignite(f.x, f.y, 24, f.src, 2.6, true);
      F.splice(i, 1); continue;
    }
    for (const h of G.humans) {
      if (!h.alive || h.inCar || h === f.src || h.down) continue;
      if (f.p && isP(h)) continue;
      if (Math.abs(h.x - f.x) > 20 || Math.abs(h.y - f.y) > 20) continue;
      if (dist2(h.x, h.y, f.x, f.y) < 18 * 18) { setBurning(h, f.src); h.fdmg = (h.fdmg || 0) + 4.5 * dt * 10; }
    }
    for (const c of G.cars) {
      if (c.wreck || c === (f.src && f.src.inCar)) continue;
      if (Math.abs(c.x - f.x) > 34 || Math.abs(c.y - f.y) > 34) continue;
      damageCar(c, 9 * dt * 10, f.src);
      if (!(c.burn > 0) && Math.random() < dt * 0.6) { c.burn = 5; c.burnBy = f.src; }
    }
  }
}
function updateFires(dt) {
  const F = fires();
  for (let i = F.length - 1; i >= 0; i--) {
    const f = F[i];
    f.t -= dt;
    if (f.t <= 0) { G.decals.push({ x: f.x, y: f.y, r: f.r * 0.7, t: 'scorch' }); if (G.decals.length > 140) G.decals.shift(); F.splice(i, 1); continue; }
    if (inView(f.x, f.y, 120)) {
      const n = f.r / 30 * Math.min(1, f.t / 1.2);
      for (let k = 0; k < n; k++) if (Math.random() < 0.6) {
        const a = rand(0, TAU), d = Math.sqrt(Math.random()) * f.r;
        addP({ x: f.x + Math.cos(a) * d, y: f.y + Math.sin(a) * d, vx: rand(-14, 14), vy: rand(-46, -12), life: rand(0.3, 0.65), size: rand(5, 10), type: 'fire' });
      }
      if (Math.random() < 0.05) addP({ x: f.x + rand(-f.r, f.r) * 0.5, y: f.y, vx: rand(-8, 8), vy: rand(-30, -14), life: 1.6, size: 10, color: '#333', type: 'smoke', grow: 16 });
    }
    f.tick -= dt;
    if (f.tick > 0) continue;
    f.tick = 0.2;
    for (const h of G.humans) if (h.alive && !h.inCar && dist2(h.x, h.y, f.x, f.y) < (f.r + h.r) * (f.r + h.r)) setBurning(h, f.src);
    for (const c of G.cars) if (!c.wreck && !(c.burn > 0) && dist2(c.x, c.y, f.x, f.y) < (f.r + 18) * (f.r + 18) && Math.random() < 0.35) { c.burn = 5; c.burnBy = f.src; }
    for (const s of W.barrels) if (!s.dead && !s.fuse && dist2(s.x + s.w / 2, s.y + s.h / 2, f.x, f.y) < (f.r + 12) * (f.r + 12)) { s.fuse = rand(0.8, 1.6); s.src = f.src; }
  }
  // people on fire run around screaming, and can light up the people next to them
  for (const h of G.humans) {
    if (!h.alive) { h.burnT = 0; continue; }
    if (h.fdmg > 0) { const d = h.fdmg; h.fdmg = 0; h.bAcc = (h.bAcc || 0) + d; }
    if (!(h.burnT > 0)) { if (h.bAcc > 0) { damage(h, h.bAcc, h.burnBy || null); h.bAcc = 0; } continue; }
    if (h.inCar) { h.burnT = 0; continue; }
    h.burnT -= dt;
    h.bAcc = (h.bAcc || 0) + (h === G.player ? 10 : 24) * dt;
    if (h.bAcc > 6) { const d = h.bAcc; h.bAcc = 0; damage(h, d, h.burnBy || null); if (!h.alive) continue; }
    if (inView(h.x, h.y) && Math.random() < 0.8) addP({ x: h.x + rand(-6, 6), y: h.y + rand(-6, 6), vx: rand(-10, 10), vy: rand(-50, -20), life: rand(0.25, 0.5), size: rand(5, 9), type: 'fire' });
    if (h !== G.player && h.ctrl === 'civ' && h.ai) { h.ai.panic = Math.max(h.ai.panic || 0, 0.6); if (Math.random() < dt * 2) { h.ai.fx = h.x + rand(-80, 80); h.ai.fy = h.y + rand(-80, 80); h.ai.wob = rand(-1.4, 1.4); } }
    if (Math.random() < dt * 1.2) for (const o of G.humans) if (o !== h && o.alive && !o.inCar && !(o.burnT > 0) && dist2(o.x, o.y, h.x, h.y) < 24 * 24) setBurning(o, h.burnBy);
  }
}
function throwMolotov(h, tx, ty) {
  const d = Math.min(dist(h.x, h.y, tx, ty), 380), a = Math.atan2(ty - h.y, tx - h.x);
  G.grenades.push({ x: h.x + Math.cos(a) * 16, y: h.y + Math.sin(a) * 16, vx: Math.cos(a) * d * 1.7, vy: Math.sin(a) * d * 1.7, t: 0.75, src: h, z: 0, molotov: true });
}
function molotovBurst(g) {
  Snd.glass(); Snd.boom(g.x, g.y, 0.4);
  for (let k = 0; k < 18; k++) { const a = rand(0, TAU), s = rand(60, 220); addP({ x: g.x, y: g.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.3, 0.7), size: rand(6, 12), type: 'fire', drag: 4 }); }
  G.flashes.push({ x: g.x, y: g.y, t: 0.25, r: 260 });
  if (g.y < SEA_Y) ignite(g.x, g.y, 74, g.src, 7, true);
  if (g.src === G.player) { G.noise = { x: g.x, y: g.y, t: 0.3, p: true }; if (!G.mission && G.wanted === 0) for (const h of G.humans) if (h.alive && h.team === 'cop' && dist2(h.x, h.y, g.x, g.y) < 600 * 600) { setWanted(1); break; } }
}
/* rockets that chase the nearest enemy in front of them */
function steerHoming(b, dt) {
  b.seek = (b.seek || 0) - dt;
  if (b.seek <= 0) {
    b.seek = 0.12;
    const va = Math.atan2(b.vy, b.vx);
    let best = null, bd = 1e9;
    const consider = (x, y) => {
      const d = dist(b.x, b.y, x, y);
      if (d > 900 || Math.abs(angDiff(va, Math.atan2(y - b.y, x - b.x))) > 1.1) return;
      if (d < bd) { bd = d; best = { x, y }; }
    };
    if (b.p) {
      for (const h of G.humans) if (hostileToP(h)) { const t = targetPos(h); consider(t.x, t.y); }
      if (G.heli && G.heli.alive) consider(G.heli.x, G.heli.y);
    }
    b.tgt = best;
  }
  if (!b.tgt) return;
  const sp = Math.hypot(b.vx, b.vy), va = Math.atan2(b.vy, b.vx);
  const d = angDiff(va, Math.atan2(b.tgt.y - b.y, b.tgt.x - b.x));
  const na = va + clamp(d, -3.4 * dt, 3.4 * dt);
  b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp;
}

/* ================= healing ================= */
const FOOD_NAMES = ['פלאפל של שמעון', 'שווארמה המלך', 'פיצה פינה', 'בורקס הנמל', 'מיץ טבעי', 'המבורגר הלילה', 'חומוס אבו־לוקו', 'גלידה ים'];
const FOOD_PRICE = 40, HOSPITAL_PRICE = 200;
function useMedkit() {
  const p = G.player;
  if (!p.alive) return;
  if (!(G.medkits > 0)) { G.toast('אין ערכות עזרה ראשונה. קונים בנשקייה, או אוכלים בדוכן אוכל'); return; }
  if (p.hp >= p.maxhp) { G.toast('הבריאות כבר מלאה'); return; }
  G.medkits--;
  p.hp = Math.min(p.maxhp, p.hp + 80); p.burnT = 0;
  floatText(p.x, p.y - 22, '+80 בריאות', '#ff8a8a'); Snd.pick();
  G.persist();
}

/* ================= the world: food carts, hospital, pickups, Menman's spot ================= */
function extraWorld() {
  W.foods = [];
  const okTypes = new Set(['generic', 'store', 'parking', 'park', 'police', 'dealer', 'villa']);
  let n = 0;
  for (const b of W.blocks) {
    if (!okTypes.has(b.type) || Math.random() > 0.38) continue;
    for (let t = 0; t < 8; t++) {
      const side = randi(0, 3), u = rand(0.2, 0.8);
      let x, y;
      if (side === 0) { x = b.x + b.w * u; y = b.y + 16; } else if (side === 1) { x = b.x + b.w * u; y = b.y + b.h - 16; }
      else if (side === 2) { x = b.x + 16; y = b.y + b.h * u; } else { x = b.x + b.w - 16; y = b.y + b.h * u; }
      if (pointInSolid(x, y, 14)) continue;
      if (W.atms.some(q => dist(q.x, q.y, x, y) < 120) || W.stores.some(q => dist(q.door.x, q.door.y, x, y) < 120) || W.foods.some(q => dist(q.x, q.y, x, y) < 700)) continue;
      const f = { x, y, name: FOOD_NAMES[n++ % FOOD_NAMES.length], hue: randi(0, 360) };
      W.foods.push(f);
      W.props.push({ x, y, w: 1, h: 1, draw: 'food', hue: f.hue });
      W.labels.push({ x, y: y + 30, text: f.name, color: '#ffb36b', size: 12 });
      break;
    }
  }
  // medkits and vests lying around: they come back a while after you take them
  W.medSpots = [];
  for (let t = 0; t < 400 && W.medSpots.length < 22; t++) {
    const b = pick(W.blocks);
    if (b.type === 'beach' || b.type === 'prison') continue;
    const x = rand(b.x + 10, b.x + b.w - 10), y = rand(b.y + 10, b.y + b.h - 10);
    if (pointInSolid(x, y, 16) || W.medSpots.some(q => dist(q.x, q.y, x, y) < 520)) continue;
    W.medSpots.push({ x, y, kind: W.medSpots.length % 3 === 2 ? 'armor' : 'health', pk: null, cool: 0 });
  }
  // Menman's office: a bench in the park, next to the fountain
  const park = W.blocks.find(b => b.key === '1,1');
  const cx = park ? park.x + park.w / 2 : 1020, cy = park ? park.y + park.h / 2 : 1020;
  W.poi.jobs = { x: cx + 90, y: cy + 58 };
  W.props.push({ x: cx + 70, y: cy + 74, w: 40, h: 10, draw: 'bench' });
}
function genCasino(b) {
  const L = b.lot;
  b.ground = '#3a1420';
  const sx = L.x + 30, sy = L.y + L.h - 290, w = L.w - 60, h = 250;
  const props = [];
  // card tables and roulette in the middle, slot machines along the back wall
  for (let k = 0; k < 3; k++) props.push({ x: sx + 60 + k * ((w - 160) / 2), y: sy + 104, w: 70, h: 44, H: 12, draw: k === 1 ? 'roulette' : 'ctable' });
  for (let k = 0; k < 9; k++) props.push({ x: sx + 30 + k * ((w - 80) / 8), y: sy + 22, w: 22, h: 18, H: 20, draw: 'slot', blocks: true });
  props.push({ x: sx + w - 120, y: sy + 190, w: 96, h: 14, H: 16, draw: 'counter', blocks: false });
  interior({ x: sx, y: sy, w, h, H: 46, name: 'קזינו המרינה', doors: [{ side: 's', c: sx + w / 2, w: 80 }], floor: '#5a1022', roof: '#2a0a14', wall: '#c9a227', props });
  building(L.x + 20, L.y + 16, L.w - 40, L.h - 320, 190, { roof: '#2a0a14', wallA: '#5a1630', wallB: '#3d0e20', label: 'קזינו המרינה', labelColor: '#ffd24a', noDetails: true, extra: [{ t: 'heli', u: 0.75, v: 0.5 }] });
  W.poi.casino = { x: sx + w / 2, y: sy + 150 };
  W.poi.casinoDoor = { x: sx + w / 2, y: sy + h + 26 };
  W.labels.push({ x: sx + w / 2, y: sy + h + 44, text: '♠ קזינו ♥', color: '#ffd24a', size: 18 });
  // the cashier's cage can be robbed like any shop, but it pays like a bank
  W.stores.push({ x: sx, y: sy, w, h, name: 'קופת הקזינו', pay: [5000, 11000], casino: true, cashier: { x: sx + w - 72, y: sy + 214 }, door: { x: sx + w / 2, y: sy + h + 26 }, cool: 0, faceA: -Math.PI / 2 });
  for (const [x, y] of [[L.x + 30, L.y + L.h - 20], [L.x + L.w - 30, L.y + L.h - 20], [L.x + L.w / 2, L.y + L.h - 16]]) W.lamps.push({ x, y });
}
function drawExtraProp(ctx, p) {
  const { x, y, w, h } = p;
  if (p.draw === 'dj' || p.draw === 'dance') drawStoryProp(ctx, p); // the club of chapter 8 (story2.js)
  else if (p.draw === 'ctable') {
    ctx.fillStyle = '#4a2a14'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1f6b3a'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w / 2 - 5, h / 2 - 5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; for (let k = 0; k < 3; k++) ctx.fillRect(x + w / 2 - 12 + k * 9, y + h / 2 - 4, 7, 10);
  } else if (p.draw === 'roulette') {
    ctx.fillStyle = '#1f6b3a'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#3a2210'; ctx.beginPath(); ctx.arc(x + 18, y + h / 2, 15, 0, TAU); ctx.fill();
    for (let k = 0; k < 12; k++) { ctx.fillStyle = k % 2 ? '#b01818' : '#111'; ctx.beginPath(); ctx.moveTo(x + 18, y + h / 2); ctx.arc(x + 18, y + h / 2, 12, k * TAU / 12 + G.time, (k + 1) * TAU / 12 + G.time); ctx.fill(); }
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1; for (let k = 0; k < 3; k++) ctx.strokeRect(x + 38 + k * 10, y + 6, 9, h - 12);
  } else if (p.draw === 'slot') {
    ctx.fillStyle = '#7a1a2a'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = Math.floor(G.time * 3 + x) % 2 ? '#ffd24a' : '#ff7a3a'; ctx.fillRect(x + 3, y + 3, w - 6, 6);
    ctx.fillStyle = '#111'; ctx.fillRect(x + 3, y + 10, w - 6, 5);
  } else if (p.draw === 'food') {
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(x - 15, y - 7, 34, 20);
    ctx.fillStyle = '#c8c3b8'; ctx.fillRect(x - 17, y - 10, 34, 18);
    ctx.fillStyle = `hsl(${p.hue},70%,48%)`; ctx.beginPath(); ctx.arc(x, y - 4, 19, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)'; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.arc(x, y - 4, 19, k * TAU / 6, k * TAU / 6 + 0.45); ctx.fill(); }
  }
}

/* ================= street robbery ================= */
function muggedLoot(h) {
  G.stats.mugs = (G.stats.mugs || 0) + 1;
  if (Math.random() < 0.1 && !G.mission) {
    // this one has a gun and a temper
    h.team = 'guard'; h.ctrl = 'combat'; h.aggro = true; h.weapon = 'pistol'; h.mag = 12; h.acc = 1.6; h.ai = { think: 0 };
    say(h, pick(['טעית בבן אדם הלא נכון!', 'אתה חושב שאני מפחד?!']), 2.2); G.toast('הוא שלף אקדח!');
    return true;
  }
  if (Math.random() < 0.3) { addPickup(h.x + rand(-14, 14), h.y + rand(-14, 14), 'cash', randi(80, 220)); floatText(h.x, h.y - 26, 'טלפון חדש', '#7fd6ff'); }
  if (Math.random() < 0.1) { addPickup(h.x + rand(-14, 14), h.y + rand(-14, 14), 'cash', randi(300, 700)); floatText(h.x, h.y - 40, 'שעון זהב!', '#ffd24a'); }
  if (Math.random() < 0.3) Voice.say('loko', pick(['תודה על התרומה.', 'יום טוב, חבוב!', 'היה תענוג לעשות איתך עסקים.']));
  return false;
}

/* ================= offers: one context button, many possible actions ================= */
function bestOffer() {
  let b = null;
  for (const o of G.offers) if (!b || o.pri > b.pri) b = o;
  G.offers.length = 0;
  return b;
}

/* things the player can do on foot, checked every frame (runs inside updatePlayer) */
function extrasOnFoot(dt) {
  const p = G.player;
  G.robHold = null;
  // street robbery: walk up to someone and hold the action button
  if (!G.dlg.active && G.state === 'play') {
    let best = null, bd = 64 * 64;
    for (const h of G.humans) {
      if (!h.alive || h.inCar || h.team !== 'civ' || h.ctrl !== 'civ' || !h.ai || h.ai.mugged || h.ai.panic > 0 || h.temp === 'job') continue;
      const d = dist2(h.x, h.y, p.x, p.y);
      if (d < bd) { bd = d; best = h; }
    }
    const busy = W.atms.some(a => dist2(a.x, a.y, p.x, p.y) < 44 * 44) || W.stores.some(st => p.x > st.x && p.x < st.x + st.w && p.y > st.y && p.y < st.y + st.h);
    if (best && !busy) {
      G.offer('שדוד אותו', 'KeyE', 3);
      if (Input.down('KeyE')) { G.robHold = best; p.a = Math.atan2(best.y - p.y, best.x - p.x); }
    }
  }
  // food carts
  for (const f of W.foods) {
    if (dist2(f.x, f.y, p.x, p.y) > 46 * 46) continue;
    G.offer(`לאכול · ${fmtMoney(FOOD_PRICE)}`, 'KeyE', 4);
    G.prompt(`${f.name} — ${G.touch ? 'כפתור הפעולה' : 'E'}: ארוחה שמחזירה 60 בריאות`);
    if (Input.hit('KeyE')) {
      if (p.hp >= p.maxhp) G.toast('אתה שבע. הבריאות מלאה');
      else if (G.money < FOOD_PRICE) G.toast('אין מספיק כסף');
      else { G.money -= FOOD_PRICE; p.hp = Math.min(p.maxhp, p.hp + 60); floatText(p.x, p.y - 22, '+60 בריאות', '#ff8a8a'); Snd.pick(); if (Math.random() < 0.5) Voice.say('loko', pick(['וואו, זה טוב.', 'עוד אחד כזה!', 'עכשיו אני מוכן לבלגן.'])); }
    }
  }
  // hospital: full treatment
  const hs = W.poi.hospital;
  if (hs && dist2(hs.x, hs.y, p.x, p.y) < 70 * 70 && p.hp < p.maxhp) {
    G.offer(`טיפול מלא · ${fmtMoney(HOSPITAL_PRICE)}`, 'KeyE', 4);
    if (Input.hit('KeyE')) {
      if (G.money < HOSPITAL_PRICE) G.toast('אין מספיק כסף לטיפול');
      else { G.money -= HOSPITAL_PRICE; p.hp = p.maxhp; p.burnT = 0; G.banner('טופלת', 'הבריאות מלאה', 1.6); Snd.pick(); }
    }
  }
  // the casino tables
  const cz = W.poi.casino;
  if (cz && dist2(cz.x, cz.y, p.x, p.y) < 110 * 110 && !G.mission) {
    G.offer('לשחק בקזינו', 'KeyE', 5);
    G.prompt(G.touch ? 'כפתור הפעולה — לשחק בקזינו' : 'E — לשחק בקזינו');
    if (Input.hit('KeyE')) Casino.open();
  }
  // Menman's jobs
  const j = W.poi.jobs;
  if (j && !G.mission && dist2(j.x, j.y, p.x, p.y) < 50 * 50) {
    G.offer('עבודות של מנמן', 'KeyE', 5);
    if (Input.hit('KeyE') || !G.atJobs) { G.atJobs = true; if (Input.hit('KeyE') || G.wanted === 0) Jobs.open(); }
  } else G.atJobs = false;
}

/* ================= voices: every character really talks =================
   Recorded human-like voices (voice/*.mp3, one voice per character, made with an open TTS model) play
   through Web Audio; a line without a recording falls back to the phone's speech synthesis. */
const Voice = {
  on: true, he: null, unlocked: false, last: 0,
  P: {
    loko: { pitch: 1.3, rate: 1.15 }, S: { pitch: 0.8, rate: 0.95 }, menman: { pitch: 1.08, rate: 1.2 }, juju: { pitch: 0.55, rate: 0.9 },
    golan: { pitch: 0.7, rate: 0.95 }, nachash: { pitch: 0.4, rate: 0.85 }, tzefa: { pitch: 0.95, rate: 1.12 }, guard: { pitch: 0.8, rate: 1 },
    narrator: { pitch: 0.92, rate: 0.98 },
  },
  clips: self.LOKO_VOICE || {}, raw: new Map(), dec: new Map(), cur: null, queue: [], gen: 0,
  ok() { return 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'; },
  init() {
    try { this.on = localStorage.getItem('loko-voice') !== '0'; } catch (e) { /* ignore */ }
    if (!this.ok()) return;
    const choose = () => {
      const vs = speechSynthesis.getVoices();
      this.he = vs.find(v => /^(he|iw)/i.test(v.lang) && /carmit|asaf|hila|avri/i.test(v.name)) || vs.find(v => /^(he|iw)/i.test(v.lang)) || null;
    };
    choose();
    speechSynthesis.addEventListener ? speechSynthesis.addEventListener('voiceschanged', choose) : (speechSynthesis.onvoiceschanged = choose);
  },
  // iPhone only lets a page talk after a tap: say nothing once, inside the tap
  unlock() {
    if (this.unlocked || !this.ok()) return;
    this.unlocked = true;
    try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'he-IL'; speechSynthesis.speak(u); } catch (e) { /* ignore */ }
  },
  set(on) { this.on = on; try { localStorage.setItem('loko-voice', on ? '1' : '0'); } catch (e) { /* ignore */ } if (!on) this.stop(); },
  clean(t) { return t.replace(/\bS\b/g, 'אֶס').replace(/[^\u0590-\u05FF0-9a-zA-Z ,.!?׳״'"\-–—:%$]/g, ' ').replace(/\$/g, ' דולר '); },
  can() { return this.on && Snd.sfxOn; },
  talk(text, pitch, rate, vol, flush) {
    if (!this.can() || !this.ok()) return;
    try {
      const u = new SpeechSynthesisUtterance(this.clean(text));
      u.lang = 'he-IL';
      try { if (this.he) u.voice = this.he; } catch (e) { /* keep the default voice */ }
      u.pitch = pitch; u.rate = rate; u.volume = vol;
      if (flush) speechSynthesis.cancel();
      speechSynthesis.speak(u);
    } catch (e) { /* speech is a bonus: never let it break the game */ }
  },
  // the recording for a line, if there is one (passers-by have a man's and a woman's take)
  clip(who, text, alt) { const ids = this.clips[who + '|' + text]; return ids ? ids[alt ? ids.length - 1 : 0] : null; },
  bytes(id) {
    if (!this.raw.has(id)) {
      const inl = window.LOKO_VOICE_DATA && window.LOKO_VOICE_DATA[id];
      this.raw.set(id, inl
        ? Promise.resolve(Uint8Array.from(atob(inl), ch => ch.charCodeAt(0)).buffer)
        : fetch('voice/' + id + '.mp3').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }));
      this.raw.get(id).catch(() => this.raw.delete(id));
    }
    return this.raw.get(id);
  },
  // decoded sound is big: keep only the last few lines ready
  buffer(id) {
    if (this.dec.has(id)) { const b = this.dec.get(id); this.dec.delete(id); this.dec.set(id, b); return b; }
    const b = this.bytes(id).then(ab => new Promise((ok, no) => Snd.ctx.decodeAudioData(ab.slice(0), ok, no)));
    b.catch(() => this.dec.delete(id));
    this.dec.set(id, b);
    while (this.dec.size > 10) this.dec.delete(this.dec.keys().next().value);
    return b;
  },
  play(id, vol, flush) {
    if (!Snd.ctx) return false;
    if (flush) this.stop();
    else if (this.cur) { if (this.queue.length < 2) this.queue.push([id, vol]); return true; }
    const g = ++this.gen;
    this.cur = { id, src: null };
    this.buffer(id).then(buf => {
      if (g !== this.gen) return;
      if (!this.can()) { this.cur = null; this.queue = []; return; }
      const c = Snd.ctx, src = c.createBufferSource(), gain = c.createGain();
      src.buffer = buf; gain.gain.value = vol * 1.2;
      src.connect(gain); gain.connect(Snd.master);
      src.onended = () => { if (g !== this.gen) return; this.cur = null; const n = this.queue.shift(); if (n) this.play(n[0], n[1]); };
      this.cur.src = src; src.start();
    }).catch(() => { if (g === this.gen) { this.cur = null; this.queue = []; } });
    return true;
  },
  busy() { return !!this.cur || (this.ok() && (speechSynthesis.speaking || speechSynthesis.pending)); },
  say(who, text, flush) {
    if (!this.can()) return;
    const id = this.clip(who, text);
    if (id && this.play(id, 1, flush)) return;
    if (flush) this.stop(); // a new line cuts off a recording that is still playing
    const P = this.P[who] || { pitch: 1, rate: 1 }; this.talk(text, P.pitch, P.rate, 1, flush);
  },
  ped(h, text) {
    if (!this.can() || !G.player || G.state !== 'play') return;
    if (dist2(h.x, h.y, G.player.x, G.player.y) > 280 * 280) return;
    if (h === G.player) { this.say('loko', text); return; }
    if (this.busy() || G.time - this.last < 2.2) return;
    this.last = G.time;
    if (!h.vp) h.vp = [rand(0.6, 1.6), rand(0.95, 1.25), Math.random() < 0.45];
    const id = this.clip('ped', text, h.vp[2]) || this.clip('thug', text);
    if (id && this.play(id, 0.8)) return;
    this.talk(text, h.vp[0], h.vp[1], 0.8);
  },
  stop() {
    this.gen++; this.queue = [];
    if (this.cur && this.cur.src) try { this.cur.src.stop(); } catch (e) { /* already ended */ }
    this.cur = null;
    if (this.ok()) try { speechSynthesis.cancel(); } catch (e) { /* ignore */ }
  },
};
/* Loko says what he thinks, now and then */
const LOKO_KILL = ['עוד אחד!', 'מי הבא בתור?', 'חה! זה היה קל.', 'אל תיקחו את זה אישית.', 'אני אוהב את העיר הזאת!'];
const LOKO_WANTED = ['שוטרים? יאללה, בואו נשחק!', 'הם שוב רודפים אחריי…', 'סירנות! מוזיקה לאוזניים שלי.'];
function lokoLine(list, chance = 1) {
  if (Math.random() > chance || (G.lokoT || 0) > G.time) return;
  G.lokoT = G.time + 7;
  const t = pick(list);
  say(G.player, t, 1.8);
}

/* ================= side jobs from Menman: steal the Snakes' drugs ================= */
function freeSpot(x, y, r = 16) {
  for (let k = 0; k < 60; k++) {
    const a = k * 2.4, d = k * 9;
    const qx = x + Math.cos(a) * d, qy = y + Math.sin(a) * d;
    if (!pointInSolid(qx, qy, r)) return { x: qx, y: qy };
  }
  return { x, y };
}
function snakeStash() {
  const keys = [...SNAKE_BLOCKS];
  const b = W.blocks.find(q => q.key === pick(keys)) || pick(W.blocks);
  return freeSpot(b.x + b.w / 2 + rand(-60, 60), b.y + b.h / 2 + rand(-60, 60), 20);
}
function buyerSpot(from) {
  for (let t = 0; t < 80; t++) {
    const b = pick(W.blocks);
    if (b.type !== 'generic' || dist(b.x, b.y, from.x, from.y) < 1600) continue;
    return freeSpot(b.x + 14, b.y + b.h / 2, 12);
  }
  return { ...W.poi.garage };
}
function drugBags(m, x, y, n, after) {
  m.d.bags = 0;
  for (let k = 0; k < n; k++) {
    const q = freeSpot(x + Math.cos(k * 2.1) * 30, y + Math.sin(k * 2.1) * 30, 10);
    addPickup(q.x, q.y, 'bag');
    const pk = G.pickups[G.pickups.length - 1];
    pk.drug = true;
    pk.onPick = () => { m.d.bags++; if (after) after(m); };
  }
}
function snakeSquad(m, x, y, n, weapons = ['pistol', 'uzi', 'uzi', 'shotgun']) {
  for (let k = 0; k < n; k++) {
    const q = freeSpot(x + Math.cos(k * 1.7) * 90, y + Math.sin(k * 1.7) * 90, 14);
    const e = enemy(q.x, q.y, { weapon: pick(weapons), hp: 85, maxhp: 85, aggro: false });
    e.ai = { think: rand(0, 1) };
    m.d.enemies.push(e);
  }
}
function chaseCar(m, n = 3) {
  const s = roadSpawn(600, 1100);
  if (!s) return;
  const c = mCar('sedan', s.x, s.y, s.a, { color: '#1f6b2a', ai: { mode: 'chase', speed: 380 } });
  for (let k = 0; k < n; k++) { const e = enemy(c.x, c.y, { weapon: 'uzi', hp: 85, maxhp: 85 }); enterCar(e, c, k === 0); m.d.enemies.push(e); }
}
const JOB_TYPES = {
  stash: {
    title: 'המחסן של הנחשים', pay: [3500, 5000],
    desc: 'הנחשים מחביאים שקי סמים במחסן בשטח שלהם. נכנסים, מנקים, לוקחים את הסחורה ומביאים לקונה.',
    make() {
      const at = snakeStash(), buyer = buyerSpot(at);
      return [
        { cp: true, obj: 'סע למחסן של הנחשים', start(m) { m.d.enemies = []; m.marker = { ...at, r: 90 }; G.radio('menman', 'המחסן שלהם בשטח הירוק. יש שם שומרים, אז תבוא עם משהו גדול.'); }, update: () => near(at.x, at.y, 200) },
        { cp: true, obj: m => `חסל את השומרים וקח את הסחורה (${m.d.bags || 0}/3)`, start(m) {
          m.d.enemies = []; m.marker = null;
          snakeSquad(m, at.x, at.y, 5);
          drugBags(m, at.x, at.y, 3, mm => { if (mm.d.bags === 1) G.radio('menman', 'יפה! עוד שניים ואתה בחוץ.'); });
        }, update: m => m.d.bags >= 3 },
        { obj: 'הבא את הסחורה לקונה של מנמן', start(m) {
          m.marker = { ...buyer, r: 70 };
          chaseCar(m);
          G.radio('menman', 'הנחשים כבר יודעים. יש רכב ירוק אחריך — תיזהר.');
        }, update: () => near(buyer.x, buyer.y, 90) },
      ];
    },
    steps: [['סע למחסן', 'הקו הצהוב מוביל למחסן בשטח של הנחשים (האזור הירוק במפה).'],
      ['חסל את השומרים וקח 3 שקים', 'השקים הלבנים מסומנים על הקרקע — פשוט עבור עליהם. מולוטוב מנקה פינות.'],
      ['הבא לקונה', 'עקוב אחרי הקו הצהוב. רכב של הנחשים ירדוף אחריך — אפשר לירות מתוך הרכב.']],
  },
  van: {
    title: 'הטנדר של הנחשים', pay: [4500, 6000],
    desc: 'טנדר עם משלוח של הנחשים נוסע בעיר. עוצרים אותו, לוקחים את השקים ומביאים לקונה.',
    make() {
      return [
        { cp: true, obj: m => m.d.van ? `עצור את הטנדר (${Math.max(0, Math.round(m.d.van.hp / m.d.van.maxhp * 100))}%)` : 'עצור את הטנדר', start(m) {
          m.d.enemies = [];
          const s = roadSpawn(900, 1600, true) || roadSpawn(500, 2400, false);
          const v = mCar('van', s.x, s.y, s.a, { color: '#1d4a26', ai: { mode: 'traffic', from: s.from, to: s.to, speed: 210 } });
          v.maxhp = v.hp = 260;
          const d = enemy(v.x, v.y, { weapon: 'uzi', hp: 90, maxhp: 90 }); enterCar(d, v);
          const g2 = enemy(v.x, v.y, { weapon: 'shotgun', hp: 90, maxhp: 90 }); enterCar(g2, v, false);
          m.d.enemies.push(d, g2); m.d.van = v;
          G.radio('menman', 'טנדר ירוק כהה. הוא לא יעצור בשבילך — תעצור אותו בכוח.');
        }, update(m) {
          const v = m.d.van;
          m.marker = { x: v.x, y: v.y, r: 46 };
          if (!m.d.flee && near(v.x, v.y, 420)) { m.d.flee = true; v.ai = { mode: 'flee', speed: 360 }; G.toast('הטנדר מנסה לברוח!'); }
          const drv = v.driver;
          if (v.wreck || v.disabled || !drv || !drv.alive) { m.d.at = { x: v.x, y: v.y }; return true; }
          return false;
        } },
        { obj: m => `אסוף את השקים (${m.d.bags || 0}/2)`, start(m) {
          const v = m.d.van, at = m.d.at || { x: v.x, y: v.y };
          if (v && !v.wreck) dismount(v);
          m.marker = null;
          drugBags(m, at.x + 40, at.y + 30, 2, mm => { if (mm.d.bags === 2) setWanted(Math.max(G.wanted, 2)); });
        }, update: m => m.d.bags >= 2 },
        { obj: () => 'הבא את הסחורה לקונה', start(m) { const b = buyerSpot(G.player); m.d.buyer = b; m.marker = { ...b, r: 70 }; }, update: m => near(m.d.buyer.x, m.d.buyer.y, 90) },
      ];
    },
    steps: [['עצור את הטנדר', 'החץ והקו מובילים לטנדר. ירה בו, התנגש בו או חסל את הנהג. טיל מונחה עושה את זה מהר.'],
      ['אסוף 2 שקים', 'השקים נפלו ליד הטנדר.'],
      ['הבא לקונה', 'עקוב אחרי הקו הצהוב. המשטרה כבר שמעה.']],
  },
  deal: {
    title: 'העסקה בנמל', pay: [6500, 9000],
    desc: 'מנמן סגר עסקה עם קונים חדשים בנמל. משהו מריח לא טוב… תבוא חמוש.',
    make() {
      const at = freeSpot(3100 + rand(-200, 200), 4120, 24);
      return [
        { cp: true, obj: 'סע לנקודת המפגש בנמל', start(m) { m.d.enemies = []; m.marker = { ...at, r: 70 }; G.radio('menman', 'הם מחכים ליד המכולות. תהיה נחמד. בהתחלה.'); }, update: () => near(at.x, at.y, 110) },
        { obj: 'חכה לקונים…', start(m) {
          m.d.enemies = [];
          for (let k = 0; k < 2; k++) { const q = freeSpot(at.x + 120 + k * 40, at.y - 40, 14); const e = enemy(q.x, q.y, { weapon: 'pistol', aggro: false }); e.ai = { think: 9 }; m.d.enemies.push(e); }
        }, update: m => m.t > 3.5 },
        { cp: true, obj: m => `זו מלכודת! שרוד את המארב (${alive(m.d.enemies)} נשארו)`, start(m) {
          G.radio('menman', 'זו מלכודת! הם עובדים עם הנחשים!');
          Voice.say('loko', 'ידעתי. אני תמיד יודע.');
          for (const e of m.d.enemies) e.aggro = true;
          snakeSquad(m, at.x, at.y - 40, 5, ['uzi', 'rifle', 'shotgun']);
          for (const e of m.d.enemies) e.aggro = true;
          chaseCar(m, 2);
        }, update: m => alive(m.d.enemies) === 0 },
        { obj: m => `קח את התיק (${m.d.bags || 0}/1)`, start(m) { drugBags(m, at.x + 60, at.y, 1); setWanted(Math.max(G.wanted, 3)); }, update: m => m.d.bags >= 1 },
        { obj: () => G.wanted > 0 ? 'אבד את המשטרה' : 'הבא את התיק למוסך', start(m) { m.marker = { ...W.poi.garage, r: 60 }; }, update: () => G.wanted === 0 && near(W.poi.garage.x, W.poi.garage.y, 80) },
      ];
    },
    steps: [['סע לנמל', 'הקו הצהוב מוביל לנקודת המפגש בין המכולות.'],
      ['חכה לקונים', 'פשוט עמוד ליד הסימון.'],
      ['שרוד את המארב', 'תסתתר מאחורי מכולות. רימונים ומולוטוב עובדים מצוין כאן.'],
      ['קח את התיק', 'התיק על הקרקע ליד המכולות.'],
      ['אבד את המשטרה וחזור למוסך', 'X — מנמן מוריד שני כוכבים. אחר כך עקוב אחרי הקו הצהוב.']],
  },
  rush: {
    title: 'משלוח בוער', pay: [4000, 5500],
    desc: 'חבילה של מנמן צריכה להגיע לקונה עכשיו. יש שעון, ואם מאחרים העסקה מתבטלת. מהיר שמגיע מוקדם מקבל בונוס.',
    make() {
      return [
        { cp: true, obj: m => `קח את החבילה (${m.d.bags || 0}/1)`, start(m) {
          m.d.enemies = [];
          const s = roadSpawn(450, 1000, false) || { x: G.player.x + 300, y: G.player.y, a: 0 };
          const at = freeSpot(s.x, s.y, 12);
          drugBags(m, at.x, at.y, 1);
          m.marker = { ...at, r: 40 };
          const c = freeSpot(at.x + 70, at.y + 40, 34);
          mCar('sport', c.x, c.y, s.a, { color: '#f2c318' });
          G.radio('menman', 'החבילה מחכה לך. השארתי לידה משהו מהיר — אל תתבייש.');
        }, update: m => m.d.bags >= 1 },
        { obj: m => `הבא לקונה לפני שהזמן נגמר · ${Math.max(0, Math.ceil(m.d.left || 0))} שניות`, start(m) {
          const b = buyerSpot(G.player); m.d.buyer = b; m.marker = { ...b, r: 70 };
          m.d.limit = m.d.left = Math.round(dist(G.player.x, G.player.y, b.x, b.y) / 260 + 20);
          m.d.warned = false;
        }, update(m, dt) {
          m.d.left -= dt;
          if (!m.d.warned && m.d.left < 10) { m.d.warned = true; G.radio('menman', 'עשר שניות! תלחץ על הגז!'); }
          if (m.d.left <= 0) { MS.fail('הזמן נגמר — הקונה הלך'); return false; }
          if (!near(m.d.buyer.x, m.d.buyer.y, 90)) return false;
          if (m.d.left > m.d.limit * 0.35) { const bonus = 1000; G.addMoney(bonus); floatText(G.player.x, G.player.y - 30, `בונוס מהירות ‎+${fmtMoney(bonus)}`, '#ffd24a'); }
          return true;
        } },
      ];
    },
    steps: [['קח את החבילה', 'השק הלבן מסומן על הקרקע. לידו מחכה מכונית ספורט צהובה.'],
      ['הבא לקונה בזמן', 'עקוב אחרי הקו הצהוב. מי שמגיע עם יותר משליש מהזמן מקבל בונוס.']],
  },
  turf: {
    title: 'להחזיק את הפינה', pay: [5000, 7000],
    desc: 'מנמן רוצה פינה בשטח של הנחשים. עומדים שם דקה שלמה מול גלים של נחשים, ומנמן איתך.',
    make() {
      const at = snakeStash();
      return [
        { cp: true, obj: 'סע לפינה בשטח של הנחשים', start(m) { m.d.enemies = []; m.marker = { ...at, r: 90 }; G.radio('menman', 'אני מחכה לך בפינה. תביא תחמושת.'); }, update: () => near(at.x, at.y, 160) },
        { cp: true, obj: m => m.d.out > 0 ? `חזור לפינה! (${Math.ceil(8 - m.d.out)})` : `החזק את הפינה · ${Math.max(0, Math.ceil(60 - m.t))} שניות`, start(m) {
          m.d.enemies = []; m.d.wave = 0; m.d.out = 0; m.d.nextWave = 2;
          setCrew(['menman'], null);
          m.marker = { ...at, r: 230 };
          G.radio('menman', 'הם באים! תחזיק איתי את הפינה דקה אחת!');
        }, update(m, dt) {
          if (m.t >= m.d.nextWave && m.t < 52) {
            m.d.wave++; m.d.nextWave += 14;
            for (let k = 0; k < 2 + m.d.wave; k++) {
              const q = roadSpawn(420, 800) || freeSpot(at.x + rand(-500, 500), at.y + rand(-500, 500), 14);
              const e = enemy(q.x, q.y, { weapon: pick(m.d.wave > 2 ? ['uzi', 'shotgun', 'rifle'] : ['pistol', 'uzi']), hp: 85, maxhp: 85 });
              e.ai = { think: rand(0, 1) }; m.d.enemies.push(e);
            }
            if (m.d.wave === 3) chaseCar(m, 2);
            G.toast(`גל ${m.d.wave}!`);
          }
          if (dist(G.player.x, G.player.y, at.x, at.y) > 260) {
            m.d.out += dt;
            if (m.d.out > 8) { MS.fail('עזבת את הפינה'); return false; }
          } else m.d.out = 0;
          return m.t >= 60;
        } },
        { obj: m => `חסל את מי שנשאר (${alive(m.d.enemies)})`, start() { G.radio('menman', 'הפינה שלנו! עכשיו תנקה את השאריות.'); }, update: m => alive(m.d.enemies) === 0 },
      ];
    },
    steps: [['סע לפינה', 'הקו הצהוב מוביל לפינה בשטח הירוק של הנחשים.'],
      ['החזק את הפינה דקה', 'אסור להתרחק מהעיגול יותר מ־8 שניות. מנמן נלחם איתך. רימונים עוזרים מול גלים.'],
      ['חסל את השאריות', 'החץ האדום מראה איפה הם.']],
    done() { setCrew([]); },
  },
};
const Jobs = {
  list: null,
  roll() { this.list = Object.keys(JOB_TYPES).sort(() => Math.random() - 0.5).slice(0, 3).map(k => ({ type: k, pay: Math.round(randi(JOB_TYPES[k].pay[0], JOB_TYPES[k].pay[1]) / 100) * 100 })); },
  open() {
    if (G.mission) { G.toast('קודם תסיים את השליחות הנוכחית'); return; }
    if (!this.list) this.roll();
    G.state = 'jobs'; $('jobs').hidden = false; Snd.ui();
    $('jobList').innerHTML = this.list.map((j, i) => {
      const T = JOB_TYPES[j.type];
      return `<button class="item job" data-job="${i}"><b>${T.title}</b><small>${T.desc}</small><span>${fmtMoney(j.pay)}</span></button>`;
    }).join('');
    Voice.say('menman', pick(['יש לי עבודה בשבילך, אחי.', 'תשמע, הנחשים מרוויחים יותר מדי. בוא נתקן את זה.', 'מה אתה מעדיף היום?']), true);
  },
  close() { $('jobs').hidden = true; if (G.state === 'jobs') G.state = 'play'; Snd.ui(); },
  start(i) {
    const j = this.list[i], T = JOB_TYPES[j.type];
    this.close();
    if (G.wanted > 0) { G.toast('אבד את המשטרה קודם'); return; }
    this.list = null;
    MS.startJob({ title: T.title, sub: 'עבודה של מנמן', reward: j.pay, stages: T.make(), steps: T.steps, job: true,
      done() { if (T.done) T.done(); G.stats.jobs = (G.stats.jobs || 0) + 1; G.radio('menman', pick(['עבודה נקייה. הכסף אצלך.', 'הנחשים יבכו הלילה. יפה!', 'אתה מכונה, אחי.'])); } });
  },
};

/* ================= the casino ================= */
const SLOT_SYMS = [['🍒', 30], ['🍋', 25], ['⭐', 18], ['🔔', 14], ['💎', 8], ['7️⃣', 5]];
const SLOT_PAY = { '7️⃣': 50, '💎': 25, '🔔': 12, '⭐': 8, '🍋': 5, '🍒': 4 };
const RED_NUMS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const Casino = {
  tab: 'slots', bet: 100, busy: false, bj: null, rBet: 'red', rNum: 7,
  open() {
    G.state = 'casino'; $('casino').hidden = false; Snd.ui();
    this.render();
    { const t = pick(['ברוכים הבאים לקזינו המרינה. בהצלחה!', 'הבית תמיד מנצח. כמעט תמיד.']); const id = Voice.clip('dealer', t); if (!(Voice.can() && id && Voice.play(id, 0.9, true))) { Voice.stop(); Voice.talk(t, 1.05, 1, 0.9, true); } }
  },
  close() { if (this.busy) return; $('casino').hidden = true; if (G.state === 'casino') G.state = 'play'; Snd.ui(); G.persist(); },
  pay(n) { if (n > 0) { G.addMoney(n); Snd.cash(); } },
  take() { if (G.money < this.bet) { this.msg('אין מספיק כסף להימור הזה', 'bad'); return false; } G.money -= this.bet; return true; },
  msg(t, cls = '') { const e = $('csMsg'); e.textContent = t; e.className = cls; },
  roll() { let r = Math.random() * 100; for (const [s, w] of SLOT_SYMS) { if ((r -= w) < 0) return s; } return '🍒'; },
  render() {
    $('csMoney').textContent = fmtMoney(G.money);
    for (const b of document.querySelectorAll('#csTabs button')) b.classList.toggle('on', b.dataset.tab === this.tab);
    for (const b of document.querySelectorAll('#csBets button')) { b.classList.toggle('on', +b.dataset.bet === this.bet); b.disabled = this.busy; }
    const el = $('csGame');
    if (this.tab === 'slots') {
      el.innerHTML = `<div class="reels"><i>🍒</i><i>💎</i><i>7️⃣</i></div><button class="btn" id="csSpin">סובב · ${fmtMoney(this.bet)}</button>
        <p class="tbl">3 זהים: 7️⃣ ×50 · 💎 ×25 · 🔔 ×12 · ⭐ ×8 · 🍋 ×5 · 🍒 ×4. שתי 🍒 ×2, דובדבן אחד מחזיר חצי.</p>`;
      $('csSpin').onclick = () => this.spin();
    } else if (this.tab === 'roul') {
      const opt = (k, t) => `<button data-rb="${k}" class="${this.rBet === k ? 'on' : ''}">${t}</button>`;
      el.innerHTML = `<div class="wheel" id="rWheel">?</div>
        <div class="rbets">${opt('red', 'אדום ×2')}${opt('black', 'שחור ×2')}${opt('even', 'זוגי ×2')}${opt('odd', 'אי־זוגי ×2')}${opt('num', 'מספר ×36')}</div>
        <div class="rnum" ${this.rBet === 'num' ? '' : 'hidden'}><button data-rn="-1">−</button><b>${this.rNum}</b><button data-rn="1">+</button></div>
        <button class="btn" id="rSpin">סובב את הרולטה · ${fmtMoney(this.bet)}</button>`;
      el.querySelectorAll('[data-rb]').forEach(b => b.onclick = () => { if (!this.busy) { this.rBet = b.dataset.rb; this.render(); } });
      el.querySelectorAll('[data-rn]').forEach(b => b.onclick = () => { this.rNum = (this.rNum + +b.dataset.rn + 37) % 37; this.render(); });
      $('rSpin').onclick = () => this.spinRoulette();
    } else {
      const bj = this.bj;
      const hand = (cards, hide) => cards.map((c, i) => hide && i === 1 ? '<i class="card back">🂠</i>' : `<i class="card ${c.s === '♥' || c.s === '♦' ? 'red' : ''}">${c.r}${c.s}</i>`).join('');
      if (!bj || bj.over) {
        el.innerHTML = `${bj ? `<div class="bj"><div><small>הדילר · ${this.total(bj.d)}</small>${hand(bj.d)}</div><div><small>אתה · ${this.total(bj.p)}</small>${hand(bj.p)}</div></div>` : '<p class="tbl">בלאק ג׳ק: מתקרבים ל־21 בלי לעבור. הדילר עוצר ב־17. בלאק ג׳ק משלם 3:2.</p>'}
          <button class="btn" id="bjDeal">חלק קלפים · ${fmtMoney(this.bet)}</button>`;
        $('bjDeal').onclick = () => this.deal();
      } else {
        el.innerHTML = `<div class="bj"><div><small>הדילר</small>${hand(bj.d, true)}</div><div><small>אתה · ${this.total(bj.p)}</small>${hand(bj.p)}</div></div>
          <div class="row"><button class="btn" id="bjHit">עוד קלף</button><button class="btn alt" id="bjStand">מספיק</button>${bj.p.length === 2 && G.money >= bj.bet ? '<button class="btn alt" id="bjDbl">הכפל</button>' : ''}</div>`;
        $('bjHit').onclick = () => this.hit(); $('bjStand').onclick = () => this.stand();
        if ($('bjDbl')) $('bjDbl').onclick = () => { G.money -= bj.bet; bj.bet *= 2; bj.p.push(this.card()); this.stand(); };
      }
    }
  },
  spin() {
    if (this.busy || !this.take()) return;
    this.busy = true; this.render();
    const reels = [...document.querySelectorAll('.reels i')], res = [this.roll(), this.roll(), this.roll()];
    let t = 0;
    const iv = setInterval(() => {
      t += 70;
      reels.forEach((r, i) => { if (t < 600 + i * 380) r.textContent = this.roll(); else r.textContent = res[i]; });
      if (t % 140 === 0) Snd.click();
      if (t >= 600 + 2 * 380) {
        clearInterval(iv); this.busy = false;
        let win = 0;
        if (res[0] === res[1] && res[1] === res[2]) win = this.bet * SLOT_PAY[res[0]];
        else { const ch = res.filter(s => s === '🍒').length; win = ch === 2 ? this.bet * 2 : ch === 1 ? Math.floor(this.bet / 2) : 0; }
        this.pay(win);
        this.render();
        document.querySelectorAll('.reels i').forEach((r, i) => r.textContent = res[i]);
        if (win >= this.bet * 8) { this.msg(`ג׳קפוט! זכית ב־${fmtMoney(win)}`, 'win'); Voice.say('loko', 'ג׳קפוט! אני עשיר!', true); Snd.alarm(); }
        else this.msg(win > this.bet ? `זכית ב־${fmtMoney(win)}` : win > 0 ? `דובדבן — קיבלת ${fmtMoney(win)} בחזרה` : 'לא הפעם', win > this.bet ? 'win' : '');
      }
    }, 70);
  },
  spinRoulette() {
    if (this.busy || !this.take()) return;
    this.busy = true; this.render();
    const n = randi(0, 36);
    let t = 0;
    const iv = setInterval(() => {
      t += 80;
      const show = t < 1700 ? randi(0, 36) : n;
      const w = $('rWheel'); if (w) { w.textContent = show; w.className = 'wheel ' + (show === 0 ? 'green' : RED_NUMS.has(show) ? 'red' : 'black'); }
      if (t < 1700 && t % 160 === 0) Snd.click();
      if (t >= 1700) {
        clearInterval(iv); this.busy = false;
        const red = RED_NUMS.has(n), b = this.rBet;
        let win = 0;
        if (n !== 0 && ((b === 'red' && red) || (b === 'black' && !red) || (b === 'even' && n % 2 === 0) || (b === 'odd' && n % 2 === 1))) win = this.bet * 2;
        if (b === 'num' && n === this.rNum) win = this.bet * 36;
        this.pay(win); this.render();
        const w2 = $('rWheel'); w2.textContent = n; w2.className = 'wheel ' + (n === 0 ? 'green' : red ? 'red' : 'black');
        this.msg(win ? `יצא ${n}! זכית ב־${fmtMoney(win)}` : `יצא ${n}. לא הפעם`, win ? 'win' : '');
        if (b === 'num' && win) Voice.say('loko', 'בדיוק המספר שלי!', true);
      }
    }, 80);
  },
  card() { const r = pick(['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']); return { r, s: pick(['♠', '♥', '♦', '♣']) }; },
  total(h) { let t = 0, a = 0; for (const c of h) { if (c.r === 'A') { a++; t += 11; } else t += /[JQK]/.test(c.r) ? 10 : +c.r; } while (t > 21 && a) { t -= 10; a--; } return t; },
  deal() {
    if (!this.take()) return;
    this.bj = { p: [this.card(), this.card()], d: [this.card(), this.card()], bet: this.bet, over: false };
    if (this.total(this.bj.p) === 21) return this.finish();
    this.msg(''); this.render();
  },
  hit() { const bj = this.bj; bj.p.push(this.card()); Snd.click(); if (this.total(bj.p) > 21) return this.finish(); this.render(); },
  stand() { const bj = this.bj; while (this.total(bj.d) < 17) bj.d.push(this.card()); this.finish(); },
  finish() {
    const bj = this.bj, p = this.total(bj.p), d = this.total(bj.d);
    bj.over = true;
    let win = 0, t;
    if (p > 21) t = 'עברת את 21. הדילר לוקח';
    else if (p === 21 && bj.p.length === 2 && !(d === 21 && bj.d.length === 2)) { win = Math.floor(bj.bet * 2.5); t = 'בלאק ג׳ק!'; }
    else if (d > 21 || p > d) { win = bj.bet * 2; t = 'ניצחת את הדילר'; }
    else if (p === d) { win = bj.bet; t = 'תיקו — הכסף חוזר'; }
    else t = 'הדילר ניצח';
    this.pay(win); this.render();
    this.msg(win > bj.bet ? `${t} · +${fmtMoney(win - bj.bet)}` : t, win > bj.bet ? 'win' : win ? '' : 'bad');
  },
};

/* ================= the phone ================= */
const Phone = {
  open() {
    if (G.state !== 'play' || G.dlg.active) return;
    G.state = 'phone'; $('phone').hidden = false; Snd.ui();
    $('phVoice').textContent = Voice.on ? 'קולות: פועלים' : 'קולות: כבויים';
    $('phJobs').disabled = !!G.mission;
  },
  close() { $('phone').hidden = true; if (G.state === 'phone') G.state = 'play'; },
  go(x, y, name) { G.waypoint = { x, y }; this.close(); G.toast(`הקו הסגול מוביל ל${name}`); },
};

/* ================= per-frame update, drawing and start ================= */
function startExtras(s) {
  G.medkits = s && s.medkits != null ? s.medkits : 1;
  G.molo = s && s.molo != null ? s.molo : 2;
  G.fires = []; G.flames = []; G.slashes = [];
  for (const sp of W.medSpots) { sp.pk = null; sp.cool = 0; }
}
// safety net: a body whose position turns non-finite goes back to its last good spot
function keepFinite(o) {
  if (isFinite(o.x) && isFinite(o.y) && isFinite(o.vx || 0) && isFinite(o.vy || 0)) { o._gx = o.x; o._gy = o.y; return; }
  if (o._gx === undefined) { o._gx = G.player._gx || 0; o._gy = G.player._gy || 0; }
  o.x = o._gx; o.y = o._gy; o.vx = 0; o.vy = 0;
  if ('mvx' in o) { o.mvx = 0; o.mvy = 0; }
  if (!isFinite(o.a)) o.a = 0;
}

function updateExtras(dt) {
  keepFinite(G.player);
  for (const h of G.humans) keepFinite(h);
  for (const c of G.cars) keepFinite(c);
  if (!isFinite(G.cam.x) || !isFinite(G.cam.y)) { G.cam.x = G.player.x; G.cam.y = G.player.y; }
  if (!isFinite(G.cam.zoom) || G.cam.zoom <= 0) G.cam.zoom = 1;
  updateFlames(dt);
  updateFires(dt);
  const S = slashes();
  for (let i = S.length - 1; i >= 0; i--) { S[i].t -= dt; if (S[i].t <= 0) S.splice(i, 1); }
  // medkits and vests come back after a while
  for (const sp of W.medSpots) {
    if (sp.pk && G.pickups.includes(sp.pk)) continue;
    if (sp.pk) { sp.pk = null; sp.cool = 120; }
    if (sp.cool > 0) { sp.cool -= dt; continue; }
    if (inView(sp.x, sp.y, 40)) continue;
    addPickup(sp.x, sp.y, sp.kind, sp.kind === 'armor' ? 50 : 50);
    sp.pk = G.pickups[G.pickups.length - 1]; sp.pk.life = 1e9;
  }
  // Loko comments on the police
  if (G.wanted > (G.lastWanted || 0) && G.wanted >= 2) lokoLine(LOKO_WANTED, 0.6);
  G.lastWanted = G.wanted;
}
function drawExtrasLow(ctx) {
  // flame stream
  for (const f of flames()) {
    const k = 1 - f.life / f.max;
    ctx.globalAlpha = 0.85 * (1 - k * 0.6);
    ctx.fillStyle = k < 0.25 ? '#fff4b0' : k < 0.6 ? '#ff9a2a' : '#d2401a';
    ctx.beginPath(); ctx.arc(f.x, f.y, 5 + k * 16, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // bat swings
  for (const s of slashes()) {
    ctx.strokeStyle = `rgba(255,255,255,${s.t * 5})`; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(s.x, s.y, 36, s.a - 1, s.a + 1); ctx.stroke();
  }
  // molotovs in the air
  for (const g of G.grenades) if (g.molotov) {
    ctx.fillStyle = '#6a8a3a'; ctx.beginPath(); ctx.arc(g.x, g.y, 4.5, 0, TAU); ctx.fill();
    ctx.fillStyle = Math.random() < 0.5 ? '#ffd27a' : '#ff7a2a'; ctx.beginPath(); ctx.arc(g.x + 3, g.y - 4, 3, 0, TAU); ctx.fill();
  }
}
/* health bars over hurt enemies */
function drawHealthBars(ctx) {
  for (const h of G.humans) {
    if (!h.alive || h.inCar || h === G.player || h.boss || h.hp >= h.maxhp || !inView(h.x, h.y)) continue;
    const hostile = hostileToP(h), crew = h.team === 'crew';
    if (!hostile && !crew) continue;
    const w = 26, k = clamp(h.hp / h.maxhp, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(h.x - w / 2 - 1, h.y - 25, w + 2, 5);
    ctx.fillStyle = crew ? '#4fd16a' : k > 0.5 ? '#ff5a5a' : '#ff2a3a'; ctx.fillRect(h.x - w / 2, h.y - 24, w * k, 3);
  }
}
function extraLights(L) {
  for (const f of fires()) if (inView(f.x, f.y, 200)) L(f.x, f.y, f.r * 2.4, 0.9);
}
function extraGlow(glow, spr) {
  for (const f of fires()) if (inView(f.x, f.y, 200)) glow(spr, f.x, f.y, f.r * 2, 0.35 + Math.random() * 0.15);
}
