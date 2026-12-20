'use strict';
/* actors.js — people, cars, bullets, police, AI and effects */

const WEAP = {
  pistol: { name: 'אקדח', dmg: 26, rate: 0.24, spread: 0.035, mag: 12, reload: 1.0, speed: 1500, range: 900, pellets: 1, snd: 'pistol', shake: 0.12, len: 8 },
  uzi: { name: 'עוזי', dmg: 14, rate: 0.075, spread: 0.1, mag: 32, reload: 1.3, speed: 1500, range: 760, pellets: 1, snd: 'uzi', shake: 0.08, len: 11 },
  shotgun: { name: 'שוטגן', dmg: 14, rate: 0.72, spread: 0.19, mag: 6, reload: 1.5, speed: 1300, range: 460, pellets: 8, snd: 'shotgun', shake: 0.35, len: 15 },
  rifle: { name: 'רובה סער', dmg: 32, rate: 0.1, spread: 0.045, mag: 30, reload: 1.5, speed: 1800, range: 1100, pellets: 1, snd: 'rifle', shake: 0.14, len: 17 },
  magnum: { name: 'מגנום', dmg: 64, rate: 0.5, spread: 0.02, mag: 7, reload: 1.3, speed: 1900, range: 1000, pellets: 1, snd: 'magnum', shake: 0.3, len: 10 },
  sniper: { name: 'רובה צלפים', dmg: 170, rate: 1.15, spread: 0.004, mag: 5, reload: 2.0, speed: 2900, range: 1800, pellets: 1, snd: 'sniper', shake: 0.45, len: 23, scope: true },
  mg: { name: 'מקלע כבד', dmg: 21, rate: 0.065, spread: 0.12, mag: 100, reload: 3.0, speed: 1650, range: 950, pellets: 1, snd: 'rifle', shake: 0.1, len: 19 },
  rpg: { name: 'מטול טילים', dmg: 0, rate: 1.3, spread: 0.01, mag: 1, reload: 1.8, speed: 760, range: 1150, pellets: 1, snd: 'rocket', shake: 0.55, len: 21, rocket: true },
};
const WEAP_ORDER = ['pistol', 'magnum', 'uzi', 'shotgun', 'rifle', 'sniper', 'mg', 'rpg'];
const WEAP_SHORT = { pistol: 'אקדח', magnum: 'מגנום', uzi: 'עוזי', shotgun: 'שוטגן', rifle: 'רובה', sniper: 'צלף', mg: 'מקלע', rpg: 'טילים' };

const SKINS = {
  loko: { shirt: '#17171b', pants: '#2f4a7a', skin: '#e8c2a0', hair: '#2a1a12', hat: '#d3202f', hatType: 'bandana' },
  S: { shirt: '#24365e', pants: '#24242a', skin: '#a8714a', hair: '#111', hat: '#121212', hatType: 'cap', glasses: true },
  menman: { shirt: '#e5b521', pants: '#3a3a3a', skin: '#c99367', hair: '#1a1209', hatType: 'curls', chain: true },
  juju: { shirt: '#f1f0ea', pants: '#e4e2da', skin: '#8a5a3a', hair: '#0d0d0d', hatType: 'slick', glasses: true, chain: true },
  cop: { shirt: '#2b4f8f', pants: '#1e2c48', skin: '#d9ad8a', hair: '#222', hat: '#16213b', hatType: 'cap' },
  swat: { shirt: '#2a2d33', pants: '#22252a', skin: '#c79b7a', hair: '#222', hat: '#121417', hatType: 'helmet' },
  snake: { shirt: '#2f8f3f', pants: '#1f2a1f', skin: '#c48e66', hair: '#160f08', hat: '#1b5e24', hatType: 'bandana' },
  guard: { shirt: '#55585e', pants: '#2a2b2e', skin: '#d0a07c', hair: '#2a2a2a', hat: '#25262a', hatType: 'cap' },
  golan: { shirt: '#1e2c48', pants: '#111a2c', skin: '#e0b48f', hair: '#444', hat: '#0c142a', hatType: 'cap', chain: false },
  nachash: { shirt: '#0f3d1a', pants: '#0b1d0e', skin: '#cfa27c', hair: '#000', hatType: 'bald', tattoo: true },
  dirty: { shirt: '#3b3f4a', pants: '#1e2c48', skin: '#d4a684', hair: '#222', hat: '#1b1d22', hatType: 'cap' },
};
const CIV_SHIRTS = ['#c0392b', '#2980b9', '#27ae60', '#8e44ad', '#e67e22', '#ecf0f1', '#16a085', '#d35400', '#7f8c8d', '#f1c40f', '#e84393', '#6c5ce7'];
const CIV_SKIN = ['#f0c8a0', '#d9a77f', '#b07850', '#8a5a3a', '#e8bc96', '#6e4a30'];
function civSkin() {
  return { shirt: pick(CIV_SHIRTS), pants: pick(['#2c3e50', '#34495e', '#3d3d3d', '#5d4037', '#1e3a5f', '#7b6a58']), skin: pick(CIV_SKIN),
    hair: pick(['#1a1209', '#3b2a1a', '#6b4a2a', '#111', '#c9a26b', '#8a8a8a']), hatType: pick(['hair', 'hair', 'hair', 'cap', 'long']), hat: pick(['#222', '#a33', '#235', '#eee']) };
}

/* ---------------- humans ---------------- */
function mkHuman(o) {
  const h = Object.assign({
    kind: 'h', x: 0, y: 0, vx: 0, vy: 0, mvx: 0, mvy: 0, a: 0, r: 11, hp: 100, maxhp: 100, armor: 0,
    team: 'civ', ctrl: 'civ', alive: true, weapon: null, mag: 0, cool: 0, reloadT: 0, walk: 0, moveAmt: 0, flash: 0,
    speed: 120, skin: null, aggro: false, ai: { think: 0 }, inCar: null, deadT: 0, acc: 1, sight: 520, mission: false,
  }, o);
  if (!h.skin) h.skin = civSkin();
  if (h.weapon && !h.mag) h.mag = WEAP[h.weapon].mag;
  G.humans.push(h);
  return h;
}
const isP = h => h === G.player || h.team === 'crew';
function hostileToP(h) {
  if (!h.alive || isP(h) || h.team === 'civ') return false;
  if (h.team === 'cop') return G.wanted > 0 || h.dirty;
  return h.aggro;
}

function startReload(h) {
  if (h.reloadT > 0 || !h.weapon) return;
  const w = WEAP[h.weapon];
  if (h.mag >= w.mag) return;
  if (h === G.player && G.inv[h.weapon].ammo <= 0) return;
  h.reloadT = w.reload * (h === G.player ? 1 - 0.18 * Perks.r('hands') : 1);
  if (h === G.player) Snd.click();
}
function finishReload(h) {
  const w = WEAP[h.weapon];
  if (h === G.player) {
    const inv = G.inv[h.weapon];
    const take = Math.min(w.mag - h.mag, inv.ammo);
    inv.ammo -= take; h.mag += take;
  } else h.mag = w.mag;
}

function fire(h, ang, fromCar) {
  const w = WEAP[h.weapon];
  if (!w || h.cool > 0 || h.reloadT > 0) return false;
  if (w.melee) { if (fromCar) return false; h.cool = w.rate; meleeSwing(h, ang); return true; }
  if (h.mag <= 0) { startReload(h); return false; }
  h.mag--;
  h.cool = w.rate * (h.rateMul || 1);
  if (w.flame) { flameShot(h, ang, fromCar); if (h === G.player) { G.noise = { x: h.x, y: h.y, t: 0.3, p: true }; onPlayerShot(); } if (h.mag <= 0) startReload(h); return true; }
  const off = fromCar ? 20 : 14 + w.len * 0.6;
  const mx = h.x + Math.cos(ang) * off, my = h.y + Math.sin(ang) * off;
  const p = isP(h);
  const dmgMul = (h === G.player && G.rageT > 0 ? 2.2 : 1) * (h.dmgMul || 1);
  for (let k = 0; k < w.pellets; k++) {
    const a = ang + (Math.random() - 0.5) * 2 * w.spread * (h.acc || 1) * (h === G.player ? 1 - 0.15 * Perks.r('eye') : 1);
    const sp = w.speed * (w.pellets > 1 ? rand(0.85, 1.1) : 1);
    G.bullets.push({ x: mx, y: my, px: mx, py: my, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg: w.dmg * dmgMul, owner: h, p, life: w.range / sp, real: h === G.player, boom: !!w.rocket, heavy: w.dmg >= 60, homing: !!w.homing });
  }
  G.flashes.push({ x: mx, y: my, t: 0.06, r: 90 });
  h.kickT = G.time;
  addP({ x: mx, y: my, vx: 0, vy: 0, life: 0.05, size: 10 + w.len * 0.5, color: '#ffe38a', type: 'flash', a: ang });
  if (!fromCar) addP({ x: h.x, y: h.y, vx: Math.cos(ang + 1.6) * rand(60, 120), vy: Math.sin(ang + 1.6) * rand(60, 120), life: 0.5, size: 2.5, color: '#d6b04a', type: 'shell', drag: 4 });
  Snd.shot(w.snd, h.x, h.y);
  if (h === G.player) {
    G.trauma = Math.min(1, G.trauma + w.shake);
    G.noise = { x: h.x, y: h.y, t: 0.3, p: true };
    onPlayerShot();
  } else G.noise = G.noise || { x: h.x, y: h.y, t: 0.2 };
  if (h.mag <= 0) startReload(h);
  return true;
}

function updateHumanWeapon(h, dt) {
  if (h.cool > 0) h.cool -= dt;
  if (h.reloadT > 0) { h.reloadT -= dt; if (h.reloadT <= 0) { h.reloadT = 0; finishReload(h); } }
}

function damage(h, amt, src, dx = 0, dy = 0) {
  if (!h.alive || h.down || h.god) return;
  if (h === G.player) {
    if (G.debugGod) return;
    if (h.armor > 0) { const ab = Math.min(h.armor, amt * 0.65); h.armor -= ab; amt -= ab; }
    G.hurt = 0.35; G.trauma = Math.min(1, G.trauma + 0.18); G.regenT = 5;
  }
  if (h.boss && h.armor > 0) { const ab = Math.min(h.armor, amt * 0.6); h.armor -= ab; amt -= ab; }
  h.hp -= amt; h.flash = 0.1;
  h.vx += dx * 60; h.vy += dy * 60;
  addP({ x: h.x, y: h.y, vx: dx * 90 + rand(-40, 40), vy: dy * 90 + rand(-40, 40), life: 0.4, size: 3, color: '#8a1010', type: 'blood', drag: 5 });
  if (src && isP(src) && !isP(h)) {
    if (h.team === 'civ') h.ai.panic = 6;
    else if (!h.aggro && h.team !== 'cop') { h.aggro = true; alertNear(h, 420); }
    if (h.team === 'cop' && !h.dirty) setWanted(Math.max(G.wanted, 1));
    if (src === G.player) G.rage = Math.min(100, G.rage + amt * 0.08);
  }
  if (h.hp <= 0) {
    if (h.team === 'crew') { h.hp = 0; h.down = true; h.downT = 7; G.toast(`${h.name} נפגע!`); return; }
    kill(h, src);
  }
}
function alertNear(h, r) {
  for (const o of G.humans) if (o.alive && o.team === h.team && o !== h && dist2(o.x, o.y, h.x, h.y) < r * r) o.aggro = true;
}
function kill(h, src) {
  h.alive = false; h.hp = 0; h.deadT = 0;
  if (h.inCar) leaveCarInstant(h);
  G.decals.push({ x: h.x + rand(-4, 4), y: h.y + rand(-4, 4), r: rand(12, 20), t: 'blood' });
  if (G.decals.length > 140) G.decals.shift();
  for (let i = 0; i < 8; i++) addP({ x: h.x, y: h.y, vx: rand(-120, 120), vy: rand(-120, 120), life: 0.5, size: 3, color: '#7a0d0d', type: 'blood', drag: 6 });
  if (h === G.player) { G.onPlayerDeath(); return; }
  const byP = src && isP(src);
  if (byP) {
    G.stats.kills++;
    if (src === G.player) {
      G.rage = Math.min(100, G.rage + 14);
      if (G.rageT > 0) G.player.hp = Math.min(G.player.maxhp, G.player.hp + 12);
      G.hitStop = 0.045;
      if (h.team !== 'civ') lokoLine(LOKO_KILL, 0.2);
    }
    if (h.team === 'civ') {
      G.civKills.push(G.clock);
      G.civKills = G.civKills.filter(t => G.clock - t < 40);
      setWanted(Math.max(G.wanted, G.civKills.length >= 3 ? 2 : 1));
    }
    if (src === G.player && h.team !== 'civ') Perks.gain(h.boss ? 120 : 12);
    // a streak: kills less than 4 seconds apart pay a little extra
    if (src === G.player && h.team !== 'civ') {
      G.combo = G.time - (G.comboT ?? -99) < 4 ? (G.combo || 1) + 1 : 1; G.comboT = G.time;
      if (G.combo >= 2) {
        const bonus = Math.min(5, G.combo) * 40;
        G.addMoney(bonus); Perks.gain(4 * G.combo);
        floatText(h.x, h.y - 34, `רצף ×${G.combo} ‎+${fmtMoney(bonus)}`, '#ffd24a');
      }
    }
    if (h.team === 'cop' && !h.dirty) { G.stats.cops++; G.copKills++; setWanted(Math.min(5, Math.max(G.wanted, 2) + (G.copKills % 3 === 0 ? 1 : 0))); }
  }
  // drops
  if (!h.noDrop) {
    if (h.team !== 'civ' || Math.random() < 0.5) addPickup(h.x + rand(-8, 8), h.y + rand(-8, 8), 'cash', h.team === 'civ' ? randi(5, 40) : randi(30, 140));
    if (h.weapon && h.team !== 'civ' && Math.random() < 0.45) addPickup(h.x + rand(-10, 10), h.y + rand(-10, 10), 'ammo', 0, h.weapon);
    if (Math.random() < 0.06) addPickup(h.x, h.y + 10, 'health', 25);
  }
  if (h.onDeath) h.onDeath(h, src);
}

