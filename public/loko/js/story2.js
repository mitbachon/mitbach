'use strict';
/* story2.js — מערכה 2 (פרקים 7–14): אפעה, המפקחת רונית והברון; עסקים שקונים בכסף ומכניסים כסף */

/* ---------- new people ---------- */
Object.assign(CHAR, {
  afa: { name: 'אפעה', color: '#9be86a' },
  ronit: { name: 'פקדית רונית שחר', color: '#7fc4ff' },
  baron: { name: 'הברון', color: '#e8c46a' },
});
Object.assign(SKINS, {
  afa: { shirt: '#123d1c', pants: '#0b1d0e', skin: '#d8ab86', hair: '#0a0a0a', hatType: 'long', hat: '#0a0a0a', tattoo: true },
  baron: { shirt: '#f2efe6', pants: '#d9d4c4', skin: '#e3b894', hair: '#c9c9c9', hatType: 'slick', glasses: true, chain: true },
  ronit: { shirt: '#2b4f8f', pants: '#1e2c48', skin: '#e2b896', hair: '#3b2a1a', hatType: 'long', hat: '#3b2a1a' },
  bguard: { shirt: '#151515', pants: '#151515', skin: '#d0a07c', hair: '#111', hatType: 'bald', glasses: true },
  zilber: { shirt: '#6b1f2a', pants: '#222', skin: '#c99367', hair: '#111', hat: '#111', hatType: 'cap', chain: true },
});
Object.assign(Voice.P, { afa: { pitch: 1.25, rate: 1.05 }, ronit: { pitch: 1.15, rate: 1 }, baron: { pitch: 0.6, rate: 0.88 } });

/* ---------- the club, built on the parking lot next to the port road ---------- */
function act2World() {
  const b = W.blocks.find(q => q.key === '7,5');
  if (!b) return;
  // the lot's ticket booth stands in the middle, so the club keeps to the north half and opens to the west road
  const L = b.lot, x = L.x + 14, y = L.y + 12, w = L.w - 40, h = 176;
  W.parked = W.parked.filter(q => !(q.x > x - 40 && q.x < x + w + 40 && q.y > y - 40 && q.y < y + h + 40));
  const props = [
    { x: x + 40, y: y + 22, w: 200, h: 18, H: 16, draw: 'counter', blocks: false },
    { x: x + w - 110, y: y + 24, w: 80, h: 34, H: 16, draw: 'dj' },
    { x: x + 130, y: y + 66, w: 160, h: 84, draw: 'dance', solid: false },
  ];
  interior({ x, y, w, h, H: 46, name: 'מועדון ירח', doors: [{ side: 'w', c: y + 112, w: 70 }, { side: 's', c: x + 90, w: 70 }], floor: '#1d0f2e', roof: '#140a22', wall: '#ff3fa4', props });
  W.poi.club = { x: x - 60, y: y + 112 };
  W.poi.clubIn = { x: x + w / 2 - 20, y: y + 110 };
  W.poi.clubDj = { x: x + w - 70, y: y + 76 };
  W.labels.push({ x: x - 60, y: y + 60, text: '☾ מועדון ירח', color: '#ff7ad0', size: 18 });
  for (const [lx, ly] of [[x - 6, y + 60], [x - 6, y + 165]]) W.lamps.push({ x: lx, y: ly });
}
function drawStoryProp(ctx, p) {
  const { x, y, w, h } = p;
  if (p.draw === 'dj') {
    ctx.fillStyle = '#222'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#555'; ctx.beginPath(); ctx.arc(x + 18, y + h / 2, 11, 0, TAU); ctx.arc(x + w - 18, y + h / 2, 11, 0, TAU); ctx.fill();
    ctx.fillStyle = `hsl(${(G.time * 120) % 360},90%,60%)`; ctx.fillRect(x + w / 2 - 8, y + 6, 16, h - 12);
  } else if (p.draw === 'dance') {
    const n = 4, cw = w / n, ch = h / 3;
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) {
      ctx.fillStyle = `hsla(${(i * 70 + j * 40 + Math.floor(G.time * 2) * 60) % 360},85%,55%,.45)`;
      ctx.fillRect(x + i * cw + 1, y + j * ch + 1, cw - 2, ch - 2);
    }
  }
}

/* ---------- businesses: bought with money, pay every morning ---------- */
const BIZ = [
  { k: 'club', icon: '🌙', name: 'מועדון ירח', price: 60000, pay: 3000, from: 7, where: 'club', perk: 'פותח את פרק 8' },
  { k: 'wash', icon: '🧽', name: 'שטיפת מכוניות של מנמן', price: 35000, pay: 2000, from: 7, where: 'wash', perk: 'מנמן מכבס שם את הכסף' },
  { k: 'port', icon: '⚓', name: 'המחסן של ג׳וג׳ו בנמל', price: 90000, pay: 5000, from: 9, where: 'warehouse', perk: 'תחמושת מלאה בחינם בכל ביקור · פותח את פרק 12' },
  { k: 'casino', icon: '🎰', name: 'חלק בקזינו המרינה', price: 250000, pay: 15000, from: 12, where: 'casinoDoor', perk: 'ההכנסה הכי גדולה בעיר' },
  { k: 'villa', icon: '🏝️', name: 'וילה על הגבעה', price: 500000, pay: 0, from: 14, where: 'villaHome', perk: 'אחרי נפילה מתעוררים בווילה, בלי חשבון של בית חולים' },
];
const Biz = {
  owned(k) { return !!(G.save && G.save.biz && G.save.biz[k]); },
  open() { return G.save && G.save.story >= 7; },
  income() { return BIZ.reduce((s, b) => s + (this.owned(b.k) ? b.pay : 0), 0); },
  // the clock is set after this runs, so the first tick only takes the time and pays nothing
  init(s) { G.save.biz = s && s.biz ? { ...s.biz } : {}; this.lastHour = null; },
  where(b) {
    if (b.where === 'wash') { const g = W.blocks.find(q => q.key === '6,0'); return g ? { x: g.x + g.w / 2, y: g.y + g.h - 40 } : W.poi.garage; }
    if (b.where === 'villaHome') return W.poi.villaHome || W.poi.garage;
    return W.poi[b.where] || W.poi.garage;
  },
  buy(k) {
    const b = BIZ.find(q => q.k === k);
    if (!b || this.owned(k) || G.money < b.price || G.save.story < b.from) return;
    G.money -= b.price; G.save.biz[k] = true;
    Snd.cash(); G.banner(`${b.icon} ${b.name} — שלך!`, b.pay ? `מכניס ${fmtMoney(b.pay)} כל בוקר` : b.perk, 3);
    Perks.gain(300); G.persist(); this.render();
  },
  // every morning at six the businesses pay
  tick() {
    if (!G.save || !G.save.biz) return;
    const h = G.hour, was = this.lastHour ?? h;
    this.lastHour = h;
    if (!(was < 6 && h >= 6) && !(was > h && h >= 6)) return;
    const n = this.income();
    if (n <= 0) return;
    G.addMoney(n); Snd.cash();
    G.banner('בוקר טוב, בוס', `העסקים הכניסו הלילה ${fmtMoney(n)}`, 3);
    // the car dealer sends a new fast car to the garage every morning
    const g = W.poi.garageCar;
    if (this.owned('dealer') && !G.cars.some(c => !c.wreck && dist(c.x, c.y, g.x + 80, g.y) < 60)) mkCar(pick(['super', 'muscle', 'sport']), g.x + 80, g.y, g.a);
  },
  // the port warehouse fills every gun when Loko walks in
  perks() {
    const p = G.player;
    // the marina gas station fixes any car that stops by
    if (this.owned('gas') && p.inCar && W.poi.gas2 && !p.inCar.wreck && p.inCar.hp < p.inCar.maxhp && dist(p.inCar.x, p.inCar.y, W.poi.gas2.x, W.poi.gas2.y) < 130) {
      p.inCar.hp = p.inCar.maxhp; p.inCar.burn = 0; G.toast('התחנה שלך: הרכב תוקן'); Snd.pick();
    }
    if (!this.owned('port') || G.mission) return;
    const q = W.poi.warehouseIn;
    if (p.inCar || dist(p.x, p.y, q.x, q.y) > 70 || (this.ammoT || 0) > G.time) return;
    this.ammoT = G.time + 60;
    for (const k of WEAP_ORDER) { const v = G.inv[k]; if (v && v.owned) v.ammo = Math.max(v.ammo, WEAP[k].mag * 6); }
    G.gren = Math.max(G.gren, 5); G.molo = Math.max(G.molo, 4);
    G.toast('המחסן של ג׳וג׳ו: כל הנשקים מלאים'); Snd.pick();
  },
  show() {
    if (G.state !== 'play' && G.state !== 'phone') return;
    if (G.state === 'phone') Phone.close();
    if (G.state !== 'play' || G.dlg.active) return;
    G.state = 'biz'; $('biz').hidden = false; Snd.ui();
    this.render();
  },
  close() { $('biz').hidden = true; if (G.state === 'biz') G.state = 'play'; },
  render() {
    const list = $('bizList'); if (!list) return;
    $('bizInc').textContent = `הכנסה כל בוקר: ${fmtMoney(this.income())}`;
    list.textContent = '';
    for (const b of BIZ) {
      const own = this.owned(b.k), locked = G.save.story < b.from;
      const el = document.createElement('div'); el.className = 'perk' + (own ? ' full' : '');
      const pay = b.pay ? `מכניס ${fmtMoney(b.pay)} כל בוקר · ` : '';
      el.innerHTML = `<span class="pi">${b.icon}</span><div><b>${b.name}</b><small>${locked ? `נפתח אחרי פרק ${b.from}` : pay + b.perk}</small></div>`;
      const go = document.createElement('button'); go.textContent = 'מסלול'; go.className = 'go';
      go.addEventListener('click', () => { const q = this.where(b); this.close(); G.waypoint = { x: q.x, y: q.y }; G.toast(`הקו הסגול מוביל ל${b.name}`); });
      const btn = document.createElement('button');
      btn.textContent = own ? 'שלך' : `קנה · ${fmtMoney(b.price)}`;
      btn.disabled = own || locked || G.money < b.price;
      btn.addEventListener('click', () => this.buy(b.k));
      const col = document.createElement('div'); col.className = 'bb';
      col.appendChild(btn); col.appendChild(go); el.appendChild(col); list.appendChild(el);
    }
  },
};
$('phBiz').addEventListener('click', () => Biz.show());
$('bizClose').addEventListener('click', () => Biz.close());

