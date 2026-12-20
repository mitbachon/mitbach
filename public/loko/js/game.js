'use strict';
/* game.js — loop, player, camera, lighting, HUD, menus and saving */

const $ = id => document.getElementById(id);
const SAVE_KEY = 'loko-save-v1';

const G = {
  state: 'title', time: 0, clock: 0, hour: 18.6,
  humans: [], cars: [], bullets: [], parts: [], pickups: [], grenades: [], decals: [], skids: [], trail: [], flashes: [], targets: [],
  crew: [], player: null, darkness: 0, mission: null, wanted: 0, lostT: 0, copT: 0, heliT: 0, heli: null, noPolice: false, julock: false,
  money: 0, inv: null, gren: 3, rage: 0, rageT: 0, radarT: 0, cd: { S: 0, menman: 0, juju: 0, car: 0 },
  trauma: 0, hurt: 0, hitStop: 0, regenT: 0, noise: null, view: [0, 0, 1, 1], cam: { x: 0, y: 0, zoom: 1 },
  civKills: [], copKills: 0, spawnT: 0, searching: false, wantedFlash: 0, boss: null, touch: false,
  stats: { kills: 0, cops: 0, cars: 0, missions: 0, missionsTried: 0, earned: 0, time: 0, stores: 0, atms: 0 },
  save: { story: 0, abil: { S: false, menman: false, juju: false }, packages: [], car: null },
  myCar: null, waypoint: null, drift: 0, callT: 0,
  searchTime() { return (6 + this.wanted * 3) * (1 - 0.18 * Perks.r('ghost')); },
  touchHint(a, b) { return this.touch ? b : a; },
};
window.G = G;
// actions the context button can do right now (filled every frame, see bestOffer in extra.js)
G.offers = [];
G.offer = (label, key, pri = 1) => { G.offers.push({ label, key, pri }); };