/* ---------------- pickups ---------------- */
function addPickup(x, y, kind, amount = 0, weapon = null) {
  G.pickups.push({ x, y, kind, amount, weapon, t: rand(0, 6), life: kind === 'bag' || kind === 'package' ? 1e9 : 40 });
}
function updatePickups(dt) {
  const p = G.player;
  for (let i = G.pickups.length - 1; i >= 0; i--) {
    const k = G.pickups[i];
    k.t += dt; k.life -= dt;
    if (k.life <= 0) { G.pickups.splice(i, 1); continue; }
    const px = p.inCar ? p.inCar.x : p.x, py = p.inCar ? p.inCar.y : p.y;
    if (!p.alive || dist2(px, py, k.x, k.y) > (p.inCar ? 40 * 40 : 26 * 26)) continue;
    if (k.kind === 'cash') {
      const amt = Math.round(k.amount * (1 + 0.12 * Perks.r('pocket')));
      G.addMoney(amt); Snd.cash(); floatText(k.x, k.y, '+' + fmtMoney(amt), '#7dff7a');
      Perks.gain(Math.min(60, amt / 25));
    }
    else if (k.kind === 'health') { if (p.hp >= p.maxhp) continue; p.hp = Math.min(p.maxhp, p.hp + k.amount); Snd.pick(); floatText(k.x, k.y, '+בריאות', '#ff8080'); }
    else if (k.kind === 'armor') { p.armor = Math.min(100, p.armor + k.amount); Snd.pick(); floatText(k.x, k.y, '+שריון', '#80c0ff'); }
    else if (k.kind === 'ammo') {
      const w = k.weapon && G.inv[k.weapon].owned ? k.weapon : p.weapon;
      if (!w) continue;
      G.inv[w].ammo += WEAP[w].mag; Snd.pick(); floatText(k.x, k.y, '+תחמושת', '#ffd27a');
    } else if (k.kind === 'bag') { Snd.cash(); if (k.onPick) k.onPick(k); floatText(k.x, k.y, 'שלל!', '#ffe14a'); }
    else if (k.kind === 'package') {
      G.save.packages.push(k.id); G.addMoney(1000); Snd.cash(); G.banner('חבילה נסתרת!', `${G.save.packages.length}/10 · ‎+$1,000`); G.persist();
    }
    G.pickups.splice(i, 1);
  }
}

/* ---------------- particles ---------------- */
function addP(o) {
  if (G.parts.length > 700) G.parts.shift();
  o.max = o.life; G.parts.push(o);
}
function floatText(x, y, text, color) { addP({ x, y, vx: 0, vy: -40, life: 1.3, size: 16, color, type: 'text', text }); }
function updateParts(dt) {
  for (let i = G.parts.length - 1; i >= 0; i--) {
    const p = G.parts[i];
    p.life -= dt;
    if (p.life <= 0) { G.parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.drag) { p.vx *= 1 - Math.min(1, p.drag * dt); p.vy *= 1 - Math.min(1, p.drag * dt); }
    if (p.grow) p.size += p.grow * dt;
  }
}
function drawParts(ctx) {
  for (const p of G.parts) {
    const k = p.life / p.max;
    if (p.type === 'smoke') { ctx.globalAlpha = k * 0.45; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill(); }
    else if (p.type === 'ring') { ctx.globalAlpha = k * 0.55; ctx.strokeStyle = '#d4e2ff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - k), 0, TAU); ctx.stroke(); }
    else if (p.type === 'fire') { ctx.globalAlpha = k; ctx.fillStyle = k > 0.6 ? '#fff2a8' : k > 0.3 ? '#ff9a2a' : '#c0391a'; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.6 + k * 0.6), 0, TAU); ctx.fill(); }
    else if (p.type === 'flash') {
      ctx.globalAlpha = 1; ctx.fillStyle = p.color; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
      ctx.beginPath(); ctx.moveTo(0, -p.size * 0.35); ctx.lineTo(p.size, 0); ctx.lineTo(0, p.size * 0.35); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, p.size * 0.3, 0, TAU); ctx.fill(); ctx.restore();
    } else if (p.type === 'text') {
      ctx.globalAlpha = Math.min(1, k * 2); ctx.font = `bold ${p.size}px Rubik, sans-serif`; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillText(p.text, p.x + 1.5, p.y + 1.5); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y);
    } else { ctx.globalAlpha = Math.min(1, k * 2); ctx.fillStyle = p.color; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
  }
  ctx.globalAlpha = 1;
}

/* ---------------- explosions ---------------- */
function explode(x, y, r = 140, dmg = 130, src = null) {
  Snd.boom(x, y, 1);
  G.trauma = Math.min(1, G.trauma + clamp(1 - dist(x, y, G.player.x, G.player.y) / 900, 0, 1) * 0.9);
  G.flashes.push({ x, y, t: 0.35, r: 420 });
  for (let i = 0; i < 26; i++) { const a = rand(0, TAU), s = rand(40, 260); addP({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.4, 0.9), size: rand(8, 18), type: 'fire', drag: 3 }); }
  for (let i = 0; i < 16; i++) { const a = rand(0, TAU), s = rand(20, 90); addP({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(1.2, 2.4), size: rand(12, 22), color: '#2a2a2a', type: 'smoke', drag: 1.5, grow: 14 }); }
  for (let i = 0; i < 12; i++) { const a = rand(0, TAU), s = rand(150, 380); addP({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.3, 0.7), size: 3, color: '#ffd27a', type: 'spark', drag: 2 }); }
  G.decals.push({ x, y, r: r * 0.45, t: 'scorch' });
  if (r >= 130) ignite(x, y, r * 0.3, src, 3.5, true);
  for (const h of G.humans) {
    if (!h.alive || h.inCar) continue;
    const d = dist(x, y, h.x, h.y);
    if (d < r) { const k = 1 - d / r; damage(h, dmg * k, src, (h.x - x) / (d || 1) * 4 * k, (h.y - y) / (d || 1) * 4 * k); }
  }
  for (const c of G.cars) {
    const d = dist(x, y, c.x, c.y);
    if (d < r * 1.2 && d > 1) { const k = 1 - d / (r * 1.2); damageCar(c, dmg * 1.4 * k, src); c.vx += (c.x - x) / d * 260 * k; c.vy += (c.y - y) / d * 260 * k; }
  }
  if (G.heli && dist(x, y, G.heli.x, G.heli.y) < r) G.heli.hp -= dmg;
  for (const s of W.barrels) if (!s.dead && !s.fuse && dist(x, y, s.x + s.w / 2, s.y + s.h / 2) < r) { s.fuse = rand(0.12, 0.3); s.src = src; }
}
function hitBarrel(s, dmg, src) {
  if (s.dead) return;
  s.hp -= dmg; s.src = src;
  addP({ x: s.x + s.w / 2, y: s.y + s.h / 2, vx: rand(-60, 60), vy: rand(-60, 60), life: 0.25, size: 2, color: '#ffe0a0', type: 'spark' });
  if (s.hp <= 0 && !s.fuse) s.fuse = 0.05;
}
function updateBarrels(dt) {
  for (const s of W.barrels) {
    if (s.dead || !s.fuse) continue;
    s.fuse -= dt;
    if (Math.random() < 0.5) addP({ x: s.x + s.w / 2, y: s.y, vx: rand(-20, 20), vy: rand(-60, -20), life: 0.4, size: 6, type: 'fire' });
    if (s.fuse <= 0) {
      removeSolid(s);
      const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
      explode(cx, cy, s.draw === 'pump' ? 190 : 150, 150, s.src || null);
      if (s.src && isP(s.src) && !G.mission) setWanted(Math.max(G.wanted, 1));
      s.respawn = 180;
    }
  }
  for (const s of W.barrels) if (s.dead && s.respawn > 0) { s.respawn -= dt; if (s.respawn <= 0 && !inView(s.x, s.y, 100)) { s.dead = false; s.fuse = 0; s.hp = s.draw === 'pump' ? 60 : 30; addSolid(s); } }
}

/* ---------------- grenades ---------------- */
function throwGrenade(h, tx, ty) {
  const d = Math.min(dist(h.x, h.y, tx, ty), 420), a = Math.atan2(ty - h.y, tx - h.x);
  G.grenades.push({ x: h.x + Math.cos(a) * 16, y: h.y + Math.sin(a) * 16, vx: Math.cos(a) * d * 1.6, vy: Math.sin(a) * d * 1.6, t: 1.5, src: h, z: 0 });
}
function updateGrenades(dt) {
  for (let i = G.grenades.length - 1; i >= 0; i--) {
    const g = G.grenades[i];
    g.t -= dt; g.z += dt;
    g.vx *= 1 - Math.min(1, 1.6 * dt); g.vy *= 1 - Math.min(1, 1.6 * dt);
    const nx = g.x + g.vx * dt, ny = g.y + g.vy * dt;
    const hit = segHit(g.x, g.y, nx, ny, false);
    if (hit && hit.s.kind !== 'water') { if (g.molotov) g.t = 0; if (hit.nx) g.vx = -g.vx * 0.5; if (hit.ny) g.vy = -g.vy * 0.5; }
    else { g.x = nx; g.y = ny; }
    if (g.molotov && g.t > 0) for (const h of G.humans) if (h.alive && !h.inCar && h !== g.src && !isP(h) && dist2(h.x, h.y, g.x, g.y) < 16 * 16) g.t = 0;
    if (g.t <= 0) { if (g.molotov) molotovBurst(g); else explode(g.x, g.y, 150, 150, g.src); G.grenades.splice(i, 1); }
  }
}

/* ---------------- bullets ---------------- */
function segCircle(x0, y0, dx, dy, cx, cy, r) {
  const fx = x0 - cx, fy = y0 - cy;
  const a = dx * dx + dy * dy, b = 2 * (fx * dx + fy * dy), c = fx * fx + fy * fy - r * r;
  const disc = b * b - 4 * a * c;
  if (disc < 0 || a < 1e-9) return -1;
  const s = Math.sqrt(disc);
  const t1 = (-b - s) / (2 * a);
  if (t1 >= 0 && t1 <= 1) return t1;
  const t2 = (-b + s) / (2 * a);
  if (t1 < 0 && t2 >= 0) return 0;
  return -1;
}
function updateBullets(dt, realDt) {
  for (let i = G.bullets.length - 1; i >= 0; i--) {
    const b = G.bullets[i];
    const step = b.real ? realDt : dt;
    b.life -= step;
    if (b.life <= 0) { if (b.boom) explode(b.x, b.y, 170, 190, b.owner); G.bullets.splice(i, 1); continue; }
    if (b.homing) steerHoming(b, step);
    if (b.boom && Math.random() < 0.8) addP({ x: b.x, y: b.y, vx: rand(-15, 15), vy: rand(-15, 15), life: rand(0.5, 0.9), size: rand(5, 9), color: '#bbb', type: 'smoke', grow: 16, drag: 2 });
    const dx = b.vx * step, dy = b.vy * step;
    b.px = b.x; b.py = b.y;
    let best = 1, kind = null, obj = null, nrm = null;
    const wh = segHit(b.x, b.y, b.x + dx, b.y + dy, true);
    if (wh) { best = wh.t; kind = 'wall'; nrm = wh; }
    for (const h of G.humans) {
      if (!h.alive || h.inCar || h === b.owner || h.down) continue;
      if (b.p && isP(h)) continue;
      if (!b.p && !isP(h) && h.team !== 'civ') continue;
      if (Math.abs(h.x - b.x) > Math.abs(dx) + 20 || Math.abs(h.y - b.y) > Math.abs(dy) + 20) continue;
      const t = segCircle(b.x, b.y, dx, dy, h.x, h.y, h.r);
      if (t >= 0 && t < best) { best = t; kind = 'h'; obj = h; }
    }
    for (const c of G.cars) {
      if (c === b.owner.inCar) continue;
      if (Math.abs(c.x - b.x) > Math.abs(dx) + 50 || Math.abs(c.y - b.y) > Math.abs(dy) + 50) continue;
      const fx = Math.cos(c.a), fy = Math.sin(c.a), off = c.d.len / 2 - c.d.wid / 2;
      for (const s of [-1, 0, 1]) {
        const t = segCircle(b.x, b.y, dx, dy, c.x + fx * off * s, c.y + fy * off * s, c.d.wid / 2 + 1);
        if (t >= 0 && t < best) { best = t; kind = 'car'; obj = c; }
      }
    }
    if (b.p && G.heli && G.heli.alive) { const t = segCircle(b.x, b.y, dx, dy, G.heli.x, G.heli.y, 34); if (t >= 0 && t < best) { best = t; kind = 'heli'; } }
    if (b.p) for (const tg of G.targets) {
      if (!tg.alive) continue;
      const t = segCircle(b.x, b.y, dx, dy, tg.x, tg.y, 8);
      if (t >= 0 && t < best) { best = t; kind = 'tg'; obj = tg; }
    }
    const hx = b.x + dx * best, hy = b.y + dy * best;
    if (!kind) { b.x += dx; b.y += dy; continue; }
    const nd = Math.hypot(b.vx, b.vy) || 1;
    if (b.boom) {
      explode(hx - b.vx / nd * 6, hy - b.vy / nd * 6, 170, 190, b.owner);
      G.bullets.splice(i, 1); continue;
    }
    if (kind === 'wall' && nrm.s.explosive) hitBarrel(nrm.s, b.dmg, b.owner);
    if (kind === 'wall') {
      for (let k = 0; k < 3; k++) addP({ x: hx, y: hy, vx: nrm.nx * rand(40, 140) + rand(-50, 50), vy: nrm.ny * rand(40, 140) + rand(-50, 50), life: 0.25, size: 2, color: '#ffe0a0', type: 'spark', drag: 3 });
      addP({ x: hx, y: hy, vx: 0, vy: 0, life: 0.5, size: 4, color: '#888', type: 'smoke', grow: 10 });
    } else if (kind === 'h') {
      damage(obj, b.dmg, b.owner, b.vx / nd, b.vy / nd); Snd.hit(hx, hy);
      if (b.real) G.hitMark = { x: obj.x, y: obj.y, t: 0.22, kill: !obj.alive }; // a small X: the shot landed
    }
    else if (kind === 'car') {
      damageCar(obj, b.dmg * 0.55, b.owner);
      addP({ x: hx, y: hy, vx: rand(-80, 80), vy: rand(-80, 80), life: 0.2, size: 2, color: '#fff3b0', type: 'spark' });
      Snd.ping(hx, hy);
    } else if (kind === 'heli') { G.heli.hp -= b.dmg; Snd.ping(hx, hy); addP({ x: hx, y: hy, vx: rand(-80, 80), vy: rand(-80, 80), life: 0.2, size: 2, color: '#fff3b0', type: 'spark' }); }
    else if (kind === 'tg') {
      obj.alive = false; Snd.glass();
      for (let k = 0; k < 10; k++) addP({ x: hx, y: hy, vx: rand(-150, 150), vy: rand(-150, 150), life: 0.5, size: 2.5, color: '#8fd18a', type: 'spark', drag: 3 });
    }
    G.trail.push({ x0: b.px, y0: b.py, x1: hx, y1: hy, t: 0.05, p: b.p });
    G.bullets.splice(i, 1);
  }
}

