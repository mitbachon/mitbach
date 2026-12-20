import { expect, test, devices, type Page } from '@playwright/test';

// Loko (/loko/): store robbery and the jewellery-store windows, played the way a phone player does.
// Touch tests run once, in the iPhone project, turned to landscape like the game asks.

declare global {
  interface Window { G: any; __loko: any; __tap: (sel: string, type: string) => void; __rand: (v: number | null) => void }
}

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

// game time is capped at 50 ms a frame, so on a slow CI machine it runs behind the clock: waits on it are generous
async function newGame(page: Page, touch: boolean) {
  await page.goto('/loko/index.html');
  await page.evaluate(() => localStorage.removeItem('loko-save-v1'));
  await page.reload();
  await page.waitForFunction(() => document.getElementById('loading')?.hidden === true);
  if (touch) await page.tap('#tNew'); else await page.click('#tNew');
  await page.waitForFunction(() => window.G && window.G.state === 'play');
  await page.evaluate(() => {
    while (window.G.dlg.active) window.G.dlg.close();
    window.G.debugGod = true;
    // pin the dice (the clerk's 15% shotgun) for a moment, then give them back
    const real = Math.random;
    window.__rand = (v) => { Math.random = v === null ? real : () => v; };
    // a finger on an on-screen button, as iOS sends it
    window.__tap = (sel, type) => {
      const el = document.querySelector(sel) as HTMLElement, r = el.getBoundingClientRect();
      const t = new Touch({ identifier: 9, target: el, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 });
      el.dispatchEvent(new TouchEvent(type, { touches: type === 'touchend' ? [] : [t], changedTouches: [t], bubbles: true, cancelable: true }));
    };
  });
}

/** stand inside a corner store, in front of the counter, with no shotgun surprise */
async function enterStore(page: Page, which: 'corner' | 'casino' = 'corner') {
  return page.evaluate((which) => {
    const { G } = window, { W } = window.__loko;
    const st = W.stores.find((s: any) => (which === 'casino' ? s.casino : !s.gas && !s.casino));
    st.cool = 0; st.rob = 0;
    const x = which === 'casino' ? st.cashier.x - 90 : st.cashier.x, y = which === 'casino' ? st.cashier.y : st.cashier.y + 55;
    G.place(x, y);
    G.player.a = which === 'casino' ? 0 : Math.PI; // facing away from the clerk: only the button should count
    return W.stores.indexOf(st);
  }, which);
}

