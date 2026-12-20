'use strict';
/* story3.js — מערכה 3 (פרקים 15–22): השועל והזאבים שלו, והסוד של S */

/* ---------- new people ---------- */
Object.assign(CHAR, {
  fox: { name: 'השועל', color: '#ff8a3d' },
  dana: { name: 'דנה', color: '#d58cff' },
});
Object.assign(SKINS, {
  fox: { shirt: '#7a3410', pants: '#2a1a10', skin: '#e0b08a', hair: '#b8501c', hatType: 'slick', glasses: true, chain: true },
  wolf: { shirt: '#4a4f57', pants: '#26292e', skin: '#cfa27c', hair: '#1a1a1a', hatType: 'cap', hat: '#2b2e33' },
  dana: { shirt: '#5b2a8a', pants: '#1b1b22', skin: '#e6bf9c', hair: '#c07cff', hatType: 'long', hat: '#c07cff' },
  bride: { shirt: '#fafafa', pants: '#fafafa', skin: '#e6bf9c', hair: '#3b2a1a', hatType: 'long', hat: '#3b2a1a' },
});
Object.assign(Voice.P, { fox: { pitch: 0.8, rate: 0.95 }, dana: { pitch: 1.2, rate: 1.05 } });

/* ---------- helpers ---------- */
const WOLF = { team: 'wolf', skin: SKINS.wolf };
function wolves(m, cx, cy, n, o = {}) { squad(m, cx, cy, n, Object.assign({}, WOLF, o)); }
function wolfCar(m, n, o = {}) {
  const s = roadSpawn(o.min || 480, o.max || 900, true);
  if (!s) return null;
  return gangCar(m, o.model || 'suv', s.x, s.y, s.a, n, Object.assign({ color: '#5a5f66', weapons: ['uzi', 'pistol', 'shotgun'] }, WOLF, o.tgt ? { ai: { mode: 'chase', speed: 330, tgt: o.tgt } } : {}));
}
// a car the story drives along a list of road crossings; true once it passed the last one
function routeCar(model, route, o = {}) {
  const A = nodePos(route[0][0], route[0][1]), B = nodePos(route[1][0], route[1][1]);
  const dx = Math.sign(B.x - A.x), dy = Math.sign(B.y - A.y);
  const c = mCar(model, A.x - dy * 30 + dx * 40, A.y + dx * 30 + dy * 40, Math.atan2(dy, dx), Object.assign({}, o, { ai: { mode: 'park' } }));
  c.route = { route, speed: o.speed || 160, ram: o.ram !== false };
  return c;
}
function routeGo(c) { c.ai = { mode: 'route', route: c.route.route, ri: 1, speed: c.route.speed, ram: c.route.ram }; }
function routeDone(c) {
  const ai = c.ai;
  if (!ai || ai.mode !== 'route') return ai && ai.mode === 'park' && c.arrived;
  const last = ai.route.length - 1, n = ai.route[last], p = nodePos(n[0], n[1]);
  // the route loops by itself, so a jump from the last crossing back to the first also means it arrived
  const wrapped = ai.ri === 0 && c.lastRi === last;
  c.lastRi = ai.ri;
  if (wrapped || (ai.ri === last && dist(c.x, c.y, p.x, p.y) < 130)) { c.arrived = true; c.ai = { mode: 'park' }; return true; }
  return false;
}
function someCar(x, y, model, color) {
  if (!G.cars.some(q => !q.wreck && !q.driver && dist(q.x, q.y, x, y) < 300)) mCar(model, x + 40, y + 50, 0, { color });
}
function freeHuman(x, y, skin, name) {
  return mkHuman({ x, y, team: 'civ', ctrl: 'static', mission: true, skin, name, hp: 300, maxhp: 300 });
}
function act3Places() {
  const beach = blockMid('9,2');
  W.poi.beachMeet = freeSpot(beach.x + 40, beach.y + 60, 30);
  W.poi.beachRoad = { x: beach.b.x - 60, y: beach.y + 40 };
  const gas = blockMid('6,0');
  W.poi.foxTruck = freeSpot(gas.x - 60, gas.y + 120, 50);
  W.poi.gasRoad = { x: gas.x, y: gas.b.y + gas.b.h + 60 };
  const g2 = blockMid('7,4');
  W.poi.gas2 = { x: g2.x, y: g2.b.y + g2.b.h + 60 };
}

/* ---------- two more businesses to spend the money on ---------- */
BIZ.push(
  { k: 'dealer', icon: '🏎️', name: 'הסוכנות של ברק', price: 180000, pay: 9000, from: 16, where: 'dealer', perk: 'מכונית מהירה חדשה מחכה ליד המוסך כל בוקר' },
  { k: 'gas', icon: '⛽', name: 'תחנת הדלק במרינה', price: 120000, pay: 6000, from: 20, where: 'gas2', perk: 'כל רכב שעוצר בתחנה מתוקן בחינם' },
);

/* ---------- the race of chapter 16 ---------- */
const RACE = [[7, 2], [8, 2], [8, 3], [8, 4], [7, 4], [6, 4], [6, 3], [6, 2]];
const RACE_LAPS = 3;
function raceCheck(k) { const n = RACE[(k + 1) % RACE.length]; return nodePos(n[0], n[1]); }

