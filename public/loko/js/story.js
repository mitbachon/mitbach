'use strict';
/* story.js — the gang, portraits, and the six missions of פרק א׳ */

const CHAR = {
  loko: { name: 'לוקו', color: '#ff3b55', role: 'הפסיכופת', desc: 'יצא הרגע מהכלא. לא מפחד מכלום, ולא תמיד יודע מתי לעצור. כשהוא נכנס לטירוף, העולם מאט.' },
  S: { name: 'S', color: '#55a8ff', role: 'המוח', desc: 'מתכנן כל שוד עד השנייה. יודע מי יעמוד איפה ומתי. רואה את הכל על המפה.' },
  menman: { name: 'מנמן', color: '#ffc94a', role: 'האיש של האנשים', desc: 'מכיר את כולם, מדבר עם כולם, מחבר את כולם. שודד מקצועי שפותח דלתות עם חיוך.' },
  juju: { name: 'ג׳וג׳ו', color: '#f0efe8', role: 'הכסף והקשרים', desc: 'יורה מדויק, יש לו תקציב, ויש לו חבר בתחנת המשטרה. בינתיים.' },
  golan: { name: 'המפקד גולן', color: '#8fb0ff' },
  nachash: { name: 'הנחש', color: '#58e070' },
  tzefa: { name: 'צפע', color: '#8fe89a' },
  guard: { name: 'השומר', color: '#c8c8c8' },
  narrator: { name: '', color: '#ffffff' },
};

/* ---------- portraits (drawn, not loaded) ---------- */
const PORTRAITS = {};
function makePortrait(id) {
  const c = document.createElement('canvas'); c.width = c.height = 160;
  const x = c.getContext('2d');
  const P = {
    loko: { bg: '#5a0f1c', skin: '#eac3a0', shirt: '#151518' },
    S: { bg: '#10284a', skin: '#a8714a', shirt: '#24365e' },
    menman: { bg: '#5a4208', skin: '#c99367', shirt: '#e5b521' },
    juju: { bg: '#2a2a2a', skin: '#8a5a3a', shirt: '#f1f0ea' },
    golan: { bg: '#121a33', skin: '#e0b48f', shirt: '#1e2c48' },
    nachash: { bg: '#0b2a12', skin: '#cfa27c', shirt: '#0f3d1a' },
    tzefa: { bg: '#143a1a', skin: '#c48e66', shirt: '#2f8f3f' },
    guard: { bg: '#2c2c30', skin: '#d0a07c', shirt: '#55585e' },
    narrator: { bg: '#111', skin: '#000', shirt: '#000' },
    afa: { bg: '#0d3315', skin: '#d8ab86', shirt: '#123d1c' },
    ronit: { bg: '#10284a', skin: '#e2b896', shirt: '#2b4f8f' },
    baron: { bg: '#3a2e12', skin: '#e3b894', shirt: '#f2efe6' },
    fox: { bg: '#3d1a08', skin: '#e0b08a', shirt: '#7a3410' },
    dana: { bg: '#2a1240', skin: '#e6bf9c', shirt: '#5b2a8a' },
    mayor: { bg: '#1a2238', skin: '#e6c09e', shirt: '#20304f' },
    acc: { bg: '#2e3640', skin: '#e2bd9a', shirt: '#d9dde2' },
  }[id];
  const g = x.createRadialGradient(80, 60, 10, 80, 80, 110);
  g.addColorStop(0, shade(P.bg, 0.25)); g.addColorStop(1, P.bg);
  x.fillStyle = g; x.fillRect(0, 0, 160, 160);
  if (id === 'narrator') {
    x.fillStyle = '#ffd24a'; x.font = '90px "Secular One", serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('״', 80, 95);
    PORTRAITS[id] = c.toDataURL(); return;
  }
  const ell = (cx, cy, rx, ry, col) => { x.fillStyle = col; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, TAU); x.fill(); };
  // shoulders
  x.fillStyle = P.shirt; x.beginPath(); x.moveTo(10, 160); x.quadraticCurveTo(20, 112, 80, 108); x.quadraticCurveTo(140, 112, 150, 160); x.fill();
  if (id === 'juju') { x.fillStyle = '#222'; x.beginPath(); x.moveTo(70, 112); x.lineTo(80, 150); x.lineTo(90, 112); x.fill(); }
  if (id === 'golan') { x.fillStyle = '#c9a227'; x.fillRect(36, 126, 16, 6); x.fillRect(108, 126, 16, 6); }
  // neck & head
  ell(80, 104, 16, 14, shade(P.skin, -0.15));
  ell(56, 70, 7, 11, shade(P.skin, -0.08)); ell(104, 70, 7, 11, shade(P.skin, -0.08));
  ell(80, 66, 26, 34, P.skin);
  // hair & hats
  if (id === 'loko') {
    x.fillStyle = '#d3202f'; x.beginPath(); x.ellipse(80, 44, 28, 18, 0, Math.PI, TAU); x.fill(); x.fillRect(52, 40, 56, 10);
    x.fillStyle = '#fff'; for (const [a, b] of [[62, 36], [74, 30], [88, 31], [99, 38], [68, 45], [92, 45]]) { x.beginPath(); x.arc(a, b, 2, 0, TAU); x.fill(); }
    x.fillStyle = '#d3202f'; x.beginPath(); x.moveTo(106, 44); x.lineTo(122, 56); x.lineTo(112, 60); x.fill();
  } else if (id === 'S') {
    x.fillStyle = '#121212'; x.beginPath(); x.ellipse(80, 42, 28, 16, 0, Math.PI, TAU); x.fill(); x.fillRect(52, 38, 56, 8);
    x.fillRect(46, 40, 16, 6);
  } else if (id === 'menman') {
    x.fillStyle = '#1a1209'; for (let k = 0; k < 9; k++) { x.beginPath(); x.arc(56 + k * 6, 36 + Math.sin(k) * 4, 8, 0, TAU); x.fill(); }
  } else if (id === 'juju') {
    x.fillStyle = '#0d0d0d'; x.beginPath(); x.ellipse(80, 40, 27, 14, 0, Math.PI, TAU); x.fill();
    x.strokeStyle = '#333'; x.lineWidth = 2; x.beginPath(); x.moveTo(60, 36); x.quadraticCurveTo(80, 28, 102, 36); x.stroke();
  } else if (id === 'golan') {
    x.fillStyle = '#0c142a'; x.beginPath(); x.ellipse(80, 40, 32, 16, 0, Math.PI, TAU); x.fill(); x.fillRect(48, 38, 64, 8);
    x.fillStyle = '#c9a227'; x.beginPath(); x.arc(80, 32, 5, 0, TAU); x.fill();
  } else if (id === 'tzefa') {
    x.fillStyle = '#1b6e28'; x.beginPath(); x.ellipse(80, 44, 28, 18, 0, Math.PI, TAU); x.fill(); x.fillRect(52, 40, 56, 10);
  } else if (id === 'guard') {
    x.fillStyle = '#25262a'; x.beginPath(); x.ellipse(80, 42, 28, 16, 0, Math.PI, TAU); x.fill(); x.fillRect(52, 38, 56, 8);
  } else if (id === 'afa' || id === 'ronit') {
    // long hair down to the shoulders
    x.fillStyle = id === 'afa' ? '#0a0a0a' : '#3b2a1a';
    x.beginPath(); x.ellipse(80, 46, 30, 22, 0, Math.PI, TAU); x.fill();
    x.fillRect(50, 44, 10, 56); x.fillRect(100, 44, 10, 56);
    if (id === 'ronit') { x.fillStyle = '#16213b'; x.beginPath(); x.ellipse(80, 36, 30, 12, 0, Math.PI, TAU); x.fill(); x.fillRect(48, 34, 64, 7); x.fillStyle = '#c9a227'; x.beginPath(); x.arc(80, 30, 4, 0, TAU); x.fill(); }
    if (id === 'afa') { x.strokeStyle = '#2d8a3a'; x.lineWidth = 3; x.beginPath(); x.moveTo(102, 84); x.bezierCurveTo(110, 96, 96, 104, 104, 116); x.stroke(); }
  } else if (id === 'fox') {
    // red slicked hair; the sunglasses are drawn with the eyes below
    x.fillStyle = '#b8501c'; x.beginPath(); x.ellipse(80, 40, 28, 14, 0, Math.PI, TAU); x.fill(); x.beginPath(); x.moveTo(52, 40); x.lineTo(44, 30); x.lineTo(60, 34); x.fill();
    x.fillStyle = '#c9a227'; x.fillRect(66, 116, 28, 5);
  } else if (id === 'dana') {
    x.fillStyle = '#c07cff'; x.beginPath(); x.ellipse(80, 44, 30, 20, 0, Math.PI, TAU); x.fill(); x.fillRect(50, 42, 10, 36); x.fillRect(100, 42, 10, 36);
    x.strokeStyle = '#222'; x.lineWidth = 5; x.beginPath(); x.arc(80, 60, 34, Math.PI * 1.05, Math.PI * 1.95); x.stroke();
    x.fillStyle = '#222'; x.fillRect(44, 56, 10, 18); x.fillRect(106, 56, 10, 18);
  } else if (id === 'mayor') {
    // grey side parting, a tie
    x.fillStyle = '#9a9a9a'; x.beginPath(); x.ellipse(80, 40, 28, 15, 0, Math.PI, TAU); x.fill(); x.fillRect(52, 38, 10, 18);
    x.fillStyle = '#b8202a'; x.beginPath(); x.moveTo(76, 112); x.lineTo(84, 112); x.lineTo(86, 150); x.lineTo(80, 158); x.lineTo(74, 150); x.fill();
  } else if (id === 'acc') {
    x.fillStyle = '#3a2a1a'; x.fillRect(52, 50, 8, 18); x.fillRect(100, 50, 8, 18);
  } else if (id === 'baron') {
    x.fillStyle = '#d0d0d0'; x.beginPath(); x.ellipse(80, 40, 27, 13, 0, Math.PI, TAU); x.fill();
    x.fillStyle = '#c9a227'; x.fillRect(66, 116, 28, 6);
  } else if (id === 'nachash') {
    x.strokeStyle = '#2d8a3a'; x.lineWidth = 3; x.beginPath(); x.moveTo(58, 60); x.bezierCurveTo(50, 40, 70, 30, 66, 50); x.stroke();
  }
  // eyes
  if (id === 'juju' || id === 'S' || id === 'fox' || id === 'acc') {
    x.fillStyle = id === 'juju' || id === 'fox' ? '#0b0b0b' : 'rgba(255,255,255,.2)';
    x.strokeStyle = '#0b0b0b'; x.lineWidth = 3;
    x.beginPath(); x.roundRect(60, 58, 17, 11, 3); x.fill(); x.stroke();
    x.beginPath(); x.roundRect(83, 58, 17, 11, 3); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(77, 62); x.lineTo(83, 62); x.stroke();
    if (id === 'S') { ell(68, 64, 3, 3, '#111'); ell(91, 64, 3, 3, '#111'); }
  } else if (id === 'loko') {
    ell(68, 63, 8, 7, '#fff'); ell(92, 63, 8, 7, '#fff'); ell(68, 63, 2, 2, '#111'); ell(92, 63, 2, 2, '#111');
    x.strokeStyle = '#2a1a12'; x.lineWidth = 3; x.beginPath(); x.moveTo(58, 52); x.lineTo(76, 56); x.moveTo(102, 52); x.lineTo(84, 56); x.stroke();
    x.strokeStyle = '#a65a5a'; x.lineWidth = 2; x.beginPath(); x.moveTo(98, 70); x.lineTo(104, 86); x.stroke();
  } else {
    ell(69, 64, 5, 4, '#fff'); ell(91, 64, 5, 4, '#fff'); ell(69, 64, 2.4, 2.4, '#1a1a1a'); ell(91, 64, 2.4, 2.4, '#1a1a1a');
    x.strokeStyle = '#2a1a12'; x.lineWidth = 3; x.beginPath();
    if (id === 'nachash' || id === 'tzefa' || id === 'golan' || id === 'afa' || id === 'baron') { x.moveTo(60, 54); x.lineTo(76, 58); x.moveTo(100, 54); x.lineTo(84, 58); }
    else { x.moveTo(62, 55); x.quadraticCurveTo(69, 51, 76, 55); x.moveTo(84, 55); x.quadraticCurveTo(91, 51, 98, 55); }
    x.stroke();
  }
  // nose
  x.strokeStyle = shade(P.skin, -0.3); x.lineWidth = 2; x.beginPath(); x.moveTo(80, 66); x.lineTo(76, 80); x.lineTo(82, 81); x.stroke();
  // mouth
  if (id === 'loko') {
    x.fillStyle = '#3a0a0a'; x.beginPath(); x.moveTo(64, 88); x.quadraticCurveTo(80, 104, 98, 86); x.quadraticCurveTo(80, 94, 64, 88); x.fill();
    x.fillStyle = '#fff'; x.fillRect(70, 89, 22, 4);
  } else if (id === 'menman') {
    x.fillStyle = '#4a0a0a'; x.beginPath(); x.moveTo(64, 86); x.quadraticCurveTo(80, 106, 96, 86); x.closePath(); x.fill();
    x.fillStyle = '#fff'; x.fillRect(68, 87, 24, 5);
  } else if (id === 'golan') {
    x.fillStyle = '#5a5a5a'; x.beginPath(); x.ellipse(80, 86, 14, 5, 0, 0, TAU); x.fill();
    x.strokeStyle = '#3a1a1a'; x.beginPath(); x.moveTo(70, 93); x.quadraticCurveTo(80, 90, 90, 93); x.stroke();
  } else if (id === 'juju') {
    x.strokeStyle = '#3a1a1a'; x.lineWidth = 3; x.beginPath(); x.moveTo(68, 90); x.quadraticCurveTo(82, 95, 94, 88); x.stroke();
    x.fillStyle = '#f5c518'; x.fillRect(84, 89, 5, 4);
  } else {
    x.strokeStyle = '#3a1a1a'; x.lineWidth = 3; x.beginPath(); x.moveTo(68, 90); x.quadraticCurveTo(80, id === 'S' ? 94 : 92, 94, id === 'S' ? 86 : 90); x.stroke();
  }
  if (id === 'S' || id === 'nachash') { x.fillStyle = 'rgba(20,10,5,.55)'; x.beginPath(); x.ellipse(80, 96, 18, 9, 0, 0, Math.PI); x.fill(); }
  if (id === 'menman' || id === 'juju') { x.strokeStyle = '#f5c518'; x.lineWidth = 4; x.beginPath(); x.arc(80, 108, 24, 0.3, Math.PI - 0.3); x.stroke(); }
  PORTRAITS[id] = c.toDataURL();
}
function portrait(id) { if (!PORTRAITS[id]) makePortrait(id); return PORTRAITS[id]; }

