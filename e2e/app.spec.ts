import { expect, test, type Page } from '@playwright/test';

// skip the first-visit welcome screen in tests
/** phones start with the editing panel folded: open the cabinet list */
/** new kitchen: pick the shape, then confirm the wall lengths */
async function pickShape(page: Page, name: RegExp) {
  await page.getByRole('button', { name }).click();
  await page.getByRole('button', { name: /יצירת המטבח/ }).click();
}

async function openList(page: Page) {
  await page.getByRole('tab', { name: /ארונות/ }).click();
}

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => { try { localStorage.setItem('kp:pref:welcomed', 'true'); localStorage.setItem('kp:pref:tourDone', 'true'); localStorage.setItem('kp:pref:panelOpen', 'true'); localStorage.setItem('kp:pref:toolsOpen', 'true'); } catch { /* ignore */ } });
});

/** Collect real errors; ignore GPU driver chatter from the software renderer used in CI. */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/GPU stall|GL Driver|WebGL|swiftshader/i.test(m.text())) errors.push('console: ' + m.text());
  });
  return errors;
}

test('opens the sample kitchen, edits a cabinet and stays error-free', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?demo');
  await openList(page);

  // sample project from the sketch is loaded and fits its walls
  await expect(page.getByRole('button', { name: /המטבח שלי/ })).toBeVisible();
  const items = page.locator('.clist').first().locator('.ci');
  await expect(items).toHaveCount(4);
  await expect(page.locator('.fit-t').first()).toHaveText('מתאים בדיוק');
  // the 3D view, facing wall A and locked, is the main screen
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: 'לסובב' })).toBeVisible();

  // select the first cabinet from the list → popover in the 3D view
  await items.first().locator('.ci-main').click();
  const pop = page.getByRole('dialog', { name: 'עריכת ארון' });
  await expect(pop).toBeVisible();

  // change its type
  await pop.getByRole('button', { name: '2 מגירות' }).click();
  await expect(items.first()).toContainText('2 מגירות');

  // make it 2 cm wider → the wall now overflows
  const width = pop.getByLabel('רוחב', { exact: true });
  await width.fill('62');
  await width.press('Enter');
  await expect(items.first()).toContainText('62');
  await expect(page.locator('.fit-t.bad').first()).toContainText('חורג ב־2');
  // the + button adds 1 cm
  await pop.getByRole('button', { name: 'הוספה: רוחב' }).click();
  await expect(items.first()).toContainText('63');
  // undo everything (quick edits may be merged into one step, so count is not fixed)
  const undo = page.getByRole('button', { name: 'ביטול', exact: true });
  for (let i = 0; i < 5 && (await undo.isEnabled()); i++) await undo.click();
  await expect(undo).toBeDisabled();
  await expect(items.first()).toContainText('3 מגירות');
  await expect(items.first()).toContainText('60');
  await expect(page.locator('.fit-t').first()).toHaveText('מתאים בדיוק');

  // tap in the 3D view, switch views and finishes
  await pop.getByRole('button', { name: 'סגירה' }).click();
  // 3D opens on demand, with camera buttons
  await page.getByRole('tab', { name: /תלת־ממד/ }).click();
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30_000 });
  // free rotation is optional
  await page.getByRole('button', { name: 'לסובב' }).click();
  await page.getByRole('button', { name: 'סיבוב ימינה' }).click();
  await page.getByRole('button', { name: 'התקרבות' }).click();
  const box = await page.locator('canvas').boundingBox();
  if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.6);
  // a tap may select a cabinet (on phones the editor then hides the toolbars): close it
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'עריכת ארון' })).toHaveCount(0);
  await page.getByRole('button', { name: 'לנעול' }).click();
  await page.getByRole('tab', { name: /שרטוט/ }).click();
  await expect(page.getByRole('img', { name: /חזית קיר A/ })).toBeVisible();
  await page.getByRole('tab', { name: /מבט על/ }).click();
  await expect(page.getByRole('img', { name: /תוכנית/ })).toBeVisible();
  await page.getByRole('tab', { name: /גימורים/ }).click();
  await page.getByRole('radio', { name: 'ירוק מרווה' }).click();
  await page.getByRole('radio', { name: 'מבריק' }).click();
  await page.waitForTimeout(1000);

  expect(errors).toEqual([]);
});

