'use strict';
/* story4.js — מערכה 4 (פרקים 23–30): ראש העיר אבנר גל וחברת האבטחה חוסן */

/* ---------- new people ---------- */
Object.assign(CHAR, {
  mayor: { name: 'ראש העיר אבנר גל', color: '#ffd9a0' },
  acc: { name: 'רואה החשבון', color: '#b9c4d0' },
});
Object.assign(SKINS, {
  mayor: { shirt: '#20304f', pants: '#20304f', skin: '#e6c09e', hair: '#9a9a9a', hatType: 'slick', chain: false },
  acc: { shirt: '#d9dde2', pants: '#4a4f57', skin: '#e2bd9a', hair: '#3a2a1a', hatType: 'bald', glasses: true },
});
Object.assign(Voice.P, { mayor: { pitch: 0.75, rate: 0.92 }, acc: { pitch: 1.1, rate: 1.15 } });

/* ---------- helpers ---------- */
const HOSEN = { team: 'hosen', skin: SKINS.swat };
function hosen(m, cx, cy, n, o = {}) { squad(m, cx, cy, n, Object.assign({ weapons: ['rifle', 'uzi', 'shotgun'], hp: 105 }, HOSEN, o)); }
function hosenCar(m, n, o = {}) {
  const s = roadSpawn(o.min || 500, o.max || 950, true);
  if (!s) return null;
  return gangCar(m, 'swat', s.x, s.y, s.a, n, Object.assign({ color: '#1d2126', weapons: ['rifle', 'uzi'] }, HOSEN));
}
function act4Places() {
  const w = blockMid('6,0');
  W.poi.wash = { x: w.x, y: w.b.y + w.b.h - 40 };
  const a = nodePos(3, 2);
  W.poi.accHome = freeSpot(a.x + 90, a.y + 90, 20);
  W.poi.safehouse = freeSpot(blockMid('0,4').x, blockMid('0,4').y, 30);
  W.poi.rally = freeSpot(blockMid('3,4').x, blockMid('3,4').y, 30);
  W.poi.hosenHQ = freeSpot(blockMid('3,0').x, blockMid('3,0').y, 30);
}