/* ---------- the chapters ---------- */
const ACT3 = [
  {
    title: 'חתונה', sub: 'פרק 15 — מערכה 3', reward: 32000,
    stages: [
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['narrator', 'שבוע אחרי הברון. העיר שקטה. שקטה מדי.'],
        ['menman', 'אחותי שירי מתחתנת היום! החופה בגן, והמסיבה בקזינו. כולם מוזמנים, גם אתה, לוקו.'],
        ['juju', 'יש בעיה קטנה. אנשים חדשים בעיר, באפור. קוראים להם הזאבים.'],
        ['S', 'הם עובדים אצל מישהו מהצפון. קוראים לו השועל. הוא קנה את כל החובות של הברון — וגם את החוב שלנו.'],
        ['loko', 'אין לנו חוב.'],
        ['S', 'לפי השועל — יש. ושמעתי שהוא רוצה לקלקל לנו את החתונה.'],
        ['menman', 'אף אחד לא מקלקל את החתונה של אחותי. לוקו, אתה שומר על המכונית של הכלה.'],
      ] },
      { cp: true, obj: 'סעו עם מנמן לגן — החופה מסתיימת', start(m) {
        setCrew(['menman'], 'garage');
        const p = W.poi.garageCar; mCar('sport', p.x, p.y, p.a, { color: '#f2f2f2' });
        const a = nodePos(2, 1); m.marker = { x: a.x - 60, y: a.y + 60, r: 80 };
      }, update: () => { const a = nodePos(2, 1); return near(a.x - 60, a.y + 60, 140); } },
      { cp: true, obj: m => m.d.bride ? `שמרו על מכונית הכלה עד הקזינו (${Math.max(0, Math.round(m.d.bride.hp / m.d.bride.maxhp * 100))}%)` : '', start(m, restored) {
        setCrew(['menman'], restored ? 'here' : null);
        const a = nodePos(2, 1);
        if (restored) { G.place(a.x - 80, a.y + 90); someCar(a.x - 80, a.y + 90, 'sport', '#f2f2f2'); }
        m.d.enemies = []; m.d.w = 0;
        const c = routeCar('sedan', [[2, 1], [3, 1], [4, 1], [4, 2], [5, 2], [6, 2], [6, 3], [6, 4], [7, 4]], { color: '#fafafa', speed: 150, noExplode: true });
        c.maxhp = c.hp = 600;
        const b = freeHuman(c.x, c.y, SKINS.bride, 'הכלה'); enterCar(b, c);
        m.d.bride = c; m.d.go = 3;
        G.banner('מזל טוב!', 'הכלה יוצאת לקזינו — תישאר קרוב', 2.5);
      }, update(m, dt) {
        const c = m.d.bride;
        m.marker = { x: c.x, y: c.y, r: 30 };
        if (m.d.go > 0) { m.d.go -= dt; if (m.d.go <= 0) routeGo(c); return false; }
        if (c.disabled || c.wreck) { MS.fail('המכונית של הכלה נעצרה — החתונה נהרסה'); return false; }
        if (G.player.inCar === c) { MS.fail('לא חוטפים את המכונית של הכלה!'); return false; }
        if (dist(G.player.x, G.player.y, c.x, c.y) > 1500) { MS.fail('השארת את הכלה לבד'); return false; }
        const ri = c.ai.ri || 0;
        if ((m.d.w === 0 && ri >= 2) || (m.d.w === 1 && ri >= 4) || (m.d.w === 2 && ri >= 6)) {
          m.d.w++;
          wolfCar(m, 3, { tgt: c });
          if (m.d.w === 2) wolfCar(m, 2, { tgt: c, model: 'muscle' });
          if (m.d.w === 1) G.radio('menman', 'זאבים! ג׳יפ אפור — הם הולכים על הכלה!');
          else if (m.d.w === 2) G.radio('juju', 'עוד שניים מאחורה! תוריד אותם מהכביש!');
          else G.radio('juju', 'אחרונים! עוד רגע הקזינו!');
        }
        return routeDone(c);
      } },
      { obj: m => `חסלו את הזאבים שנשארו (${alive(m.d.enemies)})`, start(m) {
        G.toast('הכלה הגיעה לקזינו!'); Snd.cash();
        for (const c of G.cars) if (c.ai && c.ai.tgt) c.ai.tgt = null;
        m.marker = null;
      }, update: m => alive(m.d.enemies) === 0 },
      { start() { setCrew(['S', 'menman', 'juju'], 'here'); }, cut: [
        ['menman', 'היא בפנים, היא רוקדת, והיא אפילו לא שמה לב. אחי, אתה גיבור.'],
        ['fox', 'לוקו. כאן השועל. חתונה יפה. חבל שלא הזמינו אותי.'],
        ['loko', 'לא מזמינים זאבים לחתונה.'],
        ['fox', 'הזאבים רק אמרו שלום. יש לך שבוע לתת לי את הנמל. אחרי זה — אני לוקח אותו.'],
        ['S', 'הוא לא מאיים סתם. הוא בדק אותנו. עכשיו הוא יודע כמה מהר אנחנו מגיבים.'],
      ] },
    ],
    steps: [['סע לגן', 'הספורט הלבנה מחכה מול המוסך. הגן בצפון־מערב, ליד הפארק של מנמן.'],
      ['שמור על מכונית הכלה', 'המכונית הלבנה נוסעת לבד לקזינו. הזאבים ינסו לרסק אותה — ירה בהם או דחוף אותם מהכביש. אל תתרחק.'],
      ['חסל את הזאבים שנשארו', 'הם יוצאים מהמכוניות. מנמן איתך.']],
    done() { setCrew([]); },
  },
  {
    title: 'מרוץ לילה', sub: 'פרק 16', reward: 28000,
    stages: [
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['menman', 'קיבלתי הודעה מהזאבים. האחיין של השועל רוצה מרוץ. שלוש הקפות ברחובות של המרינה.'],
        ['juju', 'אם אתה מנצח — הם לא נוגעים במועדון חודש שלם. אם אתה מפסיד — המועדון שלהם.'],
        ['S', 'זאת מלכודת. ברור שזאת מלכודת.'],
        ['loko', 'ברור. אבל זה גם מרוץ. ואני לא מפסיד במרוצים.'],
        ['S', 'אז לפחות קח את המאסל השחורה. היא הכי מהירה שיש לנו.'],
      ] },
      { cp: true, obj: 'סעו לקו הזינוק ליד סוכנות הרכב', start(m) {
        setCrew([], null);
        const p = W.poi.garageCar; mCar('muscle', p.x, p.y, p.a, { color: '#111214', boost: 1.12 });
        const s = nodePos(RACE[0][0], RACE[0][1]); m.marker = { x: s.x - 90, y: s.y + 30, r: 70 };
      }, update: () => { const s = nodePos(RACE[0][0], RACE[0][1]); return near(s.x - 90, s.y + 30, 140); } },
      { cp: true, obj: m => m.d.go > 0 ? `מתכוננים… ${Math.ceil(m.d.go)}` : `מרוץ — הקפה ${Math.min(RACE_LAPS, Math.floor(m.d.k / RACE.length) + 1)}/${RACE_LAPS} · נקודה ${m.d.k % RACE.length + 1}/${RACE.length} · מקום ${m.d.place}`, start(m, restored) {
        setCrew([], null);
        const s = nodePos(RACE[0][0], RACE[0][1]);
        if (restored || !G.player.inCar) { G.place(s.x - 120, s.y + 30); const c = mCar('muscle', s.x - 120, s.y + 30, 0, { color: '#111214', boost: 1.12 }); enterCar(G.player, c); }
        m.d.enemies = []; m.d.k = 0; m.d.go = 3.5; m.d.place = 1; m.d.rivals = [];
        for (let k = 0; k < 2; k++) {
          const c = routeCar('sport', [...Array(RACE_LAPS)].flatMap(() => RACE).concat([RACE[0]]), { color: k ? '#9a9da3' : '#ff6a00', speed: k ? 275 : 295 });
          c.y += (k ? -1 : 1) * 14; c.x -= k * 60;
          const e = enemy(c.x, c.y, Object.assign({ weapon: 'pistol', hp: 90, maxhp: 90, aggro: false, name: k ? undefined : 'האחיין' }, WOLF));
          enterCar(e, c); m.d.enemies.push(e); m.d.rivals.push(c);
        }
        G.banner('3…2…1', 'שלוש הקפות. הנקודה הבאה מסומנת בצהוב', 3);
      }, update(m, dt) {
        if (m.d.go > 0) { m.d.go -= dt; if (m.d.go <= 0) { for (const c of m.d.rivals) routeGo(c); G.banner('סע!', '', 1); Snd.ui(); } return false; }
        const total = RACE.length * RACE_LAPS, q = raceCheck(m.d.k);
        m.marker = { x: q.x, y: q.y, r: 70 };
        if (near(q.x, q.y, 120)) { m.d.k++; Snd.pick(); if (m.d.k >= total) return true; }
        let ahead = 0;
        for (const c of m.d.rivals) {
          if (c.wreck || c.disabled || !c.driver) continue;
          if (routeDone(c)) { MS.fail('הזאבים הגיעו ראשונים'); return false; }
          if ((c.ai.ri || 0) - 1 > m.d.k) ahead++;
        }
        m.d.place = ahead + 1;
        return false;
      } },
      { obj: m => `מארב! חסלו את הזאבים (${alive(m.d.enemies)})`, start(m) {
        G.banner('ניצחת!', 'אבל מישהו לא אוהב להפסיד…', 2.5);
        for (const c of m.d.rivals) if (!c.wreck) { c.ai = { mode: 'park' }; dismount(c); }
        for (const e of m.d.enemies) e.aggro = true;
        m.marker = null;
        const s = nodePos(RACE[0][0], RACE[0][1]);
        wolves(m, s.x, s.y, 5, { d0: 260, d1: 480, weapons: ['uzi', 'shotgun'] });
        G.radio('fox', 'ניצחת במרוץ. אבל אני לא משחק במרוצים, לוקו. אני משחק שחמט.');
      }, update: m => alive(m.d.enemies) === 0 },
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['juju', 'המועדון שלנו לחודש. לפחות על הנייר.'],
        ['S', 'השועל לא שולח את האחיין שלו סתם. הוא רצה שנהיה עסוקים הלילה. השאלה היא — עסוקים במקום מה?'],
        ['menman', 'אני שונא כשהוא צודק.'],
      ] },
    ],
    steps: [['סע לקו הזינוק', 'המאסל השחורה מחכה מול המוסך. הזינוק ליד סוכנות הרכב, במזרח.'],
      ['נצח במרוץ', 'עבור בכל הנקודות הצהובות לפי הסדר, שלוש הקפות. מותר לדחוף אותם — הם יעשו לך אותו דבר.'],
      ['חסל את המארב', 'הזאבים מחכים בקו הסיום. צא מהרכב ותפוס מחסה.']],
    done() { setCrew([]); },
  },
  {
    title: 'ירח בוער', sub: 'פרק 17', reward: 34000,
    stages: [
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['dana', 'לוקו? זאת דנה, התקליטנית מהמועדון. יש פה גברים באפור. הם שופכים בנזין על הבר!'],
        ['S', 'זה מה שהשועל רצה. בזמן שחגגנו את המרוץ — הוא שלח אותם למועדון.'],
        ['loko', 'דנה, תתחבאי מאחורי העמדה שלך. אני בדרך.'],
      ] },
      { cp: true, obj: m => `מהר למועדון ירח! (${Math.ceil(Math.max(0, m.d.left))} שנ׳)`, start(m) {
        setCrew(['menman', 'juju'], 'garage');
        const p = W.poi.garageCar; mCar('muscle', p.x, p.y, p.a, { color: '#7a2a8a' });
        m.marker = { ...W.poi.club, r: 70 }; m.d.left = 95;
      }, update(m, dt) {
        m.d.left -= dt;
        if (m.d.left <= 0) { MS.fail('המועדון נשרף'); return false; }
        return near(W.poi.club.x, W.poi.club.y, 160);
      } },
      { cp: true, obj: m => `הגנו על המועדון — גל ${m.d.wave}/2 (${alive(m.d.enemies)} זאבים)`, start(m, restored) {
        setCrew(['menman', 'juju'], 'here');
        if (restored) G.place(W.poi.club.x, W.poi.club.y + 30);
        G.noPolice = true;
        m.d.enemies = []; m.d.wave = 1; m.d.throwT = 3;
        const c = W.poi.clubIn;
        wolves(m, c.x, c.y, 6, { d0: 120, d1: 320, weapons: ['pistol', 'uzi', 'shotgun'] });
        for (const [dx, dy] of [[-80, -30], [60, 20], [130, -50]]) ignite(c.x + dx, c.y + dy, 50, null, 9, true);
        G.radio('juju', 'הם עם בקבוקי תבערה! אל תעמוד במקום אחד!');
      }, update(m, dt) {
        m.d.throwT -= dt;
        if (m.d.throwT <= 0) {
          m.d.throwT = rand(3.5, 5.5);
          const p = G.player, t = m.d.enemies.find(e => e.alive && !e.inCar && dist(e.x, e.y, p.x, p.y) < 380 && los(e.x, e.y, p.x, p.y));
          if (t) { throwMolotov(t, p.x + rand(-30, 30), p.y + rand(-30, 30)); say(t, pick(['תישרף!', 'קח את זה!', 'בוער לך?']), 1.4); }
        }
        if (alive(m.d.enemies) > 0) return false;
        if (m.d.wave >= 2) return true;
        m.d.wave++;
        const c = W.poi.clubIn;
        wolves(m, c.x, c.y, 5, { d0: 320, d1: 560, weapons: ['uzi', 'shotgun', 'rifle'], hp: 95 });
        wolfCar(m, 3);
        G.toast('גל 2!');
        return false;
      } },
      { cut: [
        ['menman', 'איפה דנה? היא הייתה פה לפני דקה!'],
        ['juju', 'מסחרית אפורה יוצאת מהחניה! ראיתי שיער סגול בחלון!'],
        ['loko', 'הם לקחו אותה. אף אחד לא לוקח אנשים מהמועדון שלי.'],
      ] },
      { cp: true, obj: m => m.d.van && !m.d.van.disabled ? `עצרו את המסחרית עם דנה (${Math.max(0, Math.round(m.d.van.hp / m.d.van.maxhp * 100))}%)` : '', start(m, restored) {
        setCrew(['menman', 'juju'], 'here');
        if (restored) G.place(W.poi.club.x, W.poi.club.y + 30);
        G.noPolice = true;
        someCar(G.player.x, G.player.y, 'muscle', '#7a2a8a');
        const s = roadSpawn(260, 560, false) || { x: W.poi.club.x - 220, y: W.poi.club.y + 200, a: 0 };
        const v = fleeCar('van', s.x, s.y, s.a, { color: '#8a8f96', speed: 270, noExplode: true });
        v.maxhp = v.hp = 380;
        const d = enemy(v.x, v.y, Object.assign({ weapon: 'uzi', hp: 100, maxhp: 100 }, WOLF)); enterCar(d, v);
        const g = enemy(v.x, v.y, Object.assign({ weapon: 'shotgun', hp: 100, maxhp: 100 }, WOLF)); enterCar(g, v, false);
        const dana = freeHuman(v.x, v.y, SKINS.dana, 'דנה'); enterCar(dana, v, false);
        m.d.van = v; m.d.dana = dana; m.d.chase = d; m.d.enemies = [d, g];
      }, update(m) {
        const v = m.d.van;
        if (tooFar(m.d.chase, 'המסחרית ברחה עם דנה', 2200)) return false;
        return v.disabled || !m.d.chase.alive;
      } },
      { obj: m => alive(m.d.enemies) ? `חסלו את החוטפים — בלי לפגוע בדנה (${alive(m.d.enemies)})` : 'שחררו את דנה', start(m) {
        const v = m.d.van;
        v.ai = { mode: 'park' };
        for (const o of carOccupants(v)) { leaveCarInstant(o); if (o !== m.d.dana) { o.aggro = true; o.ctrl = 'combat'; } }
        m.d.dana.ctrl = 'static';
        m.d.chase = null;
      }, update(m, dt) {
        if (!m.d.dana.alive) { MS.fail('דנה נפגעה'); return false; }
        if (alive(m.d.enemies) > 0) return false;
        m.marker = { x: m.d.dana.x, y: m.d.dana.y, r: 26 };
        return holdAt(m, dt, m.d.dana.x, m.d.dana.y, 60, 1.0, 'שחרר את דנה');
      } },
      { start() { setCrew(['menman', 'juju'], 'here'); }, cut: [
        ['dana', 'תודה. הם לא רצו אותי בכלל. הם שאלו עליך: איפה המוסך, מתי אתם בנמל.'],
        ['dana', 'ועוד משהו. הם צחקו ואמרו שאת S הם לא צריכים לחפש. הוא יודע איפה למצוא אותם.'],
        ['juju', 'מה זה אמור להגיד?'],
        ['loko', 'לא יודע. ואני לא אוהב שאני לא יודע.'],
      ] },
    ],
    steps: [['מהר למועדון', 'הזמן רץ — הזאבים מדליקים את המועדון. המאסל הסגולה מחכה מול המוסך.'],
      ['הגן על המועדון — 2 גלים', 'הם זורקים בקבוקי תבערה. זוז כל הזמן ואל תעמוד באש.'],
      ['עצור את המסחרית', 'המסחרית האפורה בורחת עם דנה. ירה בה או התנגש בה עד שהיא עוצרת.'],
      ['שחרר את דנה', 'חסל את החוטפים בזהירות, ואז עמוד ליד דנה והחזק את הכפתור הצהוב (E).']],
    done() { G.noPolice = false; setCrew([]); },
  },
  {
    title: 'פגישה בחוף', sub: 'פרק 18', reward: 30000,
    stages: [
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['fox', 'לוקו. בוא נדבר כמו אנשים. מחר בחצות, על החוף. לבד, בלי החברים שלך.'],
        ['S', 'אל תלך. זה הדבר הכי טיפשי ששמעתי השבוע, ושמעתי את מנמן שר בחתונה.'],
        ['menman', 'שרתי מצוין.'],
        ['loko', 'אני הולך. הוא רוצה להסתכל לי בעיניים — אז אני אסתכל לו בעיניים.'],
        ['juju', 'לפחות קח את כל הנשקים. ותזכור: חוף פתוח, אין מאיפה לברוח.'],
      ] },
      { cp: true, obj: 'סעו לבד לחוף', start(m) {
        setCrew([], null);
        const p = W.poi.garageCar; mCar('sport', p.x, p.y, p.a, { color: '#e0262e' });
        m.marker = { ...W.poi.beachRoad, r: 80 };
      }, update: () => near(W.poi.beachRoad.x, W.poi.beachRoad.y, 160) },
      { obj: 'לכו ברגל אל השועל', start(m) {
        const q = W.poi.beachMeet;
        m.d.fox = mkHuman({ x: q.x, y: q.y, team: 'civ', ctrl: 'static', mission: true, skin: SKINS.fox, name: 'השועל', hp: 9999, maxhp: 9999 });
        m.d.guards = [];
        for (let k = 0; k < 4; k++) m.d.guards.push(enemy(q.x + Math.cos(k * 1.6) * 70, q.y + Math.sin(k * 1.6) * 70, Object.assign({ weapon: 'rifle', hp: 95, maxhp: 95, aggro: false, home: { x: q.x, y: q.y } }, WOLF)));
        m.marker = { x: q.x, y: q.y, r: 30 };
      }, update: m => onFoot() && near(m.d.fox.x, m.d.fox.y, 90) },
      { cut: [
        ['fox', 'לוקו. סוף סוף. אתה נמוך יותר ממה שחשבתי.'],
        ['loko', 'ואתה מדבר יותר ממה שחשבתי.'],
        ['fox', 'אני אדם עסקים. תן לי את הנמל, ואתה מקבל חצי מהעיר. בלי מלחמה, בלי הלוויות.'],
        ['loko', 'העיר לא שלך כדי שתחלק אותה.'],
        ['fox', 'עוד לא. ...חבל. הייתי שמח לעבוד איתך. הזאבים שלי, לעומת זאת, רעבים.'],
      ] },
      { cp: true, obj: m => `שרדו את המארב — ${Math.ceil(Math.max(0, m.d.left))} שנ׳`, start(m, restored) {
        setCrew([], null);
        if (restored) G.place(W.poi.beachMeet.x - 80, W.poi.beachMeet.y);
        if (m.d.fox) { m.d.fox.alive = false; m.d.fox.gone = true; }
        m.d.enemies = (m.d.guards || []).filter(e => e.alive);
        for (const e of m.d.enemies) e.aggro = true;
        m.d.left = 60; m.d.spawnT = 2; m.d.carT = 22;
        G.noPolice = true;
        G.radio('juju', 'לוקו! תחזיק מעמד! אנחנו בדרך, דקה אחת!');
      }, update(m, dt) {
        m.d.left -= dt; m.d.spawnT -= dt; m.d.carT -= dt;
        const p = G.player;
        if (m.d.spawnT <= 0 && alive(m.d.enemies) < 9) { m.d.spawnT = 7; wolves(m, p.x, p.y, 3, { d0: 380, d1: 620, weapons: ['uzi', 'rifle', 'shotgun'] }); }
        if (m.d.carT <= 0) { m.d.carT = 999; wolfCar(m, 3); }
        return m.d.left <= 0;
      } },
      { cp: true, obj: 'ברחו מהחוף וחזרו למוסך', start(m, restored) {
        if (restored) G.place(W.poi.beachRoad.x, W.poi.beachRoad.y);
        setCrew(['S', 'menman', 'juju'], 'here');
        G.noPolice = false;
        mCar('van', G.player.x + 60, G.player.y + 40, 0, { color: '#222' });
        m.d.enemies = [];
        wolfCar(m, 3); wolfCar(m, 2, { model: 'muscle' });
        G.radio('S', 'הגענו! למסחרית, עכשיו! והם עוד אחרינו — תוריד אותם בדרך.');
        m.marker = { ...W.poi.garage, r: 60 };
      }, update: () => near(W.poi.garage.x, W.poi.garage.y, 90) },
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['juju', 'שאלה אחת. מאיפה השועל ידע שתגיע לבד? ומאיפה הוא ידע באיזה כביש תברח?'],
        ['menman', 'מישהו מספר לו דברים. מישהו קרוב.'],
        ['S', 'אולי הוא פשוט חכם.'],
        ['juju', 'אולי. ואולי מישהו פה יוצא כל לילה לפגישות ולא עונה לטלפון.'],
        ['S', 'אם יש לך משהו להגיד, ג׳וג׳ו — תגיד.'],
        ['loko', 'מספיק. שניכם. הלילה כולם הולכים לישון.'],
      ] },
    ],
    steps: [['סע לחוף', 'לבד. הספורט האדומה מחכה מול המוסך. החוף במזרח העיר.'],
      ['לך אל השועל', 'צא מהרכב ולך ברגל אל השועל ליד הקיוסק.'],
      ['שרוד דקה אחת', 'הזאבים באים מכל הכיוונים. תתחבא מאחורי הקיוסק והעצים, ותזוז.'],
      ['ברח וחזור למוסך', 'החבר׳ה הגיעו עם מסחרית. הזאבים רודפים — תוריד אותם או תברח מהם.']],
    done() { G.noPolice = false; setCrew([]); },
  },
  {
    title: 'מעקב', sub: 'פרק 19', reward: 36000,
    stages: [
      { start() { setCrew(['menman', 'juju'], 'garage'); }, cut: [
        ['juju', 'לוקו, רגע, לפני שהוא חוזר. S יוצא כל לילה באחת עשרה. לבד. כבר שבוע.'],
        ['menman', 'אני לא אוהב להגיד את זה, אבל ג׳וג׳ו צודק. משהו לא בסדר.'],
        ['loko', 'S איתי מהיום הראשון. אני לא מאמין.'],
        ['juju', 'אז אל תאמין. תבדוק. הוא עוד מעט יוצא — תיסע אחריו, אבל לא קרוב מדי.'],
      ] },
      { cp: true, obj: m => {
        if (!m.d.car) return '';
        if (m.d.go > 0) return 'S עוד רגע יוצא — היכנס לרכב';
        const d = dist(G.player.x, G.player.y, m.d.car.x, m.d.car.y);
        return d < 170 ? 'קרוב מדי! תן לו מרחק' : d > 720 ? 'רחוק מדי! אתה מאבד אותו' : 'עקבו אחרי S — מרחק טוב';
      }, start(m, restored) {
        setCrew([], null);
        const g = W.poi.garageCar;
        if (restored) G.place(W.poi.garage.x, W.poi.garage.y);
        const q = freeSpot(W.poi.garage.x - 160, W.poi.garage.y + 30, 34);
        mCar('sedan', q.x, q.y, -Math.PI / 2, { color: '#3a3a3a' });
        const c = routeCar('sedan', [[1, 4], [2, 4], [2, 3], [3, 3], [4, 3], [4, 2], [4, 1], [3, 1]], { color: '#24365e', speed: 175 });
        const s = freeHuman(c.x, c.y, SKINS.S, 'S'); s.hp = s.maxhp = 9999; enterCar(s, c);
        m.d.car = c; m.d.s = s; m.d.go = 6; m.d.close = 0; m.d.far = 0;
      }, update(m, dt) {
        const c = m.d.car, p = G.player;
        if (m.d.go > 0) { m.d.go -= dt; if (m.d.go <= 0) { routeGo(c); G.toast('S יוצא לדרך'); } return false; }
        m.marker = null;
        if (c.wreck || c.disabled) { MS.fail('המכונית של S נפגעה'); return false; }
        if (p.inCar === c) { MS.fail('S ראה אותך'); return false; }
        const d = dist(p.x, p.y, c.x, c.y);
        m.d.close = d < 170 ? m.d.close + dt : Math.max(0, m.d.close - dt);
        m.d.far = d > 720 ? m.d.far + dt : 0;
        if (m.d.close > 2.5) { MS.fail('S שם לב שעוקבים אחריו'); return false; }
        if (m.d.far > 7) { MS.fail('איבדת את S'); return false; }
        return routeDone(c);
      } },
      { obj: 'התקרבו ברגל והקשיבו', start(m) {
        const c = m.d.car, s = m.d.s;
        leaveCarInstant(s); s.x = c.x + 40; s.y = c.y - 60; pushCircle(s, s.r);
        const r = mCar('police', c.x + 140, c.y - 10, Math.PI, { ai: { mode: 'park' } }); r.siren = -1;
        m.d.ronit = mkHuman({ x: s.x + 50, y: s.y, team: 'civ', ctrl: 'static', mission: true, skin: SKINS.ronit, name: 'רונית', hp: 9999, maxhp: 9999 });
        s.a = 0; m.d.ronit.a = Math.PI; m.d.rcar = r;
        m.marker = { x: s.x + 25, y: s.y, r: 40 };
      }, update(m, dt) {
        const s = m.d.s;
        if (!onFoot() && near(s.x, s.y, 200)) { G.prompt('צא מהרכב והתקרב בשקט'); return false; }
        return holdAt(m, dt, s.x + 25, s.y, 170, 2, 'הקשב');
      } },
      { cut: [
        ['ronit', 'השועל מביא משלוח נשק לנמל בעוד יומיים. אני צריכה לדעת מתי ואיפה בדיוק.'],
        ['S', 'תקבלי. ואת מבטיחה שאף אחד לא נוגע בלוקו ובחבר׳ה. לא עכשיו ולא אחר כך.'],
        ['ronit', 'אם השועל נופל — אתם נקיים. זאת העסקה.'],
        ['loko', 'S.'],
        ['S', 'לוקו... זה לא מה שזה נראה.'],
        ['loko', 'זה בדיוק מה שזה נראה.'],
        ['S', 'השועל קנה חצי מהמשטרה. רונית היחידה שנשארה נקייה. בלי העסקה הזאת — כולנו בכלא או בקבר.'],
        ['ronit', 'אפשר להמשיך את הוויכוח אחר כך? יש לנו אורחים. ג׳יפים אפורים, מכל הכיוונים.'],
      ] },
      { cp: true, obj: m => `הגנו על S — ${alive(m.d.enemies)} זאבים`, start(m, restored) {
        if (m.d.s) { m.d.s.alive = false; m.d.s.gone = true; }
        if (m.d.ronit) { m.d.ronit.alive = false; m.d.ronit.gone = true; }
        if (m.d.rcar && !m.d.rcar.wreck) m.d.rcar.gone = true;
        const n = nodePos(3, 1);
        if (restored) G.place(n.x + 40, n.y - 60);
        setCrew(['S'], 'here');
        G.noPolice = true;
        m.d.enemies = [];
        wolves(m, n.x, n.y, 6, { d0: 300, d1: 520, weapons: ['uzi', 'rifle', 'shotgun'] });
        wolfCar(m, 3, { min: 400, max: 800 });
        G.radio('S', 'רונית יצאה מהצד השני. אני איתך. כמו פעם.');
      }, update: m => alive(m.d.enemies) === 0 },
      { start() { setCrew(['S'], 'here'); }, cut: [
        ['S', 'עכשיו אתה יודע.'],
        ['loko', 'בפעם הבאה שאתה עושה עסקה בשם שלי — אתה מספר לי קודם.'],
        ['S', 'מגיע לך. ...ומשהו שרונית אמרה לי: השועל מחזיק את כל הנשק שלו במשאית אחת, בתחנת הדלק בצפון.'],
        ['loko', 'בלי המשאית — אין לו צבא.'],
        ['S', 'בדיוק. ובלי צבא — הוא סתם בן אדם עם משקפי שמש.'],
      ] },
    ],
    steps: [['עקוב אחרי S', 'הסדאן האפורה שלך מאחורי המוסך. שמור מרחק: לא צמוד ולא רחוק. המד למעלה אומר לך.'],
      ['התקרב והקשב', 'צא מהרכב, התקרב בשקט והחזק את הכפתור הצהוב (E) כדי לשמוע.'],
      ['הגן על S', 'הזאבים עקבו אחריו. S לוחם לצידך.']],
    done() { G.noPolice = false; setCrew([]); },
  },
  {
    title: 'משאית השועל', sub: 'פרק 20', reward: 45000,
    stages: [
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['S', 'משאית משוריינת בתחנת הדלק בצפון. שישה שומרים, אולי יותר.'],
        ['juju', 'המחסן שלי בנמל פתוח. תביא לי את המשאית שלמה, ואני אדאג שהשועל לא יראה אותה לעולם.'],
        ['menman', 'ואם אפשר — בלי לפוצץ את המשאבות. הפעם האחרונה עלתה לי בגבות.'],
        ['loko', 'מתי פוצצתי משאבות?'],
        ['menman', 'פעמיים.'],
      ] },
      { cp: true, obj: 'סעו לתחנת הדלק בצפון', start(m) {
        setCrew(['menman'], 'garage');
        const p = W.poi.garageCar; mCar('suv', p.x, p.y, p.a, { color: '#222' });
        m.marker = { ...W.poi.gasRoad, r: 80 };
      }, update: () => near(W.poi.gasRoad.x, W.poi.gasRoad.y, 200) },
      { cp: true, obj: m => G.player.inCar === m.d.truck ? '' : `קחו את המשאית — ${alive(m.d.enemies)} שומרים`, start(m, restored) {
        setCrew(['menman'], 'here');
        if (restored) { G.place(W.poi.gasRoad.x, W.poi.gasRoad.y); someCar(W.poi.gasRoad.x, W.poi.gasRoad.y, 'suv', '#222'); }
        const q = W.poi.foxTruck;
        const t = mCar('truck', q.x, q.y, 0, { color: '#5a5f52', noExplode: true, ai: { mode: 'park' } });
        m.d.truck = t; m.d.enemies = [];
        wolves(m, q.x, q.y, 6, { d0: 80, d1: 240, weapons: ['uzi', 'rifle', 'shotgun'], aggro: false, hp: 95 });
        m.marker = { x: q.x, y: q.y, r: 50 };
      }, update(m, dt) {
        lookouts(m, dt, m.d.enemies, 260);
        if (m.d.truck.disabled) { MS.fail('המשאית נהרסה'); return false; }
        return G.player.inCar === m.d.truck;
      } },
      { cp: true, obj: m => `הביאו את המשאית למחסן של ג׳וג׳ו בנמל (${Math.max(0, Math.round(m.d.truck.hp / m.d.truck.maxhp * 100))}%)`, start(m, restored) {
        setCrew(['menman'], 'here');
        if (restored) {
          const q = W.poi.foxTruck; G.place(q.x - 60, q.y + 60);
          m.d.truck = mCar('truck', q.x, q.y, 0, { color: '#5a5f52', noExplode: true });
          enterCar(G.player, m.d.truck);
        }
        m.d.enemies = m.d.enemies || [];
        m.d.carT = 6; m.d.cars = 0;
        setWanted(2);
        G.radio('juju', 'יש לך את המשאית? מעולה. עכשיו לנמל — והזאבים כבר שמעו.');
        m.marker = { ...W.poi.warehouse, r: 80 };
      }, update(m, dt) {
        const t = m.d.truck;
        if (t.disabled || t.wreck) { MS.fail('המשאית נהרסה'); return false; }
        m.d.carT -= dt;
        if (m.d.carT <= 0 && m.d.cars < 3) { m.d.cars++; m.d.carT = 22; wolfCar(m, 3, { model: m.d.cars === 2 ? 'muscle' : 'suv' }); G.toast('זאבים מאחוריך!'); }
        return G.player.inCar === t && near(W.poi.warehouse.x, W.poi.warehouse.y, 140) && speedOf(t) < 140;
      } },
      { start(m) { setWanted(0); clearCops(); setCrew(['S', 'menman', 'juju'], 'warehouse'); if (G.player.inCar) leaveCarInstant(G.player); }, cut: [
        ['juju', 'בואו נראה מה יש פה... רובים. תחמושת. ומטולים. הרבה מטולים.'],
        ['menman', 'השועל התכונן למלחמה.'],
        ['juju', 'ועכשיו המלחמה שלו אצלנו. לוקו, קח מטול. יש לי הרגשה שתצטרך.'],
        ['ronit', 'לוקו, כאן רונית. הם יודעים על המשאית. הם יודעים עליי. רגע... יש מישהו ליד הניידת שלי.'],
        ['S', 'רונית? רונית!'],
      ] },
    ],
    steps: [['סע לתחנת הדלק', 'הג׳יפ השחור מחכה מול המוסך. התחנה בצפון־מזרח.'],
      ['קח את המשאית', 'השומרים מסתכלים לכל הכיוונים. אפשר להתגנב מאחוריהם, אפשר להילחם. רק לא לירות במשאבות ליד המשאית.'],
      ['הבא את המשאית לנמל', 'המשאית כבדה ואיטית אבל חזקה. הזאבים ירדפו אחריך — אל תעצור.']],
    done() {
      setCrew([]);
      const r = G.inv.rpg; if (r) { r.owned = true; r.ammo = Math.max(r.ammo || 0, 6); }
      G.persist();
      setTimeout(() => G.banner('🚀 מטול טילים', 'ג׳וג׳ו הוסיף לך מטול לנשקים', 4), 3200);
    },
  },
  {
    title: 'בית חולים', sub: 'פרק 21', reward: 40000,
    stages: [
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['S', 'מטען בניידת של רונית. היא חיה — בבית החולים, במערב העיר.'],
        ['menman', 'והזאבים כבר בדרך לגמור את העבודה. השוטרים שלה נעלמו פתאום.'],
        ['loko', 'אז מי שומר עליה?'],
        ['S', 'אנחנו. מסתבר שזה מה שאנחנו עושים עכשיו.'],
      ] },
      { cp: true, obj: m => `מהר לבית החולים! (${Math.ceil(Math.max(0, m.d.left))} שנ׳)`, start(m) {
        setCrew(['S', 'menman', 'juju'], 'garage');
        const p = W.poi.garageCar; mCar('van', p.x, p.y, p.a, { color: '#222', boost: 1.1 });
        m.marker = { ...W.poi.hospital, r: 80 }; m.d.left = 80;
      }, update(m, dt) {
        m.d.left -= dt;
        if (m.d.left <= 0) { MS.fail('הזאבים הגיעו לפניכם'); return false; }
        return near(W.poi.hospital.x, W.poi.hospital.y, 160);
      } },
      { cp: true, obj: m => `הגנו על הכניסה — גל ${m.d.wave}/3 (${alive(m.d.enemies)} אויבים)`, start(m, restored) {
        setCrew(['S', 'menman', 'juju'], 'here');
        if (restored) G.place(W.poi.hospital.x, W.poi.hospital.y);
        G.noPolice = true; setWanted(0);
        m.d.enemies = []; m.d.wave = 1;
        const h = W.poi.hospital;
        wolves(m, h.x, h.y, 6, { d0: 380, d1: 620, weapons: ['uzi', 'shotgun'] });
        G.radio('juju', 'הם באים מהכביש! תחזיקו את הכניסה!');
      }, update(m) {
        if (alive(m.d.enemies) > 0) return false;
        if (m.d.wave >= 3) return true;
        m.d.wave++;
        const h = W.poi.hospital;
        if (m.d.wave === 2) { wolves(m, h.x, h.y, 4, { d0: 420, d1: 640, weapons: ['uzi', 'rifle'] }); wolfCar(m, 3); wolfCar(m, 3, { model: 'muscle' }); G.radio('menman', 'מכוניות! שתיים! מהצפון!'); }
        else { squad(m, h.x, h.y, 7, { team: 'guard', skin: SKINS.dirty, weapons: ['rifle', 'uzi', 'shotgun'], hp: 100, d0: 400, d1: 640 }); G.radio('S', 'שוטרים?! אלה השוטרים שהשועל קנה. לא נשארו לו הרבה חברים — הוא שולח את כולם.'); }
        G.toast(`גל ${m.d.wave}!`);
        return false;
      } },
      { cut: [
        ['ronit', 'אתם... באתם.'],
        ['loko', 'לא היה לנו משהו יותר טוב לעשות.'],
        ['ronit', 'תקשיבו. השועל עוזב הלילה. יאכטה בנמל, ומסוק על הסיפון. אם הוא מגיע לים הפתוח — אף אחד לא יגיע אליו.'],
        ['S', 'אז הוא לא מגיע לים הפתוח.'],
        ['ronit', 'לוקו... תודה.'],
        ['loko', 'אל תתרגלי.'],
      ] },
    ],
    steps: [['מהר לבית החולים', 'המסחרית השחורה מחכה מול המוסך. בית החולים במערב העיר.'],
      ['הגן על הכניסה — 3 גלים', 'הזאבים באים מהכבישים. בגל השני מגיעות מכוניות, ובשלישי — שוטרים מושחתים.']],
    done() { G.noPolice = false; setCrew([]); },
  },
  {
    title: 'השועל', sub: 'פרק 22 — סיום מערכה 3', reward: 200000,
    stages: [
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['narrator', 'הנמל. שלוש לפנות בוקר. יאכטה לבנה, ועל הסיפון — מסוק.'],
        ['juju', 'מילאתי לך את המטול. אם המסוק ממריא — אתה מוריד אותו.'],
        ['menman', 'פעם אחרונה שאני שואל: אין דרך פשוטה יותר?'],
        ['S', 'יש. אבל היא נגמרת בזה שהשועל שולט בעיר.'],
        ['loko', 'אז הולכים בדרך הקשה. כמו תמיד.'],
      ] },
      { cp: true, obj: 'סעו לנמל עם כל הכנופיה', start(m) {
        setCrew(['S', 'menman', 'juju'], 'garage');
        const p = W.poi.garageCar; mCar('van', p.x, p.y, p.a, { color: '#222', boost: 1.1 });
        m.marker = { ...W.poi.portPlaza, r: 90 };
      }, update: () => near(W.poi.portPlaza.x, W.poi.portPlaza.y, 260) },
      { cp: true, obj: m => `נקו את הרציף — גל ${m.d.wave}/2 (${alive(m.d.enemies)} זאבים)`, start(m, restored) {
        setCrew(['S', 'menman', 'juju'], 'here');
        if (restored) G.place(W.poi.portPlaza.x, W.poi.portPlaza.y - 200);
        G.noPolice = true; setWanted(0);
        m.d.enemies = []; m.d.wave = 1;
        const q = W.poi.portPlaza;
        wolves(m, q.x, q.y, 7, { d0: 120, d1: 380, weapons: ['uzi', 'rifle', 'shotgun'], hp: 100 });
      }, update(m) {
        if (alive(m.d.enemies) > 0) return false;
        if (m.d.wave >= 2) return true;
        m.d.wave++;
        const q = W.poi.portPlaza;
        wolves(m, q.x, q.y, 8, { d0: 200, d1: 460, weapons: ['rifle', 'mg', 'shotgun'], hp: 110 });
        G.toast('גל 2!');
        return false;
      } },
      { cut: [
        ['fox', 'אתה עקשן, לוקו. אבל אני תמיד יוצא מהדלת האחורית.'],
        ['menman', 'המסוק! הוא ממריא מהיאכטה!'],
        ['juju', 'המטול, לוקו! עכשיו!'],
      ] },
      { cp: true, obj: () => G.heli && G.heli.alive ? 'הפילו את המסוק של השועל' : '', start(m, restored) {
        setCrew(['S', 'menman', 'juju'], 'here');
        if (restored) G.place(W.poi.portPlaza.x, W.poi.portPlaza.y - 120);
        G.noPolice = true; setWanted(0);
        const r = G.inv.rpg; if (r) { r.owned = true; r.ammo = Math.max(r.ammo || 0, 12); }
        const b = W.poi.boat;
        G.heli = { x: b.x, y: b.y, a: 0, vx: 0, vy: 0, hp: 1900, maxhp: 1900, armor: 0, alive: true, cool: 2.5, rot: 0, ang: 0, leave: false, boss: true, label: 'השועל', color: '#7a3410', name: 'השועל' };
        G.boss = G.heli;
        m.d.dropT = 6; m.d.enemies = [];
        G.toast(G.touch ? 'החלף נשק למטול (כפתור הנשקים) וכוון על המסוק' : 'מטול: מקש 8 · כוון על המסוק');
      }, update(m, dt) {
        const hl = G.heli;
        if (!hl) return true; // it fell into the water and blew up
        if (!hl.alive) return false;
        m.d.dropT -= dt;
        if (m.d.dropT <= 0) {
          m.d.dropT = rand(5, 7);
          const p = G.player, q = p.inCar || p;
          throwMolotov({ x: hl.x, y: hl.y, team: 'wolf', alive: true }, q.x + rand(-50, 50), q.y + rand(-50, 50));
        }
        return false;
      } },
      { start() { G.boss = null; G.heli = null; G.noPolice = true; setCrew(['S', 'menman', 'juju'], 'here'); }, cut: [
        ['narrator', 'המסוק נופל למים. היאכטה בוערת. והשועל — השועל לא יוצא מהדלת האחורית.'],
        ['menman', 'נגמר. באמת נגמר?'],
        ['S', 'הזאבים בלי ראש. הנשק אצלנו. והמשטרה... תלוי ברונית.'],
        ['ronit', 'הנמל שלכם, לוקו. העסקה של S עומדת. אבל תזכור — אני עדיין שוטרת.'],
        ['loko', 'ואני עדיין לוקו.'],
        ['juju', 'אז מה עכשיו?'],
        ['loko', 'עכשיו? עכשיו העיר שלנו. בואו נלך לאכול.'],
      ] },
    ],
    steps: [['סע לנמל', 'המסחרית השחורה מחכה מול המוסך. הרציף בדרום העיר.'],
      ['נקה את הרציף — 2 גלים', 'הזאבים מחכים בין המכולות. הגל השני חזק יותר: מקלעים ורובים.'],
      ['הפל את המסוק', 'המסוק מסתובב סביבך ויורה. החלף למטול וכוון עליו — כל טיל מוריד הרבה. זוז כשהוא זורק בקבוקי תבערה.']],
    done() {
      G.noPolice = false; G.heli = null; G.boss = null; setCrew([]);
      for (const k of WEAP_ORDER) if (G.inv[k] && G.inv[k].owned) G.inv[k].ammo += WEAP[k].mag * 3;
      G.persist();
      setTimeout(() => G.banner('סוף מערכה 3', 'השועל נפל, והעיר שלכם. מערכה 4 בדרך.', 7), 3600);
    },
  },
];

MISSIONS.push(...ACT3);