test.describe('sharing', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test('share link opens the same layout as a new project', async ({ page, context }) => {
    const errors = watchErrors(page);
    // use the copy-link path (the native share sheet cannot be driven in a headless browser)
    await page.addInitScript(() => { Object.defineProperty(navigator, 'share', { value: undefined }); });
    await page.goto('/?demo');
    await openList(page);
    const first = page.locator('.clist').first().locator('.ci').first();
    await expect(first).toBeVisible();
    // change something so we can recognise it on the other side
    await first.locator('.ci-main').click();
    await page.getByRole('dialog', { name: 'עריכת ארון' }).getByRole('button', { name: '4 מגירות' }).click();
    await expect(first).toContainText('4 מגירות');

    await page.evaluate(() => navigator.clipboard.writeText(''));
    await page.getByRole('button', { name: 'שיתוף בקישור' }).click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText()), { timeout: 10_000 }).toContain('#p=');
    const link = await page.evaluate(() => navigator.clipboard.readText());

    const other = await context.newPage();
    const errors2 = watchErrors(other);
    await other.goto(link);
    await openList(other);
    await expect(other.getByRole('button', { name: /\(מקישור\)/ })).toBeVisible();
    await expect(other.locator('.clist').first().locator('.ci').first()).toContainText('4 מגירות');
    expect(new URL(other.url()).hash).toBe('');
    expect([...errors, ...errors2]).toEqual([]);
  });
});

test('per-cabinet design, island shape and kitchen-from-photo import', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?demo');
  await openList(page);
  const items = page.locator('.clist').first().locator('.ci');
  await expect(items).toHaveCount(4);

  // the sink cabinet: double bowl in black granite, its own colour
  await items.nth(2).locator('.ci-main').click();
  const pop = page.getByRole('dialog', { name: 'עריכת ארון' });
  await pop.getByRole('button', { name: /עיצוב הארון הזה/ }).click();
  await pop.getByRole('radio', { name: 'שתי קערות' }).click();
  await pop.getByRole('radio', { name: 'גרניט שחור' }).click();
  await pop.getByRole('radio', { name: 'ירוק מרווה' }).click();
  await expect(pop.getByText('מותאם')).toBeVisible();
  await pop.getByRole('button', { name: 'סגירה' }).click();

  // island with an oval top
  await page.getByRole('tab', { name: /חדר/ }).click();
  await page.getByText('עם אי', { exact: false }).first().click();
  await page.getByRole('radio', { name: 'אובלי' }).click();
  await expect(page.getByRole('radio', { name: 'אובלי' })).toHaveAttribute('aria-checked', 'true');

  // kitchen from a photo: paste an answer in Claude's format
  await page.getByText('משרטוט יד', { exact: true }).click();
  await page.getByLabel('התשובה של Claude').fill('```json\n{"name":"מטבח מבדיקה","shape":"one","walls":{"A":{"length":300,"base":[["drawers3",60],["sink",80],["doors2",60],["gas_oven",60],["door1",40]],"upper":[["up_doors2",80],["up_short_hood",60]]}}}\n```');
  await expect(page.getByText('מטבח מבדיקה · קיר אחד')).toBeVisible();
  await page.getByRole('button', { name: /בניית המטבח כפרויקט חדש/ }).click();
  await expect(page.getByRole('button', { name: /מטבח מבדיקה/ })).toBeVisible();
  // a new project opens like any other: go to the cabinet list
  await openList(page);
  await expect(page.locator('.clist').first().locator('.ci')).toHaveCount(5);
  expect(errors).toEqual([]);
});