const ACT4 = [
  {
    title: 'עיר חדשה', sub: 'פרק 23 — מערכה 4', reward: 38000,
    stages: [
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['narrator', 'חודש בלי מלחמות. הנמל שלנו, המועדון מלא, ומנמן קנה מכונת אספרסו.'],
        ['mayor', 'תושבי נווה זהב. אני מכריז היום מלחמה על הכנופיה של לוקו. חברת האבטחה חוסן תעזור למשטרה להחזיר את הסדר לרחובות.'],
        ['S', 'ראש העיר, אבנר גל. הוא היה השותף השקט של הברון, ואחר כך של השועל. עכשיו כשהם מתים — הוא צריך מישהו להאשים.'],
        ['juju', 'ובעוד חודש יש בחירות. אין דבר יותר טוב לקמפיין מאויב.'],
        ['menman', 'רגע, רגע. מתקשרים מהשטיפה שלי... אנשים בשחור עם קסדות! הם הורסים לי את המקום!'],
      ] },
      { cp: true, obj: 'סעו לשטיפת המכוניות של מנמן', start(m) {
        setCrew(['menman', 'juju'], 'garage');
        const p = W.poi.garageCar; mCar('suv', p.x, p.y, p.a, { color: '#222' });
        m.marker = { ...W.poi.wash, r: 80 };
      }, update: () => near(W.poi.wash.x, W.poi.wash.y, 200) },
      { cp: true, obj: m => `גרשו את חוסן מהשטיפה — גל ${m.d.wave}/2 (${alive(m.d.enemies)})`, start(m, restored) {
        setCrew(['menman', 'juju'], 'here');
        if (restored) G.place(W.poi.wash.x, W.poi.wash.y + 60);
        G.noPolice = true; setWanted(0);
        m.d.enemies = []; m.d.wave = 1;
        hosen(m, W.poi.wash.x, W.poi.wash.y, 6, { d0: 120, d1: 340 });
        G.radio('juju', 'הם עם קסדות ואפודי מגן. תכוונו לראש, או תשתמשו ברימונים.');
      }, update(m) {
        if (alive(m.d.enemies) > 0) return false;
        if (m.d.wave >= 2) return true;
        m.d.wave++;
        hosen(m, W.poi.wash.x, W.poi.wash.y, 4, { d0: 360, d1: 600 });
        hosenCar(m, 3);
        G.toast('גל 2!');
        return false;
      } },
      { cp: true, obj: () => G.wanted > 0 ? 'ברחו מהמשטרה וחזרו למוסך' : 'חזרו למוסך', start(m, restored) {
        setCrew(['menman', 'juju'], 'here');
        if (restored) G.place(W.poi.wash.x, W.poi.wash.y + 60);
        someCar(G.player.x, G.player.y, 'suv', '#222');
        G.noPolice = false; G.julock = true; setWanted(3);
        G.radio('menman', 'שוטרים אמיתיים בדרך. ראש העיר רוצה שיראו אותנו בטלוויזיה בורחים.');
        m.marker = { ...W.poi.garage, r: 60 };
      }, update: () => G.wanted === 0 && near(W.poi.garage.x, W.poi.garage.y, 90) },
      { start() { G.julock = false; setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['ronit', 'לוקו. השעו אותי. ראש העיר רוצה את הראש שלכם, ואני כבר לא יכולה לעזור.'],
        ['loko', 'אז מי עוזר לנו?'],
        ['ronit', 'רק הוכחות. אם יש הוכחות נגדו — הפרקליטות תיקח את זה מכאן, והוא לא יכול לעצור אותם.'],
        ['S', 'כל קמפיין בחירות צריך כסף. ואני יודע בדיוק איפה הכסף שלו נוסע מחר בבוקר.'],
      ] },
    ],
    steps: [['סע לשטיפה', 'הג׳יפ השחור מחכה מול המוסך. השטיפה בתחנת הדלק בצפון־מזרח.'],
      ['גרש את חוסן — 2 גלים', 'הם עם שריון. רימונים ובקבוקי תבערה עובדים טוב. בגל השני מגיע רכב משוריין.'],
      ['ברח וחזור למוסך', 'הפעם ג׳וג׳ו לא יכול להתקשר לאף אחד. אבד אותם בכוחות עצמך.']],
    done() { G.julock = false; G.noPolice = false; setCrew([]); },
  },
  {
    title: 'כסף של קמפיין', sub: 'פרק 24', reward: 45000,
    stages: [
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['S', 'משאית משוריינת של חוסן. כל בוקר היא אוספת תרומות לקמפיין ומסתובבת בעיר.'],
        ['juju', 'תרומות במזומן, בשקים, בלי קבלות. אני כמעט מעריך אותו.'],
        ['menman', 'ואם ניקח את הכסף — הוא לא יכול ללכת למשטרה. כי אז הוא צריך להסביר מאיפה הוא בא.'],
        ['loko', 'אני אוהב תוכניות שבהן הצד השני לא יכול להתלונן.'],
      ] },
      { cp: true, obj: m => m.d.truck ? `עצרו את המשאית המשוריינת (${Math.max(0, Math.round(m.d.truck.hp / m.d.truck.maxhp * 100))}%)` : '', start(m, restored) {
        setCrew(['juju'], 'garage');
        if (restored) G.place(W.poi.garage.x, W.poi.garage.y);
        const p = W.poi.garageCar; mCar('muscle', p.x, p.y, p.a, { color: '#b0121b' });
        const t = routeCar('truck', [[2, 2], [3, 2], [4, 2], [5, 2], [5, 3], [4, 3], [3, 3], [2, 3]], { color: '#2a2d33', speed: 190, noExplode: true });
        t.maxhp = t.hp = 900; routeGo(t);
        const d = enemy(t.x, t.y, Object.assign({ weapon: 'rifle', hp: 110, maxhp: 110 }, HOSEN)); enterCar(d, t);
        const e = mCar('swat', t.x - 110, t.y, t.a, { ai: { mode: 'follow', lead: t } });
        m.d.enemies = [d];
        for (let k = 0; k < 2; k++) { const g = enemy(e.x, e.y, Object.assign({ weapon: 'uzi', hp: 105, maxhp: 105 }, HOSEN)); enterCar(g, e, k === 0); m.d.enemies.push(g); }
        m.d.truck = t; m.d.esc = e; m.d.chase = d;
        G.radio('S', 'המשאית יוצאת עכשיו מהמרכז. ג׳יפ של חוסן נוסע מאחוריה.');
      }, update(m) {
        const t = m.d.truck;
        if (dist(G.player.x, G.player.y, t.x, t.y) > 2800) { MS.fail('המשאית התרחקה מדי'); return false; }
        return t.disabled;
      } },
      { obj: m => `חסלו את השומרים (${alive(m.d.enemies)})`, start(m) {
        const t = m.d.truck;
        t.ai = { mode: 'park' }; m.d.chase = null;
        G.banner('המשאית עצרה!', '');
        for (const o of carOccupants(t)) { leaveCarInstant(o); o.aggro = true; o.ctrl = 'combat'; }
        if (m.d.esc && !m.d.esc.wreck) dismount(m.d.esc);
        for (let k = 0; k < 2; k++) m.d.enemies.push(enemy(t.x - Math.cos(t.a) * 70 + rand(-20, 20), t.y - Math.sin(t.a) * 70 + rand(-20, 20), Object.assign({ weapon: 'shotgun', hp: 105, maxhp: 105 }, HOSEN)));
      }, update: m => alive(m.d.enemies) === 0 },
      { obj: m => `אספו את שקי הכסף (${m.d.bags}/3)`, start(m) {
        const t = m.d.truck; m.d.bags = 0;
        for (let k = 0; k < 3; k++) {
          addPickup(t.x - Math.cos(t.a) * 70 + (k - 1) * 24, t.y - Math.sin(t.a) * 70 + (k - 1) * 12, 'bag');
          G.pickups[G.pickups.length - 1].onPick = () => { m.d.bags++; };
        }
      }, update: m => m.d.bags >= 3 },
      { cp: true, obj: () => G.wanted > 0 ? 'ברחו מהמשטרה עם הכסף' : 'הביאו את הכסף למוסך', start(m, restored) {
        setCrew(['juju'], 'here');
        if (restored) { const t = m.d.truck; G.place(t ? t.x + 60 : 2600, t ? t.y + 60 : 1400); }
        someCar(G.player.x, G.player.y, 'muscle', '#b0121b');
        G.julock = true; setWanted(3);
        G.radio('juju', 'יש לנו את הכסף! עכשיו רק לא להיתפס עם שלושה שקים של ראש העיר.');
        m.marker = { ...W.poi.garage, r: 60 };
      }, update: () => G.wanted === 0 && near(W.poi.garage.x, W.poi.garage.y, 90) },
      { start() { G.julock = false; setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['menman', 'שלושה שקים. ספרתי פעמיים. פעם אחת בשביל הכיף.'],
        ['S', 'יש פה גם פנקס. שמות, תאריכים, סכומים. כתב יד מסודר מאוד.'],
        ['juju', 'זה הכתב של רואה החשבון שלו. בן אדם שרושם הכל — זה עד.'],
        ['S', 'ועד צריך שמירה. אם ראש העיר יגלה שהפנקס אצלנו — רואה החשבון לא יגיע לסוף השבוע.'],
      ] },
    ],
    steps: [['עצור את המשאית המשוריינת', 'המאסל האדומה מחכה מול המוסך. המשאית נוסעת במעגל במרכז העיר — ירה בה או התנגש בה עד שהמד מגיע ל־0%.'],
      ['חסל את השומרים', 'הם יוצאים מהמשאית ומהג׳יפ.'],
      ['אסוף את הכסף', 'שלושה שקים ליד המשאית.'],
      ['ברח וחזור למוסך', 'שלושה כוכבים. אבד אותם וחזור למוסך.']],
    done() { G.julock = false; setCrew([]); },
  },
  {
    title: 'העד', sub: 'פרק 25', reward: 40000,
    stages: [
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['S', 'רואה החשבון גר במרכז העיר. הוא מפחד, והוא מוכן לדבר — אבל רק עם רונית.'],
        ['juju', 'לרונית יש דירת מבטחים במערב, בחניון הישן. תביא אותו לשם.'],
        ['menman', 'ותיסע מהר. חוסן מקשיבים לכל הטלפונים בעיר.'],
      ] },
      { cp: true, obj: () => G.player.inCar ? 'סעו לבית של רואה החשבון' : 'סעו ברכב לבית של רואה החשבון', start(m) {
        setCrew([], null);
        const p = W.poi.garageCar; mCar('sedan', p.x, p.y, p.a, { color: '#3f6b3f' });
        const q = W.poi.accHome;
        m.d.acc = mkHuman({ x: q.x, y: q.y, team: 'civ', ctrl: 'static', mission: true, skin: SKINS.acc, name: 'רואה החשבון', hp: 160, maxhp: 160 });
        m.marker = { x: q.x, y: q.y, r: 50 };
      }, update(m) {
        const a = m.d.acc, c = G.player.inCar;
        if (!a.alive) { MS.fail('רואה החשבון נהרג'); return false; }
        if (!near(a.x, a.y, 150)) return false;
        if (!c) { G.prompt('צריך רכב כדי לקחת אותו'); return false; }
        if (enterCar(a, c, false) === false) { G.prompt('אין מקום ברכב'); return false; }
        return true;
      } },
      { cp: true, obj: () => 'הביאו את רואה החשבון לדירת המבטחים', start(m, restored) {
        setCrew([], null);
        if (restored || !m.d.acc || !m.d.acc.alive) {
          const q = W.poi.accHome; G.place(q.x + 60, q.y + 40);
          const c = mCar('sedan', q.x + 60, q.y + 40, 0, { color: '#3f6b3f' }); enterCar(G.player, c);
          m.d.acc = mkHuman({ x: q.x, y: q.y, team: 'civ', ctrl: 'static', mission: true, skin: SKINS.acc, name: 'רואה החשבון', hp: 160, maxhp: 160 });
          enterCar(m.d.acc, c, false);
        }
        m.d.enemies = []; m.d.carT = 4; m.d.cars = 0;
        G.radio('acc', 'הם יודעים. הם תמיד יודעים. סע, סע!');
        m.marker = { ...W.poi.safehouse, r: 70 };
      }, update(m, dt) {
        const a = m.d.acc;
        if (!a.alive) { MS.fail('רואה החשבון נהרג'); return false; }
        m.d.carT -= dt;
        if (m.d.carT <= 0 && m.d.cars < 3) { m.d.cars++; m.d.carT = 18; hosenCar(m, 3, { min: 450, max: 800 }); G.toast('חוסן מאחוריך!'); }
        if (!a.inCar && !G.player.inCar) { G.prompt('תחזיר אותו לרכב'); }
        if (!a.inCar && G.player.inCar && dist(a.x, a.y, G.player.inCar.x, G.player.inCar.y) < 90) enterCar(a, G.player.inCar, false);
        return a.inCar && near(W.poi.safehouse.x, W.poi.safehouse.y, 140);
      } },
      { start(m) { const a = m.d.acc; if (a && a.inCar) leaveCarInstant(a); setCrew([], null); }, cut: [
        ['ronit', 'אתה בסדר? אתה בטוח עכשיו. אף אחד לא יודע על המקום הזה.'],
        ['acc', 'כל שקל שהוא לקח רשום אצלי. כל שוחד, כל מכרז. עשר שנים.'],
        ['acc', 'אבל אני מכיר את עורכי הדין שלו. בלי הקול של ראש העיר עצמו — הם יגידו שהמצאתי הכל.'],
        ['ronit', 'אז צריך את הקול שלו. הקלטה.'],
        ['loko', 'איפה הוא מדבר בחופשיות?'],
        ['acc', 'ביום חמישי יש לו פגישה בחדר הפרטי בקזינו. עם המשקיעים של פרויקט הנמל.'],
        ['loko', 'בקזינו? יש לנו חלק בקזינו הזה.'],
      ] },
    ],
    steps: [['קח את רואה החשבון', 'סע ברכב עד אליו, והוא נכנס לבד. הבית במרכז העיר.'],
      ['הבא אותו לדירת המבטחים', 'הג׳יפים של חוסן ירדפו אחריך. אל תעצור — הוא איתך ברכב.']],
    done() { setCrew([]); },
  },
  {
    title: 'האוזן', sub: 'פרק 26', reward: 42000,
    stages: [
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['S', 'הפגישה בחדר הפרטי של הקזינו, הלילה. שומרים של חוסן בכל פינה.'],
        ['juju', 'הבאתי מיקרופון קטן. שמים אותו מתחת לשולחן הרולטה, ויוצאים.'],
        ['menman', 'בשקט, לוקו. אני יודע שזה קשה לך.'],
        ['loko', 'אני יכול להיות שקט.'],
        ['menman', 'פעם אחת ראיתי אותך שקט. ישנת.'],
      ] },
      { cp: true, obj: 'סעו לקזינו המרינה', start(m) {
        setCrew([], null);
        const p = W.poi.garageCar; mCar('sedan', p.x, p.y, p.a, { color: '#333' });
        m.marker = { ...W.poi.casinoDoor, r: 70 };
      }, update: () => near(W.poi.casinoDoor.x, W.poi.casinoDoor.y, 140) },
      { cp: true, obj: m => m.d.seen ? 'ראו אותך! שים את המיקרופון בכל זאת' : 'שימו את המיקרופון מתחת לשולחן — בלי שיראו אתכם', start(m, restored) {
        setCrew([], null);
        if (restored) G.place(W.poi.casinoDoor.x, W.poi.casinoDoor.y + 40);
        G.noPolice = true;
        m.d.enemies = []; m.d.seen = false;
        const c = W.poi.casino;
        const posts = [[-160, -20], [160, -20], [-90, 60], [100, 70], [0, -80], [-200, 90]];
        posts.forEach(([dx, dy], k) => { const q = freeSpot(c.x + dx, c.y + dy, 14); m.d.enemies.push(enemy(q.x, q.y, Object.assign({ weapon: k % 2 ? 'uzi' : 'pistol', hp: 100, maxhp: 100, aggro: false, home: { x: q.x, y: q.y }, a: rand(0, TAU) }, HOSEN))); });
        m.marker = { x: c.x, y: c.y - 46, r: 26 };
      }, update(m, dt) {
        if (lookouts(m, dt, m.d.enemies, 190) && !m.d.seen) { m.d.seen = true; G.banner('ראו אותך!', 'שים את המיקרופון ותצא משם'); }
        const c = W.poi.casino;
        return holdAt(m, dt, c.x, c.y - 46, 60, 1.6, 'שים מיקרופון');
      } },
      { cp: true, obj: () => G.wanted > 0 ? 'ברחו מהמשטרה' : 'התרחקו מהקזינו וחזרו למוסך', start(m, restored) {
        G.toast('המיקרופון במקום'); Snd.pick();
        if (restored) G.place(W.poi.casinoDoor.x, W.poi.casinoDoor.y + 40);
        G.noPolice = false;
        if (m.d.seen) setWanted(2);
        m.marker = { ...W.poi.garage, r: 60 };
      }, update: () => G.wanted === 0 && near(W.poi.garage.x, W.poi.garage.y, 90) },
      { start() { G.noPolice = false; setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['narrator', 'הקלטה. יום חמישי, אחת עשרה בלילה. החדר הפרטי בקזינו.'],
        ['mayor', 'אחרי הבחירות הנמל עובר אליכם. מלון, מרינה, הכל. אני חותם על המכרז ביום ראשון.'],
        ['mayor', 'והכנופיה של לוקו? אל תדאגו. חוסן יטפלו בהם. בכלא או בקבר — לא אכפת לי איפה.'],
        ['S', 'יש לנו אותו. בקול שלו.'],
        ['juju', 'ויש בעיה. מנמן לא חזר מהקזינו. הוא היה אמור לחכות במכונית.'],
        ['mayor', 'לוקו. החבר שלך עם השרשרת אצלנו. תביא לי את ההקלטה לרציף בנמל — ותקבל אותו בחזרה. בערך.'],
      ] },
    ],
    steps: [['סע לקזינו', 'המכונית האפורה מחכה מול המוסך. הקזינו במזרח העיר.'],
      ['שים את המיקרופון', 'השומרים מסתכלים רק קדימה. עבור מאחוריהם עד לשולחן והחזק את הכפתור הצהוב (E).'],
      ['חזור למוסך', 'אם ראו אותך — אבד את המשטרה קודם.']],
    done() { G.noPolice = false; setCrew([]); },
  },
  {
    title: 'מנמן', sub: 'פרק 27', reward: 48000,
    stages: [
      { start() { setCrew(['S', 'juju'], 'garage'); }, cut: [
        ['S', 'הוא לא יחזיר את מנמן. ברגע שההקלטה אצלו — שניכם בים.'],
        ['loko', 'אני יודע. אז אני מביא לו העתק. ואת המקור אתה שולח לרונית.'],
        ['juju', 'אני מכסה אותך מהמכולות עם רובה צלפים. אם משהו זז לא נכון — אני יורה.'],
      ] },
      { cp: true, obj: 'סעו לרציף בנמל', start(m) {
        setCrew(['juju'], 'garage');
        const p = W.poi.garageCar; mCar('suv', p.x, p.y, p.a, { color: '#222' });
        m.marker = { ...W.poi.portPlaza, r: 90 };
      }, update: () => near(W.poi.portPlaza.x, W.poi.portPlaza.y, 220) },
      { cut: [
        ['mayor', 'הנה הוא. גיבור השכונה. תן את ההקלטה.'],
        ['loko', 'קודם מנמן.'],
        ['mayor', 'בסדר. ...אתם יודעים מה לעשות.'],
        ['juju', 'לוקו, זה מארב! הם מכניסים את מנמן למסחרית!'],
      ] },
      { cp: true, obj: m => m.d.van && !m.d.van.disabled ? `עצרו את המסחרית עם מנמן (${Math.max(0, Math.round(m.d.van.hp / m.d.van.maxhp * 100))}%)` : '', start(m, restored) {
        setCrew(['juju'], 'here');
        if (restored) G.place(W.poi.portPlaza.x, W.poi.portPlaza.y - 120);
        G.noPolice = true;
        someCar(G.player.x, G.player.y, 'suv', '#222');
        m.d.enemies = [];
        hosen(m, W.poi.portPlaza.x, W.poi.portPlaza.y, 4, { d0: 200, d1: 400 });
        const s = roadSpawn(300, 600, false) || { x: W.poi.portPlaza.x + 200, y: W.poi.portPlaza.y - 300, a: 0 };
        const v = fleeCar('van', s.x, s.y, s.a, { color: '#1d2126', speed: 280, noExplode: true });
        v.maxhp = v.hp = 420;
        const d = enemy(v.x, v.y, Object.assign({ weapon: 'rifle', hp: 110, maxhp: 110 }, HOSEN)); enterCar(d, v);
        const mm = freeHuman(v.x, v.y, SKINS.menman, 'מנמן'); enterCar(mm, v, false);
        m.d.van = v; m.d.mm = mm; m.d.chase = d; m.d.enemies.push(d);
      }, update(m) {
        if (tooFar(m.d.chase, 'המסחרית ברחה עם מנמן', 2300)) return false;
        return m.d.van.disabled || !m.d.chase.alive;
      } },
      { obj: m => alive(m.d.enemies) ? `חסלו את אנשי חוסן — בלי לפגוע במנמן (${alive(m.d.enemies)})` : 'שחררו את מנמן', start(m) {
        const v = m.d.van; v.ai = { mode: 'park' }; m.d.chase = null;
        for (const o of carOccupants(v)) { leaveCarInstant(o); if (o !== m.d.mm) { o.aggro = true; o.ctrl = 'combat'; } }
        for (let k = 0; k < 2; k++) m.d.enemies.push(enemy(v.x + rand(-60, 60), v.y + rand(-60, 60), Object.assign({ weapon: 'shotgun', hp: 105, maxhp: 105 }, HOSEN)));
      }, update(m, dt) {
        if (!m.d.mm.alive) { MS.fail('מנמן נפגע'); return false; }
        if (alive(m.d.enemies) > 0) return false;
        m.marker = { x: m.d.mm.x, y: m.d.mm.y, r: 26 };
        return holdAt(m, dt, m.d.mm.x, m.d.mm.y, 60, 1.0, 'שחרר את מנמן');
      } },
      { start(m) { if (m.d.mm) { m.d.mm.alive = false; m.d.mm.gone = true; } setCrew(['S', 'menman', 'juju'], 'here'); }, cut: [
        ['menman', 'לקח לכם המון זמן. הם האכילו אותי רק לחם יבש.'],
        ['loko', 'אתה בסדר?'],
        ['menman', 'לא. אבל שמעתי אותם מדברים. הבסיס של חוסן בחניון בצפון. ושם יש את כל ההוראות של ראש העיר — כתובות, חתומות.'],
        ['S', 'ההקלטה כבר אצל רונית. עם ההוראות החתומות — אין לו לאן לברוח.'],
      ] },
    ],
    steps: [['סע לרציף', 'הג׳יפ השחור מחכה מול המוסך. הרציף בדרום העיר.'],
      ['עצור את המסחרית', 'המסחרית השחורה בורחת עם מנמן. ירה בה או התנגש בה עד שהיא עוצרת.'],
      ['שחרר את מנמן', 'חסל את אנשי חוסן בזהירות, ואז החזק את הכפתור הצהוב (E) ליד מנמן.']],
    done() { G.noPolice = false; setCrew([]); },
  },
  {
    title: 'צלפים', sub: 'פרק 28', reward: 45000,
    stages: [
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['S', 'ראש העיר מבין שהוא מפסיד. הערב יש עצרת בחירות בפארק של המועמדת נגדו, ודנה מופיעה שם.'],
        ['juju', 'שמעתי ברדיו של חוסן: ארבעה צלפים מסביב לפארק. הם רוצים בלגן, יריות, פחד. שיגידו שזה אנחנו.'],
        ['loko', 'אז אנחנו נהיה שם קודם.'],
        ['juju', 'קח את רובה הצלפים שלי. מרחוק הוא עושה את כל העבודה.'],
      ] },
      { cp: true, obj: 'סעו לפארק', start(m) {
        setCrew(['juju'], 'garage');
        const p = W.poi.garageCar; mCar('sport', p.x, p.y, p.a, { color: '#2a8cff' });
        const r = G.inv.sniper; if (r) { r.owned = true; r.ammo = Math.max(r.ammo || 0, 25); }
        m.marker = { ...W.poi.rally, r: 90 };
      }, update: () => near(W.poi.rally.x, W.poi.rally.y, 260) },
      { cp: true, obj: m => `חסלו את הצלפים לפני שהם יורים (${alive(m.d.snipers)}/4 · ${Math.ceil(Math.max(0, m.d.left))} שנ׳)`, start(m, restored) {
        setCrew(['juju'], 'here');
        if (restored) G.place(W.poi.rally.x, W.poi.rally.y + 60);
        const r = G.inv.sniper; if (r) { r.owned = true; r.ammo = Math.max(r.ammo || 0, 25); }
        G.noPolice = true;
        const c = W.poi.rally;
        m.d.crowd = [];
        for (let k = 0; k < 10; k++) { const q = freeSpot(c.x + rand(-110, 110), c.y + rand(-70, 70), 12); const h = mkHuman({ x: q.x, y: q.y, team: 'civ', ctrl: 'static', mission: true, a: rand(0, TAU), skin: civSkin() }); m.d.crowd.push(h); }
        m.d.snipers = []; m.d.enemies = m.d.snipers; m.d.left = 120;
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI / 2 + 0.6, q = freeSpot(c.x + Math.cos(a) * 640, c.y + Math.sin(a) * 520, 16);
          m.d.snipers.push(enemy(q.x, q.y, Object.assign({ weapon: 'rifle', hp: 90, maxhp: 90, aggro: false, home: { x: q.x, y: q.y }, a: Math.atan2(c.y - q.y, c.x - q.x) }, HOSEN)));
        }
        G.radio('juju', 'ארבעה צלפים, אחד בכל כיוון. החץ האדום מראה לך את הקרוב.');
      }, update(m, dt) {
        m.d.left -= dt;
        if (m.d.left <= 0) { MS.fail('הצלפים ירו על הקהל'); return false; }
        const p = G.player, q = p.inCar || p;
        let best = null, bd = 1e9;
        for (const e of m.d.snipers) if (e.alive) { const d = dist(q.x, q.y, e.x, e.y); if (d < bd) { bd = d; best = e; } }
        m.d.chase = best;
        return !best;
      } },
      { cp: true, obj: m => `הגנו על העצרת (${alive(m.d.enemies)} אויבים)`, start(m, restored) {
        setCrew(['S', 'menman', 'juju'], 'here');
        if (restored) G.place(W.poi.rally.x, W.poi.rally.y + 60);
        G.noPolice = true; m.d.chase = null; m.d.enemies = [];
        hosen(m, W.poi.rally.x, W.poi.rally.y, 6, { d0: 380, d1: 620 });
        hosenCar(m, 3);
        G.radio('S', 'בלי הצלפים הם שולחים את כולם. הגענו — אנחנו איתך.');
      }, update: m => alive(m.d.enemies) === 0 },
      { start() { setCrew(['S', 'menman', 'juju'], 'here'); }, cut: [
        ['dana', 'לוקו! ראיתי הכל מהבמה. אתם... הצלתם את כולם.'],
        ['menman', 'וגם צולמנו. עשרים טלפונים צילמו אותנו עוצרים את חוסן.'],
        ['S', 'מחר כל העיר תדע מי ירה ומי עצר. ראש העיר בנה את כל הקמפיין על פחד מאיתנו.'],
        ['loko', 'אז נגמר לו הקמפיין.'],
      ] },
    ],
    steps: [['סע לפארק', 'הספורט הכחולה מחכה מול המוסך. רובה צלפים כבר אצלך (מקש 6). הפארק בדרום העיר.'],
      ['חסל את ארבעת הצלפים', 'יש לך שתי דקות. החץ האדום מראה את הצלף הקרוב. רובה הצלפים פוגע מרחוק בירייה אחת.'],
      ['הגן על העצרת', 'חוסן שולחים את כולם. S, מנמן וג׳וג׳ו לצידך.']],
    done() { G.noPolice = false; setCrew([]); },
  },
  {
    title: 'הבסיס', sub: 'פרק 29', reward: 55000,
    stages: [
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['S', 'הבסיס של חוסן בחניון בצפון. ההוראות של ראש העיר בכספת, במשרד של המפקד.'],
        ['menman', 'כמה אנשים יש שם?'],
        ['juju', 'כל מי שנשאר להם. והם יודעים שאנחנו באים.'],
        ['loko', 'טוב. שלא יגידו שלא הזהרנו.'],
      ] },
      { cp: true, obj: 'סעו עם כולם לבסיס של חוסן', start(m) {
        setCrew(['S', 'menman', 'juju'], 'garage');
        const p = W.poi.garageCar; mCar('van', p.x, p.y, p.a, { color: '#222', boost: 1.1 });
        m.marker = { ...W.poi.hosenHQ, r: 90 };
      }, update: () => near(W.poi.hosenHQ.x, W.poi.hosenHQ.y, 320) },
      { cp: true, obj: m => `פרצו לבסיס — גל ${m.d.wave}/3 (${alive(m.d.enemies)})`, start(m, restored) {
        setCrew(['S', 'menman', 'juju'], 'here');
        if (restored) G.place(W.poi.hosenHQ.x, W.poi.hosenHQ.y + 280);
        G.noPolice = true; setWanted(0);
        m.d.enemies = []; m.d.wave = 1;
        hosen(m, W.poi.hosenHQ.x, W.poi.hosenHQ.y, 7, { d0: 60, d1: 260 });
      }, update(m) {
        if (alive(m.d.enemies) > 0) return false;
        if (m.d.wave >= 3) return true;
        m.d.wave++;
        const q = W.poi.hosenHQ;
        if (m.d.wave === 2) { hosen(m, q.x, q.y, 6, { d0: 300, d1: 560, weapons: ['rifle', 'mg'] }); hosenCar(m, 3); }
        else { hosen(m, q.x, q.y, 8, { d0: 200, d1: 520, weapons: ['rifle', 'mg', 'shotgun'], hp: 120 }); hosenCar(m, 3); hosenCar(m, 3); }
        G.toast(`גל ${m.d.wave}!`);
        return false;
      } },
      { cp: true, obj: m => alive(m.d.enemies) ? `פתחו את הכספת — ותחזיקו מעמד (${alive(m.d.enemies)} בדרך)` : 'פתחו את הכספת', start(m, restored) {
        setCrew(['S', 'menman', 'juju'], 'here');
        if (restored) G.place(W.poi.hosenHQ.x, W.poi.hosenHQ.y + 80);
        G.noPolice = true;
        m.d.enemies = []; m.d.safe = 0;
        hosenCar(m, 3, { min: 600, max: 1000 });
        m.marker = { ...W.poi.hosenHQ, r: 30 };
        G.radio('S', 'הכספת לוקחת זמן. כל פעם שאתה עוזב אותה — ההתקדמות יורדת. אנחנו מכסים אותך.');
      }, update(m, dt) {
        const q = W.poi.hosenHQ, p = G.player;
        if (!p.inCar && dist(p.x, p.y, q.x, q.y) < 60) {
          G.offer('פתח את הכספת', 'KeyE', 7);
          G.prompt(G.touch ? 'החזק את הכפתור הצהוב — פותחים את הכספת' : 'החזק E — פותחים את הכספת');
          if (Input.down('KeyE')) m.d.safe += dt; else m.d.safe = Math.max(0, m.d.safe - dt * 0.5);
          G.progress(m.d.safe / 6);
        }
        return m.d.safe >= 6;
      } },
      { start() { setCrew(['S', 'menman', 'juju'], 'here'); }, cut: [
        ['juju', 'הוראות. חתומות. כתובות של אנשים, שמות של שוטרים, וסכומים.'],
        ['S', 'ההקלטה, הפנקס, וזה. ראש העיר גמור.'],
        ['ronit', 'לוקו. הפרקליטות הוציאה צו מעצר נגד אבנר גל. אבל מישהו הדליף לו — הוא בורח עכשיו מהעירייה.'],
        ['loko', 'לאן?'],
        ['ronit', 'לנמל. סירה מחכה לו. אם הוא יוצא מהמים הטריטוריאליים — הוא חופשי.'],
      ] },
    ],
    steps: [['סע לבסיס של חוסן', 'המסחרית השחורה מחכה מול המוסך. הבסיס בחניון בצפון העיר.'],
      ['פרוץ לבסיס — 3 גלים', 'הם עם מקלעים ושריון. רימונים, מטול ובקבוקי תבערה עוזרים.'],
      ['פתח את הכספת', 'עמוד ליד הכספת והחזק את הכפתור הצהוב (E) עד שהפס מתמלא. אם אתה עוזב — הפס יורד.']],
    done() { G.noPolice = false; setCrew([]); },
  },
  {
    title: 'ראש העיר', sub: 'פרק 30 — סיום מערכה 4', reward: 250000,
    stages: [
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['narrator', 'שש בבוקר. השיירה של ראש העיר יוצאת מהעירייה, ושני ג׳יפים של חוסן סביבה.'],
        ['S', 'יש לך דקה וחצי עד שהוא מגיע לסירה. לא יותר.'],
        ['menman', 'הפעם אני נוהג. לוקו יורה.'],
        ['loko', 'הפעם אני נוהג, ואתה יורה.'],
        ['menman', '...זה מה שאמרתי.'],
      ] },
      { cp: true, obj: m => m.d.limo && !m.d.limo.disabled ? `עצרו את המכונית של ראש העיר (${Math.max(0, Math.round(m.d.limo.hp / m.d.limo.maxhp * 100))}% · ${Math.ceil(Math.max(0, m.d.left))} שנ׳)` : '', start(m, restored) {
        setCrew(['S', 'menman', 'juju'], 'garage');
        if (restored) G.place(W.poi.garage.x, W.poi.garage.y);
        G.noPolice = true; setWanted(0);
        const p = W.poi.garageCar; mCar('muscle', p.x, p.y, p.a, { color: '#111214', boost: 1.12 });
        const s = roadSpawn(500, 800, false) || { x: W.poi.garage.x + 600, y: W.poi.garage.y + 200, a: 0 };
        const c = fleeCar('suv', s.x, s.y, s.a, { color: '#0c0c0e', speed: 300, noExplode: true });
        c.maxhp = c.hp = 700;
        const mayor = freeHuman(c.x, c.y, SKINS.mayor, 'ראש העיר'); mayor.hp = mayor.maxhp = 9999;
        const d = enemy(c.x, c.y, Object.assign({ weapon: 'rifle', hp: 110, maxhp: 110 }, HOSEN));
        enterCar(d, c); enterCar(mayor, c, false);
        m.d.enemies = [d]; let lead = c;
        for (let k = 0; k < 2; k++) {
          const e = mCar('swat', c.x - Math.cos(c.a) * 110 * (k + 1), c.y - Math.sin(c.a) * 110 * (k + 1), c.a, { ai: { mode: 'follow', lead } });
          for (let q = 0; q < 2; q++) { const g = enemy(e.x, e.y, Object.assign({ weapon: q ? 'rifle' : 'uzi', hp: 105, maxhp: 105 }, HOSEN)); enterCar(g, e, q === 0); m.d.enemies.push(g); }
          lead = e;
        }
        m.d.limo = c; m.d.mayor = mayor; m.d.chase = d; m.d.left = 90;
      }, update(m, dt) {
        m.d.left -= dt;
        if (m.d.left <= 0) { MS.fail('ראש העיר הגיע לסירה'); return false; }
        if (tooFar(m.d.chase, 'ראש העיר ברח', 2400)) return false;
        return m.d.limo.disabled || !m.d.chase.alive;
      } },
      { obj: m => alive(m.d.enemies) ? `חסלו את השומרים של ראש העיר (${alive(m.d.enemies)})` : 'תפסו את ראש העיר', start(m) {
        const c = m.d.limo; c.ai = { mode: 'park' }; m.d.chase = null;
        for (const o of carOccupants(c)) { leaveCarInstant(o); if (o !== m.d.mayor) { o.aggro = true; o.ctrl = 'combat'; } }
        for (const e of m.d.enemies) if (e.alive && e.inCar) dismount(e.inCar);
        G.banner('המכונית עצרה!', '');
      }, update(m, dt) {
        if (alive(m.d.enemies) > 0) return false;
        const y = m.d.mayor;
        m.marker = { x: y.x, y: y.y, r: 26 };
        return holdAt(m, dt, y.x, y.y, 60, 1.2, 'תפוס את ראש העיר');
      } },
      { start(m) { G.noPolice = true; setCrew(['S', 'menman', 'juju'], 'here'); }, cut: [
        ['mayor', 'אתה יודע מי אני? אני ראש העיר! אני העיר הזאת!'],
        ['loko', 'כבר לא.'],
        ['narrator', 'ניידת לבנה עוצרת לידם. רונית יוצאת ממנה, עם מדים חדשים.'],
        ['ronit', 'אבנר גל, אתה עצור. על שוחד, הונאה, וקשירת קשר. יש לנו את ההקלטה, את הפנקס ואת ההוראות שלך.'],
        ['mayor', 'אתם לא תוכיחו כלום!'],
        ['ronit', 'רואה החשבון שלך כבר הוכיח. יש לו הרבה מה לספר.'],
        ['ronit', 'ולוקו... ניצב רונית שחר, מפקדת המחוז. מהבוקר.'],
        ['loko', 'מזל טוב. אז עכשיו את הבוסית של כל השוטרים.'],
        ['ronit', 'ושלך, אם לא תיזהר. העיר נקייה יותר הבוקר. תשאירו אותה ככה. לפחות קצת.'],
        ['S', 'לפחות קצת. זה אנחנו יכולים.'],
        ['menman', 'אז מה עכשיו? חופש?'],
        ['loko', 'עכשיו? עכשיו העיר שלנו — באמת. בואו הביתה.'],
      ] },
    ],
    steps: [['עצור את ראש העיר', 'המאסל השחורה מחכה מול המוסך. הג׳יפ השחור בורח לנמל, ושני ג׳יפים של חוסן שומרים עליו. יש לך 90 שניות.'],
      ['תפוס את ראש העיר', 'חסל את השומרים, ואז החזק את הכפתור הצהוב (E) ליד ראש העיר.']],
    done() {
      G.noPolice = false; setCrew([]);
      for (const k of WEAP_ORDER) if (G.inv[k] && G.inv[k].owned) G.inv[k].ammo += WEAP[k].mag * 3;
      G.persist();
      setTimeout(() => G.banner('סוף מערכה 4', 'ראש העיר בכלא, והעיר שלכם. תודה ששיחקת! ממשיכים בעיר החופשית: עבודות, עסקים וחבילות נסתרות.', 8), 3600);
    },
  },
];

MISSIONS.push(...ACT4);