/* ---------- mission helpers ---------- */
function M() { return G.mission; }
function enemy(x, y, o = {}) {
  const team = o.team || 'snake';
  const h = mkHuman(Object.assign({
    x, y, team, ctrl: 'combat', aggro: true, mission: true, weapon: 'pistol', hp: 80, maxhp: 80, speed: 130, acc: 1.4,
    skin: SKINS[team === 'cop' ? (o.dirty ? 'dirty' : 'cop') : team] || SKINS.snake, sight: 560,
  }, o));
  if (o.weapon) h.mag = WEAP[o.weapon].mag;
  return h;
}
function mCar(model, x, y, a, o = {}) { return mkCar(model, x, y, a, Object.assign({ mission: true }, o)); }
function alive(arr) { return arr.filter(h => h.alive).length; }
function near(x, y, r) {
  const p = G.player, q = p.inCar || p;
  return dist2(q.x, q.y, x, y) < r * r;
}
function onFoot() { return !G.player.inCar; }
function waveSpawn(m, n, opts = {}) {
  const pts = [];
  const C = W.poi.warehouse;
  for (let k = 0; k < n; k++) {
    for (let t = 0; t < 30; t++) {
      const a = rand(-Math.PI, Math.PI), d = rand(420, 680);
      const x = C.x + Math.cos(a) * d, y = clamp(C.y + 60 + Math.sin(a) * d * 0.6, 3880, SEA_Y - 40);
      if (pointInSolid(x, y, 14) || inView(x, y, -40)) continue;
      pts.push([x, y]); break;
    }
  }
  for (const [x, y] of pts) {
    const e = enemy(x, y, { weapon: pick(opts.weapons || ['pistol', 'pistol', 'uzi']), hp: 85, maxhp: 85 });
    m.d.enemies.push(e);
  }
  if (opts.car) {
    const c = mCar('sedan', 3700, 3930, Math.PI, { color: '#1f6b2a', ai: { mode: 'chase', speed: 360 } });
    for (let k = 0; k < 3; k++) { const e = enemy(c.x, c.y, { weapon: 'uzi', hp: 85, maxhp: 85 }); enterCar(e, c, k === 0); m.d.enemies.push(e); }
  }
}