test('home screen: new kitchen starts empty, back to the cards', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?demo');
  await openList(page);
  await expect(page.locator('.clist .ci').first()).toBeVisible();
  await page.getByRole('button', { name: 'למסך הבית' }).click();
  await expect(page.getByRole('heading', { name: 'המטבחים שלי' })).toBeVisible();
  await expect(page.locator('.pcard-open')).toHaveCount(1);

  await page.getByRole('button', { name: /מטבח חדש/ }).first().click();
  await pickShape(page, /צורת L/);
  await openList(page);
  await expect(page.locator('.clist .ci')).toHaveCount(0);
  await page.getByRole('button', { name: /הוספת ארון תחתון או גבוה/ }).click();
  await page.getByRole('button', { name: /^3 מגירות$/ }).click();
  await expect(page.locator('.clist').first().locator('.ci')).toHaveCount(1);

  await page.getByRole('button', { name: 'למסך הבית' }).click();
  await expect(page.locator('.pcard-open')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('new kitchen with an island shows the island; chairs can be removed', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?demo');
  await openList(page);
  await page.getByRole('button', { name: 'למסך הבית' }).click();
  await page.getByRole('button', { name: /מטבח חדש/ }).first().click();
  await page.getByRole('radio', { name: 'עם ארונות בסיס' }).click();
  await page.getByText('עם אי', { exact: true }).click();
  await pickShape(page, /צורת L/);
  await openList(page);
  const islandTab = page.locator('.panel').getByRole('tab', { name: /אי/ });
  await expect(islandTab).toBeVisible();
  await islandTab.click();
  await expect(page.locator('.clist').first().locator('.ci')).toHaveCount(3);
  await page.getByRole('tab', { name: /חדר/ }).click();
  await page.getByRole('radio', { name: 'עם משענת' }).click();
  await page.getByRole('radio', { name: 'בלי' }).first().click();
  await expect(page.getByRole('radio', { name: 'בלי' }).first()).toHaveAttribute('aria-checked', 'true');
  expect(errors).toEqual([]);
});

test('adding several cabinets stays responsive (no shader recompiles, no history build-up)', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?demo');
  await openList(page);
  await expect(page.locator('.clist .ci').first()).toBeVisible();
  const hist0 = await page.evaluate(() => history.length);
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: /הוספת ארון עליון/ }).click();
    await page.locator('.sheet').getByRole('button', { name: /^2 דלתות$/ }).first().click();
    await expect(page.getByRole('dialog', { name: 'עריכת ארון' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'עריכת ארון' })).toHaveCount(0);
  }
  await expect(page.locator('.clist').nth(1).locator('.ci')).toHaveCount(8);
  // at most one history entry may remain from the windows
  expect(await page.evaluate(() => history.length)).toBeLessThanOrEqual(hist0 + 1);
  expect(errors).toEqual([]);
});

test('second island turns; trash restores; two kitchens compare', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?demo');
  await openList(page);
  await expect(page.locator('.clist .ci').first()).toBeVisible();
  // two islands, the second turned
  await page.getByRole('tab', { name: /חדר/ }).click();
  await page.getByText('עם אי', { exact: true }).click();
  await page.getByText('עם אי שני', { exact: true }).click();
  await page.getByRole('radio', { name: 'אי 2' }).click();
  await page.getByRole('button', { name: 'סיבוב 90°' }).click();
  await expect(page.getByText('כרגע: 90°')).toBeVisible();
  // a copy to compare with
  await page.getByRole('button', { name: /שם הפרויקט/ }).click();
  await page.getByRole('button', { name: /שכפול כמטבח נפרד/ }).click();
  await expect(page.getByRole('button', { name: /עותק/ })).toBeVisible();
  await page.getByRole('button', { name: 'למסך הבית' }).click();
  await expect(page.locator('.pcard-open')).toHaveCount(2);
  await page.getByRole('button', { name: /^השוואה$/ }).click();
  await page.locator('.pcard-open').nth(0).click();
  await page.locator('.pcard-open').nth(1).click();
  await expect(page.getByRole('dialog', { name: 'השוואה בין מטבחים' })).toBeVisible();
  await page.keyboard.press('Escape');
  // delete one, then restore it from the trash
  await page.getByRole('button', { name: /אפשרויות/ }).first().click();
  await page.getByRole('button', { name: 'מחיקה' }).click();
  await page.getByRole('button', { name: /להעביר לסל המחזור/ }).click();
  await expect(page.locator('.pcard-open')).toHaveCount(1);
  await page.getByRole('button', { name: /סל המחזור/ }).click();
  await page.getByRole('button', { name: 'שחזור' }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.pcard-open')).toHaveCount(2);
  expect(errors).toEqual([]);
});