/* ---------------- cars ---------------- */
const CARS = {
  sedan: { len: 54, wid: 26, acc: 380, max: 450, turn: 2.6, grip: 9, hp: 130, mass: 1, seats: 4, colors: ['#9b1c22', '#1f4e8c', '#2d2d30', '#c9c9c9', '#3f6b3f', '#7d5a2e', '#5b2a6e'] },
  sport: { len: 52, wid: 25, acc: 510, max: 580, turn: 2.9, grip: 8, hp: 110, mass: 0.9, seats: 2, colors: ['#e0262e', '#f2c318', '#1a1a1a', '#ff6a00', '#2a8cff'] },
  van: { len: 64, wid: 30, acc: 310, max: 390, turn: 2.2, grip: 10, hp: 180, mass: 1.4, seats: 4, colors: ['#e8e8e8', '#4a5a6a', '#6b4a2e'] },
  taxi: { len: 54, wid: 26, acc: 380, max: 450, turn: 2.6, grip: 9, hp: 130, mass: 1, seats: 4, colors: ['#f2c318'] },
  pickup: { len: 58, wid: 28, acc: 370, max: 440, turn: 2.4, grip: 9, hp: 160, mass: 1.2, seats: 2, colors: ['#8a2b1f', '#2c3e50', '#c0a060', '#3d5a3d'] },
  police: { len: 56, wid: 27, acc: 450, max: 540, turn: 2.8, grip: 10, hp: 160, mass: 1.1, seats: 4, colors: ['#f4f4f4'] },
  swat: { len: 70, wid: 32, acc: 350, max: 450, turn: 2.2, grip: 10, hp: 320, mass: 1.8, seats: 4, colors: ['#1d2126'] },
  truck: { len: 88, wid: 36, acc: 230, max: 290, turn: 1.8, grip: 12, hp: 1000, mass: 3, seats: 2, colors: ['#5a6a52'] },
  ambulance: { len: 64, wid: 30, acc: 340, max: 460, turn: 2.3, grip: 10, hp: 160, mass: 1.3, seats: 4, colors: ['#fafafa'] },
  muscle: { len: 57, wid: 27, acc: 580, max: 650, turn: 2.7, grip: 7.5, hp: 150, mass: 1.15, seats: 2, colors: ['#111214', '#b0121b', '#f4b400', '#1d5fbf', '#e8e8e8'] },
  super: { len: 52, wid: 25, acc: 700, max: 780, turn: 3.1, grip: 9.5, hp: 125, mass: 0.9, seats: 2, colors: ['#ff6a00', '#e0262e', '#9be22a', '#f2f2f2', '#6a2ad8'] },
  suv: { len: 60, wid: 30, acc: 420, max: 490, turn: 2.4, grip: 10.5, hp: 240, mass: 1.5, seats: 4, colors: ['#1a1a1a', '#e8e8e8', '#2c3e50', '#7a1f1f'] },
};
const CAR_NAMES = { sedan: 'סדאן', sport: 'ספורט', van: 'מסחרית', taxi: 'מונית', pickup: 'טנדר', police: 'ניידת', swat: 'רכב יס״מ', truck: 'משאית משוריינת', ambulance: 'אמבולנס', muscle: 'מאסל', super: 'סופרקאר', suv: 'ג׳יפ' };
const KMH = 0.24;
const _spr = new Map();
function carSprite(model, color, wreck) {
  const key = model + color + (wreck ? 'w' : '');
  let c = _spr.get(key);
  if (c) return c;
  const d = CARS[model], S = 2, L = d.len, Wd = d.wid;
  c = document.createElement('canvas'); c.width = (L + 8) * S; c.height = (Wd + 8) * S;
  const x = c.getContext('2d');
  x.scale(S, S); x.translate(4 + L / 2, 4 + Wd / 2);
  const rr = (x0, y0, w, h, r) => { x.beginPath(); x.roundRect(x0, y0, w, h, r); x.fill(); };
  x.fillStyle = 'rgba(0,0,0,.5)'; rr(-L / 2 - 1, -Wd / 2 - 1, L + 2, Wd + 2, 7);
  x.fillStyle = color; rr(-L / 2, -Wd / 2, L, Wd, 6);
  x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(-L / 2 + 4, -Wd / 2 + 3, L - 8, 3);
  x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(-L / 2 + 4, Wd / 2 - 6, L - 8, 3);
  if (model === 'truck') {
    x.fillStyle = '#6f7d66'; rr(-L / 2 + 2, -Wd / 2 + 2, L * 0.66, Wd - 4, 3);
    x.fillStyle = '#4a5644'; for (let k = 0; k < 5; k++) x.fillRect(-L / 2 + 8 + k * 11, -Wd / 2 + 4, 2, Wd - 8);
    x.fillStyle = '#1e2a35'; x.fillRect(L * 0.22, -Wd / 2 + 4, 8, Wd - 8);
  } else if (model === 'pickup') {
    x.fillStyle = '#20313f'; x.fillRect(L * 0.08, -Wd / 2 + 3, 9, Wd - 6);
    x.fillStyle = shade(color, -0.25); x.fillRect(-L / 2 + 3, -Wd / 2 + 4, L * 0.45, Wd - 8);
    x.fillStyle = shade(color, 0.08); x.fillRect(-L * 0.05, -Wd / 2 + 3, L * 0.13, Wd - 6);
  } else {
    const roofCol = model === 'police' ? '#f4f4f4' : shade(color, -0.06);
    x.fillStyle = '#1e2b36'; x.beginPath();
    x.moveTo(L * 0.3, -Wd / 2 + 3); x.lineTo(L * 0.14, -Wd / 2 + 5); x.lineTo(L * 0.14, Wd / 2 - 5); x.lineTo(L * 0.3, Wd / 2 - 3); x.fill();
    x.fillStyle = roofCol; rr(-L * 0.24, -Wd / 2 + 4, L * 0.38, Wd - 8, 3);
    x.fillStyle = '#1e2b36'; x.fillRect(-L * 0.34, -Wd / 2 + 5, L * 0.1, Wd - 10);
    if (model === 'van' || model === 'ambulance' || model === 'swat') { x.fillStyle = roofCol; rr(-L / 2 + 3, -Wd / 2 + 4, L * 0.6, Wd - 8, 3); }
  }
  if (model === 'police') {
    x.fillStyle = '#1c2a52'; x.fillRect(-L * 0.18, -Wd / 2, L * 0.36, 3); x.fillRect(-L * 0.18, Wd / 2 - 3, L * 0.36, 3);
    x.fillStyle = '#1c2a52'; x.fillRect(L * 0.32, -Wd / 2 + 2, L * 0.16, Wd - 4);
  }
  if (model === 'muscle') { x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(-L / 2 + 2, -3.5, L - 4, 2.5); x.fillRect(-L / 2 + 2, 1, L - 4, 2.5); }
  if (model === 'super') { x.fillStyle = shade(color, -0.45); x.fillRect(-L / 2, -Wd / 2 + 1, 4, Wd - 2); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(L * 0.18, -Wd / 2 + 6, L * 0.22, 2); x.fillRect(L * 0.18, Wd / 2 - 8, L * 0.22, 2); }
  if (model === 'taxi') { x.fillStyle = '#222'; x.fillRect(-4, -5, 8, 10); x.fillStyle = '#fff'; x.fillRect(-3, -4, 6, 8); }
  if (model === 'ambulance') { x.fillStyle = '#d23b3b'; x.fillRect(-12, -3, 16, 6); x.fillRect(-7, -8, 6, 16); }
  if (model === 'swat') { x.fillStyle = '#e8e8e8'; x.font = 'bold 8px sans-serif'; x.textAlign = 'center'; x.fillText('יס"מ', -10, 3); }
  x.fillStyle = '#fff6c4'; x.fillRect(L / 2 - 3, -Wd / 2 + 2, 3, 5); x.fillRect(L / 2 - 3, Wd / 2 - 7, 3, 5);
  x.fillStyle = '#b3201a'; x.fillRect(-L / 2, -Wd / 2 + 2, 3, 5); x.fillRect(-L / 2, Wd / 2 - 7, 3, 5);
  x.fillStyle = shade(color, -0.3); x.fillRect(L * 0.1, -Wd / 2 - 2, 3, 2); x.fillRect(L * 0.1, Wd / 2, 3, 2);
  if (wreck) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(18,16,14,.82)'; x.fillRect(-L, -Wd, L * 2, Wd * 2); }
  _spr.set(key, c);
  return c;
}

function mkCar(model, x, y, a, o = {}) {
  const d = CARS[model];
  const c = Object.assign({
    kind: 'car', model, d, x, y, a, vx: 0, vy: 0, av: 0, color: o.color || pick(d.colors), hp: d.hp, maxhp: d.hp,
    driver: null, pass: [], thr: 0, str: 0, hb: 0, burn: 0, wreck: false, siren: model === 'police' || model === 'swat' || model === 'ambulance' ? 0 : -1,
    ai: null, stuckT: 0, revT: 0, mission: false, brake: false,
  }, o);
  if (!c.color) c.color = pick(d.colors);
  G.cars.push(c);
  return c;
}
function carOccupants(c) { const o = []; if (c.driver) o.push(c.driver); for (const p of c.pass) o.push(p); return o; }
function speedOf(c) { return Math.hypot(c.vx, c.vy); }

function enterCar(h, c, asDriver = true) {
  if (asDriver) {
    if (c.driver && c.driver !== h) {
      const d = c.driver;
      leaveCarInstant(d);
      if (d.team === 'cop') { if (h === G.player) setWanted(Math.max(G.wanted, 1)); d.ctrl = 'combat'; }
      else if (d.team === 'civ') { d.ai.panic = 8; d.ctrl = 'civ'; }
      else d.aggro = true;
      d.x = c.x - Math.sin(c.a) * 40; d.y = c.y + Math.cos(c.a) * 40;
    }
    c.driver = h;
  } else {
    if (c.pass.length >= c.d.seats - 1) return false;
    c.pass.push(h);
  }
  h.inCar = c; h.vx = h.vy = 0;
  return true;
}
function leaveCarInstant(h) {
  const c = h.inCar; if (!c) return;
  if (c.driver === h) c.driver = null;
  const i = c.pass.indexOf(h); if (i >= 0) c.pass.splice(i, 1);
  h.inCar = null;
  const side = c.pass.length % 2 ? 1 : -1;
  const candidates = [[-Math.sin(c.a), Math.cos(c.a)], [Math.sin(c.a), -Math.cos(c.a)], [-Math.cos(c.a), -Math.sin(c.a)], [Math.cos(c.a), Math.sin(c.a)]];
  if (side > 0) candidates.reverse();
  // get out where there is room to walk: clear of walls and of other cars, never squeezed in
  const free = (x, y) => !pointInSolid(x, y, 16) && !G.cars.some(o => o !== c && !o.gone && Math.hypot(o.x - x, o.y - y) < o.d.wid / 2 + 22);
  for (const [nx, ny] of candidates) {
    const x = c.x + nx * (c.d.wid / 2 + 20), y = c.y + ny * (c.d.wid / 2 + 20);
    if (free(x, y)) { h.x = x; h.y = y; h.carGhost = G.time + 0.5; return; }
  }
  // no room right beside it: the nearest free spot further out
  for (let r = c.d.wid / 2 + 30; r < 140; r += 14) for (let k = 0; k < 12; k++) {
    const q = c.a + k * TAU / 12, x = c.x + Math.cos(q) * r, y = c.y + Math.sin(q) * r;
    if (free(x, y)) { h.x = x; h.y = y; h.carGhost = G.time + 0.8; return; }
  }
  h.x = c.x; h.y = c.y; h.carGhost = G.time + 1.5;
}