/* ---------- missions ---------- */
const MISSIONS = [
  {
    title: 'החופש של לוקו', sub: 'פרק 1', reward: 500,
    stages: [
      { cut: [
        ['narrator', 'נווה־זהב. מגדלים בצפון, נמל חלוד בדרום. הכסף זורם למעלה — והרחוב נשאר למטה.'],
        ['narrator', 'ארבעה חברים מאותה שכונה החליטו שנמאס להם לחכות.'],
        ['loko', 'שלוש שנים בפנים. שלוש שנים בלי רעש. העיר הזאת התגעגעה אליי — היא רק עוד לא יודעת את זה.'],
        ['S', 'לוקו, זה S. יצאת? תקשיב טוב: בלי בלגן ביום הראשון.'],
        ['loko', 'בלגן? אני? S, אתה פוגע ברגשות שלי.'],
        ['S', 'תשיג רכב ותבוא למוסך. כולם מחכים לך.'],
      ] },
      { cp: true, obj: () => G.touchHint('השג רכב — עמוד ליד מכונית ולחץ F', 'השג רכב — עמוד ליד מכונית ולחץ על הכפתור הצהוב'), start(m) {
        mCar('sport', 3700, 668, Math.PI, { color: '#e0262e' });
      }, update: () => !!G.player.inCar },
      { obj: 'סע למוסך של S', start(m) { m.marker = { ...W.poi.garage, r: 60 }; G.radio('S', 'המוסך ברחוב השלישי מדרום-מערב. עקוב אחרי הסימון הצהוב.'); }, update: () => near(W.poi.garage.x, W.poi.garage.y, 70) },
      { start(m) { setCrew(['S', 'menman', 'juju'], 'garage'); },
        cut: [
          ['S', 'הנה הוא. הפסיכופת הכי אהוב בנווה־זהב.'],
          ['menman', 'לוקו! אחי! תגיד, היו שם אנשים נחמדים? כי את חצי מהם אני כבר מכיר.'],
          ['juju', 'ברוך הבא הביתה. הבאתי לך מתנה — תחמושת. שלא תגיד שג׳וג׳ו שוכח חברים.'],
          ['S', 'התוכנית פשוטה: שוד אחרי שוד, כל אחד גדול מהקודם. ובסוף — הבנק של נווה־זהב.'],
          ['loko', 'ומה אם מישהו יעמוד לנו בדרך?'],
          ['S', 'בשביל זה יש לנו אותך.'],
          ['juju', 'אבל קודם בוא נראה שלא שכחת לירות. בחצר יש שישה בקבוקים.'],
        ] },
      { cp: true, obj: m => `תרגול ירי: נפץ את הבקבוקים בחצר (${6 - alive(G.targets)}/6)`, start(m, restored) {
        setCrew(['S', 'menman', 'juju'], 'garage');
        G.inv.pistol.ammo = Math.max(G.inv.pistol.ammo, 60);
        G.targets = [[1110, 2372], [1150, 2368], [1200, 2372], [1120, 2420], [1190, 2440], [1230, 2410]].map(([x, y]) => ({ x, y, alive: true }));
        if (!restored) G.radio('juju', G.touch ? 'כוון עם הג׳ויסטיק הימני — הוא יורה לבד.' : 'כוון עם העכבר ולחץ כדי לירות. R — טעינה מחדש.');
      }, update: () => alive(G.targets) === 0 },
      { cut: [
        ['juju', 'עדיין יש לך את זה.'],
        ['S', 'עוד דבר: כשמסתבך, לחץ Z — אני אסמן לך את כל האויבים באזור.'],
        ['S', 'תנוח קצת. אחר כך — יהלומים. תחזור למוסך כשאתה מוכן.'],
      ] },
    ],
    done() { G.save.abil.S = true; setCrew([]); },
  },
  {
    title: 'יהלומים לארוחת בוקר', sub: 'פרק 2', reward: 3000,
    stages: [
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['S', '״יהלומי זוהר״, במרכז העיר. שומר אחד בכניסה, שלושה מאבטחים בחדר האחורי.'],
        ['menman', 'את השומר אני מכיר. כלומר — עוד לא. אבל בעוד חמש דקות הוא יהיה החבר הכי טוב שלי.'],
        ['S', 'מנמן מסיח את השומר. לוקו נכנס ומנפץ ארבע ויטרינות. האזעקה תתחיל ברגע שהזכוכית נשברת.'],
        ['loko', 'אני אוהב את הצליל של זכוכית נשברת.'],
        ['S', 'ברור שאתה אוהב.'],
      ] },
      { cp: true, obj: 'סע עם מנמן ל״יהלומי זוהר״', start(m) {
        setCrew(['menman'], 'garage');
        const p = W.poi.garageCar; mCar('sedan', p.x, p.y, p.a, { color: '#5b2a6e' });
        m.marker = { ...W.poi.jewelFront, r: 70 };
      }, update: () => near(W.poi.jewelFront.x, W.poi.jewelFront.y, 110) },
      { obj: 'צא מהרכב ותן למנמן לעבוד', start(m) {
        const gd = W.poi.jewelDoor;
        m.d.guard = mkHuman({ x: gd.x + 30, y: gd.y + 4, team: 'guard', ctrl: 'script', mission: true, skin: SKINS.guard, weapon: 'pistol', a: Math.PI / 2 });
        m.d.phase = 0;
      }, update(m, dt) {
        const mm = crewById('menman');
        if (!onFoot()) return false;
        if (m.d.phase === 0) { m.d.phase = 1; mm.task = { type: 'talk', x: W.poi.jewelDoor.x + 60, y: W.poi.jewelDoor.y + 16 }; G.radio('menman', 'תן לי דקה.'); m.d.t0 = m.t; }
        if (m.d.phase === 1 && dist(mm.x, mm.y, mm.task.x, mm.task.y) < 30) {
          m.d.phase = 2; m.d.t0 = m.t;
          G.radio('menman', 'אחי! זאת הב.מ.וו הכחולה שלך בחוץ? מישהו בדיוק שרט לך אותה מקצה לקצה!');
        }
        if (m.d.phase === 2 && m.t - m.d.t0 > 3) {
          m.d.phase = 3; G.radio('guard', 'מה?! איפה?! אני הורג אותו!');
          m.d.guard.task = { x: W.poi.jewelDoor.x + 500, y: W.poi.jewelDoor.y + 60, speed: 150, done: g => { g.alive = false; g.gone = true; } };
          mm.task = { type: 'goto', x: W.poi.jewelDoor.x, y: W.poi.jewelDoor.y - 30 };
        }
        return m.d.phase === 3 && m.t - m.d.t0 > 4.5;
      } },
      { cp: true, obj: m => `נפץ את הוויטרינות — ${G.touch ? 'החזק את הכפתור הצהוב' : 'החזק E'} ליד ויטרינה (${m.d.smashed}/4)`, start(m, restored) {
        setCrew(['menman'], restored ? 'jewel' : null);
        crewById('menman').task = null;
        for (const v of W.vitrines) v.broken = false;
        m.d.smashed = 0; m.d.hold = 0; m.d.enemies = [];
        if (restored) { G.place(W.poi.jewelDoor.x, W.poi.jewelDoor.y - 40); }
        m.marker = { ...W.poi.jewelIn, r: 30 };
      }, update(m, dt) {
        const p = G.player;
        let near1 = null;
        for (const v of W.vitrines) if (!v.broken && dist(p.x, p.y, v.x + v.w / 2, v.y + v.h / 2) < 48) near1 = v;
        if (near1 && !p.inCar) {
          G.offer('נפץ ויטרינה', 'KeyE', 7); // without it the yellow button on a phone has nothing to press
          G.prompt(G.touch ? 'החזק את הכפתור הצהוב — נפץ' : 'החזק E — נפץ');
          if (Input.down('KeyE')) { m.d.hold += dt; G.progress(m.d.hold / 0.7); } else m.d.hold = 0;
          if (m.d.hold >= 0.7) {
            near1.broken = true; m.d.hold = 0; m.d.smashed++; Snd.glass(); G.trauma = 0.3;
            floatText(near1.x + 28, near1.y, '+יהלומים', '#bfe9ff');
            for (let k = 0; k < 14; k++) addP({ x: near1.x + 28, y: near1.y + 11, vx: rand(-160, 160), vy: rand(-160, 160), life: 0.5, size: 2.5, color: '#cfefff', type: 'spark', drag: 3 });
            if (m.d.smashed === 1) {
              Snd.alarm(); G.banner('אזעקה!', 'המאבטחים בדרך');
              const bk = W.poi.jewelBack;
              for (let k = 0; k < 3; k++) m.d.enemies.push(enemy(bk.x + k * 40, bk.y, { team: 'guard', skin: SKINS.guard, weapon: k === 1 ? 'uzi' : 'pistol', hp: 70, maxhp: 70 }));
              setWanted(1);
            }
          }
        } else m.d.hold = 0;
        m.marker = null;
        return m.d.smashed >= 4;
      } },
      { cp: true, obj: () => G.wanted > 0 ? (G.touch ? 'ברח מהמשטרה! (התמונה של מנמן משמאל מורידה 2 כוכבים)' : 'ברח מהמשטרה! (X — מנמן מוריד 2 כוכבים)') : 'נקי', start(m, restored) {
        G.save.abil.menman = true;
        setWanted(2);
        if (restored) {
          setCrew(['menman'], 'jewel');
          for (const v of W.vitrines) v.broken = true;
          G.place(W.poi.jewelFront.x, W.poi.jewelFront.y);
          mCar('sedan', 2920, 1312, Math.PI, { color: '#5b2a6e' });
        }
        G.radio('menman', 'שמעת את הסירנות? אם צמוד מדי — תלחץ עליי. יש לי כמה חברים שיפנו אותם לכיוון השני.');
      }, update: () => G.wanted === 0 },
      { obj: 'חזרו למוסך', start(m) { m.marker = { ...W.poi.garage, r: 60 }; }, update: () => near(W.poi.garage.x, W.poi.garage.y, 70) && G.wanted === 0 },
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['menman', 'ראיתם את הפרצוף של השומר? אני עוד אשלח לו גלויה.'],
        ['S', 'שלושת אלפים לכל אחד. יפה. אבל זה היה רק חימום.'],
        ['juju', 'ואם אתם רוצים ציוד — הנשקייה שלי פתוחה. סמן כחול על המפה.'],
      ] },
    ],
    done() { setCrew([]); },
  },
  {
    title: 'משאית הכספים', sub: 'פרק 3', reward: 8000,
    stages: [
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['S', 'כל יום חמישי משאית משוריינת אוספת את הכסף מהקזינו. היא עושה סיבוב קבוע במרכז העיר.'],
        ['juju', 'שני רכבי ליווי, מאבטחים עם עוזי. אז את זה —'],
        ['juju', '— תשמור קרוב ללב. שוטגן. מטווח קצר הוא עושה שלום לכל דבר.'],
        ['loko', 'ג׳וג׳ו, אתה באמת מכיר אותי.'],
        ['S', 'תעצרו את המשאית: תירו בה, תתנגשו בה, מה שצריך. השומרים יצאו — ואתם לוקחים את השקים.'],
        ['juju', 'ואם המשטרה נדבקת — תלחץ עליי. יש לי חבר בתחנה, המפקד גולן. הוא חייב לי טובה. או שתיים.'],
      ] },
      { cp: true, obj: 'סע עם ג׳וג׳ו לנקודת המארב', start(m) {
        G.inv.shotgun.owned = true; G.inv.shotgun.ammo += 18; G.save.abil.juju = true;
        setCrew(['juju'], 'garage');
        const p = W.poi.garageCar; mCar('pickup', p.x, p.y, p.a, { color: '#2c3e50' });
        m.marker = { x: 1340, y: 1380, r: 70 };
      }, update: () => near(1340, 1380, 90) },
      { cp: true, obj: m => `עצרו את המשאית המשוריינת! (${Math.max(0, Math.round(m.d.truck.hp / m.d.truck.maxhp * 100))}%)`, start(m, restored) {
        setCrew(['juju'], restored ? 'here' : null);
        if (restored) { G.place(1340, 1400); mCar('pickup', 1300, 1430, 0, { color: '#2c3e50' }); }
        const route = [[4, 2], [3, 2], [2, 2], [1, 2], [1, 3], [2, 3], [3, 3], [4, 3]];
        const t = mCar('truck', 2900, 1310, Math.PI, { noExplode: true, ai: { mode: 'route', route, ri: 0, speed: 170, ram: true } });
        t.driver = null;
        const drv = enemy(t.x, t.y, { team: 'guard', skin: SKINS.guard, weapon: 'uzi', hp: 80, maxhp: 80 }); enterCar(drv, t);
        m.d.truck = t; m.d.enemies = [drv];
        let lead = t;
        for (let k = 0; k < 2; k++) {
          const e = mCar('sedan', 3010 + k * 100, 1310, Math.PI, { color: '#2d2d30', ai: { mode: 'follow', lead } });
          for (let q = 0; q < 2; q++) { const g = enemy(e.x, e.y, { team: 'guard', skin: SKINS.guard, weapon: 'uzi', hp: 75, maxhp: 75 }); enterCar(g, e, q === 0); m.d.enemies.push(g); }
          m.d['esc' + k] = e; lead = e;
        }
        G.radio('S', 'המשאית מגיעה ממזרח. תעצרו אותה לפני שהיא חוזרת לקזינו.');
      }, update(m) {
        const t = m.d.truck;
        if (t.hp < t.maxhp && G.wanted === 0 && !m.d.w) { m.d.w = 1; setWanted(1); }
        return t.disabled;
      } },
      { obj: m => `חסלו את המאבטחים (${alive(m.d.enemies)} נשארו)`, start(m) {
        const t = m.d.truck;
        G.banner('המשאית עצרה!', '');
        for (const o of carOccupants(t)) leaveCarInstant(o);
        for (let k = 0; k < 3; k++) { const g = enemy(t.x - Math.cos(t.a) * 60 + rand(-20, 20), t.y - Math.sin(t.a) * 60 + rand(-20, 20), { team: 'guard', skin: SKINS.guard, weapon: k ? 'uzi' : 'shotgun', hp: 80, maxhp: 80 }); m.d.enemies.push(g); }
        for (const k of [0, 1]) { const e = m.d['esc' + k]; if (e && !e.wreck) dismount(e); }
      }, update: m => alive(m.d.enemies) === 0 },
      { obj: m => `אספו את שקי הכסף (${m.d.bags}/3)`, start(m) {
        const t = m.d.truck; m.d.bags = 0;
        for (let k = 0; k < 3; k++) {
          addPickup(t.x - Math.cos(t.a) * 62 + (k - 1) * 22, t.y - Math.sin(t.a) * 62 + (k - 1) * 10, 'bag');
          G.pickups[G.pickups.length - 1].onPick = () => { m.d.bags++; if (m.d.bags === 1) { setWanted(3); G.radio('S', 'המשטרה בדרך. תעשו את זה מהר!'); } };
        }
      }, update: m => m.d.bags >= 3 },
      { cp: true, obj: () => G.wanted > 0 ? (G.touch ? 'אבד את המשטרה (התמונה של ג׳וג׳ו משמאל מנקה הכל)' : 'אבד את המשטרה (C — ג׳וג׳ו מתקשר לגולן)') : 'הביאו את הכסף למוסך', start(m, restored) {
        if (restored) {
          setCrew(['juju'], 'here');
          const t = m.d.truck;
          G.place(t ? t.x + 60 : 1400, t ? t.y + 60 : 1400);
          mCar('pickup', G.player.x + 30, G.player.y + 40, 0, { color: '#2c3e50' });
        }
        setWanted(3);
        m.marker = { ...W.poi.garage, r: 60 };
      }, update: () => near(W.poi.garage.x, W.poi.garage.y, 70) && G.wanted === 0 },
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['juju', 'גולן עשה את שלו. הכל נקי.'],
        ['S', 'שמונה אלף לכל אחד. ועכשיו יש לנו בעיה.'],
        ['menman', 'עוד בעיה? רק התחלתי ליהנות.'],
        ['S', 'הנחשים. הם שמעו על המשאית, והם לא אוהבים שמישהו אחר אוכל להם מהצלחת.'],
      ] },
    ],
    done() { setCrew([]); },
  },
  {
    title: 'מלחמה בנמל', sub: 'פרק 4', reward: 6000,
    stages: [
      { start() { setCrew(['S', 'menman'], 'garage'); }, cut: [
        ['juju', 'S! הם במחסן שלי בנמל! הנחשים! הם שורפים לי את הסחורה!'],
        ['S', 'כמה הם?'],
        ['juju', 'מספיק. הרבה יותר ממספיק.'],
        ['loko', 'סוף סוף. משהו כיף.'],
        ['S', 'לוקו, מנמן — סעו לנמל. ג׳וג׳ו, תחזיק מעמד.'],
      ] },
      { cp: true, obj: 'סעו למחסן של ג׳וג׳ו בנמל', start(m) {
        setCrew(['menman'], 'garage');
        const p = W.poi.garageCar; mCar('sport', p.x, p.y, p.a, { color: '#f2c318' });
        m.marker = { ...W.poi.warehouse, r: 70 };
      }, update: () => near(W.poi.warehouse.x, W.poi.warehouse.y, 100) },
      { cp: true, obj: m => `הגנו על המחסן — גל 1/3 (${alive(m.d.enemies)} נחשים)`, start(m, restored) {
        setCrew(['menman', 'juju'], restored ? 'warehouse' : null);
        if (!restored) { const j = crewById('juju'); j.x = W.poi.warehouseIn.x; j.y = W.poi.warehouseIn.y; }
        if (restored) G.place(W.poi.warehouse.x, W.poi.warehouse.y + 40);
        m.d.enemies = [];
        waveSpawn(m, 6, {});
        G.radio('juju', 'אתם פה! הם באים מהמזרח!');
      }, update: m => alive(m.d.enemies) === 0 },
      { obj: m => `הגנו על המחסן — גל 2/3 (${alive(m.d.enemies)} נחשים)`, start(m) { m.d.enemies = []; waveSpawn(m, 5, { car: true }); G.radio('menman', 'עוד מכונית! מהכביש!'); }, update: m => alive(m.d.enemies) === 0 },
      { cp: true, obj: m => `גל 3/3 — צפע איתם! (${alive(m.d.enemies)} נחשים)`, start(m, restored) {
        if (restored) { setCrew(['menman', 'juju'], 'warehouse'); G.place(W.poi.warehouse.x, W.poi.warehouse.y + 40); }
        m.d.enemies = [];
        waveSpawn(m, 6, { weapons: ['uzi', 'shotgun', 'pistol'] });
        const C = W.poi.warehouse;
        m.d.tzefa = enemy(C.x + 520, C.y + 120, { name: 'צפע', weapon: 'uzi', hp: 260, maxhp: 260, skin: { ...SKINS.snake, hat: '#0f4a18', shirt: '#1e6b2b' }, noDrop: true });
        m.d.enemies.push(m.d.tzefa);
        G.radio('juju', 'זה צפע! היד הימנית של הנחש!');
      }, update(m) {
        const tz = m.d.tzefa;
        const others = m.d.enemies.filter(e => e !== tz && e.alive).length;
        return !tz.alive || others === 0 || tz.hp < tz.maxhp * 0.45;
      } },
      { obj: m => m.d.tzefa.alive ? `צפע בורח! תפסו אותו (${Math.round(dist(G.player.x, G.player.y, m.d.tzefa.x, m.d.tzefa.y))} מ׳)` : 'צפע מת', start(m) {
        const tz = m.d.tzefa;
        for (const e of m.d.enemies) if (e !== tz && e.alive) e.aggro = true;
        if (!tz.alive) return;
        G.banner('צפע בורח!', 'אל תתנו לו לברוח');
        const c = mCar('sport', clamp(tz.x, 200, MAPW - 200), 3930, Math.PI, { color: '#1f6b2a', ai: { mode: 'flee', from: { i: 6, j: 6 }, to: { i: 5, j: 6 }, speed: 300 } });
        c.maxhp = c.hp = 240;
        tz.x = c.x; tz.y = c.y; enterCar(tz, c);
        tz.ctrl = 'combat';
        m.d.tcar = c;
        const near1 = G.cars.find(k => !k.wreck && !k.driver && dist(k.x, k.y, G.player.x, G.player.y) < 300);
        if (!near1) mCar('sport', W.poi.warehouse.x - 80, W.poi.warehouse.y - 60, Math.PI, { color: '#f2c318' });
      }, update(m) {
        const tz = m.d.tzefa;
        if (tz.alive && dist(G.player.x, G.player.y, tz.x, tz.y) > 1900) { MS.fail('צפע ברח'); return false; }
        return !tz.alive;
      } },
      { start() { setCrew(['menman', 'juju'], 'here'); }, cut: [
        ['juju', 'תסתכלו מה היה בטלפון שלו. הודעות מ״ג.״: ״הכל מסודר. אף ניידת לא תתקרב לנמל.״'],
        ['S', 'ג.? ...גולן?'],
        ['juju', 'גולן. האיש שלי במשטרה. שש שנים אני משלם לו.'],
        ['menman', 'אז הוא לוקח מאיתנו מצד אחד, ומהם מהצד השני. כולם מרוויחים חוץ מאיתנו.'],
        ['loko', 'אז נהרוג את שניהם.'],
        ['S', 'לא עכשיו. קודם הבנק. אחרי הבנק יהיה לנו מספיק כסף כדי שאף אחד לא יוכל לגעת בנו.'],
        ['juju', 'ובינתיים — רובה סער. מתנה מהמחסן. מה שנשאר ממנו.'],
      ] },
    ],
    done() { G.inv.rifle.owned = true; G.inv.rifle.ammo += 90; setCrew([]); },
  },
  {
    title: 'המכה הגדולה', sub: 'פרק 5', reward: 25000,
    stages: [
      { start() { setCrew(['S', 'menman', 'juju'], 'garage'); }, cut: [
        ['S', 'זהו. הבנק של נווה־זהב. ארבעה שלבים, תקשיבו טוב.'],
        ['S', 'אחת: מנמן מסיח את המאבטח בכניסה.'],
        ['S', 'שתיים: לוקו משתלט על האולם. שלושה מאבטחים — לא יותר.'],
        ['S', 'שלוש: אני קודח בכספת. שישים שניות. אתם מחזיקים את הדלת.'],
        ['S', 'ארבע: בורחים לסירה בנמל. משם — ים פתוח.'],
        ['juju', 'דיברתי עם גולן. הוא מבטיח עשר דקות בלי ניידות.'],
        ['menman', 'אחרי מה שראינו בטלפון של צפע? אתה סומך עליו?'],
        ['juju', 'אני לא סומך על אף אחד. אני סומך על הכסף שלו שנמצא אצלי בכיס.'],
        ['loko', 'דיברנו מספיק. בואו נשדוד בנק.'],
      ] },
      { cp: true, obj: 'סעו לבנק עם כל הכנופיה', start(m) {
        setCrew(['S', 'menman', 'juju'], 'garage');
        const p = W.poi.garageCar; mCar('van', p.x, p.y, p.a, { color: '#4a5a6a' });
        m.marker = { ...W.poi.bankFront, r: 70 };
      }, update: () => near(W.poi.bankFront.x, W.poi.bankFront.y, 120) },
      { obj: 'צאו מהרכב — מנמן מטפל בשומר', start(m) {
        const d = W.poi.bankDoor;
        m.d.guard = mkHuman({ x: d.x + 40, y: d.y + 10, team: 'guard', ctrl: 'script', mission: true, skin: SKINS.guard, weapon: 'pistol', a: Math.PI / 2 });
        m.d.phase = 0;
      }, update(m) {
        const mm = crewById('menman');
        if (!onFoot()) return false;
        if (m.d.phase === 0) { m.d.phase = 1; mm.task = { type: 'talk', x: W.poi.bankDoor.x + 80, y: W.poi.bankDoor.y + 20 }; }
        if (m.d.phase === 1 && dist(mm.x, mm.y, mm.task.x, mm.task.y) < 30) { m.d.phase = 2; m.d.t0 = m.t; G.radio('menman', 'שלום אחי! אתה לא האח של רוני מהמכולת? הוא סיפר לי עליך המון!'); }
        if (m.d.phase === 2 && m.t - m.d.t0 > 3) {
          m.d.phase = 3; m.d.t0 = m.t;
          G.radio('guard', 'רוני? ...בוא, בוא נעשן סיגריה מאחורה, תספר לי.');
          m.d.guard.task = { x: W.poi.bankDoor.x + 420, y: W.poi.bankDoor.y + 80, speed: 90, done: g => { g.alive = false; g.gone = true; } };
          mm.task = { type: 'goto', x: W.poi.bankDoor.x + 30, y: W.poi.bankDoor.y + 10 };
        }
        return m.d.phase === 3 && m.t - m.d.t0 > 3.5;
      } },
      { cp: true, obj: m => `השתלטו על הבנק — חסלו את המאבטחים (${alive(m.d.enemies)} נשארו)`, start(m, restored) {
        G.noPolice = true;
        setCrew(['S', 'menman', 'juju'], restored ? 'bank' : null);
        for (const c of G.crew) c.task = null;
        if (restored) G.place(W.poi.bankDoor.x, W.poi.bankDoor.y);
        if (W.vaultDoor.dead) { W.vaultDoor.dead = false; addSolid(W.vaultDoor); }
        m.d.enemies = [];
        for (const [x, y, w] of [[2160, 1580, 'pistol'], [2440, 1580, 'pistol'], [2300, 1640, 'shotgun']])
          m.d.enemies.push(enemy(x, y, { team: 'guard', skin: SKINS.guard, weapon: w, hp: 90, maxhp: 90, aggro: false, home: { x, y }, sight: 380 }));
        m.d.hostages = [];
        for (const [x, y] of [[2150, 1660], [2210, 1700], [2400, 1660], [2440, 1720], [2330, 1720]]) {
          const h = mkHuman({ x, y, team: 'civ', ctrl: 'civ', mission: true }); h.ai.handsUp = true; m.d.hostages.push(h);
        }
        m.d.shout = false;
      }, update(m) {
        const p = G.player;
        if (!m.d.shout && p.y < 1745 && p.x > 2110 && p.x < 2490 && p.y > 1460) {
          m.d.shout = true; floatText(p.x, p.y - 30, 'כולם על הרצפה! זה שוד!', '#ff5a6e'); Snd.laugh(); G.trauma = 0.3;
          for (const e of m.d.enemies) e.aggro = true;
        }
        return alive(m.d.enemies) === 0;
      } },
      { cp: true, obj: m => `הגנו על S בזמן שהוא קודח בכספת — ${Math.ceil(Math.max(0, m.d.timer))}`, start(m, restored) {
        G.noPolice = false;
        setCrew(['S', 'menman', 'juju'], restored ? 'bank' : null);
        if (restored) {
          G.place(W.poi.bankIn.x, W.poi.bankIn.y);
          for (const [x, y] of [[2150, 1660], [2400, 1660], [2330, 1720]]) { const h = mkHuman({ x, y, team: 'civ', ctrl: 'civ', mission: true }); h.ai.handsUp = true; }
        }
        if (W.vaultDoor.dead) { W.vaultDoor.dead = false; addSolid(W.vaultDoor); }
        const s = crewById('S'); s.task = { type: 'drill', x: W.poi.vault.x, y: W.poi.vault.y + 6, face: -Math.PI / 2 }; s.god = true;
        m.d.timer = 60; m.d.wave = 2; m.d.enemies = [];
        setWanted(3);
        G.radio('S', 'למה אני שומע סירנות?! גולן אמר עשר דקות!');
      }, update(m, dt) {
        m.d.timer -= dt; m.d.wave -= dt;
        const s = crewById('S');
        if (dist(s.x, s.y, s.task.x, s.task.y) < 20 && Math.random() < 0.5) addP({ x: s.x, y: s.y - 20, vx: rand(-60, 60), vy: rand(-80, -20), life: 0.25, size: 2, color: '#ffe0a0', type: 'spark' });
        if (m.d.wave <= 0 && m.d.timer > 6) {
          m.d.wave = 9;
          const f = W.poi.bankFront;
          const n = alive(m.d.enemies) > 6 ? 1 : 3;
          for (let k = 0; k < n; k++) m.d.enemies.push(enemy(f.x + rand(-140, 140), f.y + 80 + rand(0, 40), { team: 'cop', skin: SKINS.swat, weapon: k === 0 ? 'rifle' : 'uzi', hp: 110, maxhp: 110, dirty: true, speed: 150 }));
          G.toast('יחידת יס״מ בכניסה!');
        }
        if (m.d.timer <= 0) {
          removeSolid(W.vaultDoor); Snd.boom(W.poi.vault.x, W.poi.vault.y, 0.6); G.banner('הכספת פתוחה!', '');
          s.task = { type: 'goto', x: W.poi.vault.x, y: W.poi.vault.y + 50 }; s.god = false;
          return true;
        }
        return false;
      } },
      { obj: m => `קחו את הזהב מהכספת (${m.d.bags}/4)`, start(m) {
        m.d.bags = 0;
        for (const [x, y] of [[2250, 1495], [2300, 1485], [2350, 1495], [2300, 1525]]) {
          addPickup(x, y, 'bag');
          G.pickups[G.pickups.length - 1].onPick = () => { m.d.bags++; };
        }
      }, update: m => m.d.bags >= 4 },
      { cp: true, obj: () => 'בריחה! הגיעו לסירה בנמל', start(m, restored) {
        setCrew(['S', 'menman', 'juju'], restored ? 'bankOut' : null);
        for (const c of G.crew) c.task = null;
        if (restored) G.place(W.poi.bankFront.x, W.poi.bankFront.y);
        else { const s = crewById('S'); s.x = W.poi.bankIn.x; s.y = W.poi.bankIn.y; }
        const p = W.poi.bankCar; mCar('van', p.x, 1952, Math.PI, { color: '#4a5a6a', boost: 1.1 });
        setWanted(4); m.d.esc = 0;
        G.julock = true;
        m.marker = { ...W.poi.boat, r: 60 };
        G.radio('juju', 'גולן לא עונה. הבן זונה לא עונה!');
      }, update(m, dt) {
        m.d.esc += dt;
        if (m.d.esc > 18 && G.wanted < 5) setWanted(5);
        return near(W.poi.boat.x, W.poi.boat.y, 80);
      } },
    ],
    done() { G.julock = false; MS.queue = 5; },
  },
  {
    title: 'בגידה בנמל', sub: 'פרק 6 — סיום', reward: 100000,
    stages: [
      { start() { G.noPolice = true; setWanted(0); clearCops(); setCrew(['S', 'menman', 'juju'], 'pier'); }, cut: [
        ['narrator', 'הסירה מחכה. הזהב על הסיפון. ואז — פנסים מכל הכיוונים.'],
        ['golan', 'ג׳וג׳ו! חבר יקר! תודה שהבאת לי את הזהב עד הנמל. חסכת לי עבודה.'],
        ['juju', 'גולן... שש שנים שילמתי לך.'],
        ['golan', 'ושש שנים לקחתי. עכשיו אני לוקח הכל — ואתם לוקחים את האשמה.'],
        ['nachash', 'ואני לוקח את מה שיישאר מכם.'],
        ['menman', 'הנחש בכבודו ובעצמו. חשבתי שאתה יותר גבוה.'],
        ['S', 'זה מארב! כולם למחסה, בין המכולות!'],
        ['loko', 'סוף סוף... מישהו ששווה להרוג.'],
      ] },
      { cp: true, obj: m => `פלסו דרך בין המכולות (${alive(m.d.enemies)} אויבים)`, start(m, restored) {
        G.noPolice = true; setWanted(0);
        G.place(1340, SEA_Y + 30);
        setCrew(['S', 'menman', 'juju'], 'here');
        if (restored) {} // same spot every time
        Snd.laugh();
        m.d.enemies = [];
        const spots = [[1060, 4100], [1150, 4300], [1250, 4060], [1450, 4300], [1580, 4100], [1640, 4260], [1760, 4060], [980, 4260], [1880, 4200], [1340, 4000], [1520, 3990]];
        spots.forEach(([x, y], k) => m.d.enemies.push(enemy(x, y, k % 2 ? { team: 'cop', dirty: true, skin: SKINS.dirty, weapon: k % 4 === 1 ? 'rifle' : 'pistol', hp: 95, maxhp: 95 } : { weapon: k % 3 ? 'uzi' : 'shotgun', hp: 85, maxhp: 85 })));
      }, update: m => alive(m.d.enemies) === 0 },
      { cp: true, obj: () => 'חסלו את הנחש', start(m, restored) {
        G.noPolice = true;
        if (restored) { G.place(1340, 4300); setCrew(['S', 'menman', 'juju'], 'here'); }
        const b = enemy(1700, 4110, { name: 'הנחש', boss: true, weapon: 'shotgun', hp: 1100, maxhp: 1100, armor: 250, speed: 150, skin: SKINS.nachash, acc: 1.1, noDrop: true, sight: 900, react: 0.2 });
        m.d.boss = b; G.boss = b; m.d.enemies = [b]; m.d.helpT = 6;
        G.radio('nachash', 'בוא, פסיכופת. בוא נראה מה יש לך.');
      }, update(m, dt) {
        m.d.helpT -= dt;
        if (m.d.helpT <= 0 && m.d.boss.alive) {
          m.d.helpT = 16;
          for (let k = 0; k < 2; k++) m.d.enemies.push(enemy(1900 + k * 40, 4000 + k * 120, { weapon: 'uzi', hp: 70, maxhp: 70 }));
        }
        return !m.d.boss.alive;
      } },
      { cut: [
        ['juju', 'הנחש גמור. איפה גולן?!'],
        ['menman', 'שם! הוא קופץ לניידת!'],
        ['loko', 'הוא שלי.'],
      ] },
      { cp: true, obj: m => m.d.golan.alive ? `גולן בורח! אל תתנו לו לברוח (${Math.round(dist(G.player.x, G.player.y, m.d.golan.x, m.d.golan.y))} מ׳)` : '', start(m, restored) {
        G.boss = null; G.noPolice = true;
        if (restored) { G.place(1340, 4100); setCrew(['S', 'menman', 'juju'], 'here'); }
        const c = mCar('police', 1700, 3930, 0, { ai: { mode: 'flee', from: { i: 2, j: 6 }, to: { i: 3, j: 6 }, speed: 320 } });
        c.siren = 1; c.maxhp = c.hp = 300;
        const g = enemy(c.x, c.y, { team: 'cop', dirty: true, name: 'גולן', skin: SKINS.golan, weapon: 'pistol', hp: 150, maxhp: 150, noDrop: true });
        enterCar(g, c);
        m.d.golan = g; G.boss = null;
        mCar('sport', G.player.x + 40, G.player.y - 60, -Math.PI / 2, { color: '#e0262e' });
      }, update(m) {
        const g = m.d.golan;
        if (g.alive && dist(G.player.x, G.player.y, g.x, g.y) > 1900) { MS.fail('גולן ברח'); return false; }
        return !g.alive;
      } },
      { start() { G.noPolice = true; setCrew(['S', 'menman', 'juju'], 'here'); }, cut: [
        ['narrator', 'שחר על נווה־זהב.'],
        ['S', 'גולן מת. הנחש מת. והזהב — כולו שלנו.'],
        ['menman', 'יש לי חבר בקפריסין. יש לו וילה. ויש לו אחות.'],
        ['juju', 'את החשבונות תשאירו לי. ובמשטרה — אני אמצא לי חבר חדש.'],
        ['S', 'אז מה עכשיו, לוקו?'],
        ['loko', 'עכשיו? עכשיו העיר הזאת שלנו.'],
      ] },
    ],
    done() {
      G.noPolice = false; setCrew([]);
      for (const k of WEAP_ORDER) { G.inv[k].owned = true; G.inv[k].ammo += WEAP[k].mag * 4; }
      G.gren += 5;
      setTimeout(() => G.banner('סוף מערכה 1', 'הסיפור ממשיך: פרק 7 מחכה במוסך של S. ובינתיים — קופות, חבילות נסתרות ושכונת הנחשים.', 7), 3600);
    },
  },
];

