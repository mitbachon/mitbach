import { expect, test, type Page } from '@playwright/test';

// The plumbing business site (/zuaretz/): one HTML file, filled in through CONFIG at its top.

const open = async (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/zuaretz/index.html');
  await expect(page.locator('#taptxt')).toBeVisible();
  return errors;
};

/** the same page with the owner's details filled in */
const fill = (page: Page) =>
  page.route('**/zuaretz/index.html', async (route) => {
    const res = await route.fetch();
    let body = await res.text();
    body = body
      .replace('phone:     "[להכניס מספר טלפון]"', 'phone: "050-0000000"')
      .replace('whatsapp:  "[להכניס מספר וואטסאפ]"', 'whatsapp: "050-0000000"')
      .replace('area:      "[להכניס אזור שירות]"', 'area: "אזור הבדיקה"');
    await route.fulfill({ response: res, body });
  });

test('loads clean, fits the screen, and every service opens its own WhatsApp message', async ({ page }) => {
  const errors = await open(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const tiles = page.locator('.tile');
  await expect(tiles).toHaveCount(8);
  for (const t of await tiles.all()) {
    const url = new URL((await t.getAttribute('href'))!);
    expect(url.host).toBe('wa.me');
    expect(url.searchParams.get('text')).toBe('שלום, אני צריך/ה עזרה עם ' + (await t.getAttribute('data-svc')));
  }
  expect(await page.locator('img').evaluateAll((l) => l.every((i) => (i as HTMLImageElement).src.length > 0))).toBe(true);
  expect(errors).toEqual([]);
});

test('details typed in CONFIG reach the buttons, the title and the Google data', async ({ page }) => {
  await fill(page);
  await open(page);
  for (const a of await page.locator('[data-call]').all()) expect(await a.getAttribute('href')).toBe('tel:+972500000000');
  expect(await page.locator('.fl-wa').getAttribute('href')).toContain('wa.me/972500000000?text=');
  await expect(page).toHaveTitle(/אזור הבדיקה/);
  const ld = JSON.parse((await page.locator('#ld').textContent())!);
  expect(ld.telephone).toBe('+972500000000');
  expect(ld.areaServed).toBe('אזור הבדיקה');
});

test('the form explains what is missing, then opens WhatsApp with all the details', async ({ page, context }) => {
  await open(page);
  await context.route('https://wa.me/**', (r) => r.fulfill({ body: 'ok' }));
  const send = page.getByRole('button', { name: 'המשך לוואטסאפ' });
  await send.click();
  await expect(page.locator('.err:not(:empty)')).toHaveCount(4);
  await expect(page.locator('#f-name')).toBeFocused();
  await page.fill('#f-name', 'בדיקה');
  await page.fill('#f-phone', '12345');
  await page.selectOption('#f-type', 'החלפת צנרת');
  await page.fill('#f-desc', 'צינור דולף במטבח');
  await send.click();
  await expect(page.locator('#e-phone')).toContainText('לא נראה תקין');
  await page.fill('#f-phone', '050-0000000');
  const [popup] = await Promise.all([page.waitForEvent('popup'), send.click()]);
  const text = new URL(popup.url()).searchParams.get('text')!;
  for (const part of ['בדיקה', '050-0000000', 'החלפת צנרת', 'צינור דולף במטבח']) expect(text).toContain(part);
});

test('tap, before/after slider, questions and menu respond', async ({ page }) => {
  await open(page);
  const tap = page.locator('#tap');
  await tap.click();
  await expect(tap).toHaveAttribute('aria-pressed', 'true');
  await tap.click();
  await expect(tap).toHaveAttribute('aria-pressed', 'false');

  const ba = page.locator('.ba').first();
  await ba.scrollIntoViewIfNeeded();
  const pos = () => ba.evaluate((e) => parseFloat(getComputedStyle(e).getPropertyValue('--p')));
  const box = (await ba.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height / 2, { steps: 4 });
  await page.mouse.up();
  expect(Math.abs((await pos()) - 20)).toBeLessThan(2);
  await ba.locator('input').focus();
  await page.keyboard.press('End');
  expect(await pos()).toBe(100);

  const q = page.locator('.faq details').nth(1);
  await q.locator('summary').click();
  await expect(q).toHaveAttribute('open', '');

  const before = await page.locator('#car').evaluate((e) => e.scrollLeft);
  await page.locator('#next').click();
  await expect.poll(() => page.locator('#car').evaluate((e) => e.scrollLeft)).toBeLessThan(before);

  const burger = page.locator('#burger');
  if (await burger.isVisible()) {
    await burger.click();
    await expect(burger).toHaveAttribute('aria-expanded', 'true');
    await page.locator('#nav a[href="#faq"]').click();
    await expect(burger).toHaveAttribute('aria-expanded', 'false');
  }
});