function damageCar(c, amt, src) {
  if (c.wreck) return;
  c.hp -= amt;
  if (src && isP(src) && c.driver && c.driver.team === 'cop' && !c.driver.dirty) setWanted(Math.max(G.wanted, 1));
  if (src && isP(src) && c.driver && !isP(c.driver) && c.driver.team !== 'civ' && c.driver.team !== 'cop') { for (const o of carOccupants(c)) o.aggro = true; }
  if (c.hp <= 0 && c.burn <= 0) {
    if (c.noExplode) { c.hp = 0; c.disabled = true; return; }
    c.burn = 3.2;
    if (src && isP(src)) c.burnBy = src;
  }
}
function wreckCar(c) {
  c.wreck = true; c.burn = 0; c.siren = -1;
  explode(c.x, c.y, 150, 140, c.burnBy || null);
  for (const o of carOccupants(c)) {
    leaveCarInstant(o);
    if (o === G.player) damage(o, 200, null);
    else if (o.team === 'crew') { o.hp = 0; o.down = true; o.downT = 7; }
    else kill(o, c.burnBy || null);
  }
  G.stats.cars++;
}

function playerDriveInput(c) {
  if (Input.touch && Input.L.on) {
    const mx = Input.L.x, my = Input.L.y, m = Math.min(1, Math.hypot(mx, my));
    if (m < 0.15) { c.thr = 0; c.str = 0; }
    else {
      const want = Math.atan2(my, mx), d = angDiff(c.a, want);
      if (Math.abs(d) < 2.3) { c.thr = m; c.str = clamp(d * 2.2, -1, 1); }
      else { c.thr = -m; c.str = clamp(-angDiff(c.a + Math.PI, want) * 2.2, -1, 1); }
    }
    c.hb = Input.down('Space') ? 1 : 0;
    c.nitroOn = Input.down('ShiftLeft');
    return;
  }
  const up = Input.down('KeyW') || Input.down('ArrowUp'), dn = Input.down('KeyS') || Input.down('ArrowDown');
  const lf = Input.down('KeyA') || Input.down('ArrowLeft'), rt = Input.down('KeyD') || Input.down('ArrowRight');
  c.thr = (up ? 1 : 0) - (dn ? 1 : 0);
  c.str = (rt ? 1 : 0) - (lf ? 1 : 0);
  c.hb = Input.down('Space') ? 1 : 0;
  c.nitroOn = Input.down('ShiftLeft') || Input.down('ShiftRight');
}

function updateCar(c, dt) {
  if (c.burn > 0) {
    c.burn -= dt;
    if (Math.random() < 0.6) addP({ x: c.x + rand(-12, 12), y: c.y + rand(-8, 8), vx: rand(-20, 20), vy: rand(-50, -10), life: rand(0.3, 0.6), size: rand(6, 11), type: 'fire' });
    if (c.burn <= 0) wreckCar(c);
  } else if (!c.wreck && c.hp < c.maxhp * 0.35 && Math.random() < 0.3) addP({ x: c.x, y: c.y, vx: rand(-10, 10), vy: rand(-40, -10), life: 1.2, size: 6, color: c.disabled ? '#555' : '#777', type: 'smoke', grow: 12 });
  const drv = c.driver;
  if (c.wreck || c.disabled) { c.thr = 0; c.str = 0; c.hb = 1; }
  else if (drv === G.player) playerDriveInput(c);
  else if (drv && c.ai) carAI(c, dt);
  else { c.thr = 0; c.str = 0; c.hb = 1; }
  const sp = Math.hypot(c.vx, c.vy);
  if (!drv && sp < 2 && c.burn <= 0) { c.vx = c.vy = 0; return; }
  const d = c.d, fx = Math.cos(c.a), fy = Math.sin(c.a), rx = -fy, ry = fx;
  let vf = c.vx * fx + c.vy * fy, vr = c.vx * rx + c.vy * ry;
  let max = d.max * (c.boost || 1) * (c.engMul || 1), acc = d.acc * (c.engMul || 1);
  if (drv === G.player) { const wr = 1 + 0.06 * Perks.r('wheel'); max *= wr; acc *= wr; }
  // nitro: every car has a small tank, the personal car can get a big one
  const cap = c.nitroCap || 2.2;
  if (c.nitro === undefined) c.nitro = cap;
  c.nitroBurn = false;
  if (drv === G.player && c.nitroOn && c.nitro > 0 && c.thr > 0 && !c.wreck) {
    c.nitro -= dt; c.nitroBurn = true;
    const k = c.nitroMul || 1.4; max *= k; acc *= 2.3;
    if (!c.nitroSnd) { Snd.nitro(); c.nitroSnd = true; }
    G.trauma = Math.max(G.trauma, 0.12);
    const bx = c.x - fx * d.len * 0.52, by = c.y - fy * d.len * 0.52;
    for (let k2 = 0; k2 < 2; k2++) addP({ x: bx + rand(-4, 4), y: by + rand(-4, 4), vx: -fx * rand(120, 220) + rand(-30, 30), vy: -fy * rand(120, 220) + rand(-30, 30), life: rand(0.12, 0.25), size: rand(5, 9), type: 'fire' });
  } else { c.nitroSnd = false; if (!c.nitroOn) c.nitro = Math.min(cap, c.nitro + dt * cap / (drv === G.player ? 9 - 1.6 * Perks.r('wheel') : 9)); }
  c.brake = false;
  if (c.thr > 0) { if (vf < -10) { vf += acc * 2 * dt; c.brake = true; } else if (vf < max) vf += acc * c.thr * dt * (1 - Math.max(0, vf) / max * 0.6); }
  else if (c.thr < 0) { if (vf > 10) { vf -= d.acc * 2.2 * dt; c.brake = true; } else if (vf > -max * 0.4) vf += d.acc * 0.7 * c.thr * dt; }
  vf -= vf * (c.hb ? 1.6 : 0.45) * dt;
  if (Math.abs(vf) < 3 && !c.thr) vf = 0;
  const grip = (c.hb ? 1.6 : d.grip) * (1 - Weather.wet * 0.28); // wet asphalt: the tail slides out sooner
  vr *= Math.exp(-grip * dt);
  const steerK = clamp(vf / 110, -1, 1);
  c.a += c.str * d.turn * steerK * dt * (c.hb ? 1.35 : 1);
  c.vx = fx * vf + rx * vr; c.vy = fy * vf + ry * vr;
  if (Math.abs(vr) > 90 && sp > 120) {
    const bx = c.x - fx * d.len * 0.4, by = c.y - fy * d.len * 0.4;
    G.skids.push({ x: bx + rx * d.wid * 0.4, y: by + ry * d.wid * 0.4, a: c.a }, { x: bx - rx * d.wid * 0.4, y: by - ry * d.wid * 0.4, a: c.a });
    if (G.skids.length > 900) G.skids.splice(0, 2);
    if (drv === G.player && Math.random() < 0.25) Snd.screech(c.x, c.y);
    if (Math.random() < 0.2) addP({ x: bx, y: by, vx: 0, vy: 0, life: 0.8, size: 6, color: '#bbb', type: 'smoke', grow: 16 });
  }
  c.x += c.vx * dt; c.y += c.vy * dt;
  // collisions with the world: 3 circles along the body
  const off = d.len / 2 - d.wid / 2, r = d.wid / 2 + 1;
  for (const s of [1, 0, -1]) {
    const o = { x: c.x + fx * off * s, y: c.y + fy * off * s };
    const hit = pushCircle(o, r);
    if (hit) {
      const px = o.x - (c.x + fx * off * s), py = o.y - (c.y + fy * off * s);
      c.x += px; c.y += py;
      const vn = c.vx * hit.nx + c.vy * hit.ny;
      if (vn < 0) {
        c.vx -= hit.nx * vn * 1.35; c.vy -= hit.ny * vn * 1.35;
        if (-vn > 140) { damageCar(c, (-vn - 120) * 0.12, null); Snd.crash(c.x, c.y, Math.min(1, -vn / 400)); if (drv === G.player) G.trauma = Math.min(1, G.trauma + 0.2); }
        if (s !== 0) c.a += (s * (hit.nx * ry - hit.ny * rx)) * 0.02;
      }
    }
  }
  c.x = clamp(c.x, 10, MAPW - 10);
}

function carCollisions() {
  const cs = G.cars;
  for (let i = 0; i < cs.length; i++) {
    const a = cs[i];
    for (let j = i + 1; j < cs.length; j++) {
      const b = cs[j];
      const R = (a.d.len + b.d.len) / 2;
      if (Math.abs(a.x - b.x) > R || Math.abs(a.y - b.y) > R) continue;
      const af = [Math.cos(a.a), Math.sin(a.a)], bf = [Math.cos(b.a), Math.sin(b.a)];
      const ao = a.d.len / 2 - a.d.wid / 2, bo = b.d.len / 2 - b.d.wid / 2;
      const ra = a.d.wid / 2, rb = b.d.wid / 2;
      let done = false;
      for (const sa of [1, 0, -1]) {
        if (done) break;
        for (const sb of [1, 0, -1]) {
          const ax = a.x + af[0] * ao * sa, ay = a.y + af[1] * ao * sa, bx = b.x + bf[0] * bo * sb, by = b.y + bf[1] * bo * sb;
          const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy), mn = ra + rb;
          if (d >= mn || d < 0.01) continue;
          const nx = dx / d, ny = dy / d, p = mn - d;
          const ma = a.d.mass, mb = b.d.mass, ta = mb / (ma + mb), tb = ma / (ma + mb);
          a.x -= nx * p * ta; a.y -= ny * p * ta; b.x += nx * p * tb; b.y += ny * p * tb;
          const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (rv < 0) {
            const imp = -rv * 1.3;
            a.vx -= nx * imp * ta; a.vy -= ny * imp * ta; b.vx += nx * imp * tb; b.vy += ny * imp * tb;
            if (imp > 120) {
              const dmg = (imp - 100) * 0.1;
              const pa = a.driver === G.player, pb = b.driver === G.player;
              damageCar(a, dmg * ta * 1.6, pb ? G.player : null); damageCar(b, dmg * tb * 1.6, pa ? G.player : null);
              Snd.crash(a.x, a.y, Math.min(1, imp / 400));
              if (pa || pb) G.trauma = Math.min(1, G.trauma + 0.25);
              for (let k = 0; k < 4; k++) addP({ x: (ax + bx) / 2, y: (ay + by) / 2, vx: rand(-120, 120), vy: rand(-120, 120), life: 0.3, size: 2, color: '#ffe0a0', type: 'spark' });
            }
          }
          done = true; break;
        }
      }
    }
  }
}

function carHumanCollisions() {
  for (const c of G.cars) {
    const sp = speedOf(c);
    const fx = Math.cos(c.a), fy = Math.sin(c.a), off = c.d.len / 2 - c.d.wid / 2;
    for (const h of G.humans) {
      if (!h.alive || h.inCar) continue;
      if (Math.abs(h.x - c.x) > c.d.len || Math.abs(h.y - c.y) > c.d.len) continue;
      if (h.carGhost > G.time && sp < 90) continue; // just got out, or was pinned: slip past a parked car
      const t = clamp((h.x - c.x) * fx + (h.y - c.y) * fy, -off, off);
      const px = c.x + fx * t, py = c.y + fy * t;
      const dx = h.x - px, dy = h.y - py, d = Math.hypot(dx, dy), mn = c.d.wid / 2 + h.r;
      if (d >= mn) continue;
      const nx = d > 0.01 ? dx / d : -fy, ny = d > 0.01 ? dy / d : fx;
      h.x = px + nx * mn; h.y = py + ny * mn;
      h.carPushed = true;
      const rel = c.vx * nx + c.vy * ny;
      if (sp > 90 && rel > 60 && !h.down) {
        const drv = c.driver;
        if (drv && (isP(drv) ? isP(h) : false)) continue;
        if (drv && !isP(drv) && h.team === 'civ') { h.vx += nx * 160; h.vy += ny * 160; continue; }
        if (h === G.player && (!drv || !hostileToP(drv)) && sp < 160) continue;
        h.vx += nx * rel * 1.2; h.vy += ny * rel * 1.2;
        damage(h, sp * 0.22, drv && isP(drv) ? drv : drv || null, nx, ny);
        Snd.punch();
        c.vx *= 0.92; c.vy *= 0.92;
      }
    }
  }
}