/* ---------- helpers for the new chapters ---------- */
function spotAround(cx, cy, d0, d1, pad = 14) {
  for (let t = 0; t < 50; t++) {
    const a = rand(-Math.PI, Math.PI), d = rand(d0, d1), x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
    if (x < 40 || y < 40 || x > MAPW - 40 || y > SEA_Y - 30) continue;
    if (pointInSolid(x, y, pad) || inView(x, y, -40)) continue;
    return { x, y };
  }
  return freeSpot(cx + rand(-120, 120), cy + rand(-120, 120), pad);
}
function squad(m, cx, cy, n, o = {}) {
  for (let k = 0; k < n; k++) {
    const q = o.d1 === 0 ? freeSpot(cx + rand(-60, 60), cy + rand(-60, 60), 14) : spotAround(cx, cy, o.d0 ?? 380, o.d1 ?? 640);
    const hp = o.hp || 85;
    m.d.enemies.push(enemy(q.x, q.y, { weapon: pick(o.weapons || ['pistol', 'uzi']), hp, maxhp: hp, team: o.team, skin: o.skin, dirty: o.dirty, aggro: o.aggro ?? true, snakeAggroR: o.spotR, sight: o.sight || 560, home: o.aggro === false ? { x: q.x, y: q.y } : undefined }));
  }
}
function fleeCar(model, x, y, a, o = {}) {
  const n = nearestNode(x, y);
  return mCar(model, x, y, a, Object.assign({ ai: { mode: 'flee', from: n, to: pick(nodeNeighbors(n.i, n.j)), speed: o.speed || 300 } }, o));
}
function gangCar(m, model, x, y, a, n, o = {}) {
  const c = mCar(model, x, y, a, Object.assign({ ai: { mode: 'chase', speed: 370 } }, o));
  for (let k = 0; k < n; k++) { const e = enemy(c.x, c.y, { weapon: pick(o.weapons || ['uzi', 'pistol']), hp: 85, maxhp: 85, team: o.team, skin: o.skin }); enterCar(e, c, k === 0); m.d.enemies.push(e); }
  return c;
}
// hold the yellow button (E) next to something for a moment
function holdAt(m, dt, x, y, r, secs, label) {
  const p = G.player;
  if (p.inCar || dist(p.x, p.y, x, y) > r) { m.d.hold = 0; return false; }
  G.offer(label, 'KeyE', 7);
  G.prompt(G.touch ? `החזק את הכפתור הצהוב — ${label}` : `החזק E — ${label}`);
  if (Input.down('KeyE')) { m.d.hold = (m.d.hold || 0) + dt; G.progress(m.d.hold / secs); } else m.d.hold = 0;
  if (m.d.hold >= secs) { m.d.hold = 0; return true; }
  return false;
}
// guards who look around: they notice Loko only in front of them (or right next to them), and only with a clear line
function lookouts(m, dt, list, r = 230) {
  const p = G.player, q = p.inCar || p;
  for (const e of list) {
    if (!e.alive || e.aggro) continue;
    e.a += Math.sin(G.time * 0.55 + e.home.x * 0.01) * dt * 0.9;
    const dx = q.x - e.x, dy = q.y - e.y, d = Math.hypot(dx, dy);
    if (d > r) continue;
    const ahead = Math.abs(angDiff(e.a, Math.atan2(dy, dx))) < 0.95;
    if ((ahead || d < 60) && los(e.x, e.y, q.x, q.y)) { e.aggro = true; say(e, pick(['היי! אתה!', 'עצור!', 'מי זה שם?!']), 1.6); alertNear(e, 520); }
  }
  return list.some(e => e.aggro);
}
function tooFar(t, msg, r = 1900) {
  const q = t.inCar || t;
  if (t.alive && dist(G.player.x, G.player.y, q.x, q.y) > r) { MS.fail(msg); return true; }
  return false;
}
function blockMid(key) { const b = W.blocks.find(q => q.key === key); return b ? { x: b.x + b.w / 2, y: b.y + b.h / 2, b } : { x: 3000, y: 2000 }; }
function needBizText(k) { const b = BIZ.find(q => q.k === k); return b ? `קודם צריך לקנות את ${b.name} — בטלפון: 💼 עסקים (${fmtMoney(b.price)})` : ''; }

