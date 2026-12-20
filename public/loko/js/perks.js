'use strict';
/* Skills: Loko gains experience from jobs, robberies, fights and stunts. Each new level gives one
   point to spend on a skill in the phone (⭐). Six skills, three ranks each. */

const PERKS = [
  { k: 'tough', icon: '❤️', name: 'עור עבה', txt: r => `עוד ${20 * r} נקודות חיים` },
  { k: 'hands', icon: '⚡', name: 'ידיים מהירות', txt: r => `טעינת נשק מהירה ב־${18 * r}%` },
  { k: 'eye', icon: '🎯', name: 'עין חדה', txt: r => `הכדורים מפוזרים פחות ב־${15 * r}%` },
  { k: 'wheel', icon: '🏎️', name: 'נהג מילוט', txt: r => `רכב מהיר יותר ב־${6 * r}%, ניטרו מתמלא מהר יותר` },
  { k: 'ghost', icon: '👻', name: 'צל ברחוב', txt: r => `המשטרה מאבדת אותך מהר יותר ב־${18 * r}%` },
  { k: 'pocket', icon: '💰', name: 'כיסים עמוקים', txt: r => `כל שטר שאתה מרים שווה ${12 * r}% יותר` },
];
const PERK_MAX = 3;

const Perks = {
  xpFor(n) { return 150 * n * (n + 1); }, // experience needed to reach level n: 300, 900, 1800, 3000…
  level() { let n = 0; while ((G.save.xp || 0) >= this.xpFor(n + 1)) n++; return n; },
  spent() { let s = 0; for (const k in G.save.perks || {}) s += G.save.perks[k]; return s; },
  points() { return this.level() - this.spent(); },
  r(k) { return (G.save && G.save.perks && G.save.perks[k]) || 0; },
  // a save from before skills existed: experience to match how far the story went, so nobody starts from zero
  init(s) {
    G.save.xp = s && s.xp != null ? s.xp : s ? this.xpFor(Math.min(6, s.story || 0)) : 0;
    G.save.perks = s && s.perks ? { ...s.perks } : {};
  },
  gain(n, x, y) {
    if (!G.save || !(n > 0) || G.state === 'title') return;
    const before = this.level();
    G.save.xp = (G.save.xp || 0) + Math.round(n);
    if (x !== undefined && n >= 50) floatText(x, y - 18, `⭐ ${Math.round(n)}`, '#ffd24a');
    const now = this.level();
    if (now > before) {
      G.banner(`רמה ${now}!`, G.touch ? 'נקודת כישורים חדשה — בטלפון ⭐' : 'נקודת כישורים חדשה — בטלפון ⭐ (מקש K)', 2.6);
      Snd.cash(); G.persist();
    }
  },
  // what the skills change on Loko himself
  apply() {
    const p = G.player;
    if (!p) return;
    const max = 150 + 20 * this.r('tough');
    if (p.maxhp !== max) { p.hp += Math.max(0, max - p.maxhp); p.maxhp = max; p.hp = Math.min(p.hp, max); }
  },
  buy(k) {
    if (this.points() <= 0 || this.r(k) >= PERK_MAX) return;
    G.save.perks[k] = this.r(k) + 1;
    this.apply(); Snd.cash(); G.persist();
    this.render();
  },
  open() {
    if (G.state !== 'play' && G.state !== 'phone') return;
    if (G.state === 'phone') Phone.close();
    if (G.state !== 'play' || G.dlg.active) return;
    G.state = 'skills'; $('skills').hidden = false; Snd.ui();
    this.render();
  },
  close() { $('skills').hidden = true; if (G.state === 'skills') G.state = 'play'; },
  render() {
    const lv = this.level(), xp = G.save.xp || 0, a = this.xpFor(lv), b = this.xpFor(lv + 1), pts = this.points();
    $('skLv').textContent = `רמה ${lv}`;
    $('skXp').style.width = Math.round((xp - a) / (b - a) * 100) + '%';
    $('skNext').textContent = `${(b - xp).toLocaleString('he-IL')} ניסיון לרמה הבאה`;
    $('skPts').textContent = pts > 0 ? `${pts} ${pts === 1 ? 'נקודה' : 'נקודות'} לחלוקה` : 'אין נקודות פנויות — עבודות, שוד וקרבות נותנים ניסיון';
    $('skPts').classList.toggle('has', pts > 0);
    const list = $('skList'); list.textContent = '';
    for (const pk of PERKS) {
      const r = this.r(pk.k), full = r >= PERK_MAX;
      const el = document.createElement('div'); el.className = 'perk' + (full ? ' full' : '');
      const pips = Array.from({ length: PERK_MAX }, (_, i) => `<i class="${i < r ? 'on' : ''}"></i>`).join('');
      el.innerHTML = `<span class="pi">${pk.icon}</span><div><b>${pk.name}</b><small>${pk.txt(full ? r : r + 1)}${full ? '' : r ? ' (בדרגה הבאה)' : ''}</small><span class="pips">${pips}</span></div>`;
      const btn = document.createElement('button');
      btn.textContent = full ? 'מלא' : 'שדרג'; btn.disabled = full || pts <= 0;
      btn.addEventListener('click', () => this.buy(pk.k));
      el.appendChild(btn); list.appendChild(el);
    }
  },
  // the small badge on the phone button when a point is waiting
  hud() {
    const pts = G.save && G.save.perks ? this.points() : 0;
    const b = $('phoneBtn');
    if (b._pts !== pts) { b._pts = pts; b.classList.toggle('pts', pts > 0); $('phSkills').classList.toggle('pts', pts > 0); }
  },
};

$('phSkills').addEventListener('click', () => Perks.open());
$('skClose').addEventListener('click', () => Perks.close());

// for automated tests
Object.assign(window.__loko, { Perks, Weather });
