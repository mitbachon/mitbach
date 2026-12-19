'use strict';
/* game.js — loop, player, camera, lighting, HUD, menus and saving */

const $ = id => document.getElementById(id);
const SAVE_KEY = 'loko-save-v1';

const G = {
  state: 'title', time: 0, clock: 0, hour: 18.6,
  humans: [], cars: [], bullets: [], parts: [], pickups: [], grenades: [], decals: [], skids: [], trail: [], flashes: [], targets: [],
  crew: [], player: null, darkness: 0, mission: null, wanted: 0, lostT: 0, copT: 0, heliT: 0, heli: null, noPolice: false, julock: false,
  money: 0, inv: null, gren: 3, rage: 0, rageT: 0, radarT: 0, cd: { S: 0, menman: 0, juju: 0 },
  trauma: 0, hurt: 0, hitStop: 0, regenT: 0, noise: null, view: [0, 0, 1, 1], cam: { x: 0, y: 0, zoom: 1 },
  civKills: [], copKills: 0, spawnT: 0, searching: false, wantedFlash: 0, boss: null, touch: false,
  stats: { kills: 0, cops: 0, cars: 0, missions: 0, missionsTried: 0, earned: 0, time: 0 },
  save: { story: 0, abil: { S: false, menman: false, juju: false }, packages: [] },
  searchTime() { return 6 + this.wanted * 3; },
  touchHint(a, b) { return this.touch ? b : a; },
};
window.G = G;

/* ---------------- canvas ---------------- */
const cv = $('game'), ctx = cv.getContext('2d');
const lc = document.createElement('canvas'), lctx = lc.getContext('2d');
let DPR = 1, CW = 0, CH = 0;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, matchMedia('(pointer:coarse)').matches ? 1.5 : 2);
  CW = innerWidth; CH = innerHeight;
  cv.width = Math.round(CW * DPR); cv.height = Math.round(CH * DPR);
  lc.width = Math.ceil(cv.width / 2); lc.height = Math.ceil(cv.height / 2);
  const mm = $('mini'); mm.width = mm.clientWidth * DPR; mm.height = mm.clientHeight * DPR;
}
addEventListener('resize', resize);

/* light sprites */
const LIGHT = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return c;
})();
function tintLight(col) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return c;
}
const WARM = tintLight('rgba(255,190,90,1)'), REDL = tintLight('rgba(255,30,50,1)'), BLUEL = tintLight('rgba(40,90,255,1)'), FIREL = tintLight('rgba(255,140,40,1)');
const CONE = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const x = c.getContext('2d'), g = x.createRadialGradient(0, 128, 0, 0, 128, 256);
  g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.beginPath(); x.moveTo(0, 128); x.arc(0, 128, 256, -0.42, 0.42); x.closePath(); x.fill(); return c;
})();

/* ---------------- save / load ---------------- */
function freshInv() {
  return { pistol: { owned: true, ammo: 48, mag: 12 }, uzi: { owned: false, ammo: 0, mag: 32 }, shotgun: { owned: false, ammo: 0, mag: 6 }, rifle: { owned: false, ammo: 0, mag: 30 } };
}
G.persist = function () {
  if (!G.player) return;
  G.inv[G.player.weapon].mag = G.player.mag;
  const data = { v: 1, story: G.save.story, abil: G.save.abil, packages: G.save.packages, money: G.money, inv: G.inv, gren: G.gren, stats: G.stats, hour: G.hour };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (e) { /* storage may be blocked */ }
  window.claude?.hot?.snapshot?.(() => data);
};
function loadSave() {
  try { const s = localStorage.getItem(SAVE_KEY); if (s) return JSON.parse(s); } catch (e) { /* ignore */ }
  return window.claude?.hot?.data?.story !== undefined ? window.claude.hot.data : null;
}

/* ---------------- world setup ---------------- */
function buildWorld() {
  genCity();
  for (const p of W.parked) mkCar(p.model || pick(['sedan', 'sedan', 'van', 'sport', 'pickup', 'taxi']), p.x, p.y, p.a, { color: p.color });
  for (const st of W.stores) {
    st.clerk = mkHuman({ x: st.cashier.x, y: st.cashier.y, team: 'civ', ctrl: 'static', a: Math.PI / 2, skin: civSkin() });
    st.clerk.onDeath = () => { st.cool = 120; st.dead = true; };
  }
  const mkCrew = (cid, skin, weapon, name) => {
    const h = mkHuman({ team: 'crew', ctrl: 'crew', skin, weapon, name, hp: 160, maxhp: 160, speed: 160, acc: cid === 'juju' ? 0.45 : 0.8, dmgMul: cid === 'juju' ? 1.3 : 1 });
    h.cid = cid; h.active = false;
    G.humans.splice(G.humans.indexOf(h), 1);
    G.crew.push(h);
  };
  mkCrew('S', SKINS.S, 'pistol', 'S'); mkCrew('menman', SKINS.menman, 'uzi', 'מנמן'); mkCrew('juju', SKINS.juju, 'rifle', 'ג׳וג׳ו');
}
function newPlayer(x, y) {
  const p = mkHuman({ x, y, team: 'player', ctrl: 'player', skin: SKINS.loko, hp: 150, maxhp: 150, weapon: 'pistol', speed: 155, name: 'לוקו', a: Math.PI / 2 });
  G.player = p;
  return p;
}
function startGame(fresh) {
  const s = fresh ? null : loadSave();
  G.money = s ? s.money : 0;
  G.inv = s ? s.inv : freshInv();
  for (const k of WEAP_ORDER) if (!G.inv[k]) G.inv[k] = freshInv()[k];
  G.gren = s ? s.gren : 3;
  G.save = s ? { story: s.story, abil: s.abil, packages: s.packages || [] } : { story: 0, abil: { S: false, menman: false, juju: false }, packages: [] };
  if (s && s.stats) Object.assign(G.stats, s.stats);
  G.hour = s && s.hour ? s.hour : 18.6;
  const start = G.save.story === 0 ? W.poi.prison : W.poi.garage;
  if (!G.player) newPlayer(start.x, start.y);
  G.place(start.x, start.y);
  const p = G.player;
  p.weapon = 'pistol'; p.mag = G.inv.pistol.mag; p.hp = p.maxhp; p.alive = true;
  for (const k of W.packages) if (!G.save.packages.includes(k.id) && !G.pickups.some(q => q.kind === 'package' && q.id === k.id)) { addPickup(k.x, k.y, 'package'); G.pickups[G.pickups.length - 1].id = k.id; }
  G.state = 'play';
  $('title').hidden = true; $('hud').hidden = false;
  resize();
  if (G.touch) $('touch').hidden = false;
  Snd.init();
  if (G.save.story === 0) MS.start(0);
  else G.banner('נווה־זהב', 'המשימה הבאה מחכה במוסך של S (הסימון הצהוב)', 3.5);
  G.persist();
}
G.place = function (x, y) {
  const p = G.player;
  if (p.inCar) leaveCarInstant(p);
  p.x = x; p.y = y; p.vx = p.vy = 0;
  G.cam.x = x; G.cam.y = y;
};
G.revivePlayer = function (x, y, armor) {
  const p = G.player;
  if (p.inCar) leaveCarInstant(p);
  p.alive = true; p.hp = p.maxhp; p.armor = armor; p.down = false;
  if (!G.inv[p.weapon] || !G.inv[p.weapon].owned) p.weapon = 'pistol';
  p.mag = G.inv[p.weapon].mag; p.reloadT = 0;
  G.place(x, y);
  G.rageT = 0; G.hurt = 0; G.trauma = 0;
  G.state = 'play';
  $('death').hidden = true;
};
G.addMoney = function (n) { G.money += n; if (n > 0) G.stats.earned += n; G.moneyPulse = 0.4; };