/* ---------- the chapters ---------- */
const ACT2 = [
  {
    title: 'יורשת', sub: 'פרק 7 — מערכה 2', reward: 15000,
    stages: [
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['narrator', 'חודש אחרי הנמל. גולן בקבר, הנחש בקבר, והכסף — הכסף בכל מקום.'],
        ['S', 'יש לנו בעיה של אנשים עשירים: יותר מדי כסף מלוכלך, ושום דרך להסביר מאיפה הוא בא.'],
        ['juju', 'צריך עסקים. דברים אמיתיים, עם קופה ועם קבלות.'],
        ['menman', 'אני אוהב קבלות. במיוחד של אנשים אחרים.'],
        ['loko', 'ואני אוהב כשמישהו מנסה לקחת לנו משהו.'],
        ['S', 'רגע. אתם שומעים את זה? ...מכוניות. הרבה מכוניות.'],
      ] },
      { cp: true, obj: m => `הגנו על המוסך — גל ${m.d.wave}/3 (${alive(m.d.enemies)} אויבים)`, start(m, restored) {
        setCrew(['S', 'menman', 'juju'], 'garage');
        if (restored) G.place(W.poi.garage.x, W.poi.garage.y + 40);
        m.d.enemies = []; m.d.wave = 1;
        const g = W.poi.garage;
        squad(m, g.x, g.y, 5, { weapons: ['pistol', 'uzi'] });
        G.radio('juju', 'נחשים! מכל הכיוונים! תפסו מחסה!');
      }, update(m) {
        if (alive(m.d.enemies) > 0) return false;
        if (m.d.wave >= 3) return true;
        m.d.wave++;
        const g = W.poi.garage;
        if (m.d.wave === 2) { squad(m, g.x, g.y, 4, { weapons: ['uzi', 'shotgun'] }); chaseCar(m, 3); G.radio('menman', 'עוד מכונית שלהם! מהכביש!'); }
        else { squad(m, g.x, g.y, 6, { weapons: ['uzi', 'shotgun', 'rifle'], hp: 95 }); G.radio('S', 'זה הגל האחרון. ומאחוריהם עומדת מכונית שחורה — מישהו מנהל את זה משם.'); }
        return false;
      } },
      { cut: [
        ['afa', 'לוקו. אתה הרגת את אחי. עכשיו אני אקח ממך כל מה שאתה אוהב.'],
        ['menman', 'מי זאת?'],
        ['juju', 'אפעה. אחותו של הנחש. אומרים שהיא יותר גרועה ממנו.'],
        ['S', 'המכונית השחורה בקצה הרחוב — זאת היא! לוקו, אל תיתן לה לברוח!'],
      ] },
      { cp: true, obj: m => m.d.car && !m.d.car.wreck ? `עצרו את המכונית של אפעה (${Math.max(0, Math.round(m.d.car.hp / m.d.car.maxhp * 100))}%)` : 'המכונית עצרה', start(m, restored) {
        setCrew(['menman'], 'here');
        if (restored) G.place(W.poi.garage.x, W.poi.garage.y + 40);
        const s = roadSpawn(280, 520, false) || { x: W.poi.garageCar.x + 300, y: W.poi.garageCar.y, a: 0 };
        const c = fleeCar('muscle', s.x, s.y, s.a, { color: '#111', speed: 290 });
        c.maxhp = c.hp = 320; c.noExplode = true;
        m.d.decoy = enemy(c.x, c.y, { weapon: 'uzi', hp: 120, maxhp: 120, noDrop: true });
        enterCar(m.d.decoy, c); m.d.car = c; m.d.chase = m.d.decoy;
        const p = W.poi.garageCar; mCar('sport', p.x, p.y, p.a, { color: '#e0262e' });
      }, update(m) {
        const c = m.d.car;
        if (tooFar(c, 'המכונית של אפעה ברחה', 2100)) return false;
        return c.disabled || c.wreck || !m.d.decoy.alive;
      } },
      { obj: 'מי נוהג במכונית?', start(m) {
        const c = m.d.car;
        if (m.d.decoy.alive && m.d.decoy.inCar) { leaveCarInstant(m.d.decoy); m.d.decoy.aggro = true; }
        G.radio('afa', 'חשבת שאני נוסעת במכונית שלי? טמבל. אני רואה אותך, לוקו. תמיד.');
        if (c) c.ai = { mode: 'park' };
      }, update: m => !m.d.decoy.alive || m.t > 6 },
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['loko', 'זה היה פיתיון. היא שלחה ילד במקומה.'],
        ['S', 'היא חכמה. ויש לה כסף — יותר ממה שהיה לנחש. מישהו מממן אותה.'],
        ['juju', 'אז גם אנחנו צריכים לגדול. בסיס, אנשים, הכנסה קבועה.'],
        ['menman', 'מועדון ״ירח״ ליד הנמל עומד למכירה. הבעלים פוחד מאפעה, אז הוא מוכר בזול.'],
        ['S', 'בזול זה שישים אלף. לוקו, בטלפון יש עכשיו רשימת עסקים. תקנה את המועדון — ומשם נמשיך.'],
      ] },
    ],
    steps: [['הגן על המוסך — 3 גלים', 'הנחשים באים מכל הכיוונים. תפוס מחסה ליד הקירות. בגל השני מגיעה מכונית.'],
      ['עצור את המכונית של אפעה', 'המכונית השחורה בורחת. הספורט האדומה מחכה מול המוסך — רדוף אחרי החץ האדום וירה.'],
      ['מי נוהג במכונית?', 'חסל את הנהג שיוצא מהרכב.']],
    done() { setCrew([]); G.persist(); setTimeout(() => G.banner('💼 עסקים בטלפון', 'קנה את מועדון ירח כדי לפתוח את פרק 8', 5), 3200); },
  },
  {
    title: 'לילה בירח', sub: 'פרק 8', reward: 14000, need: 'club',
    stages: [
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['menman', 'המועדון שלנו! יש לי כבר רשימת אורחים. חצי מהם אפילו לא רוצים להרוג אותנו.'],
        ['S', 'יש בעיה. הבעלים הקודם שילם דמי חסות לאחים זילבר. הם באים הלילה לגבות — מאיתנו.'],
        ['loko', 'דמי חסות? ממני?'],
        ['S', 'בדיוק. סע עם מנמן למועדון. ובבקשה — אל תהרוג את הלקוחות. אנחנו צריכים אותם.'],
      ] },
      { cp: true, obj: 'סעו עם מנמן למועדון ירח', start(m) {
        setCrew(['menman'], 'garage');
        const p = W.poi.garageCar; mCar('muscle', p.x, p.y, p.a, { color: '#7a2a8a' });
        m.marker = { ...W.poi.club, r: 70 };
      }, update: () => near(W.poi.club.x, W.poi.club.y, 110) },
      { obj: 'היכנסו למועדון', start(m) {
        const c = W.poi.clubIn;
        m.d.guests = [];
        for (let k = 0; k < 9; k++) {
          const h = mkHuman({ x: c.x - 70 + (k % 3) * 55 + rand(-8, 8), y: c.y - 40 + Math.floor(k / 3) * 30 + rand(-6, 6), team: 'civ', ctrl: 'static', mission: true, a: rand(0, TAU), skin: civSkin() });
          h.dance = rand(0, 6); m.d.guests.push(h);
        }
        m.marker = { ...W.poi.clubIn, r: 40 };
      }, update(m) {
        for (const h of m.d.guests) if (h.alive) { h.dance += 0.05; h.a += Math.sin(h.dance) * 0.06; }
        return onFoot() && near(W.poi.clubIn.x, W.poi.clubIn.y, 90);
      } },
      { cp: true, obj: m => `חסלו את האחים זילבר — בלי לפגוע באורחים (${alive(m.d.enemies)} נשארו)`, start(m, restored) {
        setCrew(['menman'], restored ? 'here' : null);
        if (restored) {
          G.place(W.poi.clubIn.x, W.poi.clubIn.y + 40);
          const c = W.poi.clubIn; m.d.guests = [];
          for (let k = 0; k < 9; k++) m.d.guests.push(mkHuman({ x: c.x - 70 + (k % 3) * 55, y: c.y - 40 + Math.floor(k / 3) * 30, team: 'civ', ctrl: 'static', mission: true, skin: civSkin() }));
        }
        m.d.enemies = []; m.d.lost = 0;
        const d = W.poi.club;
        for (let k = 0; k < 6; k++) m.d.enemies.push(enemy(d.x - 30 - (k % 2) * 40, d.y - 75 + k * 30, { team: 'guard', skin: SKINS.zilber, weapon: k % 3 === 2 ? 'shotgun' : 'pistol', hp: 85, maxhp: 85 }));
        G.radio('menman', 'הנה הם. שישה, עם שרשראות זהב. ממש אופנה של פעם.');
        Snd.alarm();
      }, update(m) {
        const dead = m.d.guests.filter(h => !h.alive).length;
        if (dead >= 3) { MS.fail('נהרגו יותר מדי אורחים'); return false; }
        if (dead > m.d.lost) { m.d.lost = dead; G.toast(`אורח נפגע! (${dead}/3)`); }
        return alive(m.d.enemies) === 0;
      } },
      { cut: [
        ['menman', 'רגע, איפה האחים עצמם? אלה היו רק העובדים.'],
        ['S', 'הגדול בורח במכונית אדומה מהחניה מאחורי המועדון! הקטן כבר נעלם — נטפל בו אחר כך.'],
        ['loko', 'מושלם. אני לא אוהב להשאיר עבודה באמצע.'],
      ] },
      { cp: true, obj: m => `עצרו את המכונית של ${m.d.k ? 'זילבר הקטן' : 'זילבר הגדול'} (${m.d.k}/2)`, start(m, restored) {
        setCrew(['menman'], 'here');
        if (restored) G.place(W.poi.club.x, W.poi.club.y + 30);
        m.d.enemies = []; m.d.k = 0;
        // the brothers run one after the other: the big one first, then the small one shows up somewhere else
        m.d.spawn = k => {
          const s = roadSpawn(k ? 500 : 200, k ? 900 : 520, k > 0) || { x: W.poi.club.x - 200, y: W.poi.club.y + 160, a: 0 };
          const c = fleeCar('sport', s.x, s.y, s.a, { color: '#a01a2a', speed: 280 + k * 30 });
          c.maxhp = c.hp = 220;
          const e = enemy(c.x, c.y, { team: 'guard', skin: SKINS.zilber, weapon: 'uzi', hp: 110, maxhp: 110, name: k ? 'זילבר הקטן' : 'זילבר הגדול' });
          enterCar(e, c); m.d.car = c; m.d.bro = m.d.chase = e; m.d.enemies.push(e);
        };
        m.d.spawn(0);
        const near1 = G.cars.find(q => !q.wreck && !q.driver && dist(q.x, q.y, G.player.x, G.player.y) < 260);
        if (!near1) mCar('muscle', W.poi.club.x - 20, W.poi.club.y + 90, 0, { color: '#7a2a8a' });
      }, update(m) {
        const c = m.d.car;
        if (!(c.wreck || c.disabled || !m.d.bro.alive)) { tooFar(m.d.bro, 'האחים זילבר ברחו', 2300); return false; }
        m.d.k++;
        if (m.d.k >= 2) return true;
        G.radio('menman', 'אחד גמור! מצאתי את הקטן — הוא במכונית אדומה אחרת. תעקוב אחרי החץ האדום.');
        m.d.spawn(1);
        return false;
      } },
      { start() { setCrew(['S', 'menman', 'juju'], 'club'); }, cut: [
        ['juju', 'מצאתי טלפון באחת המכוניות. הודעה אחרונה: ״תמשיכו ללחוץ על המועדון. אני משלם כפול.״ בלי שם. רק האות בית.'],
        ['S', 'בית? מי זה בית?'],
        ['menman', 'מישהו עם הרבה כסף, שלא אוהב שאנחנו גדלים.'],
        ['loko', 'אז נמצא אותו. ואחר כך הוא לא יאהב כלום.'],
        ['S', 'בינתיים המועדון שלנו, והוא מכניס כל בוקר. תסתכלו בטלפון — אפשר לקנות עוד עסקים.'],
      ] },
    ],
    steps: [['סע עם מנמן למועדון ירח', 'המכונית הסגולה מחכה מול המוסך. המועדון בחניה ליד דרך הנמל, במזרח.'],
      ['היכנס למועדון', 'צא מהרכב והיכנס בדלת הדרומית.'],
      ['חסל את אנשי זילבר', 'הם נכנסים מהדלת. כוון רק עליהם — שלושה אורחים פצועים, והשליחות נכשלת.'],
      ['עצור את שני האחים', 'כל אח בורח במכונית אדומה, אחד אחרי השני. רדוף אחרי החץ האדום וירה עד שהמכונית עוצרת.']],
    done() { setCrew([]); },
  },
  {
    title: 'המפקחת', sub: 'פרק 9', reward: 18000,
    stages: [
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['narrator', 'למחרת בבוקר. ניידת לבנה עוצרת מול המוסך.'],
        ['ronit', 'לוקו. פקדית רונית שחר, מפקדת התחנה החדשה. שמעתי עליך הרבה.'],
        ['loko', 'רק דברים טובים, אני מקווה.'],
        ['ronit', 'אני לא גולן. אותי אי אפשר לקנות. התיק שלך כבר על השולחן שלי, ובשבוע הבא הוא אצל התובע.'],
        ['juju', 'היא רצינית. ראיתי את העיניים שלה. אין שם מחיר.'],
        ['S', 'אם התיק הזה מגיע לתובע — נגמרנו. הלילה הוא עוד בתחנה, בתא המטען של הניידת שלה.'],
        ['menman', 'אז נלך לבקר את המשטרה. בשקט. פעם ראשונה בחיים שלי.'],
      ] },
      { cp: true, obj: 'סעו לתחנת המשטרה — בשקט', start(m) {
        setCrew(['menman'], 'garage');
        const p = W.poi.garageCar; mCar('sedan', p.x, p.y, p.a, { color: '#333' });
        m.marker = { x: 1380, y: 1330, r: 70 };
      }, update: () => near(1380, 1330, 100) },
      { cp: true, obj: m => m.d.seen ? 'ראו אותך! קח את התיק ותברח' : 'התגנבו לניידת של רונית — אל תיכנסו לשדה הראייה של השוטרים', start(m, restored) {
        setCrew([], null);
        if (restored) G.place(1380, 1330);
        m.d.enemies = []; m.d.seen = false;
        m.d.car = mCar('police', 1700, 1250, Math.PI / 2, { ai: { mode: 'park' } });
        m.d.car.siren = -1;
        const posts = [[1520, 1230], [1640, 1190], [1800, 1240], [1610, 1330], [1760, 1340], [1880, 1180]];
        posts.forEach(([x, y], k) => m.d.enemies.push(enemy(x, y, { team: 'guard', skin: SKINS.cop, weapon: k % 3 ? 'pistol' : 'uzi', hp: 90, maxhp: 90, aggro: false, sight: 420, home: { x, y }, a: rand(0, TAU) })));
        m.marker = { x: 1700, y: 1290, r: 26 };
        G.radio('menman', 'אני מחכה במכונית. הם רואים רק קדימה — תעבור מאחוריהם. ואם ראו אותך, אל תתווכח: קח ותברח.');
      }, update(m, dt) {
        if (lookouts(m, dt, m.d.enemies, 220) && !m.d.seen) { m.d.seen = true; setWanted(3); G.banner('ראו אותך!', 'קח את התיק ותברח'); }
        return holdAt(m, dt, 1700, 1290, 50, 1.4, 'פתח את תא המטען');
      } },
      { cp: true, obj: () => G.wanted > 0 ? 'ברחו מהמשטרה עם התיק' : 'הביאו את התיק למוסך', start(m, restored) {
        G.toast('התיק אצלך!'); Snd.pick();
        if (restored) { G.place(1380, 1330); mCar('sedan', 1330, 1380, 0, { color: '#333' }); }
        setWanted(Math.max(G.wanted, m.d.seen ? 3 : 2));
        G.radio('ronit', 'כל הניידות: גניבה מהתחנה. אני רוצה אותם בחיים.');
        m.marker = { ...W.poi.garage, r: 60 };
      }, update: () => G.wanted === 0 && near(W.poi.garage.x, W.poi.garage.y, 80) },
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['S', 'יש פה תמונות. הרבה תמונות. ...ג׳וג׳ו, מי זה איתך בתמונה?'],
        ['juju', 'זה לא מה שאתם חושבים.'],
        ['menman', 'אתה יודע שזה המשפט הכי מפחיד בעולם?'],
        ['juju', 'עורך דין. הוא עובד אצל מישהו שקוראים לו הברון. הציע לי מיליון כדי שאמכור אתכם. אמרתי לו לא.'],
        ['loko', 'ולמה לא סיפרת?'],
        ['juju', 'כי ידעתי שתלך להרוג אותו לפני ארוחת הצהריים.'],
        ['loko', 'נכון. אז מי זה הברון?'],
        ['S', 'האות בית מהטלפון של זילבר — זה הוא. הוא מממן את אפעה, הוא קונה שוטרים, והוא רוצה את העיר. עכשיו לפחות יש לנו שם.'],
      ] },
    ],
    steps: [['סע לתחנת המשטרה', 'המכונית האפורה מחכה מול המוסך. התחנה בצפון־מערב העיר.'],
      ['התגנב לניידת של רונית', 'לך מאחורי השוטרים. כשאתה צמוד לניידת — החזק את הכפתור הצהוב (E). אם ראו אותך, פשוט קח ותברח.'],
      ['ברח וחזור למוסך', 'אבד את המשטרה (מנמן ומג׳וג׳ו עוזרים) וחזור למוסך עם התיק.']],
    done() { setCrew([]); },
  },
  {
    title: 'מכוניות לברון', sub: 'פרק 10', reward: 22000,
    stages: [
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['menman', 'יש לי חדשות. הברון מחפש מכוניות יקרות לחבר שלו בחוץ לארץ. ואני — הספק החדש שלו.'],
        ['S', 'מנמן נכנס פנימה בתור סוחר מכוניות. אנחנו מביאים לו שלוש מכוניות, והוא מזמין אותנו לבית שלו.'],
        ['loko', 'לגנוב מכוניות? זה כמו לחזור לבית הספר.'],
        ['S', 'שלוש מכוניות, כל אחת למכולה בנמל, עם זמן קצוב. ובלי שריטות — הברון בודק.'],
      ] },
      { cp: true, obj: m => carObj(m, 0), start(m, restored) { carStage(m, 0, restored); }, update: (m, dt) => carUpdate(m, dt) },
      { cp: true, obj: m => carObj(m, 1), start(m, restored) { carStage(m, 1, restored); }, update: (m, dt) => carUpdate(m, dt) },
      { cp: true, obj: m => carObj(m, 2), start(m, restored) { carStage(m, 2, restored); }, update: (m, dt) => carUpdate(m, dt) },
      { start() { setCrew(['menman'], 'here'); }, cut: [
        ['menman', 'הברון קיבל את המכוניות. הוא מרוצה. הוא אפילו צחק — צחוק של מישהו שלא צחק מאז שהיה ילד.'],
        ['menman', 'ויש לנו הזמנה: מסיבה בווילה שלו על הגבעה, מחר בלילה.'],
        ['loko', 'אני אביא מתנה.'],
      ] },
    ],
    steps: [['מכונית 1 — הספורט מהסוכנות', 'הספורט מחכה בחניה של סוכנות הרכב במרינה. קח אותה לנמל לפני שהזמן נגמר.'],
      ['מכונית 2 — המאסל מהווילות', 'המאסל בחניה של הווילות. זהירות — יש שומר.'],
      ['מכונית 3 — הסופר', 'הסופר מחכה מול הקזינו. המשטרה כבר מחפשת אותך: נסיעה נקייה ומהירה.']],
    done() { setCrew([]); },
  },
  {
    title: 'מסיבה על הגבעה', sub: 'פרק 11', reward: 20000,
    stages: [
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['S', 'מנמן נכנס למסיבה בתור הספק. לוקו, אתה הנהג שלו. נהגים מחכים בחוץ.'],
        ['loko', 'אני? מחכה בחוץ?'],
        ['S', 'בזמן שאתה מחכה — אתה מדביק משדר מתחת למכונית של הברון. ככה נדע לאן הוא נוסע.'],
        ['juju', 'יש שם שומרי ראש בשחור. אם הם רואים אותך ליד המכונית — תצטרך לירות את הדרך החוצה.'],
      ] },
      { cp: true, obj: 'הסיעו את מנמן לווילה של הברון', start(m) {
        setCrew(['menman'], 'garage');
        const p = W.poi.garageCar; mCar('super', p.x, p.y, p.a, { color: '#f2efe6' });
        m.marker = { ...W.poi.villaGate, r: 70 };
      }, update: () => near(W.poi.villaGate.x, W.poi.villaGate.y, 110) },
      { cp: true, obj: m => m.d.seen ? 'ראו אותך! חסלו את השומרים' : 'הדביקו את המשדר למכונית של הברון — בלי שהשומרים יראו', start(m, restored) {
        setCrew([], null);
        if (restored) G.place(W.poi.villaGate.x, W.poi.villaGate.y);
        m.d.enemies = []; m.d.seen = false;
        const v = W.poi.villaYard;
        m.d.bcar = mCar('super', v.x + 40, v.y + 60, 0, { color: '#e8c46a', ai: { mode: 'park' } });
        const posts = [[v.x - 120, v.y - 40], [v.x + 150, v.y - 60], [v.x - 60, v.y + 140], [v.x + 170, v.y + 120], [v.x + 20, v.y - 120]];
        for (const [x, y] of posts) { const q = freeSpot(x, y, 14); m.d.enemies.push(enemy(q.x, q.y, { team: 'guard', skin: SKINS.bguard, weapon: 'uzi', hp: 100, maxhp: 100, aggro: false, sight: 460, home: { x: q.x, y: q.y }, a: rand(0, TAU) })); }
        for (let k = 0; k < 6; k++) { const q = freeSpot(v.x - 140 + k * 50, v.y - 10 + rand(-30, 30), 12); mkHuman({ x: q.x, y: q.y, team: 'civ', ctrl: 'static', mission: true, a: rand(0, TAU), skin: civSkin() }); }
        m.marker = { x: m.d.bcar.x, y: m.d.bcar.y, r: 26 };
      }, update(m, dt) {
        if (lookouts(m, dt, m.d.enemies, 210) && !m.d.seen) { m.d.seen = true; G.banner('ראו אותך!', 'השומרים של הברון'); }
        const c = m.d.bcar;
        if (c.wreck) { MS.fail('המכונית של הברון נהרסה'); return false; }
        return holdAt(m, dt, c.x, c.y, 56, 1.6, 'הדבק משדר');
      } },
      { cut: [
        ['baron', 'מנמן, ידידי. אתה חושב שאני לא יודע מי הנהג שלך?'],
        ['baron', 'לוקו. הפסיכופת מהנמל. אני מכיר את כולם בעיר הזאת. אני משלם לכולם.'],
        ['menman', 'אה... לוקו? אני חושב שהמסיבה נגמרה.'],
        ['baron', 'תהרגו את שניהם. ותדאגו שלא יישאר דם על השטיח.'],
      ] },
      { cp: true, obj: m => `חלצו את מנמן מהווילה (${alive(m.d.enemies)} שומרים)`, start(m, restored) {
        setCrew(['menman'], 'here');
        const v = W.poi.villaYard;
        if (restored) G.place(v.x, v.y + 100);
        const mm = crewById('menman'); mm.x = v.x + 10; mm.y = v.y - 60; pushCircle(mm, mm.r);
        m.d.enemies = m.d.enemies ? m.d.enemies.filter(e => e.alive) : [];
        for (const e of m.d.enemies) e.aggro = true;
        squad(m, v.x, v.y, 6, { team: 'guard', skin: SKINS.bguard, weapons: ['uzi', 'rifle', 'shotgun'], hp: 100, d0: 200, d1: 420 });
      }, update: m => alive(m.d.enemies) === 0 },
      { cp: true, obj: () => G.wanted > 0 ? 'ברחו מהמשטרה' : 'חזרו למוסך עם מנמן', start(m, restored) {
        setCrew(['menman'], restored ? 'here' : null);
        if (restored) G.place(W.poi.villaGate.x, W.poi.villaGate.y);
        setWanted(3);
        if (!G.cars.some(q => !q.wreck && !q.driver && dist(q.x, q.y, G.player.x, G.player.y) < 300)) mCar('super', W.poi.villaGate.x - 40, W.poi.villaGate.y + 40, 0, { color: '#f2efe6' });
        G.radio('menman', 'המשדר עובד? תגיד לי שלפחות המשדר עובד!');
        m.marker = { ...W.poi.garage, r: 60 };
      }, update: () => G.wanted === 0 && near(W.poi.garage.x, W.poi.garage.y, 80) },
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['S', 'המשדר עובד. הברון נסע הלילה לשכונת הנחשים. ישר לבית של אפעה.'],
        ['juju', 'אז זה סגור: הברון משלם, אפעה יורה.'],
        ['loko', 'קודם נחתוך את היד. אחר כך את הראש.'],
        ['S', 'בשביל זה נצטרך הרבה נשק. אם המחסן בנמל היה שלנו — היינו מתחמשים בחינם.'],
      ] },
    ],
    steps: [['הסע את מנמן לווילה', 'המכונית הלבנה מחכה מול המוסך. הווילה על הגבעה, בצפון־מזרח.'],
      ['הדבק משדר למכונית של הברון', 'המכונית הזהובה בחצר. התקרב מאחורי השומרים והחזק את הכפתור הצהוב (E) ליד המכונית.'],
      ['חלץ את מנמן', 'השומרים בשחור תוקפים. חסל את כולם.'],
      ['ברח וחזור למוסך', 'אבד את המשטרה וחזור למוסך.']],
    done() { setCrew([]); },
  },
  {
    title: 'קן האפעה', sub: 'פרק 12', reward: 25000, need: 'port',
    stages: [
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['juju', 'המחסן בנמל שוב שלנו, והוא מלא. תיקחו מה שאתם צריכים.'],
        ['S', 'לאפעה יש שלושה מחסני נשק בשכונת הנחשים. אנחנו שורפים את שלושתם, והיא תצא אלינו.'],
        ['menman', 'לשרוף מחסנים? סוף סוף עבודה שמתאימה לכישורים של לוקו.'],
        ['loko', 'אני מביא מולוטוב.'],
      ] },
      { cp: true, obj: m => `השמידו את מחסני הנשק של אפעה (${3 - m.d.stash.filter(s => !s.done).length}/3)`, start(m, restored) {
        setCrew(['juju'], restored ? 'here' : 'garage');
        if (restored) G.place(W.poi.garage.x, W.poi.garage.y + 40);
        else { const p = W.poi.garageCar; mCar('pickup', p.x, p.y, p.a, { color: '#2c3e50' }); }
        G.molo = Math.max(G.molo, 4);
        m.d.enemies = []; m.d.stash = [];
        for (const key of ['5,4', '4,5', '6,5']) {
          const c = blockMid(key), q = freeSpot(c.x, c.b.y + c.b.h + 2, 16);
          m.d.stash.push({ x: q.x, y: q.y, done: false, key });
        }
        m.marker = { ...m.d.stash[0], r: 40 };
      }, update(m, dt) {
        const left = m.d.stash.filter(s => !s.done);
        if (!left.length) return true;
        let best = left[0];
        for (const s of left) if (dist(G.player.x, G.player.y, s.x, s.y) < dist(G.player.x, G.player.y, best.x, best.y)) best = s;
        m.marker = { x: best.x, y: best.y, r: 40 };
        for (const s of left) {
          if (!s.guarded && dist(G.player.x, G.player.y, s.x, s.y) < 900) { s.guarded = true; squad(m, s.x, s.y, 4, { weapons: ['uzi', 'shotgun', 'pistol'], d0: 120, d1: 300 }); }
          // a fire on the spot, or holding the button next to it, burns it
          const burning = (G.fires || []).some(f => dist(f.x, f.y, s.x, s.y) < 60);
          if (burning || (s === best && holdAt(m, dt, s.x, s.y, 46, 1.2, 'הצת את המחסן'))) {
            s.done = true; ignite(s.x, s.y, 50, G.player, 12, true); explode(s.x, s.y, 90, 40, G.player);
            G.banner('מחסן נשרף!', `${3 - m.d.stash.filter(q => !q.done).length}/3`);
            if (m.d.stash.filter(q => !q.done).length === 1) chaseCar(m, 3);
          }
        }
        return false;
      } },
      { cut: [
        ['afa', 'שרפת לי את הבית, לוקו. עכשיו אני שורפת אותך.'],
        ['juju', 'היא בחצר מאחורי המחסן האחרון! עם כל האנשים שנשארו לה!'],
      ] },
      { cp: true, obj: () => 'חסלו את אפעה', start(m, restored) {
        setCrew(['juju'], 'here');
        const c = blockMid('5,5');
        if (restored) G.place(c.x, c.b.y - 40);
        const q = freeSpot(c.x, c.b.y - 30, 16);
        const b = enemy(q.x + 120, q.y, { name: 'אפעה', boss: true, weapon: 'uzi', hp: 900, maxhp: 900, armor: 180, speed: 170, skin: SKINS.afa, acc: 1.2, noDrop: true, sight: 900, react: 0.2 });
        m.d.boss = b; G.boss = b; m.d.enemies = [b]; m.d.helpT = 8; m.d.molT = 5;
        G.radio('afa', 'אחי אמר שאתה מהיר. בוא נראה אם אתה גם מהיר מאש.');
      }, update(m, dt) {
        const b = m.d.boss;
        m.d.helpT -= dt; m.d.molT -= dt;
        if (b.alive && m.d.helpT <= 0) { m.d.helpT = 15; squad(m, b.x, b.y, 2, { weapons: ['uzi'], d0: 250, d1: 420 }); }
        // she throws fire
        if (b.alive && m.d.molT <= 0 && dist(b.x, b.y, G.player.x, G.player.y) < 420) { m.d.molT = rand(4, 6); throwMolotov(b, G.player.x + rand(-30, 30), G.player.y + rand(-30, 30)); }
        return !b.alive;
      } },
      { start() { G.boss = null; setCrew(['S', 'menman'], 'here'); }, cut: [
        ['afa', 'אתה חושב שניצחת? הברון... הוא ימכור גם אתכם. הוא כבר מכר.'],
        ['narrator', 'הטלפון של S מצלצל.'],
        ['S', 'מה? ...לוקו, זאת הייתה רונית. היא עצרה את ג׳וג׳ו לפני חמש דקות, ליד הטנדר.'],
        ['loko', 'ג׳וג׳ו היה פה. הוא עמד לידי לפני רגע.'],
        ['menman', 'הוא הלך להביא את הטנדר... והטנדר כבר לא פה.'],
        ['S', 'מישהו אמר לרונית בדיוק איפה הוא יהיה. הברון. הוא נתן לה את ג׳וג׳ו במתנה.'],
      ] },
    ],
    steps: [['השמד 3 מחסנים', 'המחסנים בשכונת הנחשים (החץ הצהוב מוביל לקרוב ביותר). מולוטוב עליהם, או להחזיק את הכפתור הצהוב (E) צמוד אליהם.'],
      ['חסל את אפעה', 'אפעה זורקת מולוטוב — אל תעמוד במקום. השריון שלה (הפס הכחול) נגמר קודם.']],
    done() { setCrew([]); },
  },
  {
    title: 'שיירה', sub: 'פרק 13', reward: 30000,
    stages: [
      { start() { setCrew(['S', 'menman'], 'garage'); }, cut: [
        ['S', 'מעבירים את ג׳וג׳ו מהתחנה לכלא בשיירה: אוטובוס של שירות בתי הסוהר ושתי ניידות.'],
        ['menman', 'ושמעתי עוד משהו: בניידות לא יושבים שוטרים. אלה אנשים של הברון במדים.'],
        ['loko', 'אז הם לא מתכוונים להגיע לכלא.'],
        ['S', 'בדיוק. הם יהרגו אותו בדרך ויגידו שניסה לברוח. אנחנו מגיעים אליהם קודם.'],
      ] },
      { cp: true, obj: 'סעו לנקודת המארב ליד הכלא', start(m) {
        setCrew(['menman'], 'garage');
        const p = W.poi.garageCar; mCar('suv', p.x, p.y, p.a, { color: '#222' });
        m.marker = { x: 3260, y: 700, r: 70 };
      }, update: () => near(3260, 700, 100) },
      { cp: true, obj: m => `עצרו את האוטובוס של השיירה (${Math.max(0, Math.round(m.d.bus.hp / m.d.bus.maxhp * 100))}%)`, start(m, restored) {
        setCrew(['menman'], restored ? 'here' : null);
        if (restored) { G.place(3260, 720); mCar('suv', 3220, 760, 0, { color: '#222' }); }
        const route = [[2, 1], [3, 1], [4, 1], [5, 1], [5, 2], [4, 2], [3, 2], [2, 2]];
        const t = mCar('van', 1450, 700, 0, { color: '#e8e8e0', noExplode: true, ai: { mode: 'route', route, ri: 0, speed: 175, ram: true } });
        t.maxhp = t.hp = 700;
        const drv = enemy(t.x, t.y, { team: 'guard', skin: SKINS.dirty, weapon: 'uzi', hp: 90, maxhp: 90 }); enterCar(drv, t);
        m.d.bus = t; m.d.enemies = [drv]; m.d.chase = drv;
        let lead = t;
        for (let k = 0; k < 2; k++) {
          const e = mCar('police', 1340 - k * 100, 700, 0, { ai: { mode: 'follow', lead } }); e.siren = 1;
          for (let q = 0; q < 2; q++) { const g = enemy(e.x, e.y, { team: 'guard', skin: SKINS.dirty, weapon: q ? 'rifle' : 'uzi', hp: 90, maxhp: 90 }); enterCar(g, e, q === 0); m.d.enemies.push(g); }
          m.d['esc' + k] = e; lead = e;
        }
        G.radio('S', 'השיירה יוצאת מהתחנה. אוטובוס לבן ושתי ניידות מאחוריו.');
      }, update(m) {
        const t = m.d.bus;
        if (dist(G.player.x, G.player.y, t.x, t.y) > 2600) { MS.fail('השיירה התרחקה מדי'); return false; }
        return t.disabled;
      } },
      { obj: m => `חסלו את אנשי הברון (${alive(m.d.enemies)} נשארו)`, start(m) {
        const t = m.d.bus;
        G.banner('האוטובוס עצר!', '');
        for (const o of carOccupants(t)) leaveCarInstant(o);
        for (const k of [0, 1]) { const e = m.d['esc' + k]; if (e && !e.wreck) dismount(e); }
        for (let k = 0; k < 2; k++) m.d.enemies.push(enemy(t.x - Math.cos(t.a) * 60 + rand(-20, 20), t.y - Math.sin(t.a) * 60 + rand(-20, 20), { team: 'guard', skin: SKINS.dirty, weapon: 'shotgun', hp: 90, maxhp: 90 }));
      }, update: m => { m.d.chase = null; return alive(m.d.enemies) === 0; } },
      { obj: 'שחררו את ג׳וג׳ו מהאוטובוס', start(m) { m.marker = { x: m.d.bus.x, y: m.d.bus.y, r: 30 }; }, update: (m, dt) => holdAt(m, dt, m.d.bus.x, m.d.bus.y, 64, 1.2, 'פתח את הדלת') },
      { cp: true, obj: () => G.wanted > 0 ? 'ברחו מהמשטרה עם ג׳וג׳ו' : 'חזרו למוסך', start(m, restored) {
        setCrew(['menman', 'juju'], 'here');
        if (restored) { G.place(3300, 1300); }
        if (!G.cars.some(q => !q.wreck && !q.driver && dist(q.x, q.y, G.player.x, G.player.y) < 300)) mCar('suv', G.player.x + 50, G.player.y + 50, 0, { color: '#222' });
        setWanted(4); G.julock = true;
        G.radio('juju', 'לקח לכם מספיק זמן. ותדעו — אני עדיין לא סומך על אף אחד. אבל עליכם קצת יותר.');
        m.marker = { ...W.poi.garage, r: 60 };
      }, update: () => G.wanted === 0 && near(W.poi.garage.x, W.poi.garage.y, 80) },
      { start() { G.julock = false; setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['juju', 'רונית ביקרה אותי בתא. היא יודעת שהברון מאחורי הכל — אבל אין לה הוכחות.'],
        ['S', 'והברון יודע שהיא יודעת. היא הבאה ברשימה שלו.'],
        ['loko', 'אז מה, עכשיו אנחנו שומרים על שוטרת?'],
        ['S', 'לא. עכשיו אנחנו גומרים את זה. המשדר אומר שהברון ישן הלילה בבית הגדול שלו, על הגבעה בצפון.'],
      ] },
    ],
    steps: [['סע לנקודת המארב', 'הג׳יפ השחור מחכה מול המוסך. הנקודה ליד הכלא בצפון.'],
      ['עצור את האוטובוס', 'האוטובוס הלבן נוסע במעגל ברחובות. ירה בו או התנגש בו עד שהמד יורד ל־0%.'],
      ['חסל את אנשי הברון', 'הם במדי שוטרים, אבל הם לא שוטרים. רימון עוזר.'],
      ['שחרר את ג׳וג׳ו', 'עמוד ליד האוטובוס והחזק את הכפתור הצהוב (E).'],
      ['ברח וחזור למוסך', 'ארבעה כוכבים — ג׳וג׳ו לא יכול לעזור הפעם. מנמן כן.']],
    done() { G.julock = false; setCrew([]); },
  },
  {
    title: 'הברון', sub: 'פרק 14 — סיום מערכה 2', reward: 150000,
    stages: [
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['narrator', 'שלוש לפנות בוקר. הבית הגדול על הגבעה, ושלושים שומרי ראש.'],
        ['S', 'אין תוכנית מתוחכמת הפעם. נכנסים מהשער, מנקים את החצר, ולוקו תופס את הברון.'],
        ['menman', 'זאת התוכנית הכי טובה ששמעתי ממך.'],
        ['juju', 'לקחתי מהמחסן את כל מה שהיה. הלילה אף אחד לא חוסך בכדורים.'],
        ['loko', 'הברון קנה את כל העיר. בואו נראה אם הוא יכול לקנות עוד דקה.'],
      ] },
      { cp: true, obj: 'סעו עם כל הכנופיה לבית של הברון', start(m) {
        setCrew(['S', 'menman', 'juju'], 'garage');
        const p = W.poi.garageCar; mCar('van', p.x, p.y, p.a, { color: '#222', boost: 1.1 });
        m.marker = { ...W.poi.baronGate, r: 70 };
      }, update: () => near(W.poi.baronGate.x, W.poi.baronGate.y, 120) },
      { cp: true, obj: m => `פרצו לחצר — גל ${m.d.wave}/3 (${alive(m.d.enemies)} שומרים)`, start(m, restored) {
        setCrew(['S', 'menman', 'juju'], 'here');
        if (restored) G.place(W.poi.baronGate.x, W.poi.baronGate.y);
        G.noPolice = true; setWanted(0);
        m.d.enemies = []; m.d.wave = 1;
        const y = W.poi.baronYard;
        squad(m, y.x, y.y, 7, { team: 'guard', skin: SKINS.bguard, weapons: ['uzi', 'rifle'], hp: 100, d0: 80, d1: 260 });
      }, update(m) {
        if (alive(m.d.enemies) > 0) return false;
        if (m.d.wave >= 3) return true;
        m.d.wave++;
        const y = W.poi.baronYard;
        squad(m, y.x, y.y, m.d.wave === 2 ? 7 : 8, { team: 'guard', skin: SKINS.bguard, weapons: m.d.wave === 2 ? ['uzi', 'shotgun', 'rifle'] : ['rifle', 'mg', 'shotgun'], hp: 110, d0: 160, d1: 420 });
        if (m.d.wave === 3) gangCar(m, 'suv', W.poi.baronGate.x + 300, W.poi.baronGate.y + 80, Math.PI, 3, { team: 'guard', skin: SKINS.bguard, color: '#111', weapons: ['uzi', 'rifle'] });
        G.toast(`גל ${m.d.wave}!`);
        return false;
      } },
      { cut: [
        ['baron', 'עשרים שנה בניתי את העיר הזאת. ואתם — חולדות מהשכונה.'],
        ['menman', 'הוא בורח במכונית הזהובה! לכיוון החוף — מחכה לו שם מסוק!'],
        ['S', 'אם הוא מגיע למסוק — הוא נעלם לתמיד. לוקו, עכשיו!'],
      ] },
      { cp: true, obj: m => m.d.baron.alive ? `עצרו את הברון לפני המסוק (${Math.ceil(Math.max(0, m.d.left))} שנ׳)` : '', start(m, restored) {
        setCrew(['S', 'menman', 'juju'], 'here');
        if (restored) G.place(W.poi.baronGate.x, W.poi.baronGate.y);
        G.noPolice = true;
        const s = W.poi.baronYard;
        const c = fleeCar('super', s.x + 160, s.y + 220, 0, { color: '#e8c46a', speed: 300 });
        c.maxhp = c.hp = 520;
        const b = enemy(c.x, c.y, { team: 'guard', name: 'הברון', skin: SKINS.baron, weapon: 'magnum', hp: 260, maxhp: 260, noDrop: true });
        enterCar(b, c); m.d.baron = m.d.chase = b; m.d.car = c; m.d.left = 75;
        mCar('sport', G.player.x + 40, G.player.y + 60, 0, { color: '#e0262e' });
      }, update(m, dt) {
        const b = m.d.baron;
        if (!b.alive) return true;
        m.d.left -= dt;
        if (m.d.left <= 0) { MS.fail('הברון הגיע למסוק'); return false; }
        if (tooFar(b, 'הברון ברח', 2400)) return false;
        if (m.d.car.disabled && b.inCar) { leaveCarInstant(b); b.aggro = true; b.ctrl = 'combat'; }
        return false;
      } },
      { start() { G.noPolice = true; setCrew(['S', 'menman', 'juju'], 'here'); }, cut: [
        ['narrator', 'שחר. ניידת לבנה עוצרת לידם.'],
        ['ronit', 'הברון מת. אני אמורה לעצור אתכם עכשיו.'],
        ['loko', 'את אמורה. אבל את לא תעשי את זה.'],
        ['ronit', 'למה לא?'],
        ['loko', 'כי מחר מישהו אחר ינסה לקנות את העיר. ואת יודעת שרק אנחנו נעמוד בדרך שלו.'],
        ['ronit', '...יש לך שבוע, לוקו. שבוע אחד בלי בלגן. ואחר כך — אני מחפשת אותך.'],
        ['S', 'שבוע זה הרבה זמן. הווילה של הברון עומדת עכשיו למכירה, אגב.'],
        ['menman', 'אני כבר רואה את עצמי בבריכה.'],
      ] },
    ],
    steps: [['סע לבית של הברון', 'המסחרית השחורה מחכה מול המוסך. הבית על הגבעה בצפון־מזרח.'],
      ['פרוץ לחצר — 3 גלים', 'השומרים בשחור מכל הצדדים. S מסמן את כולם (Z). בגל השלישי מגיע ג׳יפ.'],
      ['עצור את הברון', 'המכונית הזהובה בורחת לחוף. יש לך 75 שניות — ירה בה עד שהיא עוצרת, ואז חסל אותו.']],
    done() {
      G.noPolice = false; setCrew([]);
      for (const k of WEAP_ORDER) if (G.inv[k].owned) G.inv[k].ammo += WEAP[k].mag * 3;
      setTimeout(() => G.banner('סוף מערכה 2', 'הווילה של הברון למכירה בטלפון. ומערכה 3 מחכה במוסך.', 7), 3600);
    },
  },
];

