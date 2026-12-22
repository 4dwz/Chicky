// End-to-end walkthrough of the 8 demo steps on the web build, with a fake camera.
// Usage: start the app with `npx expo start --web --port 8081`, then
//   node e2e/demo-walkthrough.cjs [ar|en] [outputDir]
// Needs Playwright with Chromium (not a project dependency).
require('tsx/cjs');
const { chromium } = require('playwright');
const strings = require('../src/i18n/strings.ts');
const fs = require('fs');
const path = require('path');

const BASE = process.env.BASE_URL || 'http://localhost:8081';
const LANG = process.argv[2] === 'en' ? 'en' : 'ar';
const OUT = process.argv[3] || path.join(__dirname, 'screens', LANG);
/** Text as the app shows it in the language being tested. */
const T = (key, vars = {}) => Object.entries(vars).reduce((s, [k, v]) => s.replace(`{${k}}`, v), strings[LANG][key]);
const L = (ar, en) => (LANG === 'ar' ? ar : en);
/** Page text without the invisible marks that keep numbers in order in Arabic. */
const clean = (s) => s.replace(/[\u200e\u200f\u2066-\u2069]/g, '').replace(/\u00a0/g, ' ');
fs.mkdirSync(OUT, { recursive: true });

let step = 0;
const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, permissions: ['camera'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Download the React DevTools|aria-hidden|shadow\*/.test(m.text())) errors.push(m.text());
  });

  const id = (t) => page.getByTestId(t);
  // The router keeps earlier screens in the page, hidden. Only act on what is on screen.
  const onScreen = (t) => page.locator(`[data-testid="${t}"]:visible`).first();
  const shot = async (name) => {
    step++;
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, `${String(step).padStart(2, '0')}-${name}.png`) });
  };
  const tap = async (t, opts = {}) => {
    const el = onScreen(t);
    await el.waitFor({ state: 'visible', timeout: opts.timeout ?? 15000 });
    await el.click();
  };
  const longPress = async (t) => {
    let box = null;
    for (let i = 0; i < 20 && !box; i++) {
      await page.waitForTimeout(250);
      box = await onScreen(t).boundingBox().catch(() => null);
    }
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(1000);
    await page.mouse.up();
  };
  const visible = async (t, timeout = 8000) => {
    try {
      await onScreen(t).waitFor({ state: 'visible', timeout });
      return true;
    } catch {
      return false;
    }
  };
  const text = async () => clean(await page.locator('body').innerText());
  // Earlier screens stay in the page, hidden, so read only the one on top.
  const signOut = async () => {
    await tap('switch-user');
    await tap('confirm-yes');
    await visible('login-screen');
  };
  const login = async (role) => {
    await tap(`login-${role}`);
  };
  const takePhoto = async () => {
    await visible('camera-screen');
    await page.waitForTimeout(2500);
    await tap('shutter', { timeout: 20000 });
    await tap('use-photo', { timeout: 20000 });
  };

  // Fresh demo data.
  await page.goto(BASE, { waitUntil: 'networkidle', timeout: 180000 });
  await page.evaluate((lang) => {
    localStorage.clear();
    localStorage.setItem('dawam.lang', lang);
  }, LANG);
  await page.goto(BASE + '/login', { waitUntil: 'networkidle' });
  await visible('login-screen', 30000);

  // 1. Login with role picker, Arabic first
  await shot('login');
  const t1 = await text();
  check('1. login shows the 4 roles', [T('role_owner'), T('role_manager'), T('rolePizza'), T('roleDining')].every((s) => t1.includes(s)));
  const badges = await page.$$('[data-testid="demo-badge"]');
  check('1. "Demo" shown in one small place', badges.length === 1 && (await badges[0].innerText()).includes(T('demo')));
  await tap('lang-toggle');
  await page.waitForTimeout(300);
  await shot('login-other-language');
  check('1. one tap switches the language', (await text()).includes(strings[LANG === 'ar' ? 'en' : 'ar'].quickLogin));
  await tap('lang-toggle');

  // 2. Pizza employee
  await login('pizza');
  await visible('employee-home', 15000);
  await shot('pizza-home');
  const pizzaIds = await page.$$eval('[data-testid^="task-"], [data-testid^="line-"], [data-testid^="recurring-"]', (els) => els.map((e) => e.getAttribute('data-testid')));
  const allowed = ['clean_pizza', 'appearance_pizza', 'pizza_table', 'make_dough', 'dough_temp', 'dough_store', 'clean_close_pizza', 'fridge_temp_pizza'];
  const foreign = pizzaIds.filter((x) => !allowed.some((a) => x.endsWith(a)) && !x.startsWith('task-screen'));
  check('2. pizza employee sees only pizza tasks', foreign.length === 0 && pizzaIds.length > 4, foreign.join(','));
  await tap('task-dough_temp');
  await visible('task-screen');
  await shot('dough-task');
  await tap('open-camera');
  await takePhoto();
  await visible('taken-photo');
  for (const k of ['2', '4']) await tap(`key-${k}`);
  await shot('dough-photo-temp');
  await tap('finish-task');
  check('2. dough temperature task finished on time', await visible('result-done'), (await text()).includes(T('doneOnTime')) ? 'on time' : 'late');
  await shot('dough-done');
  await tap('back-to-tasks');

  // 7. Shortage report by the pizza employee (pizza items only)
  await tap('tab-shortages');
  await tap('new-shortage');
  await visible('shortage-new');
  const catText = await text();
  check('7. pizza employee sees pizza items only (meat list)', catText.includes(L('ببروني', 'Pepperoni')) && !catText.includes(L('روست بيف', 'Roast beef')), catText.includes(L('روست بيف', 'Roast beef')) ? 'roast beef (burger only) is listed' : '');
  await tap('cat-cheese');
  const cheeseText = await text();
  check('7. no burger-only cheese (Swiss) for pizza', !cheeseText.includes(L('جبنة سويسري', 'Swiss')) && cheeseText.includes(L('موزاريلا', 'Mozzarella')));
  await tap('item-Mozzarella');
  await tap('qty-plus');
  await tap('qty-plus');
  await tap('urgent-yes');
  await shot('shortage-form');
  await tap('send-shortage');
  await page.waitForTimeout(1500);
  await shot('shortage-list');
  check('7. new shortage appears as "new"', (await text()).includes(T('sh_new')));

  // 3. Dining hall employee: 15-minute bathroom task with QR + photo
  await signOut();
  await login('dining');
  await visible('employee-home');
  await shot('dining-home');
  await tap('task-bathroom');
  await visible('task-screen');
  await tap('scan-qr');
  await visible('qr-screen');
  await shot('qr-scanner');
  await tap('simulate-scan');
  await tap('open-camera');
  check('3. privacy notice shows before camera', await visible('privacy-notice'));
  await shot('privacy-notice');
  await tap('privacy-ok');
  await takePhoto();
  await tap('finish-task');
  check('3. bathroom task done', await visible('result-done'));
  await shot('bathroom-done');
  await tap('back-to-tasks');

  // 4. Alarm: skip time, task becomes late, manager alarm
  await longPress('demo-badge');
  check('4. hidden demo panel opens on long press', await visible('demo-panel'));
  await shot('demo-panel');
  await tap('skip-15');
  check('4. alarm when the next bathroom check is due', await visible('alarm-overlay'));
  await shot('alarm-due');
  await tap('alarm-dismiss');
  await longPress('demo-badge');
  await tap('skip-5');
  await visible('alarm-overlay');
  const alarmText = await text();
  check('4. late alarm, manager notified', await visible('manager-notified', 3000), alarmText.includes(L('رامي', 'Rami')) ? 'mentions Rami' : '');
  await shot('alarm-late');
  await tap('alarm-as-manager');
  check('4. manager gets the alarm with employee, branch and task', await visible('alarm-overlay'));
  const mgrAlarm = await text();
  check('4. manager alarm names employee, branch, task', mgrAlarm.includes(L('عمر', 'Omar')) && mgrAlarm.includes(L('خلدا', 'Khalda')) && mgrAlarm.includes(L('الحمام', 'bathroom')));
  await shot('manager-alarm');

  const NOTE = L('كان يساعد بالمطبخ', 'Was helping in the kitchen');
  // 5. Manager daily report with reason
  await tap('alarm-open-report');
  await visible('report-screen');
  await shot('report');
  const rep = await text();
  check('5. report shows who missed what today', rep.includes(L('عمر خليل', 'Omar Khalil')) && rep.includes(T('st_missed')));
  const omar = id('report-omar');
  await omar.getByTestId('add-reason').first().click();
  await tap('reason-busy');
  await id('reason-note').fill(NOTE);
  await tap('save-reason');
  await page.waitForTimeout(500);
  check('5. reason saved', (await text()).includes(NOTE));
  await shot('report-reason');
  await tap('back');

  const NEW_NAME = L('تجهيز طاولة البيتزا والمكونات', 'Pizza table and toppings ready');
  // 6. Owner: compare branches, weakest, photos, calendar, edit checklist
  await signOut();
  await login('owner');
  await visible('owner-home');
  await page.waitForTimeout(800);
  await shot('owner-missed');
  const own = await text();
  check('6. first owner screen names who missed what, and where', [L('عمر خليل', 'Omar Khalil'), L('الحمام', 'bathroom'), L('تشيكي · خلدا', 'Chicky · Khalda'), T(`reason_busy`), NOTE].every((x) => own.includes(x)));
  check('6. owner reads reasons but cannot write them', (await visible('no-reason')) && (await page.locator('[data-testid="add-reason"]:visible').count()) === 0);
  await tap('count-tabarbour');
  check('6. tapping a branch keeps only that branch', (await onScreen('missed-tabarbour').isVisible()) && !(await visible('missed-khalda-top', 500)));
  await tap('day-1');
  await visible('missed-tabarbour');
  await shot('owner-yesterday');
  check('6. yesterday is still there', (await page.locator('[data-testid^="issue-"]:visible').count()) > 0);
  await tap('tab-branches');
  await visible('compare-tabarbour');
  await shot('owner-compare');
  check('6. weakest branch is Tabarbour', (await id('compare-tabarbour').innerText()).includes(T('weakest')));
  await tap('compare-tabarbour');
  await visible('branch-screen');
  await shot('weak-branch');
  await tap('tab-photos');
  await page.waitForTimeout(800);
  await shot('weak-photos');
  check('6. branch photos shown', (await page.$$('[data-testid^="photo-"]')).length > 3);
  await tap('tab-calendar');
  await visible('calendar');
  await shot('weak-calendar');
  check('6. monthly calendar with daily percentages', (await id('calendar').innerText()).includes('%'));
  await tap('back');
  await tap('compare-khalda-top');
  await tap('tab-checklists');
  await tap('tpl-pizza_table');
  await visible('checklist-edit');
  await id(L('name-ar', 'name-en')).fill(NEW_NAME);
  await shot('edit-checklist');
  await tap('save-task');
  await page.waitForTimeout(1600);
  // Saving returns to the branch screen by itself; one back reaches the owner home.
  await visible('branch-screen', 10000);
  await tap('back');
  await visible('owner-home', 10000);
  await signOut();
  await login('pizza');
  await visible('employee-home');
  check('6. checklist change appears for the employee', (await text()).includes(NEW_NAME));
  await shot('employee-sees-change');

  // 7. Warehouse moves the shortage through the steps
  await signOut();
  await login('warehouse');
  await visible('warehouse-home');
  await shot('warehouse-new');
  const card = page.locator('[data-testid^="shortage-"]').filter({ hasText: L('3 كيلو', '3 kg') }).first();
  for (let i = 0; i < 3; i++) {
    const tab = ['tab-new', 'tab-preparing', 'tab-sent'][i];
    await tap(tab);
    const c = page.locator('[data-testid^="shortage-"]').filter({ hasText: L('موزاريلا', 'Mozzarella') }).filter({ hasText: L('3 كيلو', '3 kg') }).first();
    await c.locator('[data-testid^="advance-"]').click();
    // Moving to "sent" first asks how much is really going out (defaults to the requested amount).
    if (tab === 'tab-preparing') await c.locator('[data-testid^="confirm-sent-"]').click();
    await page.waitForTimeout(300);
  }
  await tap('tab-received');
  await page.waitForTimeout(300);
  await shot('warehouse-received');
  const sh = await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('dawam.db'));
    const r = db.shortages.filter((x) => x.qty === 3).sort((a, b) => b.createdAt - a.createdAt)[0];
    return r ? { status: r.status, steps: r.history.map((h) => h.status).join('>') } : null;
  });
  check('7. warehouse moved it new > preparing > sent > received', sh?.status === 'received' && (await text()).includes(L('3 كيلو', '3 kg')), JSON.stringify(sh));
  void card;

  // Role limits in the UI
  await signOut();
  await login('pizza');
  await visible('employee-home');
  const today = await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('dawam.db'));
    return db.demo.today;
  });
  await page.goto(`${BASE}/task/${encodeURIComponent(`khalda-top_sandwich_table@${today}`)}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  check('roles: pizza employee cannot open a burger task', await visible('not-allowed'));
  await page.goto(`${BASE}/report?branchId=khalda-top`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  check('roles: employee cannot open the daily report', await visible('not-allowed'));
  await page.goto(`${BASE}/owner`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  check('roles: employee cannot open the owner screen', (await visible('not-allowed')) && !(await visible('owner-home', 300)));

  // 8. Reset demo
  await tap('go-home');
  await visible('employee-home');
  await longPress('demo-badge');
  await tap('reset-demo');
  await tap('reset-confirm');
  await page.waitForTimeout(1500);
  await visible('employee-home');
  const afterReset = await text();
  check('8. reset puts the clock back to 10:45', afterReset.includes('10:45'));
  await tap('task-dough_temp');
  await visible('open-camera');
  check('8. dough temperature is due again after reset', (await text()).includes(T('st_due')));
  await shot('after-reset');

  // Out-of-range temperature: red result, fix steps, manager alarm, re-check
  await tap('open-camera');
  await takePhoto();
  for (const k of ['3', '1']) await tap(`key-${k}`);
  await tap('finish-task');
  check('temp: an odd number is questioned first', (await visible('confirm-sheet')) && clean(await onScreen('confirm-sheet').innerText()).includes('31'));
  await shot('check-number');
  await tap('confirm-yes');
  check('temp: 31°C dough shows out-of-range with fix steps', await visible('result-out-of-range'));
  await shot('out-of-range');
  const oor = await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('dawam.db'));
    return db.alarms.filter((a) => a.kind === 'out_of_range' && a.instanceKey.includes('dough_temp') && a.createdAt > db.demo.startedAt).length;
  });
  check('temp: manager gets an out-of-range alarm', oor === 1, `alarms=${oor}`);
  await tap('do-recheck');
  await visible('task-screen');
  check('temp: re-check task opens', (await text()).includes(T('recheck')));
  await tap('open-camera');
  await takePhoto();
  for (const k of ['2', '5']) await tap(`key-${k}`);
  await tap('finish-task');
  check('temp: re-check at 25°C is accepted', await visible('result-done'));
  await shot('recheck-done');

  const relevantErrors = errors.filter((e) => !/Animated: `useNativeDriver`|props.pointerEvents is deprecated|style\.resizeMode is deprecated|shadow/.test(e));
  check('no page errors', relevantErrors.length === 0, relevantErrors.slice(0, 5).join(' | '));
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(2);
});