/* ---------- what to do, step by step (shown as a checklist) and hints when stuck ---------- */
const STEPS = [
  [['השג רכב', 'עמוד ליד מכונית ולחץ F (במגע: הכפתור הצהוב מימין). אפשר גם לחטוף רכב עם נהג.'],
   ['סע למוסך של S', 'עקוב אחרי הקו הצהוב על הכביש ובמפה הקטנה. המוסך בדרום־מערב העיר.'],
   ['תרגול ירי — 6 בקבוקים', 'הבקבוקים הירוקים בחצר מימין למוסך. כוון עליהם וירה. R — טעינה.']],
  [['סע עם מנמן לחנות היהלומים', 'המכונית הסגולה מחכה מול המוסך. היכנס (F) ועקוב אחרי הקו הצהוב.'],
   ['צא מהרכב — מנמן מסיח את השומר', 'צא מהרכב (F) ופשוט חכה רגע ליד החנות. מנמן עושה את העבודה.'],
   ['נפץ 4 ויטרינות', 'היכנס לחנות, עמוד צמוד לוויטרינה והחזק E (במגע: להחזיק את הכפתור הצהוב). המאבטחים יגיעו מהחדר האחורי.'],
   ['ברח מהמשטרה', 'צא משדה הראייה של השוטרים עד שהכוכבים מפסיקים להבהב ונעלמים. X — מנמן מוריד 2 כוכבים.'],
   ['חזור למוסך', 'עקוב אחרי הקו הצהוב חזרה למוסך של S.']],
  [['סע לנקודת המארב', 'הטנדר מחכה מול המוסך. עקוב אחרי הקו הצהוב.'],
   ['עצור את המשאית המשוריינת', 'ירה במשאית או התנגש בה עד שהמד יורד ל־0%. השוטגן חזק מקרוב (מקש 4).'],
   ['חסל את המאבטחים', 'הסימנים האדומים מעל הראש מראים מי נשאר. רימון (G) עוזר כשהם מתחבאים.'],
   ['אסוף 3 שקי כסף', 'השקים הזהובים ליד המשאית — פשוט עבור עליהם.'],
   ['אבד את המשטרה וחזור למוסך', 'C — ג׳וג׳ו מנקה את כל הכוכבים. אחר כך סע למוסך.']],
  [['סע למחסן בנמל', 'המחסן של ג׳וג׳ו בנמל בדרום. עקוב אחרי הקו הצהוב.'],
   ['גל 1 — הגן על המחסן', 'עמוד ליד המחסן וחסל את הנחשים. הסימנים האדומים מראים איפה הם.'],
   ['גל 2 — רכב נחשים מגיע', 'מכונית עם 3 נחשים מגיעה מהכביש. ירה בה לפני שהם יוצאים.'],
   ['גל 3 — צפע מגיע', 'חסל את כל האויבים. Z — S מסמן את כולם.'],
   ['תפוס את צפע', 'צפע בורח במכונית ירוקה — רדוף אחריו (חץ אדום) וירה עד שהוא נעצר.']],
  [['סע לבנק', 'כל הכנופיה במסחרית. עקוב אחרי הקו הצהוב לבנק במרכז העיר.'],
   ['צא — מנמן מטפל בשומר', 'צא מהרכב וחכה שמנמן יסיח את השומר.'],
   ['השתלט על הבנק', 'חסל את המאבטחים. אל תפגע בבני הערובה (הידיים למעלה).'],
   ['הגן על S בזמן הקידוח', 'הישאר ליד הכספת והגן על S עד שהשעון מגיע ל־0. יס״מ מגיע מהכניסה.'],
   ['קח את הזהב — 4 שקים', 'השקים בתוך הכספת. עבור עליהם.'],
   ['ברח לסירה בנמל', 'המסחרית בחוץ. עקוב אחרי הקו הצהוב לרציף בנמל. ניטרו — Shift.']],
  [['פלס דרך בין המכולות', 'חסל את כל האויבים בין המכולות. השתמש במכולות כמחסה.'],
   ['חסל את הנחש', 'הנחש מסתער מדי פעם — זוז הצידה. השריון שלו (פס כחול) נגמר קודם.'],
   ['תפוס את גולן', 'גולן בורח ברכב — רדוף אחרי החץ האדום וירה עד שהוא נעצר.']],
];
function stepIndex(m) { let k = -1; for (let i = 0; i <= m.i && i < m.def.stages.length; i++) if (m.def.stages[i].obj) k++; return k; }
function updateSteps() {
  const el = $('steps'), m = G.mission;
  if (!m || G.state === 'title') { el.hidden = true; G._stepKey = ''; return; }
  const list = m.def.steps || STEPS[m.idx] || [], cur = stepIndex(m), key = m.def.title + ':' + cur;
  el.hidden = false;
  if (key === G._stepKey) return;
  G._stepKey = key;
  el.innerHTML = `<b>${m.def.title}</b><ol>${list.map((s, i) => `<li class="${i < cur ? 'done' : i === cur ? 'cur' : ''}">${s[0]}</li>`).join('')}</ol><small>שלב ${Math.max(1, cur + 1)} מתוך ${list.length}</small>`;
  placeSteps();
}
function stepHint(m) { const s = (m.def.steps || STEPS[m.idx] || [])[stepIndex(m)]; return s ? forTouch(s[1]) : null; }