/* ---------- the stolen cars of chapter 10 ---------- */
const CAR_JOBS = [
  { model: 'sport', color: '#ff7a1a', at: () => ({ x: W.poi.dealer.x, y: W.poi.dealer.y + 70 }), name: 'הספורט מהסוכנות', limit: 75, wanted: 1 },
  { model: 'muscle', color: '#1a6aff', at: () => { const v = blockMid('8,3'); return freeSpot(v.b.x + 30, v.b.y + v.b.h - 40, 30); }, name: 'המאסל מהווילות', limit: 80, wanted: 2, guard: true },
  { model: 'super', color: '#f2f2f2', at: () => ({ x: W.poi.casinoDoor.x + 70, y: W.poi.casinoDoor.y + 60 }), name: 'הסופר מהקזינו', limit: 70, wanted: 3 },
];
function carObj(m, i) {
  const J = CAR_JOBS[i], d = m.d;
  if (!d.car) return '';
  if (G.player.inCar !== d.car && !d.got) return `מכונית ${i + 1}/3 — קחו את ${J.name}`;
  return `מכונית ${i + 1}/3 — לנמל! ${Math.ceil(Math.max(0, d.left))} שנ׳ · מצב ${Math.max(0, Math.round(d.car.hp / d.car.maxhp * 100))}%`;
}
function carStage(m, i, restored) {
  const J = CAR_JOBS[i];
  setCrew([], null);
  if (restored) {
    const s = J.at();
    G.place(s.x - 140, s.y + 40);
  }
  const q = J.at();
  m.d.car = mCar(J.model, q.x, q.y, 0, { color: J.color, ai: { mode: 'park' } });
  m.d.got = false; m.d.left = J.limit; m.d.enemies = []; m.d.job = i;
  if (J.guard) m.d.enemies.push(enemy(q.x + 50, q.y - 30, { team: 'guard', skin: SKINS.bguard, weapon: 'pistol', hp: 80, maxhp: 80, aggro: false, home: { x: q.x + 50, y: q.y - 30 } }));
  m.marker = { x: q.x, y: q.y, r: 40 };
}
function carUpdate(m, dt) {
  const d = m.d, c = d.car, J = CAR_JOBS[d.job];
  lookouts(m, dt, d.enemies, 200);
  const dock = W.poi.portPlaza;
  if (c.wreck) { MS.fail('המכונית נהרסה'); return false; }
  if (!d.got && G.player.inCar === c) {
    d.got = true; setWanted(J.wanted); m.marker = { ...dock, r: 70 };
    G.radio('menman', 'יפה! עכשיו לנמל, ובלי שריטות.');
  }
  if (!d.got) return false;
  d.left -= dt;
  if (d.left <= 0) { MS.fail('הזמן נגמר — הקונה הלך'); return false; }
  if (c.hp < c.maxhp * 0.5) { MS.fail('המכונית נפגעה יותר מדי'); return false; }
  if (G.player.inCar === c && near(dock.x, dock.y, 90) && speedOf(c) < 120) {
    G.toast('המכונית במכולה!'); Snd.cash();
    leaveCarInstant(G.player); c.ai = { mode: 'park' }; c.mission = false; c.gone = true;
    setWanted(0);
    return true;
  }
  return false;
}

/* ---------- places the new chapters use ---------- */
function act2Places() {
  const v = blockMid('8,1');
  W.poi.villaGate = { x: v.b.x - 30, y: v.y };
  W.poi.villaYard = freeSpot(v.x, v.y, 30);
  const h = blockMid('8,0');
  W.poi.baronGate = { x: h.b.x - 30, y: h.y + 40 };
  W.poi.baronYard = freeSpot(h.x, h.y + 80, 30);
  W.poi.villaHome = freeSpot(h.x - 60, h.b.y + h.b.h - 40, 20);
}

MISSIONS.push(...ACT2);

// for automated tests
Object.assign(window.__loko, { Biz, BIZ });
