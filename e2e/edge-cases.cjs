// What goes wrong on a real shift: double taps, lost internet, a full phone, wrong links,
// half-finished work, midnight. Usage: node e2e/edge-cases.cjs [ar|en]
require('tsx/cjs');
const { chromium } = require('playwright');
const strings = require('../src/i18n/strings.ts');

const BASE = process.env.BASE_URL || 'http://localhost:8081';
const LANG = process.argv[2] === 'en' ? 'en' : 'ar';
const results = [];
const check = (name, ok, detail = '') => {
  results.push(!!ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  : ' + detail : ''}`);
};

/** One signed-in phone. Every scenario gets its own, so they can run side by side. */
async function phone(browser, user) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['camera'] });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => check(`no page error (${user})`, false, e.message));
  const el = (t) => page.locator(`[data-testid="${t}"]:visible`).first();
  const p = {
    ctx,
    page,
    el,
    sees: (t, timeout = 10000) => el(t).waitFor({ state: 'visible', timeout }).then(() => true, () => false),
    gone: (t, timeout = 5000) => el(t).waitFor({ state: 'hidden', timeout }).then(() => true, () => false),
    tap: (t) => el(t).click({ timeout: 20000 }),
    /** Two taps in the same instant, before the screen can redraw. */
    doubleTap: async (t) => {
      await el(t).waitFor();
      await el(t).evaluate((n) => {
        n.click();
        n.click();
      });
    },
    open: (path) => page.goto(BASE + path, { waitUntil: 'load' }),
    /** What is really stored. Small changes are written a moment later, together. */
    db: async () => {
      await page.waitForTimeout(800);
      return page.evaluate(() => JSON.parse(localStorage.getItem('dawam.db')));
    },
    text: async () => (await page.locator('body').innerText()).replace(/[\u200e\u200f\u2066-\u2069]/g, ''),
    photo: async () => {
      await p.tap('open-camera');
      if (await p.sees('privacy-ok', 1500)) await p.tap('privacy-ok');
      await el('camera-screen').waitFor();
      await page.waitForTimeout(2500);
      await p.tap('shutter');
      await p.tap('use-photo');
      await el('taken-photo').waitFor();
    },
    skip: async (button) => {
      const box = await el('demo-badge').boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(1000);
      await page.mouse.up();
      await p.tap(button);
    },
  };
  await p.open('/login');
  await el('login-screen').waitFor({ timeout: 120000 });
  await page.evaluate(
    ([lang, u]) => {
      localStorage.setItem('dawam.lang', lang);
      if (u) localStorage.setItem('dawam.session', `u_${u}`);
    },
    [LANG, user],
  );
  return p;
}