/* ---------------- car AI ---------------- */
function steerTo(c, tx, ty, want) {
  const da = angDiff(c.a, Math.atan2(ty - c.y, tx - c.x));
  const vf = c.vx * Math.cos(c.a) + c.vy * Math.sin(c.a);
  if (c.revT > 0) { c.thr = -1; c.str = -Math.sign(da) || 1; return; }
  c.str = clamp(da * 2.4, -1, 1);
  const w = want * (Math.abs(da) > 1.2 ? 0.45 : 1);
  c.thr = vf < w - 15 ? 1 : vf > w + 25 ? -0.6 : 0.1;
  c.hb = Math.abs(da) > 1.4 && vf > 200 ? 1 : 0;
}
function obstacleAhead(c, range) {
  const fx = Math.cos(c.a), fy = Math.sin(c.a);
  for (const o of G.cars) {
    if (o === c) continue;
    const dx = o.x - c.x, dy = o.y - c.y, along = dx * fx + dy * fy;
    if (along < 10 || along > range) continue;
    if (Math.abs(dx * -fy + dy * fx) < 24) return true;
  }
  for (const h of G.humans) {
    if (!h.alive || h.inCar) continue;
    const dx = h.x - c.x, dy = h.y - c.y, along = dx * fx + dy * fy;
    if (along < 10 || along > range * 0.8) continue;
    if (Math.abs(dx * -fy + dy * fx) < 22) return true;
  }
  return false;
}
function laneTarget(c) {
  const ai = c.ai, A = nodePos(ai.from.i, ai.from.j), B = nodePos(ai.to.i, ai.to.j);
  const dx = Math.sign(B.x - A.x), dy = Math.sign(B.y - A.y), rx = -dy, ry = dx;
  const lx = B.x + rx * 30, ly = B.y + ry * 30;
  const rem = (lx - c.x) * dx + (ly - c.y) * dy;
  return { dx, dy, lx, ly, rem };
}
function nextNode(c, chooser) {
  const ai = c.ai;
  let opts = nodeNeighbors(ai.to.i, ai.to.j).filter(n => !(n.i === ai.from.i && n.j === ai.from.j));
  if (!opts.length) opts = [ai.from];
  const n = chooser ? chooser(opts) : pick(opts);
  ai.from = ai.to; ai.to = n;
}
function followLanes(c, dt, speed, chooser) {
  const L = laneTarget(c);
  if (L.rem < 30) { nextNode(c, chooser); return followLanes(c, dt, speed, chooser); }
  let tx, ty;
  if (L.dx !== 0) { tx = c.x + L.dx * 80; ty = L.ly; } else { tx = L.lx; ty = c.y + L.dy * 80; }
  if (L.rem < 80) { tx = L.lx; ty = L.ly; }
  steerTo(c, tx, ty, L.rem < 140 ? speed * 0.7 : speed);
}
function stuckCheck(c, dt) {
  const sp = speedOf(c);
  if (c.revT > 0) { c.revT -= dt; return; }
  if (Math.abs(c.thr) > 0.3 && sp < 18) { c.stuckT += dt; if (c.stuckT > 1.1) { c.revT = 0.9; c.stuckT = 0; } } else c.stuckT = Math.max(0, c.stuckT - dt);
}
function carAI(c, dt) {
  const ai = c.ai;
  stuckCheck(c, dt);
  if (ai.mode === 'traffic') {
    if (ai.flee > 0) { ai.flee -= dt; followLanes(c, dt, 330); return; }
    followLanes(c, dt, ai.speed || 160);
    if (obstacleAhead(c, 95)) { c.thr = speedOf(c) > 20 ? -1 : 0; c.hb = 0; ai.blocked = (ai.blocked || 0) + dt; if (ai.blocked > 4) { ai.blocked = 0; c.revT = 0.7; } }
    else ai.blocked = 0;
  } else if (ai.mode === 'route') {
    const n = ai.route[ai.ri], p = nodePos(n[0], n[1]);
    const prev = ai.route[(ai.ri + ai.route.length - 1) % ai.route.length], pp = nodePos(prev[0], prev[1]);
    const dx = Math.sign(p.x - pp.x), dy = Math.sign(p.y - pp.y);
    const tx = p.x - dy * 30, ty = p.y + dx * 30;
    if (dist(c.x, c.y, tx, ty) < 60) ai.ri = (ai.ri + 1) % ai.route.length;
    steerTo(c, tx, ty, ai.speed || 170);
    if (obstacleAhead(c, 70) && !ai.ram) { c.thr = -0.5; }
  } else if (ai.mode === 'chase') {
    // ai.tgt: a story car the gang goes after instead of Loko (an escort)
    const p = G.player, car = ai.tgt && !ai.tgt.wreck && !ai.tgt.gone ? ai.tgt : null, tgt = car || p.inCar || p, inCar = !!(car || p.inCar);
    const d = dist(c.x, c.y, tgt.x, tgt.y);
    const see = d < 560 && los(c.x, c.y, tgt.x, tgt.y);
    if (see) {
      steerTo(c, tgt.x + (tgt.vx || 0) * 0.3, tgt.y + (tgt.vy || 0) * 0.3, inCar ? ai.speed || 400 : d < 160 ? 0 : 300);
      if (!inCar && d < 190 && speedOf(c) < 70 && ai.dismount !== false) dismount(c);
    } else {
      if (!ai.nav || dist(c.x, c.y, ai.nav.x, ai.nav.y) < 70) {
        const a = nearestNode(c.x, c.y), b = nearestNode(tgt.x, tgt.y);
        let ni = a.i, nj = a.j;
        const here = nodePos(a.i, a.j);
        if (dist(c.x, c.y, here.x, here.y) < 80) {
          if (Math.abs(b.i - a.i) >= Math.abs(b.j - a.j) && b.i !== a.i) ni += Math.sign(b.i - a.i);
          else if (b.j !== a.j) nj += Math.sign(b.j - a.j);
        }
        ai.nav = nodePos(ni, nj);
      }
      steerTo(c, ai.nav.x, ai.nav.y, ai.speed ? ai.speed * 0.85 : 340);
    }
  } else if (ai.mode === 'flee') {
    const p = G.player, tgt = p.inCar || p;
    followLanes(c, dt, ai.speed || 330, opts => {
      let best = opts[0], bd = -1;
      for (const o of opts) { const q = nodePos(o.i, o.j), dd = dist(q.x, q.y, tgt.x, tgt.y) + rand(0, 200); if (dd > bd) { bd = dd; best = o; } }
      return best;
    });
  } else if (ai.mode === 'follow') {
    const t = ai.lead;
    if (!t || t.wreck || t.disabled) { c.thr = 0; c.hb = 1; return; }
    const tx = t.x - Math.cos(t.a) * 95, ty = t.y - Math.sin(t.a) * 95;
    const d = dist(c.x, c.y, tx, ty);
    steerTo(c, tx, ty, d > 60 ? Math.min(380, speedOf(t) + d * 0.8) : speedOf(t));
  } else if (ai.mode === 'park') { c.thr = 0; c.hb = 1; }
}
function dismount(c) {
  for (const o of carOccupants(c)) { leaveCarInstant(o); o.ctrl = 'combat'; }
  c.ai = { mode: 'park' };
}

/* ---------------- spawning helpers ---------------- */
function viewRect(pad = 0) {
  const v = G.view;
  return [v[0] - pad, v[1] - pad, v[2] + pad, v[3] + pad];
}
function inView(x, y, pad = 60) { const v = G.view; return x > v[0] - pad && x < v[2] + pad && y > v[1] - pad && y < v[3] + pad; }
function roadSpawn(minD, maxD, offscreen = true) {
  const p = G.player, px = p.inCar ? p.inCar.x : p.x, py = p.inCar ? p.inCar.y : p.y;
  for (let t = 0; t < 40; t++) {
    const i = randi(0, NBX), j = randi(0, NBY);
    const nb = pick(nodeNeighbors(i, j));
    const A = nodePos(i, j), B = nodePos(nb.i, nb.j);
    const dx = Math.sign(B.x - A.x), dy = Math.sign(B.y - A.y);
    const k = rand(0.25, 0.75);
    const x = lerp(A.x, B.x, k) - dy * 30, y = lerp(A.y, B.y, k) + dx * 30;
    const d = dist(x, y, px, py);
    if (d < minD || d > maxD) continue;
    if (offscreen && inView(x, y, 80)) continue;
    if (G.cars.some(c => dist2(c.x, c.y, x, y) < 90 * 90)) continue;
    return { x, y, a: Math.atan2(dy, dx), from: { i, j }, to: nb };
  }
  return null;
}
function spawnTraffic() {
  const s = roadSpawn(550, 1100);
  if (!s) return;
  const model = pick(['sedan', 'sedan', 'sedan', 'taxi', 'van', 'sport', 'pickup']);
  const c = mkCar(model, s.x, s.y, s.a, { ai: { mode: 'traffic', from: s.from, to: s.to, speed: rand(130, 190) }, temp: true });
  c.vx = Math.cos(s.a) * 120; c.vy = Math.sin(s.a) * 120;
  const d = mkHuman({ x: s.x, y: s.y, team: 'civ', ctrl: 'civ', temp: true });
  enterCar(d, c);
}
function spawnCopCar() {
  const s = roadSpawn(650, 1150);
  if (!s) return;
  const swat = G.wanted >= 4;
  const c = mkCar(swat ? 'swat' : 'police', s.x, s.y, s.a, { ai: { mode: 'chase', speed: swat ? 380 : 440 }, temp: true, cop: true });
  c.siren = 1;
  const n = swat ? 3 : 2;
  for (let k = 0; k < n; k++) {
    const h = mkHuman({ x: s.x, y: s.y, team: 'cop', ctrl: 'combat', temp: true, skin: swat ? SKINS.swat : SKINS.cop,
      weapon: swat ? 'rifle' : G.wanted >= 3 && k === 0 ? 'uzi' : 'pistol', hp: swat ? 150 : 90, maxhp: swat ? 150 : 90, acc: swat ? 1.1 : 1.6, speed: 150 });
    enterCar(h, c, k === 0);
  }
}
const PHONE_LINES = ['כן אמא, אני בדרך…', 'מה זאת אומרת נגמר הכסף?', 'תקשיב אחי, יש לי עסקה בשבילך', 'לא, אני לא מגיע הערב', 'שמעת מה קרה בנמל?', 'אני בפקק, עוד חמש דקות', 'מי זה? איך השגת את המספר?'];
const BUMP_LINES = ['היי! תיזהר!', 'מה אתה דוחף?', 'סליחה…?', 'יא חצוף!', 'תסתכל לאן אתה הולך'];
const SCARED_LINES = ['רק אל תירה!', 'קח הכל, קח!', 'יש לי ילדים!', 'בבקשה…'];
const CALL_LINES = ['הלו? משטרה?!', 'משטרה! יורים פה!', 'תבואו מהר!'];
function say(h, text, t = 2.4) { h.say = { text, t }; Voice.ped(h, text); }
function spawnPed() {
  const p = G.player, px = p.inCar ? p.inCar.x : p.x, py = p.inCar ? p.inCar.y : p.y;
  for (let t = 0; t < 20; t++) {
    const b = pick(W.blocks);
    const ring = ringOf(b), s = rand(0, ring.per);
    const q = ringPos(ring, s);
    const d = dist(q.x, q.y, px, py);
    if (d < 450 || d > 1050 || inView(q.x, q.y, 40)) continue;
    if (pointInSolid(q.x, q.y, 10)) continue;
    const r = Math.random();
    const type = r < 0.12 ? 'jog' : r < 0.3 ? 'phone' : r < 0.44 ? 'pair' : 'walk';
    const sp = type === 'jog' ? rand(105, 135) : type === 'phone' ? rand(30, 42) : rand(40, 62);
    const h = mkHuman({ x: q.x, y: q.y, team: 'civ', ctrl: 'civ', temp: true, speed: sp });
    h.ai.ring = ring; h.ai.s = s; h.ai.dir = Math.random() < 0.5 ? 1 : -1; h.ai.type = type; h.ai.next = rand(6, 20);
    if (type === 'phone') h.phone = true;
    if (type === 'jog') { h.skin.shirt = pick(['#ff3b6b', '#2ee6a8', '#ffd24a', '#3ab0ff', '#ff8a00']); h.skin.pants = '#1d1d22'; }
    if (type === 'pair') {
      const h2 = mkHuman({ x: q.x + 14, y: q.y + 14, team: 'civ', ctrl: 'civ', temp: true, speed: sp });
      h2.ai.lead = h; h2.ai.side = Math.random() < 0.5 ? 18 : -18;
    }
    return;
  }
}
function ringOf(b) { const x = b.x + 13, y = b.y + 13, w = b.w - 26, h = b.h - 26; return { x, y, w, h, per: 2 * (w + h) }; }
function ringPos(r, s) {
  s = ((s % r.per) + r.per) % r.per;
  if (s < r.w) return { x: r.x + s, y: r.y };
  s -= r.w; if (s < r.h) return { x: r.x + r.w, y: r.y + s };
  s -= r.h; if (s < r.w) return { x: r.x + r.w - s, y: r.y + r.h };
  s -= r.w; return { x: r.x, y: r.y + r.h - s };
}