/* ---------- crew management ---------- */
function crewById(id) { return G.crew.find(c => c.cid === id); }
function setCrew(ids, where) {
  const p = G.player;
  const spots = {
    garage: [[930, 2150], [1010, 2150], [1030, 2230]],
    jewel: [[2950, 1160]], bank: [[2260, 1700], [2340, 1700], [2300, 1730]], bankOut: [[2260, 1830], [2340, 1830], [2300, 1860]],
    warehouse: [[2560, 4120], [2640, 4120]], pier: [[1320, SEA_Y + 20], [1360, SEA_Y + 20], [1340, SEA_Y + 50]],
  };
  let k = 0;
  for (const c of G.crew) {
    const on = ids.includes(c.cid);
    if (on) {
      if (c.inCar) leaveCarInstant(c);
      if (!G.humans.includes(c)) G.humans.push(c);
      c.active = true; c.alive = true; c.down = false; c.hp = c.maxhp; c.task = null; c.god = false; c.ai = {};
      if (where) {
        const s = spots[where] && spots[where][k];
        if (s) { c.x = s[0]; c.y = s[1]; }
        else { c.x = p.x + Math.cos(k * 2) * 40; c.y = p.y + Math.sin(k * 2) * 40; }
        pushCircle(c, c.r);
      }
      k++;
    } else {
      if (c.inCar) leaveCarInstant(c);
      c.active = false;
      const i = G.humans.indexOf(c); if (i >= 0) G.humans.splice(i, 1);
    }
  }
}
function clearCops() {
  for (const h of G.humans) if (h.team === 'cop' && h.temp) { h.alive = false; h.gone = true; }
  for (const c of G.cars) if (c.cop) c.gone = true;
  G.heli = null;
}