test.describe('touch (iPhone landscape)', () => {
  const { viewport, hasTouch, isMobile } = devices['iPhone 13 landscape'];
  test.use({ viewport, hasTouch, isMobile });
  test.beforeEach(({}, info) => { test.skip(info.project.name !== 'iphone', 'touch tests run in the iPhone project'); });

  test('one tap on the yellow button robs a store, even when Loko turns away', async ({ page }) => {
    const errors = watchErrors(page);
    await newGame(page, true);
    const i = await enterStore(page);
    await page.waitForTimeout(300);
    await expect(page.locator('#bAct')).toHaveText('שדוד את הקופה');
    await page.evaluate(() => { window.__rand(0.99); window.__tap('#bAct', 'touchstart'); });
    await page.waitForTimeout(120);
    // let go and turn to watch the door for cops: the clerk keeps filling the bag while Loko stays in the store
    await page.evaluate(() => { window.__tap('#bAct', 'touchend'); window.__rand(null); window.G.player.a = Math.PI / 2; });
    await page.waitForFunction((i) => window.__loko.W.stores[i].cool > 0, i, { timeout: 20000 });
    expect(await page.evaluate(() => window.G.stats.stores)).toBe(1);
    expect(errors).toEqual([]);
  });

  test('holding the button before walking in still robs', async ({ page }) => {
    await newGame(page, true);
    await page.evaluate(() => { const st = window.__loko.W.stores.find((s: any) => !s.gas && !s.casino); window.G.place(st.door.x, st.door.y + 80); });
    await page.waitForTimeout(200);
    await page.evaluate(() => { window.__rand(0.99); window.__tap('#bAct', 'touchstart'); });
    await page.waitForTimeout(200);
    const i = await enterStore(page);
    await page.waitForTimeout(300);
    await page.evaluate(() => window.__rand(null));
    await page.waitForFunction((i) => window.__loko.W.stores[i].cool > 0, i, { timeout: 20000 });
    await page.evaluate(() => { window.__tap('#bAct', 'touchend'); });
  });

  test('the yellow button smashes the jewellery-store windows', async ({ page }) => {
    const errors = watchErrors(page);
    await newGame(page, true);
    await page.evaluate(() => {
      const { G } = window, { W, MS } = window.__loko;
      MS.start(1);
      while (G.dlg.active) G.dlg.close();
      const m = G.mission; m.i = 3; MS.begin(m.def.stages[3], true);
      const v = W.vitrines[0]; G.place(v.x + v.w / 2, v.y + v.h / 2 + 30);
    });
    await page.waitForTimeout(300);
    await expect(page.locator('#bAct')).toHaveText('נפץ ויטרינה');
    await page.evaluate(() => { window.__tap('#bAct', 'touchstart'); });
    await page.waitForFunction(() => window.G.mission.d.smashed >= 1, null, { timeout: 20000 });
    await page.evaluate(() => { window.__tap('#bAct', 'touchend'); });
    expect(await page.evaluate(() => window.G.mission.d.smashed)).toBe(1);
    expect(errors).toEqual([]);
  });
  test('getting out of a boxed-in car never leaves Loko stuck', async ({ page }) => {
    const errors = watchErrors(page);
    await newGame(page, true);
    // a car parked along a wall, with cars right behind, ahead and beside it
    await page.evaluate(() => {
      const { G, W } = window.__loko, w = window as any;
      const b = W.buildings.find((q: any) => q.w > 200 && !q.label);
      for (const c of G.cars) c.gone = true;
      const y = b.y + b.h + 23, x = b.x + b.w / 2;
      const car = w.mkCar('sedan', x, y, 0); w.mkCar('van', x, y + 38, 0); w.mkCar('sedan', x + 62, y, 0); w.mkCar('sedan', x - 62, y, 0);
      G.place(car.x, car.y); w.enterCar(G.player, car);
    });
    await page.waitForTimeout(300);
    await page.evaluate(() => { window.__tap('#bAct', 'touchstart'); window.__tap('#bAct', 'touchend'); });
    await page.waitForFunction(() => !window.G.player.inCar, null, { timeout: 20000 });
    // the left thumb pushes down and to the right for a second (of game time)
    const start = await page.evaluate(() => ({ x: window.G.player.x, y: window.G.player.y, t: window.G.time }));
    await page.evaluate(() => {
      const z = document.getElementById('tzone')!, x0 = 190, y0 = innerHeight - 90;
      const t = (x: number, y: number) => new Touch({ identifier: 3, target: z, clientX: x, clientY: y });
      z.dispatchEvent(new TouchEvent('touchstart', { touches: [t(x0, y0)], changedTouches: [t(x0, y0)], bubbles: true, cancelable: true }));
      z.dispatchEvent(new TouchEvent('touchmove', { touches: [t(x0 + 40, y0 + 40)], changedTouches: [t(x0 + 40, y0 + 40)], bubbles: true, cancelable: true }));
    });
    await page.waitForFunction((t0) => window.G.time - t0 >= 1.2, start.t, { timeout: 20000 });
    const end = await page.evaluate(() => ({ x: window.G.player.x, y: window.G.player.y }));
    expect(Math.hypot(end.x - start.x, end.y - start.y)).toBeGreaterThan(100);
    expect(errors).toEqual([]);
  });

  test('a passer-by who calms down after running away never freezes Loko', async ({ page }) => {
    const errors = watchErrors(page);
    await newGame(page, true);
    // a friend who walked beside someone has no walking direction of its own; after a scare it goes back to the sidewalk
    await page.waitForFunction(() => window.G.humans.some((h: any) => h.team === 'civ' && h.ctrl === 'civ' && h.alive && !h.inCar && h.ai && h.ai.ring), null, { timeout: 20000 });
    const ok = await page.evaluate(() => {
      const { G } = window.__loko;
      const c = G.humans.find((h: any) => h.team === 'civ' && h.ctrl === 'civ' && h.alive && !h.inCar && h.ai && h.ai.ring);
      if (!c) return false;
      delete c.ai.dir; c.ai.lead = null; c.ai.cross = null; c.ai.idle = 0; c.ai.panic = 0.05; c.ai.fx = c.x + 50; c.ai.fy = c.y;
      (window as any).__calm = c;
      return true;
    });
    expect(ok).toBe(true);
    const start = await page.evaluate(() => ({ x: window.G.player.x, y: window.G.player.y, t: window.G.time }));
    await page.evaluate(() => {
      const z = document.getElementById('tzone')!, x0 = 190, y0 = innerHeight - 90;
      const t = (x: number, y: number) => new Touch({ identifier: 3, target: z, clientX: x, clientY: y });
      z.dispatchEvent(new TouchEvent('touchstart', { touches: [t(x0, y0)], changedTouches: [t(x0, y0)], bubbles: true, cancelable: true }));
      z.dispatchEvent(new TouchEvent('touchmove', { touches: [t(x0, y0 - 45)], changedTouches: [t(x0, y0 - 45)], bubbles: true, cancelable: true }));
    });
    await page.waitForFunction((t0) => window.G.time - t0 >= 1.2, start.t, { timeout: 20000 });
    const end = await page.evaluate(() => { const c = (window as any).__calm; return { x: window.G.player.x, y: window.G.player.y, civ: [c.x, c.y, c.mvx, c.mvy].every(Number.isFinite) }; });
    expect(end.civ).toBe(true);
    expect(Math.hypot(end.x - start.x, end.y - start.y)).toBeGreaterThan(40);
    expect(errors).toEqual([]);
  });

  test('after dying the city is fresh: burned cars and fires are gone, weapons stay with full ammo', async ({ page }) => {
    const errors = watchErrors(page);
    await newGame(page, true);
    const before = await page.evaluate(() => {
      const { G } = window.__loko, w = window as any, p = G.player;
      const car = w.mkCar('sedan', p.x + 300, p.y, 0); w.wreckCar(car);
      const burning = w.mkCar('sedan', p.x - 300, p.y, 0); burning.burn = 3;
      w.ignite(p.x + 120, p.y + 40, 30, null, 60, true);
      G.decals.push({ x: p.x, y: p.y, r: 15, t: 'scorch' });
      G.inv.uzi.owned = true; G.inv.uzi.ammo = 0; G.inv.uzi.mag = 0; G.inv.pistol.ammo = 0;
      w.__wreck = car; w.__burning = burning;
      return { owned: Object.keys(G.inv).filter((k: string) => G.inv[k].owned) };
    });
    await page.evaluate(() => window.__loko.G.onPlayerDeath());
    await page.waitForFunction(() => window.G.state === 'play' && window.G.player.alive, null, { timeout: 20000 });
    // read at once: a line on screen after waking up pauses the city, so nothing may be left for a later frame to clear
    const after = await page.evaluate(() => {
      const { G } = window.__loko, w = window as any;
      return {
        wreck: G.cars.includes(w.__wreck), burning: G.cars.includes(w.__burning), anyWreck: G.cars.some((c: any) => c.wreck),
        fires: (G.fires || []).length, decals: G.decals.length,
        owned: Object.keys(G.inv).filter((k: string) => G.inv[k].owned), uzi: { ...G.inv.uzi }, pistol: G.inv.pistol.ammo,
      };
    });
    expect(after.wreck).toBe(false);
    expect(after.burning).toBe(false);
    expect(after.anyWreck).toBe(false);
    expect(after.fires).toBe(0);
    expect(after.decals).toBe(0);
    expect(after.owned).toEqual(before.owned);
    expect(after.uzi.mag).toBe(32);
    expect(after.uzi.ammo).toBeGreaterThanOrEqual(96);
    expect(after.pistol).toBeGreaterThanOrEqual(36);
    expect(errors).toEqual([]);
  });

  test('button size and transparency are set in the pause menu and kept on the phone', async ({ page }) => {
    await newGame(page, true);
    await page.tap('#pauseBtn');
    await page.tap('[data-ts=bs][data-d="1"]');
    await page.tap('[data-ts=bs][data-d="1"]');
    await page.tap('[data-ts=bo][data-d="-1"]');
    await expect(page.locator('#tsBs')).toHaveText('110%');
    await expect(page.locator('#tsBo')).toHaveText('85%');
    await page.reload();
    await page.waitForFunction(() => document.getElementById('loading')?.hidden === true);
    const v = await page.evaluate(() => ({ bs: document.documentElement.style.getPropertyValue('--bs'), bo: document.documentElement.style.getPropertyValue('--bo') }));
    expect(v).toEqual({ bs: '1.10', bo: '0.85' });
  });

  test('turning the phone upright and back never stacks buttons on each other', async ({ page }) => {
    const errors = watchErrors(page);
    await newGame(page, true);
    const overlaps = () => page.evaluate(() => {
      const els = [...document.querySelectorAll('#tpad .tb, #tabil button, #phoneBtn, #pauseBtn, #bl, #tr, #obj, .stick')]
        .filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden');
      const R = els.map((e) => [e.id || e.className, e.getBoundingClientRect()] as const);
      const out: string[] = [];
      for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
        const a = R[i][1], b = R[j][1];
        if (a.left < b.right - 3 && b.left < a.right - 3 && a.top < b.bottom - 3 && b.top < a.bottom - 3) out.push(`${R[i][0]} x ${R[j][0]}`);
      }
      for (const [n, r] of R) if (r.left < -2 || r.top < -2 || r.right > innerWidth + 2 || r.bottom > innerHeight + 2) out.push(`${n} off screen`);
      return out;
    });
    const turn = async (w: number, h: number) => {
      await page.setViewportSize({ width: w, height: h });
      await page.evaluate(() => dispatchEvent(new Event('orientationchange')));
      await page.waitForTimeout(900);
    };
    const { width, height } = page.viewportSize()!;
    expect(await overlaps()).toEqual([]);
    await turn(height, width); // upright
    await page.tap('#rotOk');
    expect(await overlaps()).toEqual([]);
    await page.evaluate(() => { const w = window as any, G = window.G; const c = G.cars.find((c: any) => !c.cop && !c.driver); G.place(c.x, c.y); w.enterCar(G.player, c); });
    await page.waitForTimeout(300);
    expect(await overlaps()).toEqual([]);
    await turn(width, height); // and back
    expect(await overlaps()).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('the skip button ends a conversation and starts what it leads to', async ({ page }) => {
    const errors = watchErrors(page);
    await newGame(page, true);
    await page.evaluate(() => { (window as any).__done = false; window.G.dlg.play([['S', 'אחת'], ['loko', 'שתיים'], ['S', 'שלוש']], () => { (window as any).__done = true; }); });
    await expect(page.locator('#dSkip')).toBeVisible();
    await page.tap('#dSkip');
    expect(await page.evaluate(() => ({ done: (window as any).__done, active: window.G.dlg.active }))).toEqual({ done: true, active: false });
    expect(errors).toEqual([]);
  });

  test('a new skill is bought from the phone and makes Loko tougher', async ({ page }) => {
    const errors = watchErrors(page);
    await newGame(page, true);
    await page.evaluate(() => { window.G.save.xp = 300; }); // level 1: one point to spend
    await expect(page.locator('#phoneBtn')).toHaveClass(/pts/);
    await page.tap('#phoneBtn');
    await page.tap('#phSkills');
    await page.locator('#skList .perk', { hasText: 'עור עבה' }).locator('button').tap();
    const r = await page.evaluate(() => ({ maxhp: window.G.player.maxhp, saved: JSON.parse(localStorage.getItem('loko-save-v1')!).perks }));
    expect(r).toEqual({ maxhp: 170, saved: { tough: 1 } });
    await page.tap('#skClose');
    expect(await page.evaluate(() => window.G.state)).toBe('play');
    expect(errors).toEqual([]);
  });
});

test.describe('keyboard', () => {
  test.beforeEach(({}, info) => { test.skip(info.project.name !== 'desktop', 'keyboard tests run in the desktop project'); });

  test('the rush delivery pays a speed bonus, and running out of time fails it', async ({ page }) => {
    const errors = watchErrors(page);
    await newGame(page, false);
    await page.evaluate('MS.abort(); Jobs.list = [{ type: "rush", pay: 4000 }]; Jobs.start(0)');
    await page.evaluate('{ const b = G.pickups.find(k => k.kind === "bag"); G.place(b.x, b.y); }');
    await page.waitForFunction('G.mission && G.mission.i === 1');
    const before = await page.evaluate(() => window.G.money);
    await page.evaluate('{ const b = G.mission.d.buyer; G.place(b.x, b.y); }');
    await page.waitForFunction('!G.mission');
    expect(await page.evaluate(() => window.G.money)).toBe(before + 4000 + 1000);
    // again, too slow this time
    await page.evaluate('Jobs.list = [{ type: "rush", pay: 4000 }]; Jobs.start(0); { const b = G.pickups.find(k => k.kind === "bag"); G.place(b.x, b.y); }');
    await page.waitForFunction('G.mission && G.mission.i === 1');
    await page.evaluate('G.mission.d.left = 0.1');
    await page.waitForFunction(() => window.G.state === 'dead');
    await expect(page.locator('#deathS')).toHaveText('הזמן נגמר — הקונה הלך');
    expect(errors).toEqual([]);
  });

  test('holding the corner: waves come, walking away fails, a full minute wins', async ({ page }) => {
    const errors = watchErrors(page);
    await newGame(page, false);
    await page.evaluate('MS.abort(); Jobs.list = [{ type: "turf", pay: 5000 }]; Jobs.start(0); G.place(G.mission.marker.x, G.mission.marker.y)');
    await page.waitForFunction('G.mission.i === 1 && G.mission.d.wave >= 1');
    expect(await page.evaluate('G.crew.find(c => c.cid === "menman").active')).toBe(true);
    await page.evaluate('G.mission.t = 60');
    await page.waitForFunction('G.mission.i === 2');
    await page.evaluate(() => window.__loko.killAll());
    await page.waitForFunction('!G.mission');
    expect(await page.evaluate('G.crew.filter(c => c.active).length')).toBe(0);
    // again, and walk away from the corner
    await page.evaluate('Jobs.list = [{ type: "turf", pay: 5000 }]; Jobs.start(0); G.place(G.mission.marker.x, G.mission.marker.y)');
    await page.waitForFunction('G.mission.i === 1');
    await page.evaluate('G.mission.d.out = 7.8; G.place(G.mission.marker.x + 700, G.mission.marker.y)');
    await page.waitForFunction(() => window.G.state === 'dead');
    await expect(page.locator('#deathS')).toHaveText('עזבת את הפינה');
    expect(errors).toEqual([]);
  });

  test('chapter 8 waits for the club; buying it in the phone opens the chapter and pays every morning', async ({ page }) => {
    const errors = watchErrors(page);
    await newGame(page, false);
    await page.evaluate(() => {
      const { G, MS } = window.__loko;
      MS.abort(); G.save.story = 7; G.money = 70000;
      G.place(G.player.x, G.player.y);
    });
    // at the garage without the club: no chapter, a hint instead
    await page.evaluate(() => { const { G, W } = window.__loko; G.place(W.poi.garage.x, W.poi.garage.y); });
    await page.waitForTimeout(800);
    expect(await page.evaluate(() => !!window.__loko.G.mission)).toBe(false);
    // buy it from the phone
    await page.evaluate(() => { const { G, W } = window.__loko; G.place(W.poi.garage.x + 300, W.poi.garage.y + 300); });
    await page.click('#phoneBtn');
    await page.click('#phBiz');
    await page.locator('#bizList button', { hasText: '60,000' }).click();
    const after = await page.evaluate(() => ({ money: window.__loko.G.money, owned: window.__loko.Biz.owned('club'), inc: window.__loko.Biz.income() }));
    expect(after).toEqual({ money: 10000, owned: true, inc: 3000 });
    await page.click('#bizClose');
    // six in the morning: the club pays
    await page.evaluate(() => { const { G, Biz } = window.__loko; G.hour = 5.99; Biz.lastHour = 5.99; });
    await page.waitForFunction(() => window.__loko.G.money >= 13000, null, { timeout: 20000 });
    // now the garage starts chapter 8
    await page.evaluate(() => { const { G, W } = window.__loko; G.place(W.poi.garage.x, W.poi.garage.y); });
    await page.waitForFunction(() => window.__loko.G.mission && window.__loko.G.mission.idx === 7, null, { timeout: 20000 });
    expect(errors).toEqual([]);
  });

  test('loading a save with businesses pays nothing until the next morning', async ({ page }) => {
    await page.goto('/loko/index.html');
    await page.evaluate(() => localStorage.setItem('loko-save-v1', JSON.stringify({ v: 1, story: 8, abil: { S: true, menman: true, juju: true }, packages: [], money: 5000, gren: 3, hour: 13, biz: { club: true } })));
    await page.reload();
    await page.waitForFunction(() => document.getElementById('loading')?.hidden === true);
    // the clock on the title screen was in the small hours (as after a night of playing)
    await page.evaluate(() => { window.__loko.G.hour = 3; });
    await page.click('#tCont');
    await page.waitForFunction(() => window.G && window.G.state === 'play');
    const t0 = await page.evaluate(() => window.G.time);
    await page.waitForFunction(t => window.G.time > t + 1.5, t0);
    expect(await page.evaluate(() => ({ money: window.__loko.G.money, owned: window.__loko.Biz.owned('club') }))).toEqual({ money: 5000, owned: true });
  });

  test('the single offline file starts and has all 30 chapters', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/loko/loko-offline.html');
    await page.waitForFunction(() => document.getElementById('loading')?.hidden === true, null, { timeout: 60000 });
    await page.click('#tNew');
    await page.waitForFunction(() => window.G && window.G.state === 'play');
    expect(await page.evaluate(`({ n: MISSIONS.length, club: !!W.poi.club, mayor: !!W.poi.hosenHQ })`)).toEqual({ n: 30, club: true, mayor: true });
    expect(errors).toEqual([]);
  });

  test('the Fox helicopter stays to fight with no police stars, and falls when shot down', async ({ page }) => {
    const errors = watchErrors(page);
    await newGame(page, false);
    // chapter 22, straight to the helicopter
    await page.evaluate(`(() => {
      MS.abort(); G.save.story = 21; MS.start(21);
      while (G.mission.i < 4) { while (G.dlg.active) G.dlg.close(); G.mission.done = true; MS.update(0.016); }
      while (G.dlg.active) G.dlg.close();
    })()`);
    const t0 = await page.evaluate(() => window.G.time);
    await page.waitForFunction(t => window.G.time > t + 3, t0);
    const mid: any = await page.evaluate(`({ heli: !!G.heli, leave: G.heli && G.heli.leave, wanted: G.wanted, boss: G.boss && G.boss.name, rpg: G.inv.rpg.owned })`);
    expect(mid).toEqual({ heli: true, leave: false, wanted: 0, boss: 'השועל', rpg: true });
    await page.evaluate(`G.heli.hp = 0`);
    await page.waitForFunction(() => window.G.mission && window.G.mission.i === 5, null, { timeout: 15000 });
    expect(errors).toEqual([]);
  });

  test('two quick kills make a streak that pays extra', async ({ page }) => {
    await newGame(page, false);
    const r: any = await page.evaluate(`(() => {
      MS.abort();
      const m0 = G.money, p = G.player;
      const a = enemy(p.x + 300, p.y, { aggro: false }), b = enemy(p.x + 320, p.y, { aggro: false });
      kill(a, p); kill(b, p);
      return { combo: G.combo, extra: G.money - m0 };
    })()`);
    expect(r).toEqual({ combo: 2, extra: 80 });
  });

  test('a phone that cannot keep up gets a lighter picture by itself', async ({ page }) => {
    await newGame(page, false);
    const r: any = await page.evaluate(`(() => {
      const dpr0 = DPR;
      for (let i = 0; i < 250; i++) Perf.tick(40); // 10 slow seconds
      const step1 = { low: G.lowFx, dpr: DPR };
      for (let i = 0; i < 250; i++) Perf.tick(40);
      return { dpr0, step1, low: G.lowFx };
    })()`);
    expect(r.step1).toEqual({ low: 1, dpr: 1 });
    expect(r.low).toBe(2);
  });

  test('the casino cage drops its cash where Loko can pick it up', async ({ page }) => {
    await newGame(page, false);
    const i = await enterStore(page, 'casino');
    await page.evaluate(() => window.__rand(0.99));
    await page.keyboard.down('KeyE');
    await page.waitForTimeout(300);
    await page.evaluate(() => window.__rand(null));
    await page.waitForFunction((i) => window.__loko.W.stores[i].cool > 0, i, { timeout: 20000 });
    await page.keyboard.up('KeyE');
    const cash = await page.evaluate(() => window.G.pickups.filter((k: any) => k.kind === 'cash').map((k: any) => !!(window as any).pointInSolid(k.x, k.y, 6)));
    expect(cash.length).toBeGreaterThan(0);
    expect(cash).not.toContain(true);
  });

  test('a clerk who pulled a shotgun calms down, and the store opens again', async ({ page }) => {
    await newGame(page, false);
    const i = await enterStore(page);
    // the clerk fights back, Loko runs away and stays away
    await page.evaluate((i) => {
      const { G } = window, st = window.__loko.W.stores[i], ck = st.clerk;
      G.player.a = Math.atan2(ck.y - G.player.y, ck.x - G.player.x);
      window.__rand(0.01);
      (window as any).robberies(0.05);
      window.__rand(null);
      G.place(st.x + 1500, st.y + 1500);
    }, i);
    expect(await page.evaluate((i) => !!window.__loko.W.stores[i].fight, i)).toBe(true);
    await page.waitForTimeout(300);
    await page.evaluate(() => { for (let k = 0; k < 40; k++) (window as any).robberies(1); });
    const st = await page.evaluate((i) => { const s = window.__loko.W.stores[i]; return { fight: !!s.fight, clerk: s.clerk.alive, team: s.clerk.team }; }, i);
    expect(st).toEqual({ fight: false, clerk: true, team: 'civ' });
  });

  test('money from a robbery is still there after closing and reopening the game', async ({ page }) => {
    await page.goto('/loko/index.html');
    await page.evaluate(() => localStorage.setItem('loko-save-v1', JSON.stringify({ v: 1, story: 1, abil: { S: true, menman: false, juju: false }, packages: [], money: 0, gren: 3, hour: 13 })));
    await page.reload();
    await page.waitForFunction(() => document.getElementById('loading')?.hidden === true);
    await page.click('#tCont');
    await page.waitForFunction(() => window.G && window.G.state === 'play');
    await page.evaluate(() => { while (window.G.dlg.active) window.G.dlg.close(); window.G.debugGod = true; window.G.persistT = 20; });
    // a robbery pays 600: the cash lies on the floor, Loko picks it up
    await page.evaluate(() => { const p = window.G.player; (window as any).addPickup(p.x, p.y, 'cash', 600); });
    await page.waitForFunction(() => window.G.money === 600);
    // close the game a few seconds later, before the 20-second autosave
    await page.waitForTimeout(1500);
    await page.reload();
    await page.waitForFunction(() => document.getElementById('loading')?.hidden === true);
    await page.click('#tCont');
    await page.waitForFunction(() => window.G && window.G.state === 'play');
    expect(await page.evaluate(() => window.G.money)).toBe(600);
  });

  test('an old save gets experience for its story, and skills survive closing the game', async ({ page }) => {
    await page.goto('/loko/index.html');
    await page.evaluate(() => localStorage.setItem('loko-save-v1', JSON.stringify({ v: 1, story: 3, abil: { S: true, menman: true, juju: false }, packages: [], money: 0, gren: 3, hour: 13 })));
    await page.reload();
    await page.waitForFunction(() => document.getElementById('loading')?.hidden === true);
    await page.click('#tCont');
    await page.waitForFunction(() => window.G && window.G.state === 'play');
    const lv = await page.evaluate(() => { while (window.G.dlg.active) window.G.dlg.close(); const P = window.__loko.Perks; return { lv: P.level(), pts: P.points() }; });
    expect(lv).toEqual({ lv: 3, pts: 3 });
    await page.evaluate(() => { const P = window.__loko.Perks; P.buy('pocket'); const p = window.G.player; (window as any).addPickup(p.x, p.y, 'cash', 100); });
    await page.waitForFunction(() => window.G.money === 112); // deep pockets: +12%
    await page.reload();
    await page.waitForFunction(() => document.getElementById('loading')?.hidden === true);
    await page.click('#tCont');
    await page.waitForFunction(() => window.G && window.G.state === 'play');
    const after = await page.evaluate(() => ({ perks: window.G.save.perks, money: window.G.money, xp: window.G.save.xp }));
    expect(after.perks).toEqual({ pocket: 1 });
    expect(after.money).toBe(112);
    expect(after.xp).toBeGreaterThan(1800);
  });

  test('characters talk with their recorded voices, and a line without a recording still talks', async ({ page }) => {
    const errors = watchErrors(page);
    const mp3: string[] = [];
    page.on('requestfinished', (r) => { if (r.url().endsWith('.mp3')) mp3.push(r.url().split('/voice/')[1]); });
    await newGame(page, false);
    await page.mouse.click(400, 300); // a click: the browser now lets the game play sound
    const r = await page.evaluate(async () => {
      const { Voice } = window.__loko;
      const spoken: string[] = [];
      speechSynthesis.speak = (u: SpeechSynthesisUtterance) => { spoken.push(u.text); };
      Voice.on = true;
      const key = Object.keys(Voice.clips).find((k) => k.startsWith('loko|'))!;
      Voice.say('loko', key.slice(5), true);
      for (let i = 0; i < 40 && !(Voice.cur && Voice.cur.src); i++) await new Promise((ok) => setTimeout(ok, 50));
      const playing = !!(Voice.cur && Voice.cur.src);
      Voice.say('loko', 'שורה בלי הקלטה', true); // a line made up on the spot
      return { id: Voice.clips[key][0], playing, spoken, after: Voice.cur };
    });
    expect(r.playing).toBe(true);
    expect(mp3).toContain(r.id + '.mp3');
    expect(r.spoken).toEqual(['שורה בלי הקלטה']);
    expect(r.after).toBeNull(); // the new line stopped the recording
    expect(errors).toEqual([]);
  });

  test('rain falls, makes rings on the road and stops again without errors', async ({ page }) => {
    const errors = watchErrors(page);
    await newGame(page, false);
    await page.evaluate(() => (window as any).setWeather(1));
    await page.waitForTimeout(800);
    const r = await page.evaluate(() => ({ rain: window.__loko.Weather.rain, rings: window.G.parts.some((q: any) => q.type === 'ring') }));
    expect(r).toEqual({ rain: 1, rings: true });
    await page.evaluate(() => (window as any).setWeather(0));
    await page.waitForTimeout(300);
    expect(errors).toEqual([]);
  });
});