/* ---------------- pathfinding (grid BFS + string pulling) ---------------- */
function findPath(sx, sy, tx, ty) {
  const S = 20, pad = 260;
  const x0 = Math.min(sx, tx) - pad, y0 = Math.min(sy, ty) - pad;
  const w = Math.ceil((Math.abs(tx - sx) + 2 * pad) / S), h = Math.ceil((Math.abs(ty - sy) + 2 * pad) / S);
  if (w * h > 50000) return null;
  const cell = new Int8Array(w * h);
  const free = (i, j) => {
    if (i < 0 || j < 0 || i >= w || j >= h) return false;
    const k = j * w + i;
    if (!cell[k]) cell[k] = pointInSolid(x0 + i * S + S / 2, y0 + j * S + S / 2, 9) ? 2 : 1;
    return cell[k] === 1;
  };
  const si = Math.floor((sx - x0) / S), sj = Math.floor((sy - y0) / S), ti = Math.floor((tx - x0) / S), tj = Math.floor((ty - y0) / S);
  const prev = new Int32Array(w * h).fill(-1);
  const start = sj * w + si, goal = tj * w + ti;
  prev[start] = start; cell[goal] = 1;
  const q = [start];
  let found = false, n = 0;
  for (let qi = 0; qi < q.length && n < 7000; qi++, n++) {
    const k = q[qi];
    if (k === goal) { found = true; break; }
    const i = k % w, j = (k - i) / w;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= w || nj >= h) continue;
      const nk = nj * w + ni;
      if (prev[nk] !== -1 || !free(ni, nj)) continue;
      prev[nk] = k; q.push(nk);
    }
  }
  if (!found) return null;
  const pts = [];
  for (let k = goal; k !== start; k = prev[k]) { const i = k % w, j = (k - i) / w; pts.push({ x: x0 + i * S + S / 2, y: y0 + j * S + S / 2 }); }
  pts.reverse();
  pts[pts.length - 1] = { x: tx, y: ty };
  // string pulling: keep only the turns
  const out = [];
  let cx = sx, cy = sy, i = 0;
  while (i < pts.length) {
    let j = pts.length - 1;
    while (j > i && !clearWalk(cx, cy, pts[j].x, pts[j].y)) j--;
    out.push(pts[j]); cx = pts[j].x; cy = pts[j].y; i = j + 1;
  }
  return out;
}
function clearWalk(ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1, nx = -dy / d * 9, ny = dx / d * 9;
  return !segHit(ax + nx, ay + ny, bx + nx, by + ny, false) && !segHit(ax - nx, ay - ny, bx - nx, by - ny, false);
}
/* move toward a goal, walking around walls when the straight line is blocked */
function steerPath(h, gx, gy, sp, dt) {
  const ai = h.ai;
  const dd = dist(h.x, h.y, gx, gy);
  if (dd < 8) { h.mvx = h.mvy = 0; return; }
  if (dd < 400 && clearWalk(h.x, h.y, gx, gy)) { ai.path = null; h.mvx = (gx - h.x) / dd * sp; h.mvy = (gy - h.y) / dd * sp; return; }
  ai.repath = (ai.repath || 0) - dt;
  if (!ai.path || ai.repath <= 0 || !ai.goal || dist(ai.goal.x, ai.goal.y, gx, gy) > 90) {
    ai.path = findPath(h.x, h.y, gx, gy); ai.repath = 1.2 + Math.random() * 0.5; ai.goal = { x: gx, y: gy }; ai.pi = 0;
  }
  let wp = ai.path && ai.path[ai.pi];
  while (wp && dist(h.x, h.y, wp.x, wp.y) < 14) { ai.pi++; wp = ai.path[ai.pi]; }
  if (!wp) wp = { x: gx, y: gy };
  const d = dist(h.x, h.y, wp.x, wp.y) || 1;
  h.mvx = (wp.x - h.x) / d * sp; h.mvy = (wp.y - h.y) / d * sp;
}

/* ---------------- human controllers ---------------- */
function ringSeg(r, s) { s = ((s % r.per) + r.per) % r.per; return s < r.w ? 0 : s < r.w + r.h ? 1 : s < 2 * r.w + r.h ? 2 : 3; }
function civAI(h, dt) {
  const ai = h.ai, p = G.player;
  if (G.noise && dist2(G.noise.x, G.noise.y, h.x, h.y) < 380 * 380 && !ai.panic) {
    ai.panic = rand(4, 7); ai.fx = G.noise.x; ai.fy = G.noise.y; h.handsUp = false;
    // a witness may call the police (stop them before they finish the call)
    if (G.noise.p && !G.mission && !ai.call && G.wanted === 0 && Math.random() < 0.22) { ai.call = rand(3.5, 5.5); h.phone = true; say(h, pick(CALL_LINES), 3); }
  }
  if (ai.call > 0) {
    ai.call -= dt;
    if (ai.call <= 0) {
      ai.call = -1;
      if (!G.mission && G.wanted === 0 && dist2(h.x, h.y, p.x, p.y) < 1100 * 1100) { setWanted(1); G.toast('עד ראייה התקשר למשטרה!'); }
    }
  }
  if (ai.handsUp) { h.mvx = h.mvy = 0; h.handsUp = true; return; }
  // being robbed at gunpoint
  if (p.alive && !p.inCar && p.weapon && !ai.panic && !ai.mugged && G.state === 'play') {
    const d2v = dist2(p.x, p.y, h.x, h.y);
    if (G.robHold === h || (d2v < 210 * 210 && Math.abs(angDiff(p.a, Math.atan2(h.y - p.y, h.x - p.x))) < 0.22 && los(p.x, p.y, h.x, h.y))) {
      ai.aimed = (ai.aimed || 0) + dt; ai.calm = 0.5;
      h.handsUp = true; h.mvx = h.mvy = 0; h.a = Math.atan2(p.y - h.y, p.x - h.x);
      if (!h.say) say(h, pick(SCARED_LINES), 1.6);
      if (G.robHold === h) G.progress(ai.aimed / 1.3);
      if (ai.aimed > 1.3) {
        ai.mugged = true; h.handsUp = false; G.robHold = null;
        if (muggedLoot(h)) return; // some people fight back
        addPickup(h.x + Math.cos(h.a) * 14, h.y + Math.sin(h.a) * 14, 'cash', randi(25, 140));
        say(h, 'קח! רק תעזוב אותי!', 2); ai.panic = rand(5, 8); ai.fx = p.x; ai.fy = p.y;
        if (!G.mission && G.wanted === 0 && Math.random() < 0.55) { ai.call = rand(4, 6); h.phone = true; }
      }
      return;
    }
  }
  if (ai.calm > 0) { ai.calm -= dt; h.handsUp = ai.calm > 0; if (h.handsUp) { h.mvx = h.mvy = 0; return; } }
  // jump out of the way of fast cars
  ai.dodgeT = (ai.dodgeT || 0) - dt;
  if (ai.dodgeT <= 0) {
    ai.dodgeT = 0.2;
    for (const c of G.cars) {
      const sp = Math.hypot(c.vx, c.vy);
      if (sp < 150 || Math.abs(c.x - h.x) > 160 || Math.abs(c.y - h.y) > 160) continue;
      const dx = h.x - c.x, dy = h.y - c.y, d = Math.hypot(dx, dy) || 1;
      if ((c.vx * dx + c.vy * dy) / (sp * d) > 0.85) {
        const side = (c.vx * dy - c.vy * dx) > 0 ? 1 : -1;
        h.vx += -c.vy / sp * side * 330; h.vy += c.vx / sp * side * 330;
        if (!h.say && Math.random() < 0.5) say(h, pick(['וואו!', 'משוגע!', 'אאאה!']), 1.2);
        if (c.driver === p) { ai.panic = Math.max(ai.panic || 0, 2); ai.fx = c.x; ai.fy = c.y; }
        break;
      }
    }
  }
  if (ai.panic > 0) {
    ai.panic -= dt; ai.cross = null;
    const fx = ai.fx ?? G.player.x, fy = ai.fy ?? G.player.y;
    let dx = h.x - fx, dy = h.y - fy; const d = Math.hypot(dx, dy) || 1;
    dx /= d; dy /= d;
    if (ai.wob === undefined) ai.wob = rand(-0.6, 0.6);
    const a = Math.atan2(dy, dx) + ai.wob;
    h.mvx = Math.cos(a) * 170; h.mvy = Math.sin(a) * 170; h.a = a;
    if (ai.panic <= 0) { const b = blockAt(h.x, h.y); if (b) { ai.ring = ringOf(b); ai.s = nearestRingS(ai.ring, h.x, h.y); } ai.lead = null; }
    return;
  }
  // walking with a friend
  if (ai.lead) {
    const L = ai.lead;
    if (!L.alive || L.gone) { ai.lead = null; const b = blockAt(h.x, h.y); if (b) { ai.ring = ringOf(b); ai.s = nearestRingS(ai.ring, h.x, h.y); ai.dir = 1; } return; }
    if (L.ai.panic > 0) { ai.panic = L.ai.panic; ai.fx = L.ai.fx; ai.fy = L.ai.fy; return; }
    const tx = L.x - Math.sin(L.a) * ai.side - Math.cos(L.a) * 4, ty = L.y + Math.cos(L.a) * ai.side - Math.sin(L.a) * 4;
    const dx = tx - h.x, dy = ty - h.y, d = Math.hypot(dx, dy);
    if (d > 3) { const sp = Math.min(L.speed * 1.6, d * 4); h.mvx = dx / d * sp; h.mvy = dy / d * sp; } else { h.mvx = L.mvx; h.mvy = L.mvy; }
    h.a = Math.hypot(L.mvx, L.mvy) > 5 ? L.a : Math.atan2(L.y - h.y, L.x - h.x);
    if (d > 120) { h.x = tx; h.y = ty; }
    return;
  }
  // crossing the street
  if (ai.cross) {
    const c = ai.cross;
    if (c.wait > 0) { c.wait -= dt; h.mvx = h.mvy = 0; h.a = c.look + Math.sin(c.wait * 6) * 0.8; return; }
    const dx = c.x - h.x, dy = c.y - h.y, d = Math.hypot(dx, dy);
    if (d < 8) { ai.cross = null; const b = blockAt(c.x, c.y); if (b) { ai.ring = ringOf(b); ai.s = nearestRingS(ai.ring, h.x, h.y); } return; }
    const sp = h.speed * 1.35;
    h.mvx = dx / d * sp; h.mvy = dy / d * sp; h.a = Math.atan2(dy, dx);
    return;
  }
  if (ai.ring) {
    // a friend who walked with someone (or ran in panic) has no walking direction of its own yet
    if (ai.dir !== 1 && ai.dir !== -1) ai.dir = 1;
    if (!isFinite(ai.s)) ai.s = nearestRingS(ai.ring, h.x, h.y);
    // stop now and then: phone calls, window shopping
    ai.next = (ai.next ?? 10) - dt;
    if (ai.idle > 0) {
      ai.idle -= dt; h.mvx = h.mvy = 0;
      if (h.phone && !h.say && Math.random() < 0.01 && dist2(h.x, h.y, p.x, p.y) < 300 * 300) say(h, pick(PHONE_LINES), 2.6);
      return;
    }
    if (ai.next <= 0 && ai.type !== 'jog') { ai.next = rand(10, 24); ai.idle = rand(1.5, h.phone ? 6 : 3.5); }
    const seg0 = ringSeg(ai.ring, ai.s);
    ai.s += ai.dir * h.speed * dt;
    const seg1 = ringSeg(ai.ring, ai.s);
    if (seg0 !== seg1 && Math.random() < 0.3) {
      // at a corner: maybe cross to the next block
      const r = ai.ring, cs = [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]];
      const ci = ai.dir > 0 ? seg1 : seg0, cn = cs[ci];
      const outs = [[[0, -1], [-1, 0]], [[0, -1], [1, 0]], [[0, 1], [1, 0]], [[0, 1], [-1, 0]]][ci];
      const o = pick(outs), gap = ROAD + 26;
      const tx = cn[0] + o[0] * gap, ty = cn[1] + o[1] * gap;
      if (blockAt(tx, ty)) { ai.cross = { x: tx, y: ty, wait: rand(0.4, 1), look: Math.atan2(o[1], o[0]) }; h.x = cn[0]; h.y = cn[1]; return; }
    }
    const q = ringPos(ai.ring, ai.s + ai.dir * 14);
    const dx = q.x - h.x, dy = q.y - h.y, d = Math.hypot(dx, dy) || 1;
    if (d > 60) { ai.s = nearestRingS(ai.ring, h.x, h.y); }
    h.mvx = dx / d * h.speed; h.mvy = dy / d * h.speed; h.a = Math.atan2(dy, dx);
    if (Math.random() < 0.0012) ai.dir *= -1;
  } else { h.mvx = h.mvy = 0; }
}
function nearestRingS(r, x, y) {
  let best = 0, bd = 1e9;
  for (let s = 0; s < r.per; s += 20) { const q = ringPos(r, s), d = dist2(q.x, q.y, x, y); if (d < bd) { bd = d; best = s; } }
  return best;
}
function pTargets() {
  const out = [];
  const p = G.player;
  if (p.alive) out.push(p);
  for (const c of G.crew) if (c.alive && !c.down && c.active) out.push(c);
  return out;
}
function targetPos(t) { return t.inCar ? t.inCar : t; }
function combatAI(h, dt) {
  const ai = h.ai;
  ai.think = (ai.think || 0) - dt;
  const hostile = hostileToP(h);
  if (ai.think <= 0) {
    ai.think = 0.25 + Math.random() * 0.2;
    let best = null, bd = 1e9;
    if (hostile) for (const t of pTargets()) {
      const tp = targetPos(t);
      const d = dist(h.x, h.y, tp.x, tp.y);
      if (d < h.sight * (t === G.player ? 1 : 0.8) && d < bd && los(h.x, h.y, tp.x, tp.y)) { bd = d; best = t; }
    }
    if (best && !ai.target) ai.react = h.react ?? rand(0.3, 0.6);
    ai.target = best;
    if (best) { const tp = targetPos(best); ai.lx = tp.x; ai.ly = tp.y; ai.mem = 6; }
    if (!hostile) { ai.lx = null; }
  }
  if (h.snakeAggroR && !h.aggro && G.player.alive) {
    const p = targetPos(G.player);
    if (dist2(p.x, p.y, h.x, h.y) < h.snakeAggroR ** 2 && los(h.x, h.y, p.x, p.y)) { h.aggro = true; alertNear(h, 400); }
  }
  const t = ai.target;
  if (t && (!t.alive || t.down)) { ai.target = null; }
  if (ai.target) {
    const tp = targetPos(ai.target);
    const dx = tp.x - h.x, dy = tp.y - h.y, d = Math.hypot(dx, dy) || 1;
    const want = Math.atan2(dy, dx);
    h.a += clamp(angDiff(h.a, want), -7 * dt, 7 * dt);
    const pref = ai.pref || (ai.pref = h.boss ? 120 : rand(150, 260));
    ai.strafeT = (ai.strafeT || 0) - dt;
    if (ai.strafeT <= 0) { ai.strafeT = rand(0.8, 2); ai.sd = Math.random() < 0.5 ? -1 : 1; }
    let mx = 0, my = 0;
    if (d > pref + 40) { mx += dx / d; my += dy / d; }
    else if (d < pref - 60) { mx -= dx / d; my -= dy / d; }
    mx += -dy / d * ai.sd * 0.6; my += dx / d * ai.sd * 0.6;
    const m = Math.hypot(mx, my) || 1;
    const sp = h.speed * (h.boss && ai.charge > 0 ? 1.8 : 1);
    h.mvx = mx / m * sp; h.mvy = my / m * sp;
    ai.react -= dt;
    ai.burst = (ai.burst ?? 0.6) - dt;
    if (ai.burst < -(h.pause ?? rand(0.4, 0.9))) ai.burst = h.burstLen ?? rand(0.4, 0.9);
    if (ai.react <= 0 && ai.burst > 0 && Math.abs(angDiff(h.a, want)) < 0.3 && d < WEAP[h.weapon || 'pistol'].range * 0.9) {
      if (h.weapon) fire(h, h.a);
    }
    if (h.boss) bossExtras(h, dt, d);
  } else if (hostile && ai.lx != null) {
    ai.mem -= dt;
    const d = dist(h.x, h.y, ai.lx, ai.ly);
    if (d < 30 || ai.mem <= 0) { ai.lx = null; }
    else { steerPath(h, ai.lx, ai.ly, h.speed, dt); if (h.mvx || h.mvy) h.a = Math.atan2(h.mvy, h.mvx); }
  } else if (hostile && G.player.alive && dist2(h.x, h.y, targetPos(G.player).x, targetPos(G.player).y) < (h.mission ? 900 : 650) ** 2) {
    const tp = targetPos(G.player);
    steerPath(h, tp.x, tp.y, h.speed * 0.9, dt);
    if (h.mvx || h.mvy) h.a = Math.atan2(h.mvy, h.mvx);
  } else {
    if (h.home) {
      const dx = h.home.x - h.x, dy = h.home.y - h.y, d = Math.hypot(dx, dy);
      if (d > 20) { h.mvx = dx / d * 70; h.mvy = dy / d * 70; h.a = Math.atan2(dy, dx); }
      else { h.mvx = h.mvy = 0; ai.look = (ai.look || 0) + dt; if (ai.look > 2) { ai.look = 0; ai.la = rand(-Math.PI, Math.PI); } if (ai.la !== undefined) h.a += clamp(angDiff(h.a, ai.la), -2 * dt, 2 * dt); }
    } else if (h.team === 'cop' && !hostile) {
      h.mvx = h.mvy = 0;
    } else { h.mvx = h.mvy = 0; }
  }
}
function bossExtras(h, dt, d) {
  const ai = h.ai;
  ai.sw = (ai.sw || 0) - dt;
  if (ai.sw <= 0) { ai.sw = 5; h.weapon = h.weapon === 'shotgun' ? 'uzi' : 'shotgun'; h.mag = WEAP[h.weapon].mag; h.reloadT = 0; }
  ai.charge = (ai.charge || 0) - dt;
  if (ai.charge < -4 && d < 400) { ai.charge = 1.2; ai.pref = 40; }
  if (ai.charge < 0 && ai.charge > -0.1) ai.pref = 130;
}