test('wall editor: + adds a cabinet into the free space, drag moves it', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?demo');
  await page.getByRole('button', { name: 'למסך הבית' }).click();
  await page.getByRole('button', { name: /מטבח חדש/ }).first().click();
  await pickShape(page, /צורת L/);
  await page.getByRole('tab', { name: /שרטוט/ }).click();
  const plus = page.locator('.slot-plus');
  await expect(plus).toHaveCount(2); // empty wall: one space below, one above
  await plus.first().click();
  await page.locator('.sheet').getByRole('button', { name: /^3 מגירות/ }).click();
  await expect(page.getByRole('dialog', { name: 'עריכת ארון' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-cab]')).toHaveCount(1);
  // drag it sideways
  const box = (await page.locator('[data-cab]').first().boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 5; i++) await page.mouse.move(box.x + box.width / 2 + i * 12, box.y + box.height / 2);
  await page.mouse.up();
  await openList(page);
  await expect(page.locator('.clist').first().locator('.ci').first()).toContainText('רווח לפניו');
  expect(errors).toEqual([]);
});


test('3D main screen: + on the wall adds a cabinet and a window', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?demo');
  await page.getByRole('button', { name: 'למסך הבית' }).click();
  await page.getByRole('button', { name: /מטבח חדש/ }).first().click();
  await pickShape(page, /צורת L/);
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30_000 });
  // + buttons sit on the empty walls of the 3D picture
  const below = page.locator('.s3d[aria-label*="למטה"]:visible').first();
  await expect(below).toBeVisible({ timeout: 20_000 });
  await below.click();
  await page.locator('.sheet').getByRole('button', { name: /^כיור/ }).click();
  await expect(page.getByRole('dialog', { name: 'עריכת ארון' })).toBeVisible();
  await page.keyboard.press('Escape');
  // a window from the same sheet, then its own editor with styles
  await page.locator('.s3d[aria-label*="למעלה"]:visible').first().click();
  await page.locator('.sheet').getByRole('button', { name: /^חלון/ }).click();
  const win = page.getByRole('dialog', { name: 'עריכת חלון' });
  await expect(win).toBeVisible();
  // phones: style and sizes are one tap away
  const more = win.getByRole('button', { name: /סגנון, צבע ומידות/ });
  if (await more.isVisible()) await more.click();
  await win.getByRole('radio', { name: /כנף אחת/ }).click();
  await win.getByRole('button', { name: 'ימינה' }).click();
  await win.getByRole('button', { name: /הסרה/ }).click();
  await expect(win).toHaveCount(0);
  await openList(page);
  await expect(page.locator('.clist').first().locator('.ci')).toHaveCount(1);
  expect(errors).toEqual([]);
});


test('the app opens at the home screen, with no example kitchen', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'המטבחים שלי' })).toBeVisible();
  await expect(page.locator('.pcard-open')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a full wall gets longer from the + at its end', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await page.getByRole('button', { name: /מטבח חדש/ }).first().click();
  await page.getByRole('radio', { name: 'עם ארונות בסיס' }).click();
  await pickShape(page, /קיר אחד/);
  const grow = page.locator('.s3d.grow[aria-label*="למטה"]');
  await expect(grow).toBeVisible({ timeout: 30_000 });
  // the wall's length label on the 3D picture
  const label = page.locator('.lbl', { hasText: 'קיר A' });
  const before = Number((await label.textContent())!.replace(/[^0-9]/g, '').slice(0, 4));
  await grow.click();
  await page.locator('.sheet').getByRole('button', { name: /^3 מגירות/ }).click();
  await page.keyboard.press('Escape');
  await expect(label).toContainText(String(before + 60));
  expect(errors).toEqual([]);
});