/* ---------- mission runner ---------- */
const MS = {
  queue: null,
  start(idx) {
    const def = MISSIONS[idx];
    G.mission = { idx, def, i: -1, d: {}, cp: null, t: 0, marker: null };
    G.noPolice = false;
    setWanted(0);
    G.banner(def.title, def.sub, 3);
    G.stats.missionsTried++;
    this.next();
  },
  // side jobs run through the same runner, but don't move the story
  startJob(def) {
    G.mission = { idx: -1, def, job: true, i: -1, d: {}, cp: null, t: 0, marker: null };
    G.noPolice = false;
    G.banner(def.title, def.sub, 3);
    this.next();
  },
  next() {
    const m = G.mission; if (!m) return;
    m.i++;
    if (m.i >= m.def.stages.length) return this.complete();
    const st = m.def.stages[m.i];
    if (st.cp) this.saveCP();
    this.begin(st, false);
  },
  begin(st, restored) {
    const m = G.mission;
    m.st = st; m.t = 0; m.done = false; m.marker = null; m.hints = 0;
    G.objective(typeof st.obj === 'string' ? st.obj : '');
    if (st.start) st.start(m, restored);
    if (st.obj && !st.cut) { const h = stepHint(m); if (h) setTimeout(() => { if (G.mission === m && m.st === st) G.toast(h); }, 900); }
    if (st.cut) G.dlg.play(st.cut, () => { if (G.mission === m && m.st === st) m.done = true; });
  },
  saveCP() {
    const m = G.mission, p = G.player;
    const pos = p.inCar ? { x: p.inCar.x, y: p.inCar.y } : { x: p.x, y: p.y };
    m.cp = { i: m.i, money: G.money, inv: JSON.parse(JSON.stringify(G.inv)), gren: G.gren, armor: p.armor, x: pos.x, y: pos.y, keep: { truck: m.d.truck ? { x: m.d.truck.x, y: m.d.truck.y } : null } };
    G.toast('נקודת שמירה');
  },
  restore() {
    const m = G.mission; if (!m || !m.cp) return;
    const cp = m.cp;
    this.cleanup(true);
    G.money = cp.money;
    // weapons Loko owns when he falls stay his (ammo is filled up again by G.resetWorld)
    const had = G.inv;
    G.inv = JSON.parse(JSON.stringify(cp.inv));
    for (const k of WEAP_ORDER) if (had[k] && had[k].owned && G.inv[k]) G.inv[k].owned = true;
    for (const k of WEAP_ORDER) if (G.inv[k].owned) G.inv[k].ammo = Math.max(G.inv[k].ammo, WEAP[k].mag * 3);
    G.gren = Math.max(cp.gren, 2);
    G.revivePlayer(cp.x, cp.y, Math.max(cp.armor, 25));
    m.i = cp.i;
    m.d = { truck: cp.keep.truck ? { ...cp.keep.truck, hp: 1, maxhp: 1, a: 0 } : undefined };
    this.begin(m.def.stages[m.i], true);
    G.banner('חזרה לנקודת השמירה', m.def.title, 2);
  },
  cleanup(full) {
    for (const h of G.humans) if (h.mission && h.team !== 'crew') { if (h.inCar) leaveCarInstant(h); h.alive = false; h.gone = true; }
    for (const c of G.cars) if (c.mission && c.driver !== G.player) c.gone = true; else if (c.mission) c.mission = false;
    G.pickups = G.pickups.filter(k => k.kind !== 'bag');
    G.targets = []; G.boss = null;
    for (const c of G.crew) { c.task = null; c.god = false; }
    if (full) { clearCops(); setWanted(0); G.noPolice = false; G.julock = false; }
  },
  complete() {
    const m = G.mission;
    const def = m.def;
    G.addMoney(def.reward);
    Perks.gain(m.job ? 150 : 400, G.player.x, G.player.y);
    if (!m.job) { G.save.story = Math.max(G.save.story, m.idx + 1); G.stats.missions++; }
    this.cleanup(false);
    G.mission = null;
    if (def.done) def.done();
    G.objective('');
    G.banner(m.job ? 'העבודה בוצעה!' : 'השליחות הושלמה!', `${def.title} · ‎+${fmtMoney(def.reward)}`, 3.5);
    Snd.cash();
    G.persist();
    if (this.queue !== null) { const q = this.queue; this.queue = null; setTimeout(() => { if (!G.mission && G.state === 'play') this.start(q); }, 2600); }
  },
  fail(reason) {
    if (!G.mission) return;
    G.failReason = reason;
    G.onPlayerDeath(reason);
  },
  update(dt) {
    const m = G.mission; if (!m) return;
    m.t += dt;
    const st = m.st;
    if (!st.cut && st.update && !m.done) { if (st.update(m, dt)) m.done = true; }
    if (G.mission !== m) return;
    if (typeof st.obj === 'function') G.objective(st.obj(m));
    // stuck for a while? S gives a concrete hint over the radio
    if (st.obj && !st.cut && !m.done) {
      const due = m.hints === 1 ? 75 : m.hints >= 2 ? 1e9 : 35;
      if (m.t > due) { m.hints = (m.hints || 0) + 1; const h = stepHint(m); if (h) G.radio('S', 'טיפ: ' + h); }
    }
    if (m.done && !G.dlg.active) this.next();
  },
  abort() { if (!G.mission) return; this.cleanup(true); G.mission = null; setCrew([]); G.objective(''); },
};