function crewAI(h, dt) {
  if (h.down) {
    h.mvx = h.mvy = 0; h.downT -= dt;
    if (h.downT <= 0) { h.down = false; h.hp = h.maxhp * 0.6; G.toast(`${h.name} חזר לקרב`); }
    return;
  }
  const p = G.player;
  const ai = h.ai;
  ai.think = (ai.think || 0) - dt;
  if (ai.think <= 0) {
    ai.think = 0.3;
    let best = null, bd = 1e9;
    for (const o of G.humans) {
      if (!hostileToP(o) || o.inCar && !o.inCar) continue;
      const tp = targetPos(o);
      const d = dist(h.x, h.y, tp.x, tp.y);
      if (d < 500 && d < bd && los(h.x, h.y, tp.x, tp.y)) { bd = d; best = o; }
    }
    ai.target = best;
  }
  let mx = 0, my = 0, sp = 0;
  if (h.task) {
    const t = h.task;
    if (t.type === 'goto' || t.type === 'drill' || t.type === 'talk') {
      const d = dist(h.x, h.y, t.x, t.y);
      if (d > 14) { steerPath(h, t.x, t.y, d > 120 ? 190 : 120, dt); sp = Math.hypot(h.mvx, h.mvy); mx = h.mvx / (sp || 1); my = h.mvy / (sp || 1); h.a = Math.atan2(my, mx); }
      else if (t.face !== undefined) h.a = t.face;
    }
  } else if (!p.inCar) {
    const idx = G.crew.filter(c => c.active).indexOf(h);
    const ang = p.a + Math.PI + (idx - 1) * 0.8;
    const sx = p.x + Math.cos(ang) * 52, sy = p.y + Math.sin(ang) * 52;
    const dx = sx - h.x, dy = sy - h.y, d = Math.hypot(dx, dy);
    if (d > 700 && !inView(h.x, h.y, 0) && !pointInSolid(sx, sy, 10)) { h.x = sx; h.y = sy; }
    else if (d > 26) {
      sp = d > 160 ? 205 : d > 60 ? 150 : 90;
      if (clearWalk(h.x, h.y, sx, sy)) { mx = dx / d; my = dy / d; }
      else { steerPath(h, p.x, p.y, sp, dt); mx = h.mvx / sp; my = h.mvy / sp; }
    }
    if (!ai.target && sp > 0) h.a = Math.atan2(my, mx);
  }
  h.mvx = mx * sp; h.mvy = my * sp;
  const t = ai.target;
  if (t && t.alive && (!h.task || h.task.type !== 'drill')) {
    const tp = targetPos(t);
    const want = Math.atan2(tp.y - h.y, tp.x - h.x);
    h.a += clamp(angDiff(h.a, want), -9 * dt, 9 * dt);
    ai.burst = (ai.burst ?? 0.5) - dt;
    if (ai.burst < -0.5) ai.burst = rand(0.4, 0.8);
    if (ai.burst > 0 && Math.abs(angDiff(h.a, want)) < 0.2) fire(h, h.a);
  }
}

function crewInCarAI(h, dt) {
  // drive-by from the passenger seats
  const c = h.inCar;
  h.x = c.x; h.y = c.y;
  const ai = h.ai;
  ai.think = (ai.think || 0) - dt;
  if (ai.think <= 0) {
    ai.think = 0.35; ai.target = null;
    let bd = 1e9;
    for (const o of G.humans) {
      if (!hostileToP(o)) continue;
      const tp = targetPos(o), d = dist(c.x, c.y, tp.x, tp.y);
      if (d < 380 && d < bd && los(c.x, c.y, tp.x, tp.y)) { bd = d; ai.target = o; }
    }
  }
  if (ai.target && ai.target.alive) {
    const tp = targetPos(ai.target);
    h.a = Math.atan2(tp.y - c.y, tp.x - c.x);
    ai.burst = (ai.burst ?? 0.5) - dt;
    if (ai.burst < -0.8) ai.burst = rand(0.3, 0.6);
    if (ai.burst > 0) { const rm = h.rateMul; h.rateMul = 1.6; fire(h, h.a, true); h.rateMul = rm; }
  }
}
function npcInCarAI(h, dt) {
  const c = h.inCar;
  h.x = c.x; h.y = c.y;
  if (c.driver === h || !h.weapon || !hostileToP(h)) return;
  const p = G.player, tp = targetPos(p);
  const d = dist(c.x, c.y, tp.x, tp.y);
  if (d < 340 && los(c.x, c.y, tp.x, tp.y)) {
    h.a = Math.atan2(tp.y - c.y, tp.x - c.x);
    h.ai.burst = (h.ai.burst ?? 0.5) - dt;
    if (h.ai.burst < -1.2) h.ai.burst = rand(0.3, 0.6);
    if (h.ai.burst > 0) { const am = h.acc; h.acc = (h.acc || 1) * 1.7; const rm = h.rateMul; h.rateMul = 1.8; fire(h, h.a, true); h.acc = am; h.rateMul = rm; }
  }
}

function moveHuman(h, dt) {
  const k = Math.min(1, dt * 12);
  h.vx += (h.mvx - h.vx) * k; h.vy += (h.mvy - h.vy) * k;
  h.x += h.vx * dt; h.y += h.vy * dt;
  pushCircle(h, h.r);
  h.x = clamp(h.x, 6, MAPW - 6); h.y = clamp(h.y, 6, MAPH);
  const sp = Math.hypot(h.vx, h.vy);
  h.moveAmt = Math.min(1, sp / 120);
  h.walk += sp * dt * 0.09;
}
function separateHumans() {
  const hs = G.humans;
  for (let i = 0; i < hs.length; i++) {
    const a = hs[i];
    if (!a.alive || a.inCar) continue;
    for (let j = i + 1; j < hs.length; j++) {
      const b = hs[j];
      if (!b.alive || b.inCar) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      // !(<=) also skips a body whose position went bad, so it cannot spread to everyone else (and freeze Loko)
      if (!(Math.abs(dx) <= 24 && Math.abs(dy) <= 24)) continue;
      const d = Math.hypot(dx, dy), mn = a.r + b.r - 2;
      if (d >= mn || d < 0.01) continue;
      const p = (mn - d) / 2, nx = dx / d, ny = dy / d;
      const wa = a === G.player ? 0.3 : 1, wb = b === G.player ? 0.3 : 1;
      if ((a === G.player || b === G.player)) { const o = a === G.player ? b : a; if (o.team === 'civ' && !o.say && !o.handsUp && Math.random() < 0.05) say(o, pick(BUMP_LINES), 1.6); }
      a.x -= nx * p * wa; a.y -= ny * p * wa; b.x += nx * p * wb; b.y += ny * p * wb;
    }
  }
}

function updateHuman(h, dt) {
  if (!h.alive) { h.deadT += dt; h.say = null; return; }
  if (h.flash > 0) h.flash -= dt;
  if (h.say) { h.say.t -= dt; if (h.say.t <= 0) h.say = null; }
  updateHumanWeapon(h, dt);
  if (h.inCar) {
    if (h === G.player) return;
    if (h.team === 'crew') crewInCarAI(h, dt);
    else npcInCarAI(h, dt);
    return;
  }
  if (h === G.player) return;
  if (h.ctrl === 'civ') civAI(h, dt);
  else if (h.ctrl === 'combat') combatAI(h, dt);
  else if (h.ctrl === 'crew') crewAI(h, dt);
  else if (h.ctrl === 'script') { /* mission moves it */ }
  else { h.mvx = h.mvy = 0; }
  if (h.ctrl === 'script' && h.task) {
    const dx = h.task.x - h.x, dy = h.task.y - h.y, d = Math.hypot(dx, dy);
    if (d > 10) { h.mvx = dx / d * (h.task.speed || 80); h.mvy = dy / d * (h.task.speed || 80); h.a = Math.atan2(dy, dx); }
    else { h.mvx = h.mvy = 0; if (h.task.done) { const f = h.task.done; h.task.done = null; f(h); } }
  }
  moveHuman(h, dt);
}

/* ---------------- police ---------------- */
function setWanted(n) {
  n = clamp(n, 0, 5);
  if (G.noPolice) n = 0;
  if (n > G.wanted) { G.lostT = 0; G.wantedFlash = 1.2; if (G.wanted === 0) Snd.alarm(); }
  G.wanted = n;
}
function onPlayerShot() {
  if (G.wanted > 0 || G.noPolice) return;
  const p = G.player;
  for (const h of G.humans) {
    if (h.alive && h.team === 'cop' && !h.dirty && dist2(h.x, h.y, p.x, p.y) < 650 * 650 && los(h.x, h.y, p.x, p.y)) { setWanted(1); return; }
  }
}
function policeManager(dt) {
  const p = G.player, tp = targetPos(p);
  if (G.wanted <= 0) {
    G.lostT = 0;
    for (const c of G.cars) if (c.cop && c.ai && c.ai.mode === 'chase') { c.ai = { mode: 'traffic', ...(() => { const n = nearestNode(c.x, c.y); return { from: n, to: pick(nodeNeighbors(n.i, n.j)) }; })(), speed: 160 }; c.siren = 0; }
    if (G.heli && !G.heli.boss) G.heli.leave = true;
    return;
  }
  const want = [0, 2, 3, 4, 5, 6][G.wanted];
  let n = 0;
  for (const c of G.cars) if (c.cop && !c.wreck && c.ai && c.ai.mode === 'chase') n++;
  G.copT -= dt;
  if (n < want && G.copT <= 0) { spawnCopCar(); G.copT = G.wanted >= 3 ? 2 : 3.5; }
  if (G.wanted >= 5 && !G.heli && (G.heliT -= dt) <= 0) spawnHeli();
  let seen = false;
  for (const h of G.humans) {
    if (!h.alive || h.team !== 'cop' || h.dirty) continue;
    const hx = h.inCar ? h.inCar.x : h.x, hy = h.inCar ? h.inCar.y : h.y;
    const d2v = dist2(hx, hy, tp.x, tp.y);
    const sight = 700 * (1 - 0.3 * Weather.rain); // rain hides you: police see less far
    if (d2v < sight * sight && los(hx, hy, tp.x, tp.y)) { seen = true; break; }
  }
  if (G.heli && G.heli.alive && dist2(G.heli.x, G.heli.y, tp.x, tp.y) < 420 * 420) seen = true;
  if (seen) G.lostT = 0; else G.lostT += dt;
  G.searching = !seen;
  if (G.lostT > G.searchTime()) { setWanted(0); G.toast('איבדת את המשטרה'); }
}