const scenarios = {
  async doubleTaps(b) {
    const p = await phone(b, 'yousef');
    await p.open('/employee');
    await p.tap('task-dough_temp');
    await p.photo();
    for (const k of ['2', '4']) await p.tap(`key-${k}`);
    await p.doubleTap('finish-task');
    check('double tap on Done: one result', await p.sees('result-done'));
    const done = (await p.db()).completions.filter((c) => c.instanceKey.includes('khalda-top_dough_temp@') && c.temperature === 24);
    check('double tap on Done: saved once', done.length === 1, `saved ${done.length}`);
    await p.tap('back-to-tasks');
    await p.sees('employee-home');
    check('nothing due: says so and shows what is next', await p.sees('nothing-due'));

    await p.tap('tab-shortages');
    const before = (await p.db()).shortages.length;
    await p.tap('new-shortage');
    await p.page.locator('[data-testid^="item-"]:visible').first().click();
    await p.doubleTap('send-shortage');
    await p.page.waitForTimeout(1500);
    check('double tap on Send: one shortage', (await p.db()).shortages.length === before + 1);

    await p.tap('tab-tasks');
    await p.tap('end-shift');
    check('End shift asks first', await p.sees('confirm-sheet'));
    await p.tap('confirm-no');
    check('…and "stay" keeps the shift', (await p.sees('end-shift')) && !(await p.sees('start-shift', 500)));
    await p.tap('end-shift');
    await p.tap('confirm-yes');
    check('…and "yes" ends it', await p.sees('start-shift'));
    await p.doubleTap('start-shift');
    await p.sees('end-shift');
    const open = (await p.db()).shifts.filter((s) => s.userId === 'u_yousef' && !s.endAt);
    check('double tap on Start shift: one shift', open.length === 1, `open ${open.length}`);
    await p.ctx.close();
  },

  async leavingAndOffline(b) {
    const p = await phone(b, 'yousef');
    await p.open('/employee');
    await p.tap('task-dough_temp');
    check('only the next step is on the big button', (await p.sees('open-camera')) && !(await p.sees('finish-task', 300)));
    await p.photo();
    await p.tap('back');
    check('back with an unsaved photo asks first', await p.sees('confirm-sheet'));
    await p.tap('confirm-no');
    check('…and staying keeps the photo', await p.sees('taken-photo'));

    await p.ctx.setOffline(true);
    check('no internet: a notice says work is kept', await p.sees('offline'));
    for (const k of ['2', '5']) await p.tap(`key-${k}`);
    await p.tap('finish-task');
    check('no internet: the task is still saved', await p.sees('result-done'));
    check('no internet: it is on the phone', (await p.db()).completions.some((c) => c.temperature === 25 && c.instanceKey.includes('khalda-top_dough_temp@')));
    await p.ctx.setOffline(false);
    check('internet back: the notice goes away', await p.gone('offline'));
    await p.tap('back-to-tasks');

    // Phone storage full.
    await p.page.evaluate(() => {
      window.realSet = Storage.prototype.setItem;
      Storage.prototype.setItem = () => {
        throw new DOMException('full', 'QuotaExceededError');
      };
    });
    await p.tap('end-shift');
    await p.tap('confirm-yes');
    check('storage full: the person is told', await p.sees('save-failed'));
    await p.page.evaluate(() => {
      Storage.prototype.setItem = window.realSet;
    });
    await p.tap('start-shift');
    check('storage free again: the warning goes away', await p.gone('save-failed', 10000));
    await p.ctx.close();
  },

  async access(b) {
    const today = '{today}';
    const routes = {
      '/owner': ['owner'],
      '/settings': ['owner'],
      '/compare': ['owner'],
      '/checklist?branchId=khalda-top': ['owner'],
      '/checklist?branchId=khalda-top&id=khalda-top_bathroom': ['owner'],
      '/branch/khalda-top': ['owner', 'rami'],
      '/branch/khalda-top?tab=checklists': ['owner'],
      '/branch/tabarbour': ['owner'],
      '/report?branchId=khalda-top': ['owner', 'rami'],
      '/report?branchId=tabarbour': ['owner'],
      '/alarms': ['owner', 'rami'],
      '/shortages': ['owner', 'rami'],
      '/warehouse': ['samer'],
      '/warehouse-send': ['samer', 'owner'],
      [`/task/khalda-top_sandwich_table@${today}`]: ['owner', 'rami'],
    };
    const secret = {
      '/owner': 'tab-branches',
      '/settings': 'tab-rules',
      '/compare': 'compare-grid',
      '/checklist?branchId=khalda-top': 'name-ar',
      '/checklist?branchId=khalda-top&id=khalda-top_bathroom': 'name-ar',
      '/branch/khalda-top': 'branch-report',
      '/branch/khalda-top?tab=checklists': 'add-task',
      '/branch/tabarbour': 'branch-report',
      '/report?branchId=khalda-top': 'day-0',
      '/report?branchId=tabarbour': 'day-0',
      '/alarms': 'alarms-screen',
      '/shortages': 'shortages-screen',
      '/warehouse': 'warehouse-home',
      '/warehouse-send': 'warehouse-send',
      [`/task/khalda-top_sandwich_table@${today}`]: 'status',
    };
    await Promise.all(
      ['yousef', 'rami', 'owner', 'samer', null].map(async (user) => {
        const p = await phone(b, user);
        await p.open(user ? '/' : '/login');
        await p.page.waitForTimeout(1500);
        const day = (await p.db()).demo.today;
        const wrong = [];
        for (const [route, allowed] of Object.entries(routes)) {
          await p.open(route.replace(today, day));
          const sel = secret[route] === 'status' ? '[data-testid^="status-"]' : `[data-testid="${secret[route]}"]`;
          const may = !!user && allowed.includes(user);
          if (may) {
            if (!(await p.page.locator(`${sel}:visible`).first().waitFor({ timeout: 8000 }).then(() => true, () => false))) wrong.push(`${route} should open`);
          } else {
            const settled = await p.page
              .locator('[data-testid="not-allowed"]:visible, [data-testid="login-screen"]:visible, [data-testid="go-home"]:visible, [data-testid="tab-overview"]:visible')
              .first()
              .waitFor({ timeout: 8000 })
              .then(() => true, () => false);
            const shown = await p.page.locator(`${sel}:visible`).count();
            if (!settled || shown > 0) wrong.push(`${route} should be closed`);
          }
        }
        check(`links opened by ${user ?? 'nobody signed in'}: ${Object.keys(routes).length} pages`, wrong.length === 0, wrong.join(' | '));
        await p.ctx.close();
      }),
    );
  },

  async wrongLinks(b) {
    const p = await phone(b, 'owner');
    for (const [path, id] of [
      ['/nope', 'not-found'],
      ['/branch/nope', 'go-home'],
      ['/report?branchId=nope', 'report-screen'],
      ['/task/nope', 'task-screen'],
      ['/checklist?branchId=khalda-top&id=nope', 'checklist-edit'],
    ]) {
      await p.open(path);
      const ok = await p.sees(id);
      await p.page.waitForTimeout(600);
      const t = await p.text();
      check(`wrong link ${path} explains itself`, ok && (t.includes(strings[LANG].errNotFound) || t.includes(strings[LANG].errTaskGone)));
    }
    await p.ctx.close();
  },

  async ownerEdits(b) {
    const p = await phone(b, 'owner');
    await p.open('/settings');
    await p.tap('tab-rules');
    const audits = (await p.db())?.audit.length ?? 0;
    for (let i = 0; i < 5; i++) await p.tap('rule-managerAfterMin-plus');
    check('settings: nothing is saved while tapping', ((await p.db())?.audit.length ?? 0) === audits);
    await p.tap('back');
    check('settings: leaving unsaved changes asks first', await p.sees('confirm-sheet'));
    await p.tap('confirm-no');
    await p.doubleTap('save-settings');
    await p.sees('toast');
    const db = await p.db();
    check('settings: five taps are one line in the log', db.audit.length === audits + 1 && db.settings.managerAfterMin === 15, `lines ${db.audit.length - audits}`);
    await p.tap('tab-temps');
    const other = LANG === 'ar' ? 'en' : 'ar';
    const dev = db.devices.find((d) => d.id && d.branchId === 'khalda-top');
    const fix = p.page.locator('[data-testid^="fix-"]:visible').first();
    await fix.fill('XYZ');
    await p.tap('lang-toggle');
    await p.page.waitForTimeout(300);
    check('settings: text typed in one language stays out of the other', (await fix.inputValue()) !== 'XYZ');
    await p.tap('save-settings');
    await p.sees('toast');
    const after = (await p.db()).devices.find((d) => d.fixSteps[LANG] === 'XYZ');
    check('settings: …and is saved in its own', !!after && after.fixSteps[other] === db.devices.find((d) => d.id === after.id).fixSteps[other], dev ? '' : 'no device');
    await p.tap('lang-toggle');

    await p.open('/branch/khalda-top?tab=checklists');
    const count = (await p.db()).templates.length;
    await p.tap('add-task');
    await p.el('name-ar').fill('فحص الباب');
    await p.tap('back');
    check('new task: leaving asks first', await p.sees('confirm-sheet'));
    await p.tap('confirm-no');
    await p.doubleTap('save-task');
    await p.page.waitForTimeout(1800);
    check('new task: double tap saves one', (await p.db()).templates.length === count + 1);
    await p.open('/report?branchId=khalda-top');
    await p.sees('day-0');
    await p.page.waitForTimeout(500);
    check('new task: nobody "missed" it before it existed', !(await p.text()).includes('فحص الباب'));
    await p.ctx.close();
  },

  async alarmWaits(b) {
    const p = await phone(b, 'omar');
    await p.open('/employee');
    await p.tap('end-shift');
    await p.sees('confirm-sheet');
    // The next bathroom round falls due while the question is open.
    await p.page.evaluate(() => {
      const real = Date.now;
      Date.now = () => real() + 15 * 60000;
    });
    await p.page.waitForTimeout(7000);
    check('an alarm waits while a question is open', !(await p.sees('alarm-overlay', 300)));
    await p.tap('confirm-no');
    check('…and shows right after', await p.sees('alarm-overlay'));
    await p.tap('alarm-dismiss');
    await p.skip('skip-next-alarm');
    check('demo: "jump to the next alarm" rings', await p.sees('alarm-overlay'));
    await p.ctx.close();
  },

  async midnight(b) {
    const p = await phone(b, 'omar');
    await p.open('/employee');
    await p.sees('employee-home');
    const day = (await p.db()).demo.today;
    // Jump to 00:10 with the demo clock, as after a late closing.
    // Done from a page without the app, which would write its own copy on the way out.
    await p.open('/favicon.ico');
    await p.page.evaluate(() => {
      const db = JSON.parse(localStorage.getItem('dawam.db'));
      db.demo.offsetMs = (db.demo.offsetMs ?? 0) + (13 * 60 + 25) * 60000;
      localStorage.setItem('dawam.db', JSON.stringify(db));
    });
    await p.open('/employee');
    await p.sees('employee-home');
    await p.page.waitForTimeout(1500);
    if (await p.sees('alarm-dismiss', 2000)) await p.tap('alarm-dismiss');
    const t = await p.text();
    check('after midnight: closing tasks are still on the list', t.includes(strings[LANG].kind_closing) && /12:1\d/.test(t), t.match(/\d+:\d\d/)?.[0]);
    await p.page.evaluate(() => localStorage.setItem('dawam.session', 'u_owner'));
    await p.open('/owner');
    await p.sees('missed-khalda-top');
    check('after midnight: the owner still reads the same day', (await p.page.locator('[data-testid^="issue-"]:visible').count()) > 0, day);
    await p.ctx.close();
  },
};

(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const pick = process.argv[3]?.split(',') ?? Object.keys(scenarios);
  await Promise.all(pick.map((k) => scenarios[k](browser).catch((e) => check(k, false, e.message.split('\n')[0]))));
  await browser.close();
  const failed = results.filter((r) => !r).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed (${LANG})`);
  process.exit(failed ? 1 : 0);
})();
