import { expect, test, type Page } from '@playwright/test';

// The farm (/farm/): money the hired hands earn while the game is closed.
// The farm is a 3D game; it runs once, in the desktop project.

const KEY = 'golden-farm-save-v1';
const HOUR = 3600e3;

/** a farm with one hired hand that earns 2 coins a second, last saved `ago` ms back */
async function seed(page: Page, ago: number) {
  // write the save from another page of the site, so the farm's own "save when leaving" can't overwrite it
  await page.goto('/favicon.png');
  await page.evaluate(([key, t]) => {
    localStorage.removeItem(key); localStorage.removeItem(key + '-bak');
    localStorage.setItem(key, JSON.stringify({ v: 1, un: ['coop', 'shed', 'hand1'], lvl: 3, money: 100, rate: 2, t, ch: 1, day: new Date().toDateString(), seen: { intro1: 1, travis: 1 }, stats: { harvested: 5, earned: 500 } }));
  }, [KEY, Date.now() - ago] as const);
}

async function open(page: Page) {
  await page.goto('/farm/index.html');
  await page.waitForFunction(() => (window as any).__farm && !document.getElementById('fade'), null, { timeout: 30_000 });
  return page.evaluate((key) => ({
    money: Math.round((window as any).__farm.S.money),
    away: document.getElementById('away')!.style.display !== 'none',
    text: document.getElementById('away')!.innerText.replace(/\s+/g, ' '),
    saved: Math.round(JSON.parse(localStorage.getItem(key) || '{}').money),
  }), KEY);
}

test.beforeEach(({}, info) => { test.skip(info.project.name !== 'desktop', 'the farm runs once, in the desktop project'); });

test('two hours away pays once, and reopening does not pay again', async ({ page }) => {
  await seed(page, 2 * HOUR);
  const first = await open(page);
  expect(first.away).toBe(true);
  expect(first.text).toMatch(/7,20\d/); // 7,200 s × 2 coins × ½ (a slow page load adds a coin a second)
  await page.click('#play');
  await page.waitForTimeout(500);
  const collected = await page.evaluate(() => Math.round((window as any).__farm.S.money));
  expect(collected).toBeGreaterThanOrEqual(7300);
  expect(collected).toBeLessThan(7310);
  const again = await open(page);
  expect(again.away).toBe(false);
  expect(again.money).toBe(collected);
});

test('ten hours away is capped at three', async ({ page }) => {
  await seed(page, 10 * HOUR);
  const s = await open(page);
  expect(s.text).toContain('10,800');
});

test('closing the game before collecting keeps the earnings for next time', async ({ page }) => {
  await seed(page, 2 * HOUR);
  expect((await open(page)).text).toMatch(/7,20\d/);
  // close without pressing "collect", then come back a minute later
  const back = await open(page);
  expect(back.away).toBe(true);
  expect(back.text).toMatch(/7,20\d/);
  await page.click('#play');
  await page.waitForTimeout(500);
  const collected = await page.evaluate(() => Math.round((window as any).__farm.S.money));
  expect(collected).toBeGreaterThanOrEqual(7300);
  expect(collected).toBeLessThan(7310);
  const third = await open(page);
  expect(third.away).toBe(false);
  expect(third.money).toBe(collected);
});