function spawnHeli() {
  const p = targetPos(G.player);
  G.heli = { x: p.x - 900, y: p.y - 700, a: 0, vx: 0, vy: 0, hp: 700, alive: true, cool: 2, rot: 0, ang: 0, leave: false };
}
function updateHeli(dt) {
  const hl = G.heli; if (!hl) return;
  hl.rot += dt * 30;
  if (!hl.alive) { hl.fall -= dt; hl.x += hl.vx * dt; hl.y += hl.vy * dt; if (hl.fall <= 0) { explode(hl.x, hl.y, 170, 160, G.player); G.heli = null; G.heliT = 25; } return; }
  if (hl.hp <= 0) { hl.alive = false; hl.fall = 1.2; G.banner('המסוק הופל!', ''); G.stats.cars++; return; }
  const p = targetPos(G.player);
  let tx, ty;
  if (hl.leave) { tx = hl.x + 1000; ty = hl.y - 1000; if (dist(hl.x, hl.y, p.x, p.y) > 1600) { G.heli = null; G.heliT = 10; return; } }
  else { hl.ang += dt * 0.5; tx = p.x + Math.cos(hl.ang) * 230; ty = p.y + Math.sin(hl.ang) * 230; }
  const dx = tx - hl.x, dy = ty - hl.y, d = Math.hypot(dx, dy) || 1;
  const sp = Math.min(380, d * 1.5);
  hl.vx += (dx / d * sp - hl.vx) * Math.min(1, dt * 2); hl.vy += (dy / d * sp - hl.vy) * Math.min(1, dt * 2);
  hl.x += hl.vx * dt; hl.y += hl.vy * dt;
  hl.a = Math.atan2(p.y - hl.y, p.x - hl.x);
  hl.cool -= dt;
  if (!hl.leave && hl.cool <= 0 && dist(hl.x, hl.y, p.x, p.y) < 450) {
    hl.cool = 0.12; hl.burst = (hl.burst || 0) + 1;
    if (hl.burst > 8) { hl.burst = 0; hl.cool = 1.8; }
    const a = hl.a + rand(-0.12, 0.12);
    G.bullets.push({ x: hl.x, y: hl.y, px: hl.x, py: hl.y, vx: Math.cos(a) * 1500, vy: Math.sin(a) * 1500, dmg: 9, owner: hl, p: false, life: 0.4 });
    Snd.shot('uzi', hl.x, hl.y);
  }
}
function drawHeli(ctx) {
  const hl = G.heli; if (!hl) return;
  const H = hl.alive ? 240 : 240 * Math.max(0, hl.fall / 1.2);
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(hl.x + 20, hl.y + 30, 34, 14, hl.a, 0, TAU); ctx.fill();
  const [x, y] = proj(hl.x, hl.y, H);
  ctx.save(); ctx.translate(x, y); ctx.rotate(hl.a); const f = 1 + H * PERSP; ctx.scale(f, f);
  ctx.fillStyle = hl.color || '#1e2a44'; ctx.beginPath(); ctx.ellipse(0, 0, 26, 13, 0, 0, TAU); ctx.fill();
  ctx.fillRect(-52, -3, 30, 6); ctx.fillRect(-56, -9, 6, 18);
  ctx.fillStyle = '#9fc4e8'; ctx.beginPath(); ctx.ellipse(12, 0, 10, 8, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f2f2f2'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(hl.label || 'משטרה', -6, 3);
  ctx.strokeStyle = 'rgba(30,30,30,.7)'; ctx.lineWidth = 3;
  for (let k = 0; k < 2; k++) { const a = hl.rot + k * Math.PI / 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * -46, Math.sin(a) * -46); ctx.lineTo(Math.cos(a) * 46, Math.sin(a) * 46); ctx.stroke(); }
  ctx.restore();
}

/* ---------------- drawing people and cars ---------------- */
function drawHuman(ctx, h) {
  const s = h.skin;
  ctx.save(); ctx.translate(h.x, h.y);
  if (!h.alive || h.down) {
    ctx.rotate(h.a + (h.down ? 0 : 0.3));
    ctx.fillStyle = s.pants; ctx.fillRect(-21, -6, 14, 12);
    ctx.fillStyle = s.shirt; ctx.beginPath(); ctx.ellipse(-3, 0, 11, 9, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = s.shirt; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(8, -15); ctx.moveTo(0, 6); ctx.lineTo(6, 16); ctx.stroke();
    ctx.fillStyle = s.skin; ctx.beginPath(); ctx.arc(10, 0, 6, 0, TAU); ctx.fill();
    if (h.down) { ctx.rotate(-(h.a)); ctx.fillStyle = '#ffd24a'; ctx.font = 'bold 18px Rubik'; ctx.textAlign = 'center'; ctx.fillText('!', 0, -18); }
    ctx.restore(); return;
  }
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(1 + Sun.x * 7, 1 + Sun.y * 7, 11, 9, 0, 0, TAU); ctx.fill();
  ctx.rotate(h.a);
  const ph = Math.sin(h.walk) * h.moveAmt;
  ctx.fillStyle = '#18181a';
  ctx.beginPath(); ctx.ellipse(ph * 7, -5, 4.5, 3, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-ph * 7, 5, 4.5, 3, 0, 0, TAU); ctx.fill();
  if (h.handsUp) {
    ctx.fillStyle = s.skin; ctx.beginPath(); ctx.arc(2, -12, 3, 0, TAU); ctx.arc(2, 12, 3, 0, TAU); ctx.fill();
  } else if (h.weapon) {
    const L = WEAP[h.weapon].len;
    const kick = h.kickT ? Math.max(0, 1 - (G.time - h.kickT) * 11) * 3.2 : 0;
    if (kick) ctx.translate(-kick, 0);
    ctx.strokeStyle = s.shirt; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(11, -2); ctx.moveTo(0, 7); ctx.lineTo(11, 2); ctx.stroke();
    if (h.weapon === 'bat') { ctx.fillStyle = '#c8a06a'; ctx.beginPath(); ctx.moveTo(8, -1.5); ctx.lineTo(30, -3.5); ctx.lineTo(30, 3.5); ctx.lineTo(8, 1.5); ctx.fill(); }
    else if (h.weapon === 'flame') { ctx.fillStyle = '#7a1e1e'; ctx.fillRect(-9, -4, 7, 8); ctx.fillStyle = '#2a2a2a'; ctx.fillRect(9, -2.5, L + 4, 5); ctx.fillStyle = '#ff9a2a'; ctx.fillRect(L + 11, -1.5, 3, 3); }
    else ctx.fillStyle = '#121212', ctx.fillRect(9, -2.5, L + 4, 5);
    if (h.weapon === 'rifle' || h.weapon === 'shotgun') { ctx.fillStyle = '#5a3a1e'; ctx.fillRect(4, -2, 7, 4); }
    ctx.fillStyle = s.skin; ctx.beginPath(); ctx.arc(11, 0, 3, 0, TAU); ctx.fill();
    if (kick) ctx.translate(kick, 0);
  } else {
    ctx.fillStyle = s.skin;
    ctx.beginPath(); ctx.arc(-ph * 5, -10, 3, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(ph * 5, 10, 3, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = s.shirt; ctx.beginPath(); ctx.ellipse(0, 0, 7, 11, 0, 0, TAU); ctx.fill();
  if (h.armor > 0 && !h.boss) { ctx.fillStyle = '#34404f'; ctx.beginPath(); ctx.ellipse(-0.5, 0, 6.6, 10, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#5aa8ff'; ctx.fillRect(-5, -1, 2.2, 2); ctx.fillRect(-5, 3, 2.2, 2); ctx.strokeStyle = '#1e2630'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(4, -6); ctx.moveTo(-6, 6); ctx.lineTo(4, 6); ctx.stroke(); }
  if (s.chain) { ctx.strokeStyle = '#f5c518'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(1, 0, 6.5, -1.2, 1.2); ctx.stroke(); }
  ctx.fillStyle = s.skin; ctx.beginPath(); ctx.arc(1, 0, 6, 0, TAU); ctx.fill();
  switch (s.hatType) {
    case 'bandana':
      ctx.fillStyle = s.hat; ctx.beginPath(); ctx.arc(0, 0, 6.3, Math.PI * 0.45, Math.PI * 1.55); ctx.fill();
      ctx.fillRect(-9, -1.5, 4, 3); break;
    case 'cap':
      ctx.fillStyle = s.hat; ctx.beginPath(); ctx.arc(0, 0, 6.2, 0, TAU); ctx.fill(); ctx.fillRect(3, -4, 6, 8); break;
    case 'helmet':
      ctx.fillStyle = s.hat; ctx.beginPath(); ctx.arc(0, 0, 7.4, 0, TAU); ctx.fill(); ctx.fillStyle = '#3a3e46'; ctx.fillRect(4, -3, 3, 6); break;
    case 'curls':
      ctx.fillStyle = s.hair; for (const [x, y] of [[-3, -3], [-3, 3], [0, -4], [0, 4], [-5, 0], [2, 0]]) { ctx.beginPath(); ctx.arc(x, y, 2.8, 0, TAU); ctx.fill(); } break;
    case 'slick':
      ctx.fillStyle = s.hair; ctx.beginPath(); ctx.ellipse(-1.5, 0, 5, 5.6, 0, 0, TAU); ctx.fill(); break;
    case 'long':
      ctx.fillStyle = s.hair; ctx.beginPath(); ctx.ellipse(-3, 0, 6, 7, 0, 0, TAU); ctx.fill(); break;
    case 'bald':
      if (s.tattoo) { ctx.strokeStyle = '#2d8a3a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-4, -3); ctx.quadraticCurveTo(0, 0, -4, 3); ctx.stroke(); } break;
    default:
      ctx.fillStyle = s.hair; ctx.beginPath(); ctx.arc(-1, 0, 5.2, Math.PI * 0.5, Math.PI * 1.5); ctx.fill();
  }
  if (s.glasses) { ctx.fillStyle = '#0d0d0d'; ctx.fillRect(5, -4, 2, 8); }
  if (h.phone && !h.handsUp && !h.weapon) { ctx.fillStyle = s.skin; ctx.beginPath(); ctx.arc(3, -8, 2.6, 0, TAU); ctx.fill(); ctx.fillStyle = '#111'; ctx.fillRect(1, -8.5, 6, 3); }
  if (h.flash > 0) { ctx.globalAlpha = 0.7; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, 0, 8, 12, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  // most people on the street open an umbrella when it rains (and drop it when they run)
  if (Weather.rain > 0.25 && h.team === 'civ' && !h.handsUp && !(h.ai && h.ai.panic > 0)) {
    if (h.umb === undefined) h.umb = Math.random() < 0.7 ? CIV_SHIRTS[(Math.random() * CIV_SHIRTS.length) | 0] : null;
    if (h.umb) {
      ctx.fillStyle = h.umb; ctx.beginPath(); ctx.arc(-1, 0, 15, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1; ctx.beginPath();
      for (let k = 0; k < 4; k++) { const q = k * Math.PI / 4; ctx.moveTo(-1 + Math.cos(q) * 15, Math.sin(q) * 15); ctx.lineTo(-1 - Math.cos(q) * 15, -Math.sin(q) * 15); }
      ctx.stroke(); ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(-1, 0, 1.6, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}
function drawCar(ctx, c) {
  const spr = carSprite(c.model, c.color, c.wreck);
  ctx.save(); ctx.translate(c.x, c.y);
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.save(); ctx.translate(2 + Sun.x * 9, 2 + Sun.y * 9); ctx.rotate(c.a); ctx.fillRect(-c.d.len / 2, -c.d.wid / 2, c.d.len, c.d.wid); ctx.restore();
  ctx.rotate(c.a);
  ctx.drawImage(spr, -c.d.len / 2 - 4, -c.d.wid / 2 - 4, c.d.len + 8, c.d.wid + 8);
  if (!c.wreck) {
    if (c.brake || (c.thr < 0 && c.driver)) { ctx.fillStyle = '#ff2a1a'; ctx.fillRect(-c.d.len / 2 - 1, -c.d.wid / 2 + 2, 3, 5); ctx.fillRect(-c.d.len / 2 - 1, c.d.wid / 2 - 7, 3, 5); }
    if (c.siren > 0 && (c.model === 'police' || c.model === 'swat' || c.model === 'ambulance')) {
      const on = Math.floor(G.time * 8) % 2;
      ctx.fillStyle = on ? '#ff2b2b' : '#2b6bff'; ctx.fillRect(-4, -c.d.wid / 2 + 3, 5, c.d.wid / 2 - 3);
      ctx.fillStyle = on ? '#2b6bff' : '#ff2b2b'; ctx.fillRect(-4, 0, 5, c.d.wid / 2 - 3);
    } else if (c.model === 'police') { ctx.fillStyle = '#7a1a1a'; ctx.fillRect(-4, -c.d.wid / 2 + 3, 5, c.d.wid / 2 - 3); ctx.fillStyle = '#1a2a6a'; ctx.fillRect(-4, 0, 5, c.d.wid / 2 - 3); }
  }
  ctx.restore();
}