/* ---------------- canvas ---------------- */
const cv = $('game'), ctx = cv.getContext('2d');
const lc = document.createElement('canvas'), lctx = lc.getContext('2d');
let DPR = 1, CW = 0, CH = 0;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, matchMedia('(pointer:coarse)').matches ? 1.5 : 2);
  if (G.lowFx) DPR = 1; // a slow phone: fewer pixels first (see Perf)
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
  const inv = {};
  for (const k of WEAP_ORDER) inv[k] = { owned: k === 'pistol' || k === 'bat', ammo: k === 'pistol' ? 48 : 0, mag: WEAP[k].mag };
  return inv;
}
G.persist = function () {
  if (!G.player) return;
  G.inv[G.player.weapon].mag = G.player.mag;
  const data = { v: 1, story: G.save.story, abil: G.save.abil, packages: G.save.packages, car: G.save.car, xp: G.save.xp, perks: G.save.perks, biz: G.save.biz, money: G.money, inv: G.inv, gren: G.gren, medkits: G.medkits, molo: G.molo, stats: G.stats, hour: G.hour };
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
  extraWorld();
  act2World();
  act2Places();
  act3Places();
  act4Places();
  for (const p of W.parked) mkCar(p.model || pick(['sedan', 'sedan', 'van', 'sport', 'pickup', 'taxi']), p.x, p.y, p.a, { color: p.color });
  for (const st of W.stores) {
    spawnClerk(st);
  }
  const mkCrew = (cid, skin, weapon, name) => {
    const h = mkHuman({ team: 'crew', ctrl: 'crew', skin, weapon, name, hp: 160, maxhp: 160, speed: 160, acc: cid === 'juju' ? 0.45 : 0.8, dmgMul: cid === 'juju' ? 1.3 : 1 });
    h.cid = cid; h.active = false;
    G.humans.splice(G.humans.indexOf(h), 1);
    G.crew.push(h);
  };
  mkCrew('S', SKINS.S, 'pistol', 'S'); mkCrew('menman', SKINS.menman, 'uzi', 'מנמן'); mkCrew('juju', SKINS.juju, 'rifle', 'ג׳וג׳ו');
}
function spawnClerk(st) {
  st.clerk = mkHuman({ x: st.cashier.x, y: st.cashier.y, team: 'civ', ctrl: 'static', a: st.faceA ?? Math.PI / 2, skin: civSkin() });
  st.fight = undefined; st.rob = 0;
  st.clerk.onDeath = () => { st.cool = 120; st.dead = true; if (st.fight) addPickup(st.cashier.x, st.cashier.y + 20, 'cash', Math.round(st.pay[0] * 0.8)); };
}
/* ---------------- the personal car ---------------- */
const DEALER = [
  { model: 'sedan', price: 2000, desc: 'אמינה, ארבעה מקומות' },
  { model: 'pickup', price: 3500, desc: 'קשוחה, נוחה לבריחות' },
  { model: 'suv', price: 6500, desc: 'טנק משפחתי — עמיד במיוחד' },
  { model: 'sport', price: 9000, desc: 'זריזה ומהירה' },
  { model: 'muscle', price: 14000, desc: 'מנוע ענק, זנב שמחליק' },
  { model: 'super', price: 30000, desc: 'הכי מהירה בעיר' },
];
const UPG = { eng: [3000, 6000, 12000], arm: [2000, 4000, 8000], nitro: 5000, paint: 150, repair: 200 };
function applyCarUpgrades(c) {
  const s = G.save.car; if (!s) return;
  c.engMul = 1 + s.eng * 0.1;
  c.maxhp = Math.round(CARS[s.model].hp * (1 + s.arm * 0.4)); c.hp = Math.min(c.hp, c.maxhp) || c.maxhp;
  c.nitroCap = s.nitro ? 5 : 2.2; c.nitroMul = s.nitro ? 1.6 : 1.4; c.nitro = c.nitroCap;
  c.color = s.color; c.mine = true;
}
function spawnMyCar(x, y, a) {
  const s = G.save.car; if (!s) return null;
  if (G.myCar && G.cars.includes(G.myCar) && !G.myCar.wreck) { const c = G.myCar; if (c.driver === G.player) return c; for (const o of carOccupants(c)) leaveCarInstant(o); c.gone = true; }
  const c = mkCar(s.model, x, y, a, { color: s.color });
  c.hp = c.maxhp = CARS[s.model].hp; applyCarUpgrades(c); c.hp = c.maxhp;
  G.myCar = c; G.myCarLost = false;
  return c;
}
function updateMyCar(dt) {
  const c = G.myCar;
  if (!G.save.car) return;
  if (!c || !G.cars.includes(c)) { if (!G.myCarLost) { G.myCarLost = true; G.myCarT = 3; } }
  else if (c.wreck && !G.myCarLost) {
    G.myCarLost = true; G.myCarT = 25; c.temp = true; c.mine = false;
    G.radio('S', 'הרכב שלך נהרס. הביטוח יחזיר אותו למוסך בעוד חצי דקה — ‎$250.');
  }
  if (G.myCarLost) {
    G.myCarT -= dt;
    const q = W.poi.myCar;
    if (G.myCarT <= 0 && !inView(q.x, q.y, 80)) {
      if (G.myCar && G.myCar.wreck) G.addMoney(-Math.min(250, G.money));
      spawnMyCar(q.x, q.y, q.a);
    }
  }
}
function callMyCar() {
  const p = G.player;
  if (!G.save.car) { G.toast('אין לך רכב אישי — קנה אחד בסוכנות של ברק (🚗 במפה)'); return; }
  if (p.inCar && p.inCar === G.myCar) { G.toast('אתה כבר בתוך הרכב שלך'); return; }
  if (G.cd.car > 0) { G.toast(`המכונאי בדרך — עוד ${Math.ceil(G.cd.car)} שניות`); return; }
  if (G.myCar && G.cars.includes(G.myCar) && !G.myCar.wreck && dist(G.myCar.x, G.myCar.y, p.x, p.y) < 260) { G.toast('הרכב שלך ממש כאן'); return; }
  let sp = null;
  for (let t = 0; t < 6 && !sp; t++) sp = roadSpawn(120, 380 + t * 60, false);
  if (!sp) { G.toast('אין כביש פנוי קרוב'); return; }
  if (G.myCar && G.myCar.wreck) { G.toast('הרכב בתיקון אחרי שנהרס'); return; }
  spawnMyCar(sp.x, sp.y, sp.a);
  G.cd.car = 30; Snd.horn();
  G.radio('menman', 'שלחתי את החבר שלי המכונאי. הרכב שלך מחכה בכביש, עם מפתחות.');
}
function newPlayer(x, y) {
  const p = mkHuman({ x, y, team: 'player', ctrl: 'player', skin: SKINS.loko, hp: 150, maxhp: 150, weapon: 'pistol', speed: 155, name: 'לוקו', a: Math.PI / 2 });
  G.player = p;
  return p;
}
function startGame(fresh) {
  const s = fresh ? null : loadSave();
  G.money = s ? s.money : 0;
  G.inv = s && s.inv ? s.inv : freshInv();
  for (const k of WEAP_ORDER) if (!G.inv[k]) G.inv[k] = freshInv()[k];
  G.gren = s ? s.gren : 3;
  startExtras(s);
  Voice.unlock();
  G.save = s ? { story: s.story, abil: s.abil, packages: s.packages || [], car: s.car || null } : { story: 0, abil: { S: false, menman: false, juju: false }, packages: [], car: null };
  Perks.init(s);
  Biz.init(s);
  if (G.save.car) { const q = W.poi.myCar; spawnMyCar(q.x, q.y, q.a); }
  if (s && s.stats) Object.assign(G.stats, s.stats);
  G.hour = s && s.hour ? s.hour : 18.6;
  let start = G.save.story === 0 ? W.poi.prison : W.poi.garage;
  // coming back: stand a few steps from the garage marker, so the next mission waits until Loko walks in
  if (G.save.story > 0) for (const [dx, dy] of [[0, 110], [110, 0], [-110, 0], [0, -110], [0, 150]]) if (!pointInSolid(start.x + dx, start.y + dy, 14)) { start = { x: start.x + dx, y: start.y + dy }; break; }
  if (!G.player) newPlayer(start.x, start.y);
  G.place(start.x, start.y);
  const p = G.player;
  Perks.apply();
  p.weapon = 'pistol'; p.mag = G.inv.pistol.mag; p.hp = p.maxhp; p.alive = true;
  for (const k of W.packages) if (!G.save.packages.includes(k.id) && !G.pickups.some(q => q.kind === 'package' && q.id === k.id)) { addPickup(k.x, k.y, 'package'); G.pickups[G.pickups.length - 1].id = k.id; }
  G.state = 'play';
  $('title').hidden = true; $('hud').hidden = false;
  resize();
  if (G.touch) $('touch').hidden = false;
  Snd.init();
  if (G.save.story === 0) MS.start(0);
  else G.banner('נווה־זהב', G.save.story < MISSIONS.length ? 'השליחות הבאה מחכה במוסך של S — עקוב אחרי הקו הצהוב' : 'העיר שלך. שדוד, קנה, תשתולל.', 3.5);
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
// after a death the city starts fresh: burned and burning cars, fires, bodies and stains are gone;
// Loko keeps every weapon he owns, with a full magazine and spare ammo
G.resetWorld = function () {
  const p = G.player;
  for (const c of G.cars) if ((c.wreck || c.burn > 0) && !carOccupants(c).some(o => o === p || o.team === 'crew')) c.gone = true;
  for (const h of G.humans) if (!h.alive && h.temp && h !== p) h.gone = true;
  G.fires = []; G.flames = []; G.decals = []; G.skids = []; G.bullets = []; G.grenades = []; G.parts = []; G.noise = null;
  for (const s of W.barrels) { s.fuse = 0; if (s.dead) { s.dead = false; s.respawn = 0; s.hp = s.draw === 'pump' ? 60 : 30; addSolid(s); } }
  for (const k of WEAP_ORDER) { const v = G.inv[k]; if (!v || !v.owned) continue; v.mag = WEAP[k].mag; v.ammo = Math.max(v.ammo, WEAP[k].mag * 3); }
  p.mag = G.inv[p.weapon].mag; p.reloadT = 0;
  sweep(); // clear them now: a line on screen after waking up pauses the city, and the wrecks would wait for it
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
  if (G.mission && G.mission.cp) { MS.restore(); G.resetWorld(); return; }
  if (G.mission) MS.abort();
  // owning the villa: wake up there, with no hospital bill
  const villa = Biz.owned('villa') && W.poi.villaHome;
  const lose = villa ? 0 : Math.min(2000, Math.floor(G.money * 0.1));
  G.money -= lose;
  clearCops(); setWanted(0);
  const h = villa ? W.poi.villaHome : W.poi.hospital;
  G.revivePlayer(h.x, h.y, 0);
  G.resetWorld();
  G.banner(villa ? 'הווילה על הגבעה' : 'בית החולים נווה־זהב', lose ? `חשבון רפואי: −${fmtMoney(lose)}` : 'שוב על הרגליים', 3);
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
  for (let k = 0; k < Math.min(10, WEAP_ORDER.length); k++) if (Input.hit('Digit' + ((k + 1) % 10))) switchWeapon(0, WEAP_ORDER[k]);
  if (Input.hit('KeyT')) callMyCar();
  if (Input.hit('KeyB')) useMedkit();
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
    if (R.on && m > 0.18) { aim = aimAssist(Math.atan2(R.y, R.x), 620, 0.5); firing = m > 0.4; }
    else if (G.tapShot) { aim = G.tapShot.a; firing = true; }
    else if (p.inCar) aim = p.inCar.a;
    if (G.tapShot) { G.tapShot.n--; if (G.tapShot.n <= 0) G.tapShot = null; }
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
    if (Input.hit('KeyH')) honk(c);
    // drift bonus (a nod to the stunt bonuses of the classic top-down games)
    const vr = -c.vx * Math.sin(c.a) + c.vy * Math.cos(c.a);
    if (Math.abs(vr) > 80 && sp > 150 && !c.wreck) { G.drift += dt; if (G.drift > 0.8) G.prompt(`החלקה! ${(G.drift).toFixed(1)} שנ׳`); }
    else if (G.drift > 0) {
      if (G.drift > 1.2) { const amt = Math.min(600, Math.round(G.drift * 45)); G.addMoney(amt); floatText(c.x, c.y - 36, `החלקה ${G.drift.toFixed(1)} שנ׳ · +$${amt}`, '#7fd6ff'); Snd.cash(); Perks.gain(amt / 30); }
      G.drift = 0;
    }
    if (firing && G.state === 'play') fire(p, aim, true);
    G.offer('צא מהרכב', 'KeyF', 2);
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
  // safety net: wanting to walk while a car keeps pushing Loko back (car against a wall) lets him slip out
  if (p.carPushed && (mx || my)) p.pinT = (p.pinT || 0) + dt; else p.pinT = 0;
  p.carPushed = false;
  if (p.pinT > 0.45) { p.carGhost = G.time + 1; p.pinT = 0; }
  if (G.touch && !(Input.R.on && Math.hypot(Input.R.x, Input.R.y) > 0.18) && !G.tapShot) { if (mx || my) p.a = Math.atan2(my, mx); }
  else p.a = aim;
  if (firing && G.state === 'play' && !G.dlg.active) fire(p, p.a);
  const throwAt = () => {
    if (!G.touch) return screenToWorld(Input.mx, Input.my);
    const t = aimAssist(p.a, 420, 0.45), R = Input.R, far = R.on ? 160 + Math.hypot(R.x, R.y) * 160 : 260;
    return [p.x + Math.cos(t) * far, p.y + Math.sin(t) * far];
  };
  if (Input.hit('KeyG')) {
    if (G.gren > 0) { G.gren--; const [tx, ty] = throwAt(); throwGrenade(p, tx, ty); }
    else G.toast('אין רימונים — קונים בנשקייה');
  }
  if (Input.hit('KeyY')) {
    if (G.molo > 0) { G.molo--; const [tx, ty] = throwAt(); throwMolotov(p, tx, ty); }
    else G.toast('אין בקבוקי מולוטוב — קונים בנשקייה');
  }
  moveHuman(p, dt);
  extrasOnFoot(dt);
  // cars
  const c = nearestCar(p.x, p.y, 62);
  if (c) {
    G.offer(c.driver ? 'חטוף רכב' : 'היכנס לרכב', 'KeyF', 2);
    if (!G.touch) G.prompt(c.driver ? 'F — חטוף את הרכב' : 'F — היכנס לרכב');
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
function honk(c) {
  Snd.horn();
  const fx = Math.cos(c.a), fy = Math.sin(c.a);
  for (const h of G.humans) {
    if (!h.alive || h.inCar || h.team !== 'civ' || h.ctrl !== 'civ') continue;
    const dx = h.x - c.x, dy = h.y - c.y, d = Math.hypot(dx, dy);
    if (d < 240 && (dx * fx + dy * fy) > 0) { h.ai.panic = Math.max(h.ai.panic || 0, 1.4); h.ai.fx = c.x; h.ai.fy = c.y; h.ai.cross = null; if (!h.say && Math.random() < 0.4) h.say = { text: pick(['אוקיי אוקיי!', 'מה הלחץ?!', 'חמור!']), t: 1.3 }; }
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

/* ---------------- robberies (any time) ---------------- */
function robberies(dt) {
  const p = G.player;
  for (const st of W.stores) {
    if (st.cool > 0) st.cool -= dt;
    if (st.dead && st.cool <= 0 && !inView(st.cashier.x, st.cashier.y)) { st.dead = false; spawnClerk(st); }
    // a clerk who pulled a shotgun calms down once Loko has been gone a while: the store opens again
    if (st.fight && st.clerk && st.clerk.alive) {
      if (dist(p.x, p.y, st.cashier.x, st.cashier.y) > 600 && !inView(st.cashier.x, st.cashier.y)) st.calm = (st.calm || 0) + dt; else st.calm = 0;
      if (st.calm >= 20) { st.clerk.alive = false; st.clerk.gone = true; spawnClerk(st); st.calm = 0; st.cool = 60; }
    }
    const inside = p.x > st.x && p.x < st.x + st.w && p.y > st.y && p.y < st.y + st.h && !p.inCar;
    const ck = st.clerk;
    if (!inside || !ck || !ck.alive || st.fight) { st.rob = 0; if (ck) ck.handsUp = false; continue; }
    if (st.cool > 0) { G.prompt('הקופה ריקה — תחזור מאוחר יותר'); continue; }
    const da = Math.abs(angDiff(p.a, Math.atan2(ck.y - p.y, ck.x - p.x)));
    G.offer('שדוד את הקופה', 'KeyE', 4);
    const holding = Input.down('KeyE');
    if (holding) p.a = Math.atan2(ck.y - p.y, ck.x - p.x);
    // once the clerk has his hands up he keeps filling the bag while Loko stays in the store
    if ((da < 0.5 || holding || st.rob > 0) && p.weapon) {
      if (!st.rob && Math.random() < (st.casino ? 0.5 : 0.15)) {
        // this clerk keeps a shotgun under the counter
        st.fight = true; ck.team = 'guard'; ck.ctrl = 'combat'; ck.aggro = true; ck.weapon = 'shotgun'; ck.mag = 6; ck.hp = ck.maxhp = 90; ck.acc = 1.3; ck.handsUp = false; ck.ai = { think: 0 };
        ck.say = { text: 'לא בחנות שלי, חבוב!', t: 2.4 }; G.toast('הקופאי שולף שוטגן!');
        continue;
      }
      st.rob = (st.rob || 0) + dt; ck.handsUp = true;
      G.prompt('הקופאי מרוקן את הקופה — אל תצא מהחנות'); G.progress(st.rob / 2.5);
      if (!ck.say) ck.say = { text: pick(['בסדר, בסדר!', 'רק אל תירה!', 'הנה, קח הכל!']), t: 2 };
      if (st.rob >= 2.5) {
        st.rob = 0; st.cool = 240; ck.handsUp = false;
        const amt = randi(st.pay[0], st.pay[1]);
        // drop the cash on the customer side of the counter, never inside it
        let f = 0.4; while (f < 1 && pointInSolid(lerp(st.cashier.x, st.door.x, f), lerp(st.cashier.y, st.door.y, f), 8)) f += 0.05;
        addPickup(lerp(st.cashier.x, st.door.x, f), lerp(st.cashier.y, st.door.y, f), 'cash', amt);
        setWanted(Math.max(G.wanted, st.casino ? 3 : 2));
        G.stats.stores++;
        if (Math.random() < 0.5) Voice.say('loko', pick(['תודה רבה! נתראה בפעם הבאה.', 'כסף קל.', 'יאללה, זזים!']));
        G.banner('שדדת את ' + st.name, `בקופה: ${fmtMoney(amt)} — ברח לפני שהמשטרה מגיעה`, 2.4);
      }
    } else { G.prompt(G.touch ? 'החזק את הכפתור הצהוב — הקופאי מרוקן את הקופה' : 'כוון על הקופאי, או החזק E — שוד הקופה'); ck.handsUp = false; }
  }
  // ATMs: hold the action key to break one open
  let near = null, nd = 40 * 40;
  for (const a of W.atms) {
    if (a.cool > 0) a.cool -= dt;
    const d = dist2(a.x, a.y, p.x, p.y);
    if (d < nd && !p.inCar) { nd = d; near = a; }
  }
  if (!near) { G.atmHold = 0; return; }
  if (near.cool > 0) { G.prompt('הכספומט ריק'); return; }
  G.prompt(G.touch ? 'החזק את הכפתור הצהוב — פרוץ את הכספומט' : 'החזק E — פרוץ את הכספומט');
  G.offer('פרוץ כספומט', 'KeyE', 6);
  if (Input.down('KeyE')) {
    G.atmHold = (G.atmHold || 0) + dt; G.progress(G.atmHold / 3.2);
    if (Math.floor(G.atmHold * 5) !== Math.floor((G.atmHold - dt) * 5)) Snd.beep();
    if (G.atmHold > 1 && Math.random() < dt * 3) addP({ x: near.x, y: near.y, vx: rand(-80, 80), vy: rand(-80, 80), life: 0.25, size: 2, color: '#ffe0a0', type: 'spark' });
    if (G.atmHold >= 3.2) {
      G.atmHold = 0; near.cool = 300;
      const total = randi(500, 1400), n = 6;
      for (let k = 0; k < n; k++) { const a = rand(0, TAU), r = rand(12, 34); addPickup(near.x + Math.cos(a) * r, near.y + Math.sin(a) * r, 'cash', Math.round(total / n)); }
      Snd.alarm(); Snd.glass(); G.trauma = 0.3;
      let cop = false; for (const h of G.humans) if (h.alive && h.team === 'cop' && dist2(h.x, h.y, p.x, p.y) < 700 * 700) cop = true;
      setWanted(Math.max(G.wanted, cop ? 2 : 1));
      G.stats.atms++;
      G.banner('הכספומט נפרץ!', `${fmtMoney(total)} על המדרכה — תאסוף ותברח`, 2.2);
    }
  } else G.atmHold = 0;
}

/* ---------------- free-roam activities ---------------- */
function freeRoam(dt) {
  const p = G.player;
  // gun shops
  let inShop = false;
  for (const gs of W.gunshops) if (!p.inCar && dist(p.x, p.y, gs.x, gs.y) < 38) inShop = true;
  if (inShop && !G.inShopZone) openShop();
  G.inShopZone = inShop;
  // car dealer
  const dl = W.poi.dealer;
  const atDealer = dl && dist(p.x, p.y, dl.x, dl.y) < 46;
  if (atDealer && p.inCar) G.prompt('צא מהרכב כדי להיכנס לסוכנות');
  if (atDealer && !p.inCar && !G.inDealer) openDealer();
  G.inDealer = atDealer && !p.inCar;
  if (G.waypoint && dist(p.x, p.y, G.waypoint.x, G.waypoint.y) < 120) { G.waypoint = null; G.toast('הגעת ליעד'); }
  // next mission marker
  if (!G.mission && G.save.story < MISSIONS.length) {
    const g = W.poi.garage;
    const d = dist(p.x, p.y, g.x, g.y);
    if (d < 46) {
      if (p.inCar) G.prompt('צא מהרכב כדי להתחיל שליחות');
      else if (G.wanted > 0) G.prompt('אבד את המשטרה קודם');
      else if (MISSIONS[G.save.story].need && !Biz.owned(MISSIONS[G.save.story].need)) { G.prompt(needBizText(MISSIONS[G.save.story].need)); if ((G.needT || 0) < G.time) { G.needT = G.time + 8; G.toast(needBizText(MISSIONS[G.save.story].need)); } }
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
  if (peds < (night ? 16 : 30)) spawnPed();
  if (traffic < (G.mission ? 9 : 14)) spawnTraffic();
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

/* ---------------- GPS: the route to the objective along the roads ---------------- */
const gps = { t: 0, pts: null, col: '#ffd24a' };
function gpsTarget() {
  const m = G.mission;
  if (m && m.marker) return { x: m.marker.x, y: m.marker.y, col: '#ffd24a' };
  if (m && m.d) for (const k of ['tzefa', 'golan', 'chase']) { const e = m.d[k]; if (e && e.alive && e.mission && m.st && !m.st.cut) { const t = targetPos(e); return { x: t.x, y: t.y, col: '#ff3b4f' }; } }
  if (G.waypoint) return { x: G.waypoint.x, y: G.waypoint.y, col: '#c77dff' };
  return null;
}
function updateGPS(dt) {
  gps.t -= dt;
  if (gps.t > 0) return;
  gps.t = 0.4;
  const tgt = gpsTarget();
  const f = G.player.inCar || G.player;
  if (!tgt || dist(f.x, f.y, tgt.x, tgt.y) < 220) { gps.pts = null; return; }
  gps.col = tgt.col;
  const W1 = NBX + 1, H1 = NBY + 1, id = (i, j) => j * W1 + i;
  const a = nearestNode(f.x, f.y), b = nearestNode(tgt.x, tgt.y);
  const prev = new Int16Array(W1 * H1).fill(-1), q = [id(a.i, a.j)];
  prev[q[0]] = q[0];
  for (let qi = 0; qi < q.length; qi++) {
    const k = q[qi]; if (k === id(b.i, b.j)) break;
    const i = k % W1, j = (k - i) / W1;
    for (const n of nodeNeighbors(i, j)) { const nk = id(n.i, n.j); if (prev[nk] === -1) { prev[nk] = k; q.push(nk); } }
  }
  const nodes = [];
  for (let k = id(b.i, b.j); ; k = prev[k]) { const i = k % W1, j = (k - i) / W1; nodes.push(nodePos(i, j)); if (k === prev[k]) break; }
  nodes.reverse();
  // skip the first corner when we're already past it
  if (nodes.length > 1 && dist(f.x, f.y, nodes[1].x, nodes[1].y) < dist(nodes[0].x, nodes[0].y, nodes[1].x, nodes[1].y)) nodes.shift();
  // if the target sits on a road segment, end there instead of overshooting to the far corner
  if (nodes.length > 1) { const L = nodes[nodes.length - 1], P = nodes[nodes.length - 2]; if (dist(P.x, P.y, tgt.x, tgt.y) < dist(P.x, P.y, L.x, L.y) && dist(L.x, L.y, tgt.x, tgt.y) < CELL) nodes.pop(); }
  // straighten the start: project onto the road we are on
  const pts = [{ x: f.x, y: f.y }];
  for (const n of nodes) pts.push(n);
  const last = pts[pts.length - 1];
  if (Math.abs(last.x - tgt.x) > 4 && Math.abs(last.y - tgt.y) > 4 && tgt.y < CITYH) pts.push(Math.abs(last.x - tgt.x) < Math.abs(last.y - tgt.y) ? { x: last.x, y: tgt.y } : { x: tgt.x, y: last.y });
  pts.push({ x: tgt.x, y: tgt.y });
  gps.pts = pts;
}
function drawGPS(ctx) {
  if (!gps.pts) return;
  const f = G.player.inCar || G.player;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(f.x, f.y); for (let i = 1; i < gps.pts.length; i++) ctx.lineTo(gps.pts[i].x, gps.pts[i].y); ctx.stroke();
  ctx.strokeStyle = gps.col; ctx.globalAlpha = 0.55; ctx.lineWidth = 7; ctx.setLineDash([18, 16]); ctx.lineDashOffset = -G.time * 70;
  ctx.stroke(); ctx.setLineDash([]);
  // arrows at the turns (in-world guidance, as in the open-world games that put arrows at intersections)
  ctx.globalAlpha = 0.85; ctx.fillStyle = gps.col;
  for (let i = 1; i < gps.pts.length - 1; i++) {
    const a = gps.pts[i], b = gps.pts[i + 1];
    if (!inView(a.x, a.y, 40)) continue;
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    ctx.save(); ctx.translate(a.x + Math.cos(ang) * 34, a.y + Math.sin(ang) * 34); ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-8, -13); ctx.lineTo(-2, 0); ctx.lineTo(-8, 13); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  ctx.restore();
}

/* ---------------- camera ---------------- */
function baseZoom() { return Math.min(Math.max(CW, CH) / 1020, Math.min(CW, CH) / 520); }
function updateCamera(dt) {
  const p = G.player, c = p.inCar;
  let tx, ty, z = baseZoom();
  if (c) {
    tx = c.x + c.vx * 0.42; ty = c.y + c.vy * 0.42;
    z *= 0.86 - Math.min(1, speedOf(c) / 600) * 0.2 - (c.nitroBurn ? 0.05 : 0);
  } else {
    tx = p.x; ty = p.y;
    if (G.touch) z *= 1.1;
    const scope = WEAP[p.weapon] && WEAP[p.weapon].scope;
    if (scope) z *= 0.78;
    if (!G.touch) {
      const [wx, wy] = screenToWorld(Input.mx, Input.my);
      const k = scope ? 0.45 : 0.22, lx = scope ? 420 : 150, ly = scope ? 300 : 110;
      tx += clamp((wx - p.x) * k, -lx, lx); ty += clamp((wy - p.y) * k, -ly, ly);
    } else { const k = scope && Input.R.on ? 260 : 40; tx += Math.cos(p.a) * k; ty += Math.sin(p.a) * k; }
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
  updateSun();
  drawGround(ctx, v);
  drawWetGround(ctx, v);
  // decals
  for (const d of G.decals) {
    if (d.x < v[0] - 40 || d.x > v[2] + 40 || d.y < v[1] - 40 || d.y > v[3] + 40) continue;
    ctx.fillStyle = d.t === 'blood' ? 'rgba(90,6,6,.65)' : 'rgba(10,10,10,.55)';
    ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r, d.r * 0.75, 0, 0, TAU); ctx.fill();
  }
  // tyre marks: short strokes along the car, one path for all of them
  ctx.strokeStyle = 'rgba(14,14,14,.34)'; ctx.lineWidth = 4.5; ctx.lineCap = 'butt'; ctx.beginPath();
  for (const s of G.skids) if (s.x > v[0] && s.x < v[2] && s.y > v[1] && s.y < v[3]) { const cx = Math.cos(s.a) * 4, cy = Math.sin(s.a) * 4; ctx.moveTo(s.x - cx, s.y - cy); ctx.lineTo(s.x + cx, s.y + cy); }
  ctx.stroke();
  drawShadows(ctx, v);
  drawGPS(ctx);
  drawMarkers(ctx);
  // pickups
  for (const k of G.pickups) {
    if (!inView(k.x, k.y)) continue;
    const b = Math.sin(k.t * 4) * 2.5;
    ctx.save(); ctx.translate(k.x, k.y + b);
    if (k.kind === 'cash') { ctx.fillStyle = '#2d8a3a'; ctx.fillRect(-7, -4, 14, 8); ctx.fillStyle = '#9be89b'; ctx.fillRect(-5, -2, 10, 4); }
    else if (k.kind === 'health') { ctx.fillStyle = '#fff'; ctx.fillRect(-8, -8, 16, 16); ctx.fillStyle = '#d33'; ctx.fillRect(-2.5, -6, 5, 12); ctx.fillRect(-6, -2.5, 12, 5); }
    else if (k.kind === 'ammo') { ctx.fillStyle = '#6b5a2a'; ctx.fillRect(-7, -5, 14, 10); ctx.fillStyle = '#e8c35a'; ctx.fillRect(-5, -3, 3, 6); ctx.fillRect(-1, -3, 3, 6); ctx.fillRect(3, -3, 3, 6); }
    else if (k.kind === 'armor') { ctx.fillStyle = '#34404f'; ctx.beginPath(); ctx.ellipse(0, 0, 9, 11, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#5aa8ff'; ctx.fillRect(-6, -2, 12, 4); ctx.strokeStyle = '#9fd0ff'; ctx.lineWidth = 1.5; ctx.stroke(); }
    else if (k.kind === 'bag' && k.drug) { ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.arc(0, 0, 16 + Math.sin(k.t * 4) * 3, 0, TAU); ctx.fill(); ctx.fillStyle = '#f2f0ea'; ctx.fillRect(-9, -6, 18, 12); ctx.strokeStyle = '#b8b2a4'; ctx.lineWidth = 1.5; ctx.strokeRect(-9, -6, 18, 12); ctx.fillStyle = '#2f8f3f'; ctx.fillRect(-2, -6, 4, 12); }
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
  for (const b of G.bullets) if (b.boom) {
    const a = Math.atan2(b.vy, b.vx);
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(a);
    ctx.fillStyle = '#4a5a3a'; ctx.fillRect(-10, -3, 16, 6); ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.moveTo(6, -3); ctx.lineTo(12, 0); ctx.lineTo(6, 3); ctx.fill();
    ctx.fillStyle = '#ffd27a'; ctx.beginPath(); ctx.arc(-12, 0, 4 + Math.random() * 3, 0, TAU); ctx.fill(); ctx.restore();
  }
  for (const b of G.bullets) if (!b.boom) { ctx.strokeStyle = b.p ? 'rgba(255,240,170,.9)' : 'rgba(255,160,130,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.012, b.y - b.vy * 0.012); ctx.stroke(); }
  drawParts(ctx);
  drawExtrasLow(ctx);
  drawBuildings(ctx, v, night);
  drawHeli(ctx);
  drawLights(z, sx, sy);
  // overhead indicators (after lighting so they stay readable)
  ctx.setTransform(z, 0, 0, z, cv.width / 2 - G.cam.x * z + sx, cv.height / 2 - G.cam.y * z + sy);
  drawOverhead(ctx);
  drawHealthBars(ctx);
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
  if (!m) for (const gs of W.gunshops) ring(gs.x, gs.y, 32, 'rgba(90,170,255,A)', '⌖');
  if (!m && W.poi.dealer) ring(W.poi.dealer.x, W.poi.dealer.y, 40, 'rgba(127,214,255,A)', '🚗');
  if (!m && W.poi.jobs) ring(W.poi.jobs.x, W.poi.jobs.y, 34, 'rgba(255,170,60,A)', 'מ');
  if (!m && W.poi.casino) ring(W.poi.casino.x, W.poi.casino.y, 44, 'rgba(255,90,140,A)', '♠');
  for (const st of W.stores) if (st.cool <= 0 && !st.dead && !st.fight) ring(st.door.x, st.door.y + (st.gas ? 0 : -30), 22, 'rgba(90,230,140,A)', '$');
  const p = G.player;
  for (const a of W.atms) if (a.cool <= 0 && dist2(a.x, a.y, p.x, p.y) < 260 * 260) ring(a.x, a.y, 20, 'rgba(90,200,255,A)', '');
  if (G.waypoint) ring(G.waypoint.x, G.waypoint.y, 46, 'rgba(199,125,255,A)', '✦');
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
  // hit marker: white X when Loko's shot lands, red when it kills
  const hm = G.hitMark;
  if (hm && hm.t > 0) {
    hm.t -= 1 / 60;
    const s = (hm.kill ? 9 : 7) / G.cam.zoom * 0.9, g = s * 0.45;
    ctx.globalAlpha = Math.min(1, hm.t * 6); ctx.strokeStyle = hm.kill ? '#ff3b4f' : '#fff'; ctx.lineWidth = 2.4 / G.cam.zoom;
    ctx.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.moveTo(hm.x + sx * g, hm.y + sy * g); ctx.lineTo(hm.x + sx * (g + s), hm.y + sy * (g + s)); }
    ctx.stroke(); ctx.globalAlpha = 1;
  }
  // speech bubbles
  ctx.textAlign = 'center';
  for (const h of G.humans) {
    if (!h.say || !h.alive || h.inCar || !inView(h.x, h.y, 40)) continue;
    ctx.font = 'bold 12px Rubik, sans-serif';
    const w = ctx.measureText(h.say.text).width + 14, x = h.x, y = h.y - 30;
    ctx.globalAlpha = Math.min(1, h.say.t * 3);
    ctx.fillStyle = 'rgba(255,255,255,.93)'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 15, w, 20, 8); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 4, y + 5); ctx.lineTo(x, y + 11); ctx.lineTo(x + 4, y + 5); ctx.fill();
    ctx.fillStyle = '#16131f'; ctx.fillText(h.say.text, x, y);
    ctx.globalAlpha = 1;
  }
  // the personal car
  const mc = G.myCar;
  if (mc && !mc.wreck && G.cars.includes(mc) && G.player.inCar !== mc && inView(mc.x, mc.y, 40)) {
    const b = Math.sin(G.time * 4) * 3;
    ctx.fillStyle = '#7fd6ff'; ctx.beginPath(); ctx.moveTo(mc.x, mc.y - 24 + b); ctx.lineTo(mc.x - 8, mc.y - 36 + b); ctx.lineTo(mc.x + 8, mc.y - 36 + b); ctx.fill();
    ctx.font = 'bold 11px Rubik, sans-serif'; ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillText('הרכב שלך', mc.x + 1, mc.y - 41 + b); ctx.fillStyle = '#7fd6ff'; ctx.fillText('הרכב שלך', mc.x, mc.y - 42 + b);
  }
  // aim line for the mouse
  const p = G.player;
  if (p.alive && !p.inCar && G.state === 'play' && WEAP[p.weapon] && WEAP[p.weapon].scope) {
    const L = G.touch ? 900 : Math.min(1700, dist(p.x, p.y, ...screenToWorld(Input.mx, Input.my)));
    const hit = segHit(p.x, p.y, p.x + Math.cos(p.a) * L, p.y + Math.sin(p.a) * L, true);
    const t = hit ? hit.t : 1;
    ctx.strokeStyle = 'rgba(255,40,40,.55)'; ctx.lineWidth = 1.5 / G.cam.zoom * 1.4;
    ctx.beginPath(); ctx.moveTo(p.x + Math.cos(p.a) * 20, p.y + Math.sin(p.a) * 20); ctx.lineTo(p.x + Math.cos(p.a) * L * t, p.y + Math.sin(p.a) * L * t); ctx.stroke();
  }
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
  extraLights(L);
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
  for (const l of W.lamps) if (inView(l.x, l.y, 120)) glow(WARM, l.x, l.y, 120 + Weather.wet * 40, 0.22 * dark + 0.2 * Weather.wet * dark);
  if (Weather.wet > 0.05) for (const c of G.cars) if (c.driver && !c.wreck && inView(c.x, c.y, 200)) glow(WARM, c.x + Math.cos(c.a) * c.d.len, c.y + Math.sin(c.a) * c.d.len, 70, 0.25 * Weather.wet * dark);
  for (const f of G.flashes) glow(FIREL, f.x, f.y, f.r * 0.6, 0.5);
  for (const c of G.cars) if (c.burn > 0 && inView(c.x, c.y, 150)) glow(FIREL, c.x, c.y, 140, 0.4 + Math.random() * 0.2);
  extraGlow(glow, FIREL);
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
  if (Weather.rain > 0.03) { ctx.fillStyle = `rgba(26,36,58,${(0.14 * Weather.rain).toFixed(3)})`; ctx.fillRect(0, 0, W2, H2); }
  drawRain(ctx, W2, H2);
  drawVignette();
  // edge arrow to the objective
  const m = G.mission;
  const tgt = gpsTarget();
  if (tgt && !inView(tgt.x, tgt.y, -30)) {
    const a = Math.atan2(tgt.y - G.cam.y, tgt.x - G.cam.x);
    const mg = 56 * DPR, hw = W2 / 2 - mg, hh = H2 / 2 - mg, ca = Math.cos(a), sa = Math.sin(a);
    const r = Math.min(hw / Math.max(Math.abs(ca), 1e-6), hh / Math.max(Math.abs(sa), 1e-6));
    const x = W2 / 2 + ca * r, y = H2 / 2 + sa * r;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(DPR, DPR);
    ctx.fillStyle = tgt.col; ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-8, -12); ctx.lineTo(-3, 0); ctx.lineTo(-8, 12); ctx.closePath(); ctx.fill();
    ctx.restore();
    const f = G.player.inCar || G.player, dm = Math.round(dist(f.x, f.y, tgt.x, tgt.y) / 20);
    ctx.save(); ctx.translate(x - ca * 30 * DPR, y - sa * 30 * DPR); ctx.scale(DPR, DPR);
    ctx.font = 'bold 13px Rubik, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillText(dm + ' מ׳', 1, 1); ctx.fillStyle = '#fff'; ctx.fillText(dm + ' מ׳', 0, 0);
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
  if (gps.pts) {
    x.strokeStyle = gps.col; x.lineWidth = 3.2 / S * DPR; x.lineJoin = 'round'; x.globalAlpha = 0.9;
    x.beginPath(); x.moveTo(f.x * k, f.y * k); for (let i = 1; i < gps.pts.length; i++) x.lineTo(gps.pts[i].x * k, gps.pts[i].y * k); x.stroke(); x.globalAlpha = 1;
  }
  for (const st of W.stores) if (st.cool <= 0 && !st.dead) dot(st.door.x, st.door.y, 3.5, '#5be37a');
  for (const a of W.atms) if (a.cool <= 0 && dist2(a.x, a.y, f.x, f.y) < 900 * 900) dot(a.x, a.y, 2.4, '#5ac8ff');
  if (!G.mission) {
    for (const gs of W.gunshops) icon(gs.x, gs.y, '#5aaaff', '⌖');
    if (W.poi.dealer) icon(W.poi.dealer.x, W.poi.dealer.y, '#7fd6ff', 'ר');
    if (W.poi.jobs) icon(W.poi.jobs.x, W.poi.jobs.y, '#ffaa3c', 'מ');
    if (W.poi.casino) icon(W.poi.casino.x, W.poi.casino.y, '#ff5a8c', '♠');
    if (G.save.story < MISSIONS.length) icon(W.poi.garage.x, W.poi.garage.y, '#ffd24a', String(G.save.story + 1));
  }
  if (G.myCar && !G.myCar.wreck && G.cars.includes(G.myCar) && G.player.inCar !== G.myCar) icon(G.myCar.x, G.myCar.y, '#7fd6ff', '🚗');
  if (G.waypoint) icon(G.waypoint.x, G.waypoint.y, '#c77dff', '✦');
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
G.objective = t => { if (t !== _obj) { _obj = t; $('obj').textContent = t; $('obj').hidden = !t; placeSteps(); } };
function placeSteps() {
  const o = $('obj'), st = $('steps');
  if (!G.touch) { st.style.top = ''; return; }
  st.style.top = o.hidden ? '' : (o.offsetTop + o.offsetHeight + 4) + 'px';
}
G.prompt = t => { _promptSet = true; if (t !== _prompt) { _prompt = t; $('prompt').textContent = t; } };
G.progress = k => { _progSet = true; _prog = clamp(k, 0, 1); };
// on a phone, hints name the on-screen buttons instead of keyboard keys
const TOUCH_TEXT = [
  ['ולחץ F (במגע: הכפתור הצהוב מימין)', 'ולחץ על הכפתור הצהוב'],
  ['כוון עליהם וירה. R — טעינה.', 'כוון עליהם עם הכוונת האדומה — היא יורה לבד.'],
  ['היכנס (F)', 'היכנס (הכפתור הצהוב)'],
  ['צא מהרכב (F)', 'צא מהרכב (הכפתור הצהוב)'],
  ['והחזק E (במגע: להחזיק את הכפתור הצהוב)', 'והחזק את הכפתור הצהוב'],
  ['X — מנמן מוריד 2 כוכבים.', 'התמונה של מנמן משמאל מורידה 2 כוכבים.'],
  ['X — מנמן מוריד שני כוכבים.', 'התמונה של מנמן משמאל מורידה שני כוכבים.'],
  ['(מקש 4)', '(כפתור הנשק)'],
  ['רימון (G)', 'רימון (💣)'],
  ['C — ג׳וג׳ו מנקה את כל הכוכבים.', 'התמונה של ג׳וג׳ו משמאל מנקה את כל הכוכבים.'],
  ['Z — S מסמן את כולם.', 'התמונה של S משמאל מסמנת את כולם.'],
  ['ניטרו — Shift.', 'ניטרו — הכפתור מימין.'],
  ['לחץ Z — אני אסמן', 'לחץ על התמונה שלי משמאל — אני אסמן'],
  ['T — המכונאי מביא אותו אליך מכל מקום.', 'בטלפון 📱 — המכונאי מביא אותו אליך מכל מקום.'],
  [' · מקש G · כפתור 💣', ' · כפתור 💣'], [' · מקש Y · כפתור 🔥', ' · כפתור 🔥'], [' · מקש B · כפתור ❤️', ' · כפתור ❤️'],
];
function forTouch(t) { if (!G.touch || !t) return t; for (const [a, b] of TOUCH_TEXT) if (t.includes(a)) t = t.replace(a, b); return t; }
let toastT = 0, toastNext = null;
G.toast = t => {
  t = forTouch(t);
  // on a phone the big title and a toast would sit on each other: the toast waits for the title to go
  if (G.touch && bannerT > 0.3) { toastNext = t; return; }
  const e = $('toast'); e.textContent = t; e.hidden = false; toastT = Math.max(2.6, t.length * 0.065);
};
let bannerT = 0;
G.banner = (t, s, d = 2.5) => { s = forTouch(s); $('bT').textContent = t; $('bS').textContent = s || ''; const e = $('banner'); e.hidden = false; e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); bannerT = d; };
const radioQ = []; let radioT = 0;
G.radio = (who, text) => { radioQ.push([who, forTouch(text)]); if (radioT <= 0) nextRadio(); };
function nextRadio() {
  const r = radioQ.shift();
  const el = $('radio');
  if (!r) { el.hidden = true; return; }
  const [who, text] = r;
  el.querySelector('img').src = portrait(who);
  el.querySelector('b').textContent = CHAR[who].name;
  el.querySelector('b').style.color = CHAR[who].color;
  el.querySelector('span').textContent = text;
  el.hidden = false; radioT = 2.2 + text.length * 0.065;
  Voice.say(who, text);
}

G.dlg = {
  active: false, lines: [], i: 0, shown: 0, done: null,
  play(lines, done) {
    this.lines = lines; this.i = 0; this.done = done; this.active = true;
    $('dlg').hidden = false; $('letter').hidden = false; document.body.classList.add('dlg');
    this.show();
  },
  show() {
    const who = this.lines[this.i][0], text = forTouch(this.lines[this.i][1]);
    $('dSkip').hidden = this.lines.length - this.i < 3;
    $('dImg').src = portrait(who);
    $('dImg').hidden = who === 'narrator';
    $('dName').textContent = CHAR[who].name;
    $('dName').style.color = CHAR[who].color;
    $('dlg').classList.toggle('narr', who === 'narrator');
    this.text = text; this.shown = 0;
    $('dText').textContent = '';
    Voice.say(who, text, true);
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
    this.active = false; $('dlg').hidden = true; $('letter').hidden = true; document.body.classList.remove('dlg'); Voice.stop();
    const f = this.done; this.done = null; if (f) f();
  },
};

let hudT = 0;
function updateHUD(dt) {
  const p = G.player;
  $('hpI').style.width = (p.hp / p.maxhp * 100) + '%';
  $('hpI').style.background = p.hp / p.maxhp < 0.3 ? '#ff4a4a' : p.burnT > 0 ? '#ff9a2a' : '';
  // the context button and the controls that fit the moment
  const off = bestOffer();
  G.actKey = off ? off.key : null;
  const ba = $('bAct');
  if (ba._held && !ba._k && G.actKey) { ba._k = G.actKey; Input.press(ba._k); ba.classList.add('on'); }
  document.body.classList.toggle('playing', G.state !== 'title');
  if (G.touch) {
    const lbl = off ? off.label : '';
    if (lbl !== G._actL) { G._actL = lbl; $('bAct').textContent = lbl || 'פעולה'; $('bAct').classList.toggle('idle', !off); }
    document.body.classList.toggle('incar', !!p.inCar);
  }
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
  if (toastNext && bannerT <= 0.3) { const t = toastNext; toastNext = null; G.toast(t); }
  if (radioT > 0) { radioT -= dt; if (radioT <= 0) nextRadio(); }
  if (G.boss && G.boss.alive) {
    $('boss').hidden = false; $('bossN').textContent = G.boss.name;
    $('bossI').style.width = (G.boss.hp / G.boss.maxhp * 100) + '%';
    $('bossA').style.width = (G.boss.armor / 250 * 100) + '%';
  } else $('boss').hidden = true;
  const car = p.inCar;
  $('speedo').hidden = !car;
  if (car) {
    $('spd').textContent = Math.round(speedOf(car) * KMH);
    $('nitroI').style.width = (car.nitro / (car.nitroCap || 2.2) * 100) + '%';
    $('speedo').classList.toggle('burn', !!car.nitroBurn);
    $('carHp').style.width = (Math.max(0, car.hp) / car.maxhp * 100) + '%';
  }
  hudT -= dt;
  if (hudT > 0) return;
  hudT = 0.1;
  const owned = WEAP_ORDER.filter(k => G.inv[k].owned), wkey = owned.join() + '|' + p.weapon;
  if (wkey !== G._wkey) {
    G._wkey = wkey;
    $('wbar').innerHTML = owned.map(k => `<button data-w="${k}" class="${k === p.weapon ? 'on' : ''}" aria-label="${WEAP[k].name}"><kbd>${WEAP_ORDER.indexOf(k) + 1}</kbd>${WEAP_SHORT[k]}</button>`).join('');
  }
  updateSteps();
  $('money').textContent = fmtMoney(G.money);
  $('money').classList.toggle('pulse', (G.moneyPulse || 0) > 0);
  const stars = $('stars').children;
  for (let i = 0; i < 5; i++) {
    stars[i].classList.toggle('on', i < G.wanted);
    stars[i].classList.toggle('blink', i < G.wanted && (G.searching || G.wantedFlash > 0));
  }
  const w = WEAP[p.weapon];
  $('wName').textContent = w.name;
  const ammoTxt = w.melee ? '∞' : p.reloadT > 0 ? 'טוען…' : `${p.mag} / ${G.inv[p.weapon].ammo}`;
  $('wAmmo').textContent = ammoTxt;
  $('gren').textContent = G.gren;
  $('hpV').textContent = '❤ ' + Math.ceil(Math.max(0, p.hp));
  Perks.hud();
  $('arV').textContent = p.armor > 0 ? '🛡 ' + Math.ceil(p.armor) : '';
  if (G.touch) {
    $('bWn').textContent = WEAP_SHORT[p.weapon]; $('bWa').textContent = ammoTxt;
    $('bGn').textContent = G.gren; $('bG').classList.toggle('none', !G.gren);
    $('bMn').textContent = G.molo; $('bM').classList.toggle('none', !G.molo);
    $('bHn').textContent = G.medkits; $('bH').classList.toggle('none', !G.medkits);
  }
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

/* ---------------- gun shop ---------------- */
const GUN_PRICE = { bat: [0, 0, 0], flame: [8000, 450, 120], homing: [26000, 1600, 3], pistol: [0, 120, 36], magnum: [2500, 300, 21], uzi: [1500, 250, 64], shotgun: [3000, 220, 18], rifle: [6000, 400, 60], sniper: [9000, 500, 15], mg: [14000, 700, 200], rpg: [20000, 900, 4] };
const GEAR = [
  { name: 'רימונים', sub: '×3 · מקש G · כפתור 💣', price: 700, buy() { G.gren += 3; } },
  { name: 'בקבוקי מולוטוב', sub: '×3 · מקש Y · כפתור 🔥 · שורף כל מה שמסביב', price: 600, buy() { G.molo += 3; } },
  { name: 'אפוד קל', sub: '+50 שריון · רואים אותו עליך', price: 300, buy() { G.player.armor = Math.min(100, G.player.armor + 50); } },
  { name: 'אפוד כבד', sub: 'שריון מלא (100)', price: 550, buy() { G.player.armor = 100; } },
  { name: 'ערכת עזרה לתיק', sub: '+80 בריאות מתי שצריך · מקש B · כפתור ❤️', price: 250, buy() { G.medkits++; } },
  { name: 'טיפול עכשיו', sub: 'בריאות מלאה מיד', price: 200, buy() { G.player.hp = G.player.maxhp; G.player.burnT = 0; } },
];
let shopTab = 'guns';
function openShop() {
  G.state = 'shop';
  $('shop').hidden = false;
  renderShop();
  Snd.ui();
}
function statBar(label, v) { return `<span class="sb"><em>${label}</em><i style="--v:${Math.round(clamp(v, 0.05, 1) * 100)}%"></i></span>`; }
function renderShop() {
  $('shopMoney').textContent = fmtMoney(G.money);
  let html = '';
  for (const k of WEAP_ORDER) {
    if (WEAP[k].melee) continue;
    const w = WEAP[k], [price, ammoPrice, ammoN] = GUN_PRICE[k], inv = G.inv[k];
    const dps = (w.rocket ? 190 : w.dmg * w.pellets) / w.rate;
    const stats = statBar('נזק', (w.rocket ? 190 : w.dmg * w.pellets) / 170) + statBar('קצב', 0.07 / w.rate) + statBar('טווח', w.range / 1800);
    if (!inv.owned) html += `<button class="item gun" data-buy="${k}" ${G.money < price ? 'disabled' : ''}><b>${w.name}</b><small>${stats}</small><span>${fmtMoney(price)}</span></button>`;
    else html += `<button class="item gun own" data-ammo="${k}" ${G.money < ammoPrice ? 'disabled' : ''}><b>${w.name} <u>שלך · ${inv.ammo} כדורים</u></b><small>תחמושת +${ammoN} ${stats}</small><span>${fmtMoney(ammoPrice)}</span></button>`;
    void dps;
  }
  html += GEAR.map((it, i) => `<button class="item" data-gear="${i}" ${G.money < it.price ? 'disabled' : ''}><b>${it.name}</b><small>${forTouch(it.sub)}</small><span>${fmtMoney(it.price)}</span></button>`).join('');
  $('shopList').innerHTML = html;
}
$('shopList').addEventListener('click', e => {
  const b = e.target.closest('.item'); if (!b || b.disabled) return;
  if (b.dataset.buy) {
    const k = b.dataset.buy, [price, , ammoN] = GUN_PRICE[k];
    if (G.money < price) return;
    G.money -= price; G.inv[k].owned = true; G.inv[k].ammo += ammoN; G.inv[k].mag = WEAP[k].mag;
    switchWeapon(0, k); G.toast(`${WEAP[k].name} — שלך!${G.touch ? ' (כפתור הנשק מחליף)' : ` (מקש ${(WEAP_ORDER.indexOf(k) + 1) % 10})`}`);
  } else if (b.dataset.ammo) {
    const k = b.dataset.ammo, [, price, n] = GUN_PRICE[k];
    if (G.money < price) return;
    G.money -= price; G.inv[k].ammo += n;
  } else {
    const it = GEAR[+b.dataset.gear];
    if (G.money < it.price) return;
    G.money -= it.price; it.buy();
  }
  Snd.cash(); renderShop(); G.persist();
});
function closeShop() { $('shop').hidden = true; G.state = 'play'; Snd.ui(); }
$('shopClose').addEventListener('click', closeShop);
$('wbar').addEventListener('click', e => { const b = e.target.closest('button'); if (b && G.state === 'play') switchWeapon(0, b.dataset.w); });

/* ---------------- car dealer ---------------- */
let dealPick = { model: 'sport', color: null };
function openDealer() {
  G.state = 'dealer';
  $('dealer').hidden = false;
  renderDealer(); Snd.ui();
}
function closeDealer() { $('dealer').hidden = true; G.state = 'play'; Snd.ui(); }
function renderDealer() {
  $('dealMoney').textContent = fmtMoney(G.money);
  const s = G.save.car;
  let html = '';
  if (s) {
    const lv = (n, max) => '●'.repeat(n) + '○'.repeat(max - n);
    html += `<div class="mycar"><h3>הרכב שלך: ${CAR_NAMES[s.model]}</h3><div class="upg">
      <button data-u="eng" ${s.eng >= 3 || G.money < UPG.eng[s.eng] ? 'disabled' : ''}>מנוע ${lv(s.eng, 3)}<span>${s.eng >= 3 ? 'מקסימום' : fmtMoney(UPG.eng[s.eng])}</span></button>
      <button data-u="arm" ${s.arm >= 3 || G.money < UPG.arm[s.arm] ? 'disabled' : ''}>שריון ${lv(s.arm, 3)}<span>${s.arm >= 3 ? 'מקסימום' : fmtMoney(UPG.arm[s.arm])}</span></button>
      <button data-u="nitro" ${s.nitro || G.money < UPG.nitro ? 'disabled' : ''}>ניטרו כפול<span>${s.nitro ? 'מותקן' : fmtMoney(UPG.nitro)}</span></button>
      <button data-u="repair" ${G.money < UPG.repair ? 'disabled' : ''}>תיקון והחזרה למוסך<span>${fmtMoney(UPG.repair)}</span></button>
    </div><div class="sw">${CARS[s.model].colors.concat(['#ffffff', '#c77dff']).map(c => `<button data-paint="${c}" style="--c:${c}" aria-label="צבע" class="${c === s.color ? 'on' : ''}"></button>`).join('')}<small>צביעה ${fmtMoney(UPG.paint)}</small></div></div>`;
  }
  html += '<div class="models">';
  for (const it of DEALER) {
    const d = CARS[it.model];
    const col = dealPick.model === it.model && dealPick.color ? dealPick.color : d.colors[0];
    const mine = s && s.model === it.model;
    html += `<div class="model ${dealPick.model === it.model ? 'sel' : ''}" data-m="${it.model}">
      <img alt="" src="${carSprite(it.model, col, false).toDataURL()}">
      <b>${CAR_NAMES[it.model]}</b><small>${it.desc}</small>
      ${statBar('מהירות', d.max / 800)}${statBar('תאוצה', d.acc / 720)}${statBar('עמידות', d.hp / 260)}
      <div class="sw">${d.colors.map(c => `<button data-col="${c}" data-m="${it.model}" style="--c:${c}" aria-label="צבע" class="${c === col ? 'on' : ''}"></button>`).join('')}</div>
      <button class="buy" data-buycar="${it.model}" ${G.money < it.price || mine ? 'disabled' : ''}>${mine ? 'כבר שלך' : 'קנה · ' + fmtMoney(it.price)}</button>
    </div>`;
  }
  html += '</div>';
  if (s) html += '<p class="note">קנייה של רכב חדש מחליפה את הישן (מקבלים 40% מהמחיר שלו בחזרה).</p>';
  $('dealList').innerHTML = html;
}
$('dealList').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  const s = G.save.car;
  if (b.dataset.col) { dealPick = { model: b.dataset.m, color: b.dataset.col }; Snd.click(); renderDealer(); return; }
  if (b.dataset.buycar) {
    const it = DEALER.find(q => q.model === b.dataset.buycar);
    if (G.money < it.price) return;
    let back = 0;
    if (s) { const old = DEALER.find(q => q.model === s.model); back = old ? Math.round(old.price * 0.4) : 0; }
    G.money += back - it.price;
    const color = dealPick.model === it.model && dealPick.color ? dealPick.color : CARS[it.model].colors[0];
    G.save.car = { model: it.model, color, eng: 0, arm: 0, nitro: false };
    const L = W.poi.dealer;
    const c = spawnMyCar(L.x + 70, L.y + 116, 0);
    Snd.cash(); G.persist(); closeDealer();
    G.banner('רכב חדש!', `${CAR_NAMES[it.model]} מחכה לך בכביש מול הסוכנות. T — המכונאי מביא אותו אליך מכל מקום.`, 4);
    void c; return;
  }
  if (!s) return;
  const u = b.dataset.u;
  if (u === 'eng' && s.eng < 3 && G.money >= UPG.eng[s.eng]) { G.money -= UPG.eng[s.eng]; s.eng++; }
  else if (u === 'arm' && s.arm < 3 && G.money >= UPG.arm[s.arm]) { G.money -= UPG.arm[s.arm]; s.arm++; }
  else if (u === 'nitro' && !s.nitro && G.money >= UPG.nitro) { G.money -= UPG.nitro; s.nitro = true; }
  else if (u === 'repair' && G.money >= UPG.repair) { G.money -= UPG.repair; const q = W.poi.myCar; spawnMyCar(q.x, q.y, q.a); G.toast('הרכב תוקן ומחכה במוסך של S'); }
  else if (b.dataset.paint && G.money >= UPG.paint) { G.money -= UPG.paint; s.color = b.dataset.paint; }
  else return;
  if (G.myCar && G.cars.includes(G.myCar)) applyCarUpgrades(G.myCar);
  Snd.cash(); G.persist(); renderDealer();
});
$('dealClose').addEventListener('click', closeDealer);

/* ---------------- pause menu ---------------- */
function openPause() {
  if (G.state !== 'play') return;
  G.state = 'pause'; $('pause').hidden = false; Voice.stop();
  if (G.player.inCar) Snd.setEngine(false, 0);
  Snd.setSiren(0);
  const s = G.stats;
  $('stats').innerHTML = [
    ['כסף', fmtMoney(G.money)], ['שליחויות', `${G.save.story}/${MISSIONS.length}`], ['חבילות נסתרות', `${G.save.packages.length}/${W.packages.length}`],
    ['חנויות ששדדת', s.stores || 0], ['כספומטים', s.atms || 0], ['חיסולים', s.kills], ['שוטרים', s.cops], ['רכבים שהתפוצצו', s.cars],
    ['הרכב שלך', G.save.car ? CAR_NAMES[G.save.car.model] : 'אין'], ['אנשים ששדדת', s.mugs || 0], ['עבודות של מנמן', s.jobs || 0],
    ['ערכות עזרה בתיק', G.medkits || 0],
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
  for (const gs of W.gunshops) icon(gs.x, gs.y, '#5aaaff', '⌖');
  icon(W.poi.dealer.x, W.poi.dealer.y, '#7fd6ff', 'ר');
  icon(W.poi.hospital.x, W.poi.hospital.y, '#ff7070', '+');
  for (const st of W.stores) icon(st.door.x, st.door.y, '#5be37a', '$');
  for (const a of W.atms) { x.fillStyle = '#5ac8ff'; x.fillRect(a.x * k - 2.5, a.y * k - 2.5, 5, 5); }
  if (G.myCar && G.cars.includes(G.myCar) && !G.myCar.wreck) icon(G.myCar.x, G.myCar.y, '#7fd6ff', '🚗');
  if (G.waypoint) icon(G.waypoint.x, G.waypoint.y, '#c77dff', '✦');
  if (G.mission && G.mission.marker) icon(G.mission.marker.x, G.mission.marker.y, '#ffd24a', '!');
  const f = G.player.inCar || G.player;
  x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 1.5; x.beginPath(); x.arc(f.x * k, f.y * k, 5, 0, TAU); x.fill(); x.stroke();
}
$('bigmap').addEventListener('click', e => {
  const c = $('bigmap'), r = c.getBoundingClientRect();
  const wx = (e.clientX - r.left) / r.width * W.minimap.width / MM_S, wy = (e.clientY - r.top) / r.height * W.minimap.height / MM_S;
  G.waypoint = { x: wx, y: wy }; gps.t = 0; Snd.ui(); drawBigMap();
  G.toast('נקבע יעד — עקוב אחרי הקו הסגול');
});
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
// skipping runs whatever the conversation would have started, exactly as if it had been read to the end
for (const ev of ['touchstart', 'mousedown', 'click']) $('dSkip').addEventListener(ev, e => {
  e.stopPropagation(); e.preventDefault();
  if (ev !== 'mousedown' && G.dlg.active) { Snd.ui(); G.dlg.close(); }
}, { passive: false });

function enableTouch() {
  if (G.touch) return;
  G.touch = Input.touch = true;
  document.body.classList.add('touch');
  $('dHint').textContent = 'גע במסך כדי להמשיך';
  if (G.state !== 'title') $('touch').hidden = false;
  placeSticks();
}
addEventListener('touchstart', e => { enableTouch(); Voice.unlock(); Snd.init(); }, { passive: true, capture: true });
// iOS: no pinch zoom, no double-tap zoom, no long-press menu inside the game
for (const ev of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
document.addEventListener('contextmenu', e => { if (G.state !== 'title') e.preventDefault(); });
const stickEls = { L: $('stL'), R: $('stR') };
/* where each stick rests when no thumb is on it */
// --k shrinks the right-thumb arc on short screens (iPhone SE), so the top buttons stay clear of the money
function touchScale() { return clamp((innerHeight - 86) / 260, 0.82, 1); }
/* the player's button size and transparency, from the pause menu; kept on this device */
const TouchSet = {
  bs: 1, bo: 1,
  load() {
    try { const v = JSON.parse(localStorage.getItem('loko-touch') || '{}'); if (v.bs) this.bs = clamp(+v.bs, 0.8, 1.15); if (v.bo) this.bo = clamp(+v.bo, 0.4, 1); } catch (e) { /* defaults */ }
    this.apply();
  },
  apply() {
    const r = document.documentElement.style;
    r.setProperty('--bs', this.bs.toFixed(2)); r.setProperty('--bo', this.bo.toFixed(2));
    if (typeof placeSticks === 'function' && G.touch) placeSticks();
    $('tsBs').textContent = Math.round(this.bs * 100) + '%'; $('tsBo').textContent = Math.round(this.bo * 100) + '%';
  },
  step(k, d) {
    if (k === 'bs') this.bs = clamp(Math.round((this.bs + d * 0.05) * 100) / 100, 0.8, 1.15);
    else this.bo = clamp(Math.round((this.bo + d * 0.15) * 100) / 100, 0.4, 1);
    try { localStorage.setItem('loko-touch', JSON.stringify({ bs: this.bs, bo: this.bo })); } catch (e) { /* ignore */ }
    this.apply(); placeSticks(); Snd.ui();
  },
};
for (const b of document.querySelectorAll('[data-ts]')) b.addEventListener('click', () => TouchSet.step(b.dataset.ts, +b.dataset.d));
TouchSet.load();
function restPos(side) {
  const cs = getComputedStyle(document.documentElement), k = touchScale();
  const sb = parseFloat(cs.getPropertyValue('--sb')) || 8, sl = parseFloat(cs.getPropertyValue('--sl')) || 10, sr = parseFloat(cs.getPropertyValue('--sr')) || 10;
  // upright phone: one stick in each bottom corner (the buttons sit above the right one)
  if (innerHeight > innerWidth) return side === 'L' ? { x: sl + 78, y: innerHeight - sb - 100 } : { x: innerWidth - sr - 78, y: innerHeight - sb - 100 };
  return side === 'L' ? { x: sl + 180 * k, y: innerHeight - sb - 100 * k } : { x: innerWidth - sr - 170 * k, y: innerHeight - sb - 108 * k };
}
function placeSticks() {
  const k = touchScale();
  document.documentElement.style.setProperty('--k', k.toFixed(3));
  // bigger buttons only where there is room: on short screens they would reach the sticks
  const bs = TouchSet.bs <= 1 || innerHeight > innerWidth ? TouchSet.bs : Math.min(TouchSet.bs, Math.max(1, 1 + (k - 0.9) * 1.5));
  document.documentElement.style.setProperty('--bs', bs.toFixed(2));
  for (const side of ['L', 'R']) {
    if (Input[side].on) continue;
    const el = stickEls[side], q = restPos(side);
    el.style.left = q.x + 'px'; el.style.top = q.y + 'px'; el.classList.add('rest');
    el.firstElementChild.style.transform = 'translate(-50%,-50%)';
  }
}
addEventListener('resize', placeSticks);
// iPhone reports the new size a little after it turns: lay out again twice
addEventListener('orientationchange', () => { for (const ms of [250, 700]) setTimeout(() => { resize(); placeSticks(); }, ms); });
function stickStart(side, t) {
  const s = Input[side];
  s.on = true; s.id = t.identifier; s.x = s.y = 0; s.t0 = performance.now(); s.moved = 0;
  // the stick jumps under the thumb, unless the thumb landed on the resting stick itself
  const q = restPos(side), onRest = dist(t.clientX, t.clientY, q.x, q.y) < 62;
  s.ox = onRest ? q.x : t.clientX; s.oy = onRest ? q.y : t.clientY;
  const el = stickEls[side]; el.classList.remove('rest'); el.style.left = s.ox + 'px'; el.style.top = s.oy + 'px';
  stickMove(side, t);
}
function stickMove(side, t) {
  const s = Input[side], R = 56;
  let dx = t.clientX - s.ox, dy = t.clientY - s.oy;
  const d = Math.hypot(dx, dy);
  s.moved = Math.max(s.moved, d);
  // the base follows a thumb that slides past the rim, so the stick never loses it
  if (d > R * 1.3) {
    const k = (d - R * 1.3) / d; s.ox += dx * k; s.oy += dy * k; dx -= dx * k; dy -= dy * k;
    const el = stickEls[side]; el.style.left = s.ox + 'px'; el.style.top = s.oy + 'px';
  }
  const d2 = Math.hypot(dx, dy);
  if (d2 > R) { dx = dx / d2 * R; dy = dy / d2 * R; }
  s.x = dx / R; s.y = dy / R;
  stickEls[side].firstElementChild.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  if (side === 'R') stickEls.R.classList.toggle('shoot', Math.hypot(s.x, s.y) > 0.4);
}
function stickEnd(side) {
  const s = Input[side];
  // a quick tap on the right side shoots at the nearest enemy
  if (side === 'R' && performance.now() - s.t0 < 230 && s.moved < 14 && G.state === 'play' && G.player) {
    const p = G.player;
    G.tapShot = { a: aimAssist(p.inCar ? p.inCar.a : p.a, 700, Math.PI), n: 2 };
  }
  s.on = false; s.id = -1; s.x = s.y = 0;
  stickEls[side].classList.remove('shoot');
  placeSticks();
}
$('tzone').addEventListener('touchstart', e => {
  e.preventDefault(); Snd.init();
  if (G.dlg.active) { G.dlg.advance(); return; }
  for (const t of e.changedTouches) {
    const side = t.clientX < innerWidth * 0.45 ? 'L' : 'R';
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
/* the context button does whatever makes sense right here: enter, rob, break in, eat, play */
{
  const b = $('bAct');
  b.addEventListener('touchstart', e => {
    e.preventDefault(); e.stopPropagation(); Snd.init();
    if (G.dlg.active) { G.dlg.advance(); return; }
    b._held = true; // held before there is anything to do: updateHUD presses it when an action shows up
    const k = G.actKey; if (!k) return;
    b._k = k; Input.press(k); b.classList.add('on');
  }, { passive: false });
  const up = e => { e.preventDefault(); b._held = false; if (b._k) Input.release(b._k); b._k = null; b.classList.remove('on'); };
  b.addEventListener('touchend', up); b.addEventListener('touchcancel', up);
}
/* weapon button: tap for the next weapon, hold for the weapon wheel */
{
  const b = $('bW');
  let t0 = 0, timer = 0;
  const openWheel = () => {
    if (G.state !== 'play') return;
    const p = G.player, owned = WEAP_ORDER.filter(k => G.inv[k].owned);
    $('wheelIn').innerHTML = owned.map(k => `<button data-w="${k}" class="${k === p.weapon ? 'on' : ''}">${WEAP_SHORT[k]}<small>${WEAP[k].melee ? '∞' : (k === p.weapon ? p.mag : G.inv[k].mag) + ' / ' + G.inv[k].ammo}</small></button>`).join('');
    $('wheel').hidden = false;
  };
  b.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); t0 = performance.now(); clearTimeout(timer); timer = setTimeout(openWheel, 330); b.classList.add('on'); }, { passive: false });
  b.addEventListener('touchend', e => { e.preventDefault(); clearTimeout(timer); b.classList.remove('on'); if (performance.now() - t0 < 330 && $('wheel').hidden) switchWeapon(1); }, { passive: false });
  b.addEventListener('touchcancel', () => { clearTimeout(timer); b.classList.remove('on'); });
  const pickW = e => { e.preventDefault(); e.stopPropagation(); const w = e.target.closest('[data-w]'); if (w) switchWeapon(0, w.dataset.w); $('wheel').hidden = true; };
  $('wheel').addEventListener('touchend', pickW, { passive: false });
  $('wheel').addEventListener('click', pickW);
}
$('rotOk').addEventListener('click', () => document.body.classList.add('portraitOk'));

/* ---------------- phone, jobs, casino ---------------- */
$('phoneBtn').addEventListener('click', () => { Snd.init(); if (G.state === 'phone') Phone.close(); else Phone.open(); });
$('phClose').addEventListener('click', () => Phone.close());
$('phJobs').addEventListener('click', () => { Phone.close(); Jobs.open(); });
$('phCar').addEventListener('click', () => { Phone.close(); callMyCar(); });
$('phMap').addEventListener('click', () => { Phone.close(); openPause(); });
$('phVoice').addEventListener('click', () => { Voice.set(!Voice.on); $('phVoice').textContent = Voice.on ? 'קולות: פועלים' : 'קולות: כבויים'; if (Voice.on) Voice.say('loko', 'שומעים אותי עכשיו?', true); });
for (const b of document.querySelectorAll('#phone [data-go]')) b.addEventListener('click', () => {
  const k = b.dataset.go, p = G.player;
  const dest = k === 'casino' ? W.poi.casinoDoor : k === 'hospital' ? W.poi.hospital : k === 'jobs' ? W.poi.jobs
    : W.gunshops.reduce((a, q) => (!a || dist2(q.x, q.y, p.x, p.y) < dist2(a.x, a.y, p.x, p.y) ? q : a), null);
  Phone.go(dest.x, dest.y, b.querySelector('b').textContent);
});
$('jobsClose').addEventListener('click', () => Jobs.close());
$('jobList').addEventListener('click', e => { const b = e.target.closest('[data-job]'); if (b) Jobs.start(+b.dataset.job); });
$('csClose').addEventListener('click', () => Casino.close());
$('csTabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b && !Casino.busy) { Casino.tab = b.dataset.tab; Casino.msg(''); Casino.render(); } });
$('csBets').addEventListener('click', e => { const b = e.target.closest('[data-bet]'); if (b && !Casino.busy) { Casino.bet = +b.dataset.bet; Casino.render(); } });

/* ---------------- main loop ---------------- */
let last = performance.now();
// a frame counter for measuring on a real phone: open the game with ?fps at the end of the address
const FPS = /[?&]fps\b/.test(location.search) ? { el: Object.assign(document.body.appendChild(document.createElement('div')), { id: 'fps' }), n: 0, t: 0, worst: 0 } : null;
function fpsTick(ms) {
  FPS.n++; FPS.t += ms; FPS.worst = Math.max(FPS.worst, ms);
  if (FPS.t >= 1000) { FPS.el.textContent = `${Math.round(FPS.n * 1000 / FPS.t)} fps · הכי איטי ${Math.round(FPS.worst)}ms`; FPS.n = FPS.t = FPS.worst = 0; }
}
/* a phone that can't keep up gets a lighter picture by itself: first fewer pixels, then no shadows and less rain.
   It only steps down, once per 8 slow seconds, so the picture never flickers between modes. */
const Perf = {
  t: 0, n: 0, slow: 0,
  tick(ms) {
    if (G.state !== 'play' || document.hidden || ms > 100) return;
    this.t += ms; this.n++;
    if (this.t < 4000) return;
    const avg = this.t / this.n; this.t = this.n = 0;
    this.slow = avg > 24 ? this.slow + 1 : 0;
    if (this.slow < 2 || (G.lowFx || 0) >= 2) return;
    this.slow = 0; G.lowFx = (G.lowFx || 0) + 1;
    if (G.lowFx === 1) resize();
  },
};
if (/[?&]low\b/.test(location.search)) G.lowFx = 2;
function frame(now) {
  requestAnimationFrame(frame);
  if (FPS) fpsTick(now - last);
  Perf.tick(now - last);
  let rdt = Math.min(0.05, (now - last) / 1000);
  last = now;
  G.time += rdt;
  if (G.state === 'title') { titleTick(rdt); Input.end(); return; }
  // global keys
  if (Input.hit('Escape') || Input.hit('KeyP')) {
    if (G.state === 'play' && !G.dlg.active) openPause();
    else if (G.state === 'pause') closePause();
    else if (G.state === 'shop') closeShop();
    else if (G.state === 'dealer') closeDealer();
    else if (G.state === 'casino') Casino.close();
    else if (G.state === 'jobs') Jobs.close();
    else if (G.state === 'phone') Phone.close();
    else if (G.state === 'skills') Perks.close();
    else if (G.state === 'biz') Biz.close();
    if (!$('wheel').hidden) $('wheel').hidden = true;
    if (!$('help').hidden) $('help').hidden = true;
  }
  if (Input.hit('KeyK') && (G.state === 'play' || G.state === 'skills')) { if (G.state === 'skills') Perks.close(); else Perks.open(); }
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
  updateWeather(rdt);
  if (G.rageT > 0) G.rageT -= rdt;
  if (G.radarT > 0) G.radarT -= rdt;
  for (const k in G.cd) if (G.cd[k] > 0) G.cd[k] -= rdt;
  if (G.hurt > 0) G.hurt -= rdt;
  if (G.wantedFlash > 0) G.wantedFlash -= rdt;
  if (G.moneyPulse > 0) G.moneyPulse -= rdt;
  G.trauma = Math.max(0, G.trauma - rdt * 1.6);
  if (G.noise) { G.noise.t -= rdt; if (G.noise.t <= 0) G.noise = null; }
  Snd.intensity = clamp((G.wanted > 0 ? 0.5 + G.wanted * 0.1 : 0) + (G.mission && G.mission.d && G.mission.d.enemies && alive(G.mission.d.enemies) ? 0.6 : 0) + (G.rageT > 0 ? 0.5 : 0), 0, 1);
  if (G.state === 'play') { updatePlayer(rdt); Biz.tick(); Biz.perks(); }
  updateHuman(G.player, rdt);
  for (const h of G.humans) if (h !== G.player && !(h.team === 'crew' && !h.active)) updateHuman(h, wdt);
  for (const c of G.cars) updateCar(c, c.driver === G.player ? rdt : wdt);
  carCollisions(); carHumanCollisions(); separateHumans();
  updateBullets(wdt, rdt); updateGrenades(wdt); updateParts(wdt); updatePickups(wdt); updateHeli(wdt); updateBarrels(wdt); updateExtras(wdt);
  for (let i = G.trail.length - 1; i >= 0; i--) { G.trail[i].t -= rdt; if (G.trail[i].t <= 0) G.trail.splice(i, 1); }
  for (let i = G.flashes.length - 1; i >= 0; i--) { G.flashes[i].t -= rdt; if (G.flashes[i].t <= 0) G.flashes.splice(i, 1); }
  for (const o of W.interiors) o.fade += ((inside(o) ? 1 : 0) - o.fade) * Math.min(1, rdt * 6);
  if (G.state === 'play') {
    policeManager(wdt);
    spawnManager(wdt);
    MS.update(wdt);
    robberies(wdt);
    if (!G.mission) freeRoam(wdt);
    updateMyCar(wdt);
    updateGPS(rdt);
    G.persistT = (G.persistT || 0) - rdt;
    if (G.persistT <= 0) { G.persistT = 20; if (!G.mission) G.persist(); }
  }
  // siren loudness from the nearest cop car
  let sir = 0;
  for (const c of G.cars) if (c.siren > 0 && !c.wreck) sir = Math.max(sir, 1 - dist(c.x, c.y, G.cam.x, G.cam.y) / 900);
  Snd.setSiren(isFinite(sir) ? Math.max(0, sir) : 0);
  sweep();
  updateCamera(rdt);
}

/* title: slow flight over the city */
let titleA = 0;
function titleTick(dt) {
  titleA += dt * 0.05;
  if (!G.player) return;
  G.cam.x = 3000 + Math.cos(titleA) * 1500; G.cam.y = 1980 + Math.sin(titleA * 1.3) * 800;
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
  Voice.init();
  buildWorld();
  newPlayer(W.poi.prison.x, W.poi.prison.y);
  buildTitle();
  $('loading').hidden = true;
  requestAnimationFrame(frame);
}
// start once every script on the page has run (the story files come after this one) and the fonts are in
new Promise(ok => document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', ok, { once: true }) : ok())
  .then(() => document.fonts && document.fonts.ready)
  .then(boot, boot);

/* debug hooks for automated testing */
window.__loko = {
  G, W, MS, MISSIONS, Voice,
  god(on = true) { G.debugGod = on; },
  next() { if (G.mission) { G.dlg.active && G.dlg.close(); G.mission.done = true; } },
  killAll() { for (const h of G.humans) if (h.alive && hostileToP(h)) kill(h, G.player); },
  tp(x, y) { G.place(x, y); },
};

// save when the game is closed or sent to the background (the autosave runs only every 20 s);
// not during a mission, which restarts from its start, so money picked up there can't be kept twice
function saveOnLeave() { if (G.player && G.state !== 'title' && !G.mission) G.persist(); }
addEventListener('pagehide', saveOnLeave);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveOnLeave(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) Voice.stop(); if (document.hidden && G.state === 'play' && !G.dlg.active) openPause(); });
$('pauseBtn').addEventListener('click', () => { Snd.init(); if (G.state === 'play' && !G.dlg.active) openPause(); else if (G.state === 'pause') closePause(); });