test('price, carpenter PDF, arrange a wall, catalog, lighting, walking, options and backup', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = watchErrors(page);
  await page.goto('/');
  await page.getByRole('button', { name: /מטבח חדש/ }).first().click();
  await page.getByText('עם אי', { exact: true }).click();
  await pickShape(page, /צורת L/);
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30_000 });

  // arrange wall A automatically
  await page.getByRole('button', { name: /סידור אוטומטי/ }).click();
  await page.getByRole('radio', { name: 'מקרר' }).click();
  await page.getByRole('button', { name: /לסדר את הקיר/ }).click();
  await openList(page);
  await expect(page.locator('.clist').first().locator('.ci')).not.toHaveCount(0);
  await expect(page.locator('.clist').first()).toContainText('כיור');

  // price
  await page.getByRole('tab', { name: /מחיר ושליחה/ }).click();
  const total = page.locator('.price-total b');
  await expect(total).toContainText('₪');
  await page.getByRole('button', { name: 'פירוט המחיר' }).click();
  await expect(page.locator('.price-table')).toContainText('ארונות תחתונים');

  // the carpenter's PDF
  const dl = page.waitForEvent('download', { timeout: 60_000 });
  await page.getByRole('button', { name: /PDF לנגר/ }).click();
  expect((await dl).suggestedFilename()).toMatch(/\.pdf$/);

  // catalog countertop and front colour, lamps over the island
  await page.getByRole('tab', { name: /גימורים/ }).click();
  await page.getByRole('button', { name: /קטלוג: Caesarstone/ }).click();
  await page.locator('.cat-search input').fill('5131');
  await page.locator('.cat-i').first().click();
  await expect(page.locator('.cat-chosen')).toContainText('Calacatta Nuvo');
  await page.getByRole('button', { name: /קטלוג: Fenix/ }).click();
  await page.locator('.sheet').getByRole('button', { name: 'Fenix', exact: true }).click();
  await page.locator('.cat-i', { hasText: 'Nero Ingo' }).click();
  await page.locator('.panel').getByRole('radio', { name: 'כיפה' }).click();
  await page.locator('.panel').getByRole('radio', { name: 'קר (לבן)' }).click();

  // walking inside
  await page.getByRole('tab', { name: /ארונות/ }).click();
  await page.getByRole('button', { name: 'בחירת קיר' }).click();
  await page.getByRole('menuitemradio', { name: 'סיור בפנים' }).click();
  await page.getByRole('button', { name: 'צעד קדימה' }).click();
  await page.getByRole('button', { name: 'פנייה ימינה' }).click();
  await page.getByRole('button', { name: 'בחירת קיר' }).click();
  await page.getByRole('menuitemradio', { name: 'מבט כללי' }).click();

  // a second option of the same kitchen
  await page.locator('.topbar .brand').click();
  await page.getByRole('button', { name: /אפשרות חדשה/ }).click();
  await expect(page.locator('.topbar')).toContainText('אפשרות ב׳');
  await page.getByRole('button', { name: 'למסך הבית' }).click();
  await expect(page.locator('.pcard-open')).toHaveCount(1);
  await expect(page.locator('.var-badge')).toHaveText('2 אפשרויות');

  // a backup of all kitchens
  const bk = page.waitForEvent('download', { timeout: 30_000 });
  await page.getByRole('button', { name: /גיבוי כל המטבחים/ }).click();
  expect((await bk).suggestedFilename()).toMatch(/גיבוי מטבחים.*\.json$/);
  expect(errors).toEqual([]);
});


test('tap the island for its options; the view mode shows only the kitchen', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await page.getByRole('button', { name: /מטבח חדש/ }).first().click();
  await page.getByText('עם אי', { exact: true }).click();
  await pickShape(page, /צורת L/);
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30_000 });
  // an island cabinet → its editor offers the island's options
  await openList(page);
  await page.locator('.panel').getByRole('tab', { name: /אי/ }).click();
  await page.locator('.clist').first().locator('.ci .ci-main').first().click();
  await page.getByRole('button', { name: /אפשרויות האי/ }).click();
  const isl = page.getByRole('dialog', { name: 'עריכת האי' });
  await expect(isl).toBeVisible();
  await isl.getByRole('button', { name: 'הזזה ימינה' }).click();
  await isl.getByRole('button', { name: 'סיבוב ימינה 15°' }).click();
  await expect(isl).toContainText('זווית: 15°');
  await isl.getByRole('button', { name: /כל האפשרויות/ }).click();
  await isl.getByRole('radio', { name: 'אובלי' }).click();
  await isl.getByRole('button', { name: 'סגירה' }).click();
  await expect(isl).toHaveCount(0);
  // view mode: no tools, a shutter and a way back
  await page.getByRole('button', { name: 'תצוגה' }).click();
  await expect(page.locator('.topbar')).toBeHidden();
  await expect(page.getByRole('button', { name: 'צילום תמונה' })).toBeVisible();
  await page.getByRole('button', { name: 'יציאה מהתצוגה' }).click();
  await expect(page.locator('.topbar')).toBeVisible();
  expect(errors).toEqual([]);
});