/* ---------------- death ---------------- */
G.onPlayerDeath = function (reason) {
  if (G.state === 'dead') return;
  G.state = 'dead'; G.deadT = 0;
  const p = G.player;
  if (p.inCar && !reason) leaveCarInstant(p);
  $('death').hidden = false;
  $('deathT').textContent = reason ? 'השליחות נכשלה' : pick(['נפלת', 'לוקו למטה', 'לא היום']);
  $('deathS').textContent = reason || (G.mission && G.mission.cp ? 'חוזרים לנקודת השמירה האחרונה…' : 'מתעוררים בבית החולים…');
  Snd.setEngine(false, 0); Snd.setSiren(0);
};
function afterDeath() {
  if (G.mission && G.mission.cp) { MS.restore(); return; }
  if (G.mission) MS.abort();
  const lose = Math.min(2000, Math.floor(G.money * 0.1));
  G.money -= lose;
  clearCops(); setWanted(0);
  const h = W.poi.hospital;
  G.revivePlayer(h.x, h.y, 0);
  G.banner('בית החולים נווה־זהב', lose ? `חשבון רפואי: −${fmtMoney(lose)}` : 'שוב על הרגליים', 3);
}

/* ---------------- player ---------------- */
function screenToWorld(sx, sy) {
  const z = G.cam.zoom;
  return [G.cam.x + (sx - CW / 2) / z, G.cam.y + (sy - CH / 2) / z];
}
function aimAssist(ang, range = 560, cone = 0.38) {
  const p = G.player;
  let best = null, bd = cone;
  for (const h of G.humans) {
    if (!hostileToP(h)) continue;
    const tp = targetPos(h);
    const d = dist(p.x, p.y, tp.x, tp.y);
    if (d > range) continue;
    const da = Math.abs(angDiff(ang, Math.atan2(tp.y - p.y, tp.x - p.x)));
    if (da < bd && los(p.x, p.y, tp.x, tp.y)) { bd = da; best = tp; }
  }
  return best ? Math.atan2(best.y - p.y, best.x - p.x) : ang;
}
function switchWeapon(dir, key) {
  const p = G.player;
  const owned = WEAP_ORDER.filter(k => G.inv[k].owned);
  let next = key;
  if (!next) { const i = owned.indexOf(p.weapon); next = owned[(i + dir + owned.length) % owned.length]; }
  if (!next || !G.inv[next].owned || next === p.weapon) return;
  G.inv[p.weapon].mag = p.mag;
  p.weapon = next; p.mag = G.inv[next].mag; p.reloadT = 0; p.cool = 0.15;
  Snd.click();
}
function nearestCar(x, y, r) {
  let best = null, bd = r * r;
  for (const c of G.cars) {
    if (c.wreck || c.gone || c.disabled) continue;
    const d = dist2(c.x, c.y, x, y);
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}
function updatePlayer(dt) {
  const p = G.player;
  if (!p.alive) return;
  if (G.regenT > 0) G.regenT -= dt; else if (p.hp < p.maxhp * 0.5) p.hp = Math.min(p.maxhp * 0.5, p.hp + dt * 5);
  // weapon switching
  for (let k = 0; k < 4; k++) if (Input.hit('Digit' + (k + 1))) switchWeapon(0, WEAP_ORDER[k]);
  if (Input.hit('KeyQ') || Input.wheel > 0) switchWeapon(1);
  if (Input.wheel < 0) switchWeapon(-1);
  if (Input.hit('KeyR')) startReload(p);
  // abilities
  if (Input.hit('KeyZ')) useAbility('S');
  if (Input.hit('KeyX')) useAbility('menman');
  if (Input.hit('KeyC')) useAbility('juju');
  if (Input.hit('KeyV')) useAbility('rage');
  // aim
  let aim = p.a, firing = false;
  if (G.touch) {
    const R = Input.R;
    const m = Math.hypot(R.x, R.y);
    if (R.on && m > 0.25) { aim = aimAssist(Math.atan2(R.y, R.x)); firing = m > 0.55; }
    else if (p.inCar) aim = p.inCar.a;
  } else {
    const [wx, wy] = screenToWorld(Input.mx, Input.my);
    const ox = p.inCar ? p.inCar.x : p.x, oy = p.inCar ? p.inCar.y : p.y;
    aim = Math.atan2(wy - oy, wx - ox);
    firing = Input.mdown;
  }
  if (p.inCar) {
    const c = p.inCar;
    p.x = c.x; p.y = c.y; p.a = aim;
    const sp = speedOf(c);
    Snd.setEngine(true, Math.min(1, sp / c.d.max));
    if (firing && G.state === 'play') fire(p, aim, true);
    if (Input.hit('KeyF') || Input.hit('Enter')) {
      leaveCarInstant(p);
      for (const cm of G.crew) if (cm.inCar === c) leaveCarInstant(cm);
      if (sp > 160) { damage(p, 15, null); G.toast('קפצת מרכב נוסע!'); }
      Snd.setEngine(false, 0);
      Snd.setMusicMix(false);
    }
    return;
  }
  Snd.setEngine(false, 0);
  // movement
  let mx = 0, my = 0;
  if (G.touch && Input.L.on) { mx = Input.L.x; my = Input.L.y; const m = Math.hypot(mx, my); if (m > 1) { mx /= m; my /= m; } if (m < 0.12) mx = my = 0; }
  else {
    mx = (Input.down('KeyD') || Input.down('ArrowRight') ? 1 : 0) - (Input.down('KeyA') || Input.down('ArrowLeft') ? 1 : 0);
    my = (Input.down('KeyS') || Input.down('ArrowDown') ? 1 : 0) - (Input.down('KeyW') || Input.down('ArrowUp') ? 1 : 0);
    const m = Math.hypot(mx, my); if (m > 0) { mx /= m; my /= m; }
  }
  const sprint = Input.down('ShiftLeft') || Input.down('ShiftRight') || (G.touch && Math.hypot(Input.L.x, Input.L.y) > 0.92);
  const sp = (sprint ? 225 : 155) * (G.rageT > 0 ? 1.15 : 1);
  p.mvx = mx * sp; p.mvy = my * sp;
  if (G.touch && !(Input.R.on && Math.hypot(Input.R.x, Input.R.y) > 0.25)) { if (mx || my) p.a = Math.atan2(my, mx); }
  else p.a = aim;
  if (firing && G.state === 'play' && !G.dlg.active) fire(p, p.a);
  if (Input.hit('KeyG') && G.gren > 0) {
    G.gren--;
    let tx, ty;
    if (G.touch) { tx = p.x + Math.cos(p.a) * 260; ty = p.y + Math.sin(p.a) * 260; } else [tx, ty] = screenToWorld(Input.mx, Input.my);
    throwGrenade(p, tx, ty);
  }
  moveHuman(p, dt);
  // cars
  const c = nearestCar(p.x, p.y, 62);
  if (c) {
    G.prompt(c.driver ? (G.touch ? 'כפתור רכב — חטוף' : 'F — חטוף את הרכב') : (G.touch ? 'כפתור רכב — היכנס' : 'F — היכנס לרכב'));
    if (Input.hit('KeyF') || Input.hit('Enter')) {
      enterCar(p, c);
      if (c.mission === false && c.temp) c.temp = false;
      for (const cm of G.crew) if (cm.active && !cm.down && !cm.task && dist(cm.x, cm.y, c.x, c.y) < 420) enterCar(cm, c, false);
      c.ai = null; c.siren = c.siren > 0 ? 0 : c.siren;
      Snd.setMusicMix(true);
      showRadio();
    }
  }
}
const STATIONS = ['רדיו לוקו FM', 'גלי נווה־זהב 99.1', 'רדיו נמל — רק להיטים', 'קול הרחוב 104'];
function showRadio() {
  const el = $('station');
  el.textContent = pick(STATIONS);
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
}

function useAbility(k) {
  const a = G.save.abil;
  if (k === 'rage') {
    if (G.rage < 100) { G.toast('הטירוף עוד לא מלא — תילחם!'); return; }
    G.rage = 0; G.rageT = 8; Snd.laugh(); G.banner('לוקו משתגע!', '', 1.2); G.trauma = 0.5;
    return;
  }
  if (!a[k]) { G.toast('עדיין לא זמין — תתקדם בסיפור'); return; }
  if (G.cd[k] > 0) { G.toast(`עוד ${Math.ceil(G.cd[k])} שניות`); return; }
  if (k === 'S') { G.radarT = 10; G.cd.S = 30; G.radio('S', 'סימנתי לך את כולם. אדום זה מי שרוצה אותך מת.'); }
  if (k === 'menman') {
    if (G.wanted === 0) { G.toast('אין משטרה עליך'); return; }
    G.wanted = Math.max(0, G.wanted - 2); G.cd.menman = 75; G.lostT = 0;
    G.radio('menman', 'דיברתי עם החבר׳ה. הם שולחים את הניידות לצד השני של העיר.');
    if (G.wanted === 0) policeManager(0);
  }
  if (k === 'juju') {
    if (G.julock) { G.radio('juju', 'גולן לא עונה… משהו לא בסדר.'); return; }
    if (G.wanted === 0) { G.toast('אין משטרה עליך'); return; }
    setWanted(0); G.cd.juju = 200; G.radio('juju', 'גולן? זה אני. תוריד את החבר׳ה שלך מאיתנו. …מעולה.'); policeManager(0);
  }
}

/* ---------------- free-roam activities ---------------- */
function freeRoam(dt) {
  const p = G.player;
  for (const st of W.stores) {
    if (st.cool > 0) st.cool -= dt;
    if (st.dead && st.cool <= 0 && !inView(st.cashier.x, st.cashier.y)) {
      st.dead = false;
      st.clerk = mkHuman({ x: st.cashier.x, y: st.cashier.y, team: 'civ', ctrl: 'static', a: Math.PI / 2 });
      st.clerk.onDeath = () => { st.cool = 120; st.dead = true; };
    }
    const inside = p.x > st.x && p.x < st.x + st.w && p.y > st.y && p.y < st.y + st.h && !p.inCar;
    const ck = st.clerk;
    if (!inside || !ck || !ck.alive) { st.rob = 0; if (ck) { ck.handsUp = false; } continue; }
    if (st.cool > 0) { G.prompt('הקופה ריקה — תחזור מאוחר יותר'); continue; }
    const da = Math.abs(angDiff(p.a, Math.atan2(ck.y - p.y, ck.x - p.x)));
    if (da < 0.5) {
      st.rob = (st.rob || 0) + dt; ck.handsUp = true;
      G.prompt('תמשיך לכוון… הקופאי מרוקן את הקופה'); G.progress(st.rob / 2.5);
      if (st.rob >= 2.5) {
        st.rob = 0; st.cool = 240; ck.handsUp = false;
        const amt = randi(350, 800);
        addPickup(ck.x, ck.y + 26, 'cash', amt);
        setWanted(Math.max(G.wanted, 2));
        G.banner('שדדת את ' + st.name, '', 2);
      }
    } else { G.prompt('כוון על הקופאי כדי לשדוד את הקופה'); ck.handsUp = false; }
  }
  // gun shop
  const gs = W.poi.gunshop;
  const inShop = !p.inCar && dist(p.x, p.y, gs.x, gs.y) < 38;
  if (inShop && !G.inShopZone) openShop();
  G.inShopZone = inShop;
  // next mission marker
  if (!G.mission && G.save.story < MISSIONS.length) {
    const g = W.poi.garage;
    const d = dist(p.x, p.y, g.x, g.y);
    if (d < 46) {
      if (p.inCar) G.prompt('צא מהרכב כדי להתחיל שליחות');
      else if (G.wanted > 0) G.prompt('אבד את המשטרה קודם');
      else MS.start(G.save.story);
    }
  }
}

/* ---------------- spawning and cleanup ---------------- */
function spawnManager(dt) {
  G.spawnT -= dt;
  if (G.spawnT > 0) return;
  G.spawnT = 0.4;
  const p = G.player, f = p.inCar || p;
  let peds = 0, traffic = 0;
  for (const h of G.humans) if (h.temp && h.team === 'civ' && h.alive && !h.inCar) peds++;
  for (const c of G.cars) if (c.temp && !c.cop && c.driver && c.driver.team === 'civ') traffic++;
  const night = G.darkness > 0.4;
  if (peds < (night ? 14 : 22)) spawnPed();
  if (traffic < (G.mission ? 8 : 12)) spawnTraffic();
  for (const b of W.blocks) {
    if (!b.snake) continue;
    const d = dist(b.x + b.w / 2, b.y + b.h / 2, f.x, f.y);
    if (d < 1000 && !b.sn && (b.snT || 0) < G.clock) {
      b.sn = true;
      for (let k = 0; k < 4; k++) {
        for (let t = 0; t < 20; t++) {
          const x = b.lot.x + rand(20, b.lot.w - 20), y = b.lot.y + rand(20, b.lot.h - 20);
          if (pointInSolid(x, y, 14) || inView(x, y, 0)) continue;
          mkHuman({ x, y, team: 'snake', ctrl: 'combat', temp: true, skin: SKINS.snake, weapon: k === 0 ? 'uzi' : 'pistol', hp: 75, maxhp: 75, home: { x, y }, snakeAggroR: 230, acc: 1.5, blk: b.key, a: rand(0, TAU) });
          break;
        }
      }
    } else if (d > 1700 && b.sn) {
      b.sn = false; b.snT = G.clock + 30;
      for (const h of G.humans) if (h.blk === b.key) h.gone = true;
    }
  }
  for (const h of G.humans) {
    if (!h.temp || h.inCar) continue;
    const d = dist2(h.x, h.y, f.x, f.y);
    if (d > 1600 * 1600 || (!h.alive && h.deadT > 25 && !inView(h.x, h.y))) h.gone = true;
  }
  for (const c of G.cars) {
    if (c === p.inCar) continue;
    const d = dist2(c.x, c.y, f.x, f.y);
    if ((c.temp && d > 1700 * 1700 && !inView(c.x, c.y)) || (c.wreck && c.temp && d > 1200 * 1200)) {
      if (carOccupants(c).some(o => o === p || o.team === 'crew')) continue;
      c.gone = true;
    }
  }
}
function sweep() {
  if (G.cars.some(c => c.gone)) {
    for (const c of G.cars) if (c.gone) for (const o of carOccupants(c)) { if (o === G.player || o.team === 'crew') leaveCarInstant(o); else { o.gone = true; o.inCar = null; } }
    G.cars = G.cars.filter(c => !c.gone);
  }
  if (G.humans.some(h => h.gone)) G.humans = G.humans.filter(h => !h.gone || h === G.player);
  let deadCount = 0;
  for (let i = G.humans.length - 1; i >= 0; i--) { const h = G.humans[i]; if (!h.alive && h !== G.player && ++deadCount > 40) G.humans.splice(i, 1); }
}

/* ---------------- camera ---------------- */
function baseZoom() { return Math.min(Math.max(CW, CH) / 1020, Math.min(CW, CH) / 520); }
function updateCamera(dt) {
  const p = G.player, c = p.inCar;
  let tx, ty, z = baseZoom();
  if (c) {
    tx = c.x + c.vx * 0.42; ty = c.y + c.vy * 0.42;
    z *= 0.86 - Math.min(1, speedOf(c) / 450) * 0.16;
  } else {
    tx = p.x; ty = p.y;
    if (!G.touch) {
      const [wx, wy] = screenToWorld(Input.mx, Input.my);
      tx += clamp((wx - p.x) * 0.22, -150, 150); ty += clamp((wy - p.y) * 0.22, -110, 110);
    } else { tx += Math.cos(p.a) * 40; ty += Math.sin(p.a) * 40; }
  }
  const k = Math.min(1, dt * 5);
  G.cam.x += (tx - G.cam.x) * k; G.cam.y += (ty - G.cam.y) * k;
  G.cam.zoom += (z - G.cam.zoom) * Math.min(1, dt * 2);
  const hw = CW / 2 / G.cam.zoom, hh = CH / 2 / G.cam.zoom;
  G.view = [G.cam.x - hw, G.cam.y - hh, G.cam.x + hw, G.cam.y + hh];
}

/* ---------------- time of day ---------------- */
function darknessAt(h) {
  if (h >= 7 && h < 17) return 0;
  if (h >= 17 && h < 20) return (h - 17) / 3 * 0.66;
  if (h >= 20 || h < 5) return 0.66;
  return (7 - h) / 2 * 0.66;
}

/* ---------------- rendering ---------------- */
function render() {
  const z = G.cam.zoom * DPR;
  const tr = G.trauma * G.trauma;
  const sx = (Math.random() - 0.5) * tr * 26 * DPR, sy = (Math.random() - 0.5) * tr * 26 * DPR;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#111'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(z, 0, 0, z, cv.width / 2 - G.cam.x * z + sx, cv.height / 2 - G.cam.y * z + sy);
  const v = G.view;
  const night = G.darkness / 0.66;
  drawGround(ctx, v);
  // decals
  for (const d of G.decals) {
    if (d.x < v[0] - 40 || d.x > v[2] + 40 || d.y < v[1] - 40 || d.y > v[3] + 40) continue;
    ctx.fillStyle = d.t === 'blood' ? 'rgba(90,6,6,.65)' : 'rgba(10,10,10,.55)';
    ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r, d.r * 0.75, 0, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = 'rgba(15,15,15,.35)';
  for (const s of G.skids) if (s.x > v[0] && s.x < v[2] && s.y > v[1] && s.y < v[3]) ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
  drawMarkers(ctx);
  // pickups
  for (const k of G.pickups) {
    if (!inView(k.x, k.y)) continue;
    const b = Math.sin(k.t * 4) * 2.5;
    ctx.save(); ctx.translate(k.x, k.y + b);
    if (k.kind === 'cash') { ctx.fillStyle = '#2d8a3a'; ctx.fillRect(-7, -4, 14, 8); ctx.fillStyle = '#9be89b'; ctx.fillRect(-5, -2, 10, 4); }
    else if (k.kind === 'health') { ctx.fillStyle = '#fff'; ctx.fillRect(-8, -8, 16, 16); ctx.fillStyle = '#d33'; ctx.fillRect(-2.5, -6, 5, 12); ctx.fillRect(-6, -2.5, 12, 5); }
    else if (k.kind === 'ammo') { ctx.fillStyle = '#6b5a2a'; ctx.fillRect(-7, -5, 14, 10); ctx.fillStyle = '#e8c35a'; ctx.fillRect(-5, -3, 3, 6); ctx.fillRect(-1, -3, 3, 6); ctx.fillRect(3, -3, 3, 6); }
    else if (k.kind === 'bag') { ctx.fillStyle = '#c9a227'; ctx.beginPath(); ctx.arc(0, 2, 10, 0, TAU); ctx.fill(); ctx.fillStyle = '#7a5a12'; ctx.fillRect(-3, -10, 6, 5); ctx.fillStyle = '#4a3a0a'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('$', 0, 6); }
    else if (k.kind === 'package') { ctx.fillStyle = 'rgba(255,210,74,.25)'; ctx.beginPath(); ctx.arc(0, 0, 20 + Math.sin(k.t * 3) * 4, 0, TAU); ctx.fill(); ctx.fillStyle = '#b8862b'; ctx.fillRect(-8, -8, 16, 16); ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 2; ctx.strokeRect(-8, -8, 16, 16); }
    ctx.restore();
  }
  for (const t of G.targets) {
    if (!t.alive) continue;
    ctx.fillStyle = '#6a4e2a'; ctx.fillRect(t.x - 9, t.y + 2, 18, 10);
    ctx.fillStyle = '#4caa5a'; ctx.beginPath(); ctx.arc(t.x, t.y, 5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#a8f0b0'; ctx.fillRect(t.x - 1.5, t.y - 9, 3, 6);
  }
  for (const h of G.humans) if (!h.alive && inView(h.x, h.y)) drawHuman(ctx, h);
  for (const g of G.grenades) { ctx.fillStyle = '#2d3b23'; ctx.beginPath(); ctx.arc(g.x, g.y, 4.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#e33'; ctx.fillRect(g.x - 1, g.y - 6, 2, 2); }
  for (const c of G.cars) if (inView(c.x, c.y, 80)) drawCar(ctx, c);
  for (const h of G.humans) if (h.alive && !h.inCar && inView(h.x, h.y)) drawHuman(ctx, h);
  // bullet trails
  ctx.lineCap = 'round';
  for (const t of G.trail) { ctx.strokeStyle = t.p ? 'rgba(255,236,150,.9)' : 'rgba(255,150,120,.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(t.x0, t.y0); ctx.lineTo(t.x1, t.y1); ctx.stroke(); }
  for (const b of G.bullets) { ctx.strokeStyle = b.p ? 'rgba(255,240,170,.9)' : 'rgba(255,160,130,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.012, b.y - b.vy * 0.012); ctx.stroke(); }
  drawParts(ctx);
  drawBuildings(ctx, v, night);
  drawHeli(ctx);
  drawLights(z, sx, sy);
  // overhead indicators (after lighting so they stay readable)
  ctx.setTransform(z, 0, 0, z, cv.width / 2 - G.cam.x * z + sx, cv.height / 2 - G.cam.y * z + sy);
  drawOverhead(ctx);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawScreenFx();
}

function drawMarkers(ctx) {
  const t = G.time;
  const ring = (x, y, r, col, label) => {
    if (!inView(x, y, r + 60)) return;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = col.replace('A', '.16'); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = col.replace('A', '.9'); ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -t * 20;
    ctx.beginPath(); ctx.arc(0, 0, r * (0.92 + Math.sin(t * 4) * 0.06), 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    if (label) { ctx.font = 'bold 20px "Secular One", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = col.replace('A', '1'); ctx.fillText(label, 0, 1); ctx.textBaseline = 'alphabetic'; }
    ctx.restore();
  };
  const m = G.mission;
  if (m && m.marker) ring(m.marker.x, m.marker.y, m.marker.r || 50, 'rgba(255,214,64,A)');
  if (!m && G.save.story < MISSIONS.length) ring(W.poi.garage.x, W.poi.garage.y, 40, 'rgba(255,214,64,A)', String(G.save.story + 1));
  if (!m) ring(W.poi.gunshop.x, W.poi.gunshop.y, 32, 'rgba(90,170,255,A)', '⌖');
  if (!m) for (const st of W.stores) if (st.cool <= 0 && !st.dead) ring(st.door.x, st.door.y - 30, 22, 'rgba(90,230,140,A)', '$');
}

function drawOverhead(ctx) {
  const m = G.mission;
  // beam over the objective
  if (m && m.marker && inView(m.marker.x, m.marker.y, 100)) {
    const [px, py] = proj(m.marker.x, m.marker.y, 120);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255,200,60,.35)'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(m.marker.x, m.marker.y); ctx.lineTo(px, py); ctx.stroke();
    ctx.restore();
    const b = Math.sin(G.time * 5) * 6;
    ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.moveTo(px, py + 18 + b); ctx.lineTo(px - 12, py - 4 + b); ctx.lineTo(px + 12, py - 4 + b); ctx.fill();
  }
  // enemy markers
  for (const h of G.humans) {
    if (!h.alive || !inView(h.x, h.y)) continue;
    const tp = targetPos(h);
    if ((m && h.mission && hostileToP(h)) || (G.radarT > 0 && hostileToP(h))) {
      ctx.fillStyle = '#ff3b4f'; ctx.beginPath(); ctx.moveTo(tp.x, tp.y - 20); ctx.lineTo(tp.x - 6, tp.y - 30); ctx.lineTo(tp.x + 6, tp.y - 30); ctx.fill();
    }
    if (h.team === 'crew' && h.active && !h.inCar) {
      ctx.font = 'bold 11px Rubik, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillText(h.name, h.x + 1, h.y - 19);
      ctx.fillStyle = CHAR[h.cid].color; ctx.fillText(h.name, h.x, h.y - 20);
      if (h.hp < h.maxhp) { ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(h.x - 14, h.y - 16, 28, 3); ctx.fillStyle = '#5be37a'; ctx.fillRect(h.x - 14, h.y - 16, 28 * h.hp / h.maxhp, 3); }
    }
    if (h.ai && h.ai.panic === undefined && h.team === 'cop' && G.wanted > 0 && !h.inCar) { /* cops: no tag */ }
  }
  // aim line for the mouse
  const p = G.player;
  if (!G.touch && p.alive && !p.inCar && G.state === 'play') {
    const [wx, wy] = screenToWorld(Input.mx, Input.my);
    ctx.strokeStyle = G.rageT > 0 ? 'rgba(255,60,80,.9)' : 'rgba(255,255,255,.85)'; ctx.lineWidth = 2 / G.cam.zoom;
    ctx.beginPath(); ctx.arc(wx, wy, 9 / G.cam.zoom * 1.2, 0, TAU); ctx.moveTo(wx - 16 / G.cam.zoom, wy); ctx.lineTo(wx - 5 / G.cam.zoom, wy); ctx.moveTo(wx + 5 / G.cam.zoom, wy); ctx.lineTo(wx + 16 / G.cam.zoom, wy); ctx.stroke();
  }
}

function drawLights(z, sx, sy) {
  const dark = G.darkness;
  if (dark < 0.03) return;
  const lz = z / 2;
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  lctx.globalCompositeOperation = 'source-over';
  lctx.clearRect(0, 0, lc.width, lc.height);
  lctx.fillStyle = `rgba(6,10,32,${dark})`; lctx.fillRect(0, 0, lc.width, lc.height);
  lctx.globalCompositeOperation = 'destination-out';
  lctx.setTransform(lz, 0, 0, lz, lc.width / 2 - G.cam.x * lz + sx / 2, lc.height / 2 - G.cam.y * lz + sy / 2);
  const L = (x, y, r, a) => { lctx.globalAlpha = a; lctx.drawImage(LIGHT, x - r, y - r, r * 2, r * 2); };
  for (const l of W.lamps) if (inView(l.x, l.y, 160)) L(l.x, l.y, 150, 0.85);
  for (const o of W.interiors) if (inView(o.x + o.w / 2, o.y + o.h / 2, 300) && o.fade > 0.05) { lctx.globalAlpha = 0.75 * o.fade; lctx.fillRect(o.x, o.y, o.w, o.h); }
  for (const c of G.cars) {
    if (c.wreck || !inView(c.x, c.y, 260)) continue;
    if (c.driver) {
      lctx.save(); lctx.translate(c.x + Math.cos(c.a) * c.d.len * 0.45, c.y + Math.sin(c.a) * c.d.len * 0.45); lctx.rotate(c.a);
      lctx.globalAlpha = 0.95; lctx.drawImage(CONE, 0, -128, 300, 256); lctx.restore();
    }
    if (c.burn > 0) L(c.x, c.y, 170, 1);
  }
  const p = G.player;
  L(p.inCar ? p.inCar.x : p.x, p.inCar ? p.inCar.y : p.y, 110, 0.6);
  for (const f of G.flashes) L(f.x, f.y, f.r, Math.min(1, f.t * 12));
  for (const pt of G.parts) if (pt.type === 'fire' && Math.random() < 0.3) L(pt.x, pt.y, 50, 0.4);
  if (G.heli && G.heli.alive) { const tp = targetPos(p); L(tp.x + Math.sin(G.time) * 30, tp.y + Math.cos(G.time * 1.3) * 30, 150, 1); }
  for (const k of G.pickups) if (k.kind === 'package' || k.kind === 'bag') L(k.x, k.y, 60, 0.7);
  if (G.mission && G.mission.marker) L(G.mission.marker.x, G.mission.marker.y, 90, 0.8);
  lctx.globalAlpha = 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(lc, 0, 0, cv.width, cv.height);
  // colored glow pass
  ctx.setTransform(z, 0, 0, z, cv.width / 2 - G.cam.x * z + sx, cv.height / 2 - G.cam.y * z + sy);
  ctx.globalCompositeOperation = 'lighter';
  const glow = (spr, x, y, r, a) => { ctx.globalAlpha = a; ctx.drawImage(spr, x - r, y - r, r * 2, r * 2); };
  const on = Math.floor(G.time * 8) % 2;
  for (const c of G.cars) if (c.siren > 0 && !c.wreck && inView(c.x, c.y, 140)) glow(on ? REDL : BLUEL, c.x, c.y, 110, 0.35 * dark + 0.1);
  for (const l of W.lamps) if (inView(l.x, l.y, 120)) glow(WARM, l.x, l.y, 120, 0.22 * dark);
  for (const f of G.flashes) glow(FIREL, f.x, f.y, f.r * 0.6, 0.5);
  for (const c of G.cars) if (c.burn > 0 && inView(c.x, c.y, 150)) glow(FIREL, c.x, c.y, 140, 0.4 + Math.random() * 0.2);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

function drawScreenFx() {
  const W2 = cv.width, H2 = cv.height;
  if (G.hour > 16.5 && G.hour < 19.8) { ctx.fillStyle = `rgba(255,110,50,${0.07 * Math.sin((G.hour - 16.5) / 3.3 * Math.PI)})`; ctx.fillRect(0, 0, W2, H2); }
  if (G.rageT > 0 || G.hurt > 0 || G.player.hp < G.player.maxhp * 0.3) {
    const a = G.rageT > 0 ? 0.45 : G.hurt > 0 ? G.hurt : 0.25 + Math.sin(G.time * 6) * 0.1;
    const g = ctx.createRadialGradient(W2 / 2, H2 / 2, Math.min(W2, H2) * 0.3, W2 / 2, H2 / 2, Math.max(W2, H2) * 0.75);
    g.addColorStop(0, 'rgba(160,0,20,0)'); g.addColorStop(1, `rgba(170,0,25,${a})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W2, H2);
  }
  if (G.rageT > 0) { ctx.fillStyle = 'rgba(120,0,30,.12)'; ctx.fillRect(0, 0, W2, H2); }
  // edge arrow to the objective
  const m = G.mission;
  const tgt = m && m.marker ? m.marker : m && m.d && m.d.tzefa && m.d.tzefa.alive && m.st && !m.st.cut && m.i >= 5 && m.idx === 3 ? targetPos(m.d.tzefa) : m && m.d && m.d.golan && m.d.golan.alive ? targetPos(m.d.golan) : null;
  if (tgt && !inView(tgt.x, tgt.y, -30)) {
    const a = Math.atan2(tgt.y - G.cam.y, tgt.x - G.cam.x);
    const mg = 56 * DPR, hw = W2 / 2 - mg, hh = H2 / 2 - mg, ca = Math.cos(a), sa = Math.sin(a);
    const r = Math.min(hw / Math.max(Math.abs(ca), 1e-6), hh / Math.max(Math.abs(sa), 1e-6));
    const x = W2 / 2 + ca * r, y = H2 / 2 + sa * r;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(DPR, DPR);
    ctx.fillStyle = m.marker ? '#ffd24a' : '#ff3b4f'; ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-8, -12); ctx.lineTo(-3, 0); ctx.lineTo(-8, 12); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

/* ---------------- minimap ---------------- */
function drawMinimap() {
  const mm = $('mini');
  if (mm.width !== Math.round(mm.clientWidth * DPR)) { mm.width = Math.round(mm.clientWidth * DPR); mm.height = Math.round(mm.clientHeight * DPR); }
  if (!mm.width) return;
  const x = mm.getContext('2d');
  const w = mm.width, h = mm.height, S = 2.2 * DPR * (mm.clientWidth / 180);
  const f = G.player.inCar || G.player;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.fillStyle = '#16202a'; x.fillRect(0, 0, w, h);
  x.save();
  x.translate(w / 2, h / 2); x.scale(S * DPR / DPR, S * DPR / DPR);
  x.translate(-f.x * MM_S, -f.y * MM_S);
  x.drawImage(W.minimap, 0, 0);
  const k = MM_S;
  const dot = (px, py, r, col) => { x.fillStyle = col; x.beginPath(); x.arc(px * k, py * k, r / S * DPR, 0, TAU); x.fill(); };
  const icon = (px, py, col, txt) => {
    const hw = w / 2 / S, hh = h / 2 / S;
    let ix = clamp(px * k, f.x * k - hw + 8 / S * DPR, f.x * k + hw - 8 / S * DPR), iy = clamp(py * k, f.y * k - hh + 8 / S * DPR, f.y * k + hh - 8 / S * DPR);
    x.fillStyle = col; x.beginPath(); x.arc(ix, iy, 7 / S * DPR, 0, TAU); x.fill();
    if (txt) { x.fillStyle = '#111'; x.font = `bold ${9 / S * DPR}px Rubik`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, ix, iy + 0.5 / S); }
  };
  if (!G.mission) {
    icon(W.poi.gunshop.x, W.poi.gunshop.y, '#5aaaff', '⌖');
    if (G.save.story < MISSIONS.length) icon(W.poi.garage.x, W.poi.garage.y, '#ffd24a', String(G.save.story + 1));
    for (const st of W.stores) if (st.cool <= 0 && !st.dead) dot(st.door.x, st.door.y, 3.5, '#5be37a');
  }
  for (const c of G.cars) if (c.cop && !c.wreck && G.wanted > 0) dot(c.x, c.y, 3, Math.floor(G.time * 6) % 2 ? '#ff3344' : '#3366ff');
  for (const h of G.humans) {
    if (!h.alive) continue;
    if (h.team === 'crew' && h.active && !h.inCar) dot(h.x, h.y, 2.6, CHAR[h.cid].color);
    else if (hostileToP(h) && (G.radarT > 0 || h.mission || dist2(h.x, h.y, f.x, f.y) < 500 * 500)) dot(targetPos(h).x, targetPos(h).y, 2.4, '#ff4455');
  }
  if (G.heli) dot(G.heli.x, G.heli.y, 4, '#ff8844');
  const m = G.mission;
  if (m && m.marker) icon(m.marker.x, m.marker.y, '#ffd24a', '');
  if (m && m.d) for (const key of ['tzefa', 'golan', 'boss']) { const e = m.d[key]; if (e && e.alive && e.mission) { const tp = targetPos(e); icon(tp.x, tp.y, '#ff3b4f', ''); } }
  x.restore();
  // player arrow
  x.save(); x.translate(w / 2, h / 2); x.rotate((G.player.inCar ? G.player.inCar.a : G.player.a)); x.scale(DPR, DPR);
  x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 1.5;
  x.beginPath(); x.moveTo(8, 0); x.lineTo(-6, -6); x.lineTo(-3, 0); x.lineTo(-6, 6); x.closePath(); x.fill(); x.stroke();
  x.restore();
  if (G.radarT > 0) { x.strokeStyle = `rgba(255,60,80,${0.5 + Math.sin(G.time * 8) * 0.3})`; x.lineWidth = 4 * DPR; x.strokeRect(0, 0, w, h); }
}

/* ---------------- HUD (DOM) ---------------- */
let _obj = '', _prompt = '', _promptSet = false, _prog = -1, _progSet = false;
G.objective = t => { if (t !== _obj) { _obj = t; $('obj').textContent = t; $('obj').hidden = !t; } };
G.prompt = t => { _promptSet = true; if (t !== _prompt) { _prompt = t; $('prompt').textContent = t; } };
G.progress = k => { _progSet = true; _prog = clamp(k, 0, 1); };
let toastT = 0;
G.toast = t => { const e = $('toast'); e.textContent = t; e.hidden = false; toastT = 2.6; };
let bannerT = 0;
G.banner = (t, s, d = 2.5) => { $('bT').textContent = t; $('bS').textContent = s || ''; const e = $('banner'); e.hidden = false; e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); bannerT = d; };
const radioQ = []; let radioT = 0;
G.radio = (who, text) => { radioQ.push([who, text]); if (radioT <= 0) nextRadio(); };
function nextRadio() {
  const r = radioQ.shift();
  const el = $('radio');
  if (!r) { el.hidden = true; return; }
  const [who, text] = r;
  el.querySelector('img').src = portrait(who);
  el.querySelector('b').textContent = CHAR[who].name;
  el.querySelector('b').style.color = CHAR[who].color;
  el.querySelector('span').textContent = text;
  el.hidden = false; radioT = 2.2 + text.length * 0.045;
}

G.dlg = {
  active: false, lines: [], i: 0, shown: 0, done: null,
  play(lines, done) {
    this.lines = lines; this.i = 0; this.done = done; this.active = true;
    $('dlg').hidden = false; $('letter').hidden = false;
    this.show();
  },
  show() {
    const [who, text] = this.lines[this.i];
    $('dImg').src = portrait(who);
    $('dImg').hidden = who === 'narrator';
    $('dName').textContent = CHAR[who].name;
    $('dName').style.color = CHAR[who].color;
    $('dlg').classList.toggle('narr', who === 'narrator');
    this.text = text; this.shown = 0;
    $('dText').textContent = '';
    if (who === 'loko' && /הרוג|לעצור|שווה/.test(text)) Snd.laugh();
  },
  tick(dt) {
    if (!this.active) return;
    if (this.shown < this.text.length) {
      this.shown = Math.min(this.text.length, this.shown + dt * 55);
      $('dText').textContent = this.text.slice(0, Math.floor(this.shown));
    }
  },
  advance() {
    if (!this.active) return;
    if (this.shown < this.text.length) { this.shown = this.text.length; $('dText').textContent = this.text; return; }
    Snd.ui();
    this.i++;
    if (this.i >= this.lines.length) { this.close(); return; }
    this.show();
  },
  close() {
    this.active = false; $('dlg').hidden = true; $('letter').hidden = true;
    const f = this.done; this.done = null; if (f) f();
  },
};

let hudT = 0;
function updateHUD(dt) {
  const p = G.player;
  $('hpI').style.width = (p.hp / p.maxhp * 100) + '%';
  $('arI').style.width = p.armor + '%';
  $('ar').hidden = p.armor <= 0;
  $('rageI').style.width = (G.rageT > 0 ? G.rageT / 8 * 100 : G.rage) + '%';
  $('rage').classList.toggle('full', G.rage >= 100 || G.rageT > 0);
  if (!_promptSet && _prompt) { _prompt = ''; $('prompt').textContent = ''; }
  $('prompt').hidden = !_prompt;
  _promptSet = false;
  $('prog').hidden = !_progSet; if (_progSet) $('progI').style.width = (_prog * 100) + '%';
  _progSet = false;
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').hidden = true; }
  if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $('banner').hidden = true; }
  if (radioT > 0) { radioT -= dt; if (radioT <= 0) nextRadio(); }
  if (G.boss && G.boss.alive) {
    $('boss').hidden = false; $('bossN').textContent = G.boss.name;
    $('bossI').style.width = (G.boss.hp / G.boss.maxhp * 100) + '%';
    $('bossA').style.width = (G.boss.armor / 250 * 100) + '%';
  } else $('boss').hidden = true;
  hudT -= dt;
  if (hudT > 0) return;
  hudT = 0.1;
  $('money').textContent = fmtMoney(G.money);
  $('money').classList.toggle('pulse', (G.moneyPulse || 0) > 0);
  const stars = $('stars').children;
  for (let i = 0; i < 5; i++) {
    stars[i].classList.toggle('on', i < G.wanted);
    stars[i].classList.toggle('blink', i < G.wanted && (G.searching || G.wantedFlash > 0));
  }
  const w = WEAP[p.weapon];
  $('wName').textContent = w.name;
  $('wAmmo').textContent = p.reloadT > 0 ? 'טוען…' : `${p.mag} / ${G.inv[p.weapon].ammo}`;
  $('gren').textContent = G.gren;
  for (const el of document.querySelectorAll('#abil [data-ab]')) {
    const k = el.dataset.ab;
    if (k === 'rage') { el.classList.toggle('ready', G.rage >= 100); continue; }
    const on = G.save.abil[k];
    el.hidden = !on;
    const cd = G.cd[k];
    el.classList.toggle('cool', cd > 0);
    el.querySelector('i').textContent = cd > 0 ? Math.ceil(cd) : '';
  }
  for (const el of document.querySelectorAll('#touch [data-ab]')) { const k = el.dataset.ab; el.hidden = k !== 'rage' && !G.save.abil[k]; el.classList.toggle('cool', k !== 'rage' && G.cd[k] > 0); el.classList.toggle('ready', k === 'rage' && G.rage >= 100); }
}

/* ---------------- shop ---------------- */
const SHOP = [
  { name: 'תחמושת לאקדח', sub: '+36 כדורים', price: 120, buy() { G.inv.pistol.ammo += 36; } },
  { name: 'עוזי', sub: 'מקלע יד, יורה מהר', price: 1500, story: 2, own: 'uzi', buy() { G.inv.uzi.owned = true; G.inv.uzi.ammo += 64; } },
  { name: 'תחמושת לעוזי', sub: '+64 כדורים', price: 250, need: 'uzi', buy() { G.inv.uzi.ammo += 64; } },
  { name: 'שוטגן', sub: 'עוצמה מטווח קצר', price: 3000, story: 3, own: 'shotgun', buy() { G.inv.shotgun.owned = true; G.inv.shotgun.ammo += 18; } },
  { name: 'כדורי שוטגן', sub: '+18', price: 220, need: 'shotgun', buy() { G.inv.shotgun.ammo += 18; } },
  { name: 'רובה סער', sub: 'מדויק וקטלני', price: 6000, story: 4, own: 'rifle', buy() { G.inv.rifle.owned = true; G.inv.rifle.ammo += 60; } },
  { name: 'תחמושת לרובה', sub: '+60 כדורים', price: 400, need: 'rifle', buy() { G.inv.rifle.ammo += 60; } },
  { name: 'רימונים', sub: '×3 (מקש G)', price: 700, buy() { G.gren += 3; } },
  { name: 'אפוד מגן', sub: 'שריון מלא', price: 500, buy() { G.player.armor = 100; } },
  { name: 'ערכת עזרה ראשונה', sub: 'בריאות מלאה', price: 250, buy() { G.player.hp = G.player.maxhp; } },
];
function openShop() {
  G.state = 'shop';
  $('shop').hidden = false;
  renderShop();
  Snd.ui();
}
function renderShop() {
  $('shopMoney').textContent = fmtMoney(G.money);
  $('shopList').innerHTML = SHOP.map((it, i) => {
    const locked = it.story && G.save.story < it.story;
    const owned = it.own && G.inv[it.own].owned;
    const need = it.need && !G.inv[it.need].owned;
    const dis = locked || owned || need || G.money < it.price;
    const note = locked ? `נפתח אחרי פרק ${it.story}` : owned ? 'כבר שלך' : need ? 'צריך את הנשק קודם' : it.sub;
    return `<button class="item" data-i="${i}" ${dis ? 'disabled' : ''}><b>${it.name}</b><small>${note}</small><span>${fmtMoney(it.price)}</span></button>`;
  }).join('');
}
$('shopList').addEventListener('click', e => {
  const b = e.target.closest('.item'); if (!b || b.disabled) return;
  const it = SHOP[+b.dataset.i];
  if (G.money < it.price) return;
  G.money -= it.price; it.buy(); Snd.cash(); renderShop(); G.persist();
});
function closeShop() { $('shop').hidden = true; G.state = 'play'; Snd.ui(); }
$('shopClose').addEventListener('click', closeShop);

/* ---------------- pause menu ---------------- */
function openPause() {
  if (G.state !== 'play') return;
  G.state = 'pause'; $('pause').hidden = false;
  if (G.player.inCar) Snd.setEngine(false, 0);
  Snd.setSiren(0);
  const s = G.stats;
  $('stats').innerHTML = [
    ['כסף', fmtMoney(G.money)], ['שליחויות', `${G.save.story}/${MISSIONS.length}`], ['חבילות נסתרות', `${G.save.packages.length}/10`],
    ['חיסולים', s.kills], ['שוטרים', s.cops], ['רכבים שהתפוצצו', s.cars],
  ].map(([a, b]) => `<div><small>${a}</small><b>${b}</b></div>`).join('');
  $('replay').innerHTML = MISSIONS.map((m, i) => `<button data-m="${i}" ${i < G.save.story ? '' : 'disabled'}>${i + 1}. ${m.title}</button>`).join('');
  $('pCp').hidden = !(G.mission && G.mission.cp);
  $('pAbort').hidden = !G.mission;
  $('sndMus').textContent = Snd.musicOn ? 'מוזיקה: פועלת' : 'מוזיקה: כבויה';
  $('sndFx').textContent = Snd.sfxOn ? 'אפקטים: פועלים' : 'אפקטים: כבויים';
  drawBigMap();
}
function closePause() { $('pause').hidden = true; G.state = 'play'; }
function drawBigMap() {
  const c = $('bigmap'), x = c.getContext('2d');
  const s = Math.min(c.clientWidth, 420) / W.minimap.width;
  c.width = W.minimap.width * s * DPR; c.height = W.minimap.height * s * DPR;
  x.setTransform(s * DPR, 0, 0, s * DPR, 0, 0);
  x.drawImage(W.minimap, 0, 0);
  const k = MM_S;
  const icon = (px, py, col, t) => { x.fillStyle = col; x.beginPath(); x.arc(px * k, py * k, 6, 0, TAU); x.fill(); if (t) { x.fillStyle = '#111'; x.font = 'bold 8px Rubik'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, px * k, py * k + 0.5); } };
  icon(W.poi.garage.x, W.poi.garage.y, '#ffd24a', 'S');
  icon(W.poi.gunshop.x, W.poi.gunshop.y, '#5aaaff', '⌖');
  icon(W.poi.hospital.x, W.poi.hospital.y, '#ff7070', '+');
  for (const st of W.stores) icon(st.door.x, st.door.y, '#5be37a', '$');
  if (G.mission && G.mission.marker) icon(G.mission.marker.x, G.mission.marker.y, '#ffd24a', '!');
  const f = G.player.inCar || G.player;
  x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 1.5; x.beginPath(); x.arc(f.x * k, f.y * k, 5, 0, TAU); x.fill(); x.stroke();
}
$('pResume').addEventListener('click', () => { Snd.ui(); closePause(); });
$('pCp').addEventListener('click', () => { closePause(); MS.restore(); });
$('pAbort').addEventListener('click', () => { closePause(); MS.abort(); G.toast('השליחות בוטלה'); });
$('replay').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  closePause(); MS.abort();
  const idx = +b.dataset.m;
  G.place(W.poi.garage.x, W.poi.garage.y + 60);
  MS.start(idx);
});
$('sndMus').addEventListener('click', () => { Snd.musicOn = !Snd.musicOn; Snd.setMusicMix(!!G.player.inCar); openPauseRefresh(); });
$('sndFx').addEventListener('click', () => { Snd.sfxOn = !Snd.sfxOn; openPauseRefresh(); });
function openPauseRefresh() { $('sndMus').textContent = Snd.musicOn ? 'מוזיקה: פועלת' : 'מוזיקה: כבויה'; $('sndFx').textContent = Snd.sfxOn ? 'אפקטים: פועלים' : 'אפקטים: כבויים'; }
$('pNew').addEventListener('click', () => { $('confirm').hidden = false; });
$('cNo').addEventListener('click', () => { $('confirm').hidden = true; });
$('cYes').addEventListener('click', () => {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
  window.claude?.hot?.snapshot?.(() => ({}));
  if (G.state === 'title') { $('confirm').hidden = true; startGame(true); }
  else location.reload();
});

/* ---------------- title screen ---------------- */
function buildTitle() {
  const ids = ['loko', 'S', 'menman', 'juju'];
  $('cards').innerHTML = ids.map(id => {
    const c = CHAR[id];
    return `<article style="--c:${c.color}"><img alt="" src="${portrait(id)}"><div><h3>${c.name}</h3><em>${c.role}</em><p>${c.desc}</p></div></article>`;
  }).join('');
  const s = loadSave();
  $('tCont').hidden = !s;
  if (s) $('tCont').querySelector('small').textContent = `פרק ${Math.min(s.story + 1, MISSIONS.length)} · ${fmtMoney(s.money)}`;
}
$('tNew').addEventListener('click', () => { if (loadSave()) { $('confirm').hidden = false; $('confirm').dataset.from = 'title'; } else startGame(true); });
$('tCont').addEventListener('click', () => startGame(false));
$('tHelp').addEventListener('click', () => { $('help').hidden = false; });
$('pHelp').addEventListener('click', () => { $('help').hidden = false; });
$('helpClose').addEventListener('click', () => { $('help').hidden = true; });

/* ---------------- pointer + touch ---------------- */
cv.addEventListener('mousemove', e => { Input.mx = e.clientX; Input.my = e.clientY; });
cv.addEventListener('mousedown', e => { if (e.button === 0) Input.mdown = true; Snd.init(); if (G.dlg.active) G.dlg.advance(); });
addEventListener('mouseup', e => { if (e.button === 0) Input.mdown = false; });
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => { Input.wheel = Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
$('dlg').addEventListener('click', () => G.dlg.advance());

function enableTouch() {
  if (G.touch) return;
  G.touch = Input.touch = true;
  document.body.classList.add('touch');
  if (G.state !== 'title') $('touch').hidden = false;
}
addEventListener('touchstart', enableTouch, { passive: true, capture: true });
const stickEls = { L: $('stL'), R: $('stR') };
function stickStart(side, t) {
  const s = Input[side];
  s.on = true; s.id = t.identifier; s.ox = t.clientX; s.oy = t.clientY; s.x = s.y = 0;
  const el = stickEls[side]; el.hidden = false; el.style.left = t.clientX + 'px'; el.style.top = t.clientY + 'px';
  el.firstElementChild.style.transform = 'translate(-50%,-50%)';
}
function stickMove(side, t) {
  const s = Input[side], R = 56;
  let dx = t.clientX - s.ox, dy = t.clientY - s.oy;
  const d = Math.hypot(dx, dy);
  if (d > R) { dx = dx / d * R; dy = dy / d * R; }
  s.x = dx / R; s.y = dy / R;
  stickEls[side].firstElementChild.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
}
function stickEnd(side) { const s = Input[side]; s.on = false; s.id = -1; s.x = s.y = 0; stickEls[side].hidden = true; }
$('tzone').addEventListener('touchstart', e => {
  e.preventDefault(); Snd.init();
  if (G.dlg.active) { G.dlg.advance(); return; }
  for (const t of e.changedTouches) {
    const side = t.clientX < innerWidth / 2 ? 'L' : 'R';
    if (!Input[side].on) stickStart(side, t);
  }
}, { passive: false });
$('tzone').addEventListener('touchmove', e => {
  e.preventDefault();
  for (const t of e.changedTouches) for (const side of ['L', 'R']) if (Input[side].id === t.identifier) stickMove(side, t);
}, { passive: false });
const tend = e => { for (const t of e.changedTouches) for (const side of ['L', 'R']) if (Input[side].id === t.identifier) stickEnd(side); };
$('tzone').addEventListener('touchend', tend); $('tzone').addEventListener('touchcancel', tend);
for (const b of document.querySelectorAll('#touch [data-key]')) {
  const code = b.dataset.key;
  b.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); Snd.init(); Input.press(code); b.classList.add('on'); }, { passive: false });
  const up = e => { e.preventDefault(); Input.release(code); b.classList.remove('on'); };
  b.addEventListener('touchend', up); b.addEventListener('touchcancel', up);
}

/* ---------------- main loop ---------------- */
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let rdt = Math.min(0.05, (now - last) / 1000);
  last = now;
  G.time += rdt;
  if (G.state === 'title') { titleTick(rdt); Input.end(); return; }
  // global keys
  if (Input.hit('Escape') || Input.hit('KeyP')) {
    if (G.state === 'play' && !G.dlg.active) openPause();
    else if (G.state === 'pause') closePause();
    else if (G.state === 'shop') closeShop();
    if (!$('help').hidden) $('help').hidden = true;
  }
  if (Input.hit('KeyM')) { Snd.musicOn = !Snd.musicOn; Snd.setMusicMix(!!G.player.inCar); G.toast(Snd.musicOn ? 'מוזיקה פועלת' : 'מוזיקה כבויה'); }
  if (G.dlg.active && (Input.hit('Space') || Input.hit('Enter') || Input.hit('KeyE'))) G.dlg.advance();
  G.dlg.tick(rdt);
  if (G.state === 'play' && !G.dlg.active) step(rdt);
  else if (G.state === 'dead') {
    G.deadT += rdt;
    step(rdt * 0.25);
    if (G.deadT > 2.4) afterDeath();
  } else {
    G.darkness = darknessAt(G.hour);
    updateCamera(rdt);
    for (const o of W.interiors) o.fade += ((inside(o) ? 1 : 0) - o.fade) * Math.min(1, rdt * 6);
  }
  render();
  drawMinimap();
  updateHUD(rdt);
  Input.end();
}
function inside(o) { const f = G.player.inCar || G.player; return f.x > o.x && f.x < o.x + o.w && f.y > o.y && f.y < o.y + o.h; }
function step(rdt) {
  if (G.hitStop > 0) { G.hitStop -= rdt; rdt *= 0.08; }
  const ts = G.rageT > 0 ? 0.4 : 1;
  const wdt = rdt * ts;
  G.clock += wdt;
  G.stats.time += rdt;
  G.hour = (G.hour + wdt / 40) % 24;
  G.darkness = darknessAt(G.hour);
  if (G.rageT > 0) G.rageT -= rdt;
  if (G.radarT > 0) G.radarT -= rdt;
  for (const k in G.cd) if (G.cd[k] > 0) G.cd[k] -= rdt;
  if (G.hurt > 0) G.hurt -= rdt;
  if (G.wantedFlash > 0) G.wantedFlash -= rdt;
  if (G.moneyPulse > 0) G.moneyPulse -= rdt;
  G.trauma = Math.max(0, G.trauma - rdt * 1.6);
  if (G.noise) { G.noise.t -= rdt; if (G.noise.t <= 0) G.noise = null; }
  Snd.intensity = clamp((G.wanted > 0 ? 0.5 + G.wanted * 0.1 : 0) + (G.mission && G.mission.d && G.mission.d.enemies && alive(G.mission.d.enemies) ? 0.6 : 0) + (G.rageT > 0 ? 0.5 : 0), 0, 1);
  if (G.state === 'play') updatePlayer(rdt);
  updateHuman(G.player, rdt);
  for (const h of G.humans) if (h !== G.player && !(h.team === 'crew' && !h.active)) updateHuman(h, wdt);
  for (const c of G.cars) updateCar(c, c.driver === G.player ? rdt : wdt);
  carCollisions(); carHumanCollisions(); separateHumans();
  updateBullets(wdt, rdt); updateGrenades(wdt); updateParts(wdt); updatePickups(wdt); updateHeli(wdt);
  for (let i = G.trail.length - 1; i >= 0; i--) { G.trail[i].t -= rdt; if (G.trail[i].t <= 0) G.trail.splice(i, 1); }
  for (let i = G.flashes.length - 1; i >= 0; i--) { G.flashes[i].t -= rdt; if (G.flashes[i].t <= 0) G.flashes.splice(i, 1); }
  for (const o of W.interiors) o.fade += ((inside(o) ? 1 : 0) - o.fade) * Math.min(1, rdt * 6);
  if (G.state === 'play') {
    policeManager(wdt);
    spawnManager(wdt);
    MS.update(wdt);
    if (!G.mission) freeRoam(wdt);
    else for (const st of W.stores) if (st.cool > 0) st.cool -= wdt;
    G.persistT = (G.persistT || 0) - rdt;
    if (G.persistT <= 0) { G.persistT = 20; if (!G.mission) G.persist(); }
  }
  // siren loudness from the nearest cop car
  let sir = 0;
  for (const c of G.cars) if (c.siren > 0 && !c.wreck) sir = Math.max(sir, 1 - dist(c.x, c.y, G.cam.x, G.cam.y) / 900);
  Snd.setSiren(Math.max(0, sir));
  sweep();
  updateCamera(rdt);
}

/* title: slow flight over the city */
let titleA = 0;
function titleTick(dt) {
  titleA += dt * 0.05;
  if (!G.player) return;
  G.cam.x = MAPW / 2 + Math.cos(titleA) * 900; G.cam.y = MAPW / 2 + Math.sin(titleA * 1.3) * 700;
  G.cam.zoom = baseZoom() * 0.8;
  const hw = CW / 2 / G.cam.zoom, hh = CH / 2 / G.cam.zoom;
  G.view = [G.cam.x - hw, G.cam.y - hh, G.cam.x + hw, G.cam.y + hh];
  G.darkness = darknessAt(20.5);
  G.hour = 20.5;
  render();
}

/* ---------------- boot ---------------- */
function boot() {
  resize();
  buildWorld();
  newPlayer(W.poi.prison.x, W.poi.prison.y);
  buildTitle();
  $('loading').hidden = true;
  requestAnimationFrame(frame);
}
document.fonts && document.fonts.ready ? document.fonts.ready.then(boot, boot) : boot();

/* debug hooks for automated testing */
window.__loko = {
  G, W, MS, MISSIONS,
  god(on = true) { G.debugGod = on; },
  next() { if (G.mission) { G.dlg.active && G.dlg.close(); G.mission.done = true; } },
  killAll() { for (const h of G.humans) if (h.alive && hostileToP(h)) kill(h, G.player); },
  tp(x, y) { G.place(x, y); },
};

$('pauseBtn').addEventListener('click', () => { Snd.init(); if (G.state === 'play' && !G.dlg.active) openPause(); else if (G.state === 'pause') closePause(); });