test('new kitchen asks the wall lengths; add a wall later; quick materials; cabinet depth', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await page.getByRole('button', { name: /מטבח חדש/ }).first().click();
  await page.getByRole('button', { name: /קיר אחד/ }).click();
  await page.getByLabel('אורך הקיר', { exact: true }).fill('420');
  await page.getByLabel('אורך הקיר', { exact: true }).press('Enter');
  await page.getByRole('button', { name: /יצירת המטבח/ }).click();
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.lbl', { hasText: 'קיר A' })).toContainText('420');
  // a cabinet on wall A, then a second wall at the corner: the work stays
  await page.locator('.s3d[aria-label*="למטה"]').first().click();
  await page.locator('.sheet').getByRole('button', { name: /^כיור/ }).click();
  await expect(page.getByRole('dialog', { name: 'עריכת ארון' })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'עריכת ארון' }).getByLabel(/^עומק/)).toHaveValue('60');
  await page.keyboard.press('Escape');
  await page.locator('.side3d').getByRole('button', { name: 'הוספה' }).click();
  await page.getByRole('menuitem', { name: /קיר בפינה/ }).click();
  await page.locator('.sheet').getByLabel('אורך הקיר החדש', { exact: true }).fill('250');
  await page.locator('.sheet').getByRole('button', { name: /להוסיף/ }).click();
  await expect(page.locator('.lbl', { hasText: 'קיר B' })).toContainText('250');
  await openList(page);
  await page.locator('.panel').getByRole('tab', { name: /קיר A/ }).first().click();
  await expect(page.locator('.clist').first()).toContainText('כיור');
  // floor, backsplash and countertop from the side toolbar
  await page.locator('.side3d').getByRole('button', { name: 'חומרים' }).click();
  await page.getByRole('button', { name: 'פרקט אדרה (הרינגבון)' }).click();
  await page.getByRole('button', { name: 'משושים לבנים' }).click();
  await expect(page.getByRole('button', { name: 'פרקט אדרה (הרינגבון)' })).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});


test('the ☰ buttons open and close the side tools and (phones) the editing tabs', async ({ page, context }) => {
  await context.addInitScript(() => { localStorage.setItem('kp:pref:panelOpen', 'false'); localStorage.setItem('kp:pref:toolsOpen', 'false'); });
  const errors = watchErrors(page);
  await page.goto('/?demo');
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30_000 });
  // tools closed: only ☰
  await expect(page.locator('.side3d').getByRole('button', { name: 'הוספה' })).toHaveCount(0);
  await page.getByRole('button', { name: 'פתיחת הכלים' }).click();
  await expect(page.locator('.side3d').getByRole('button', { name: 'הוספה' })).toBeVisible();
  await page.getByRole('button', { name: 'סגירת הכלים' }).click();
  await expect(page.locator('.side3d').getByRole('button', { name: 'הוספה' })).toHaveCount(0);
  const fab = page.getByRole('button', { name: 'פתיחת תפריט העריכה' });
  if (await fab.isVisible()) {
    await expect(page.getByRole('tab', { name: /ארונות/ })).toBeHidden();
    await fab.click();
    await expect(page.getByRole('tab', { name: /ארונות/ })).toBeVisible();
    await page.getByRole('button', { name: 'סגירת תפריט העריכה' }).click();
    await expect(page.getByRole('tab', { name: /ארונות/ })).toBeHidden();
  }
  expect(errors).toEqual([]);
});
