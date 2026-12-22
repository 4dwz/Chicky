/// <reference types="node" />
// Run with: npm test
// Checks the task rules, alarms and role limits on the local data layer.
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { LocalRepository, KeyValueStore } from '../../local/LocalRepository';
import { AccessError } from '../../repository';
import { dateKey, formatClock, MIN, minutesOfDay } from '../../../lib/time';

function memoryStore(): KeyValueStore {
  const m = new Map<string, string>();
  return {
    async getItem(k) {
      return m.get(k) ?? null;
    },
    async setItem(k, v) {
      m.set(k, v);
    },
    async removeItem(k) {
      m.delete(k);
    },
  };
}

const photos = { save: async (u: string) => u, clear: async () => {} };

let repo: LocalRepository;

beforeEach(async () => {
  repo = new LocalRepository(memoryStore(), photos);
  await repo.init();
});

describe('demo start', () => {
  test('clock starts at 10:45 Amman time today', () => {
    assert.equal(minutesOfDay(repo.now()), 10 * 60 + 45);
    assert.equal(formatClock(repo.now(), 'en'), '10:45\u00a0AM');
    assert.equal(dateKey(repo.now()), dateKey(Date.now()));
  });

  test('pizza employee sees only pizza tasks, and dough temperature is due', async () => {
    const tasks = await repo.getMyTasks('u_yousef');
    assert.ok(tasks.length > 5);
    assert.ok(tasks.every((t) => t.sectionId === 'sec_pizza' && t.branchId === 'khalda-top'));
    const dough = tasks.find((t) => t.templateId === 'khalda-top_dough_temp')!;
    assert.equal(dough.status, 'due');
    const makeDough = tasks.find((t) => t.templateId === 'khalda-top_make_dough')!;
    assert.equal(makeDough.status, 'late');
  });

  test('dining hall employee has the 15-minute bathroom task due now, one missed earlier', async () => {
    const tasks = await repo.getMyTasks('u_omar');
    const bathroom = tasks.filter((t) => t.templateId === 'khalda-top_bathroom');
    assert.equal(bathroom.find((t) => t.key.endsWith('@10:45'))!.status, 'due');
    assert.equal(bathroom.find((t) => t.key.endsWith('@10:15'))!.status, 'missed');
    assert.equal(bathroom.find((t) => t.key.endsWith('@10:30'))!.status, 'late');
    assert.equal(bathroom.find((t) => t.key.endsWith('@10:00'))!.status, 'on_time');
  });
});

describe('roles', () => {
  test('employee cannot open another section or branch', async () => {
    const burgerTask = (await repo.getBranchDay('u_owner', 'khalda-top')).find((t) => t.sectionId === 'sec_burger')!;
    await assert.rejects(repo.getTask('u_yousef', burgerTask.key), AccessError);
    const otherBranch = (await repo.getBranchDay('u_owner', 'tabarbour')).find((t) => t.sectionId === 'sec_pizza')!;
    await assert.rejects(repo.getTask('u_yousef', otherBranch.key), AccessError);
    await assert.rejects(repo.getBranchDay('u_yousef', 'khalda-top'), AccessError);
    await assert.rejects(repo.getDailyReport('u_omar', 'khalda-top'), AccessError);
  });

  test('manager sees only own branch, owner sees all', async () => {
    await repo.getBranchDay('u_rami', 'khalda-top');
    await assert.rejects(repo.getBranchDay('u_rami', 'tabarbour'), AccessError);
    const managerCatalog = await repo.getCatalog('u_rami');
    assert.deepEqual(managerCatalog.branches.map((b) => b.id), ['khalda-top']);
    const ownerSummaries = await repo.getBranchSummaries('u_owner', 'today');
    assert.equal(ownerSummaries.length, 4);
  });

  test('only owner edits checklists and settings', async () => {
    const t = (await repo.listTemplates('u_rami', 'khalda-top'))[0];
    await assert.rejects(repo.saveTemplate('u_rami', { ...t }), AccessError);
    await assert.rejects(repo.updateSettings('u_rami', { managerAfterMin: 3 }), AccessError);
    await assert.rejects(repo.updateBranchHours('u_yousef', 'khalda-top', '10:00', '23:00'), AccessError);
  });

  test('appearance photos are hidden from employees, visible to manager and owner', async () => {
    const mgr = await repo.getPhotos('u_rami', 'khalda-top');
    assert.ok(mgr.some((p) => p.template.restrictedPhoto));
    const owner = await repo.getPhotos('u_owner', 'khalda-top');
    assert.ok(owner.some((p) => p.template.restrictedPhoto));
    await assert.rejects(repo.getPhotos('u_yousef', 'khalda-top'), AccessError);
  });
});

describe('completing tasks', () => {
  test('dough temperature in range is on time', async () => {
    const key = (await repo.getMyTasks('u_yousef')).find((t) => t.templateId === 'khalda-top_dough_temp')!.key;
    await assert.rejects(repo.completeTask('u_yousef', { instanceKey: key, temperature: 24 }), /photo_required/);
    await assert.rejects(repo.completeTask('u_yousef', { instanceKey: key, photoUri: 'file://x.jpg' }), /temperature_required/);
    const res = await repo.completeTask('u_yousef', { instanceKey: key, photoUri: 'file://x.jpg', temperature: 24 });
    assert.equal(res.outOfRange, false);
    const after = (await repo.getMyTasks('u_yousef')).find((t) => t.key === key)!;
    assert.equal(after.status, 'on_time');
  });

  test('out of range temperature alarms the manager and requires a new check', async () => {
    const key = (await repo.getMyTasks('u_yousef')).find((t) => t.templateId === 'khalda-top_dough_temp')!.key;
    const res = await repo.completeTask('u_yousef', { instanceKey: key, photoUri: 'file://x.jpg', temperature: 31 });
    assert.equal(res.outOfRange, true);
    assert.ok(res.device?.fixSteps.ar.length);
    const tasks = await repo.getMyTasks('u_yousef');
    const recheck = tasks.find((t) => t.key === res.recheckKey)!;
    assert.ok(recheck.isRecheck);
    assert.equal(recheck.status, 'open');
    const managerAlarms = await repo.getAlarms('u_rami');
    assert.ok(managerAlarms.some((a) => a.kind === 'out_of_range' && a.temperature === 31 && a.employeeId === 'u_yousef'));
  });

  test('bathroom needs the QR scan', async () => {
    const key = (await repo.getMyTasks('u_omar')).find((t) => t.key.endsWith('bathroom@' + dateKey(repo.now()) + '@10:45'))!.key;
    await assert.rejects(repo.completeTask('u_omar', { instanceKey: key, photoUri: 'p' }), /qr_required/);
    await repo.completeTask('u_omar', { instanceKey: key, photoUri: 'p', qrScanned: true });
    assert.equal((await repo.getTask('u_omar', key))!.status, 'on_time');
  });
});

describe('alarms', () => {
  async function doBathroomNow() {
    const t = (await repo.getMyTasks('u_omar')).find((x) => x.templateId === 'khalda-top_bathroom' && x.status === 'due')!;
    await repo.completeTask('u_omar', { instanceKey: t.key, photoUri: 'p', qrScanned: true });
  }

  test('employee alarm when due, again at 5 min, manager at 5 min for 15-minute task', async () => {
    await doBathroomNow();
    await repo.checkAlarms();
    assert.equal((await repo.getAlarms('u_omar')).filter((a) => a.kind === 'due').length, 0);

    await repo.demoSkip(15 * MIN); // 11:00, next bathroom check due
    let fresh = await repo.checkAlarms();
    const omarDue = fresh.filter((a) => a.targetUserIds.includes('u_omar') && a.kind === 'due' && a.templateId === 'khalda-top_bathroom');
    assert.equal(omarDue.length, 1);

    await repo.demoSkip(5 * MIN); // 11:05
    fresh = await repo.checkAlarms();
    assert.ok(fresh.some((a) => a.kind === 'late' && a.targetUserIds.includes('u_omar')));
    const mgr = fresh.filter((a) => a.kind === 'manager_late' && a.templateId === 'khalda-top_bathroom' && a.branchId === 'khalda-top');
    assert.equal(mgr.length, 1);
    assert.deepEqual(mgr[0].targetUserIds, ['u_rami']);
    assert.equal(mgr[0].employeeId, 'u_omar');

    // Only one manager alarm per task, however often we check.
    await repo.demoSkip(1 * MIN);
    fresh = await repo.checkAlarms();
    assert.equal(fresh.filter((a) => a.kind === 'manager_late' && a.templateId === 'khalda-top_bathroom' && a.branchId === 'khalda-top').length, 0);
  });

  test('skip to next alarm lands on the next bathroom check', async () => {
    await doBathroomNow();
    assert.equal(await repo.demoSkipToNextAlarm('u_omar'), true);
    assert.equal(minutesOfDay(repo.now()), 11 * 60);
    const fresh = await repo.checkAlarms();
    assert.ok(fresh.some((a) => a.targetUserIds.includes('u_omar')));
  });

  test('nobody on shift: the manager gets the alarm', async () => {
    await doBathroomNow();
    await repo.endShift('u_omar');
    await repo.demoSkip(15 * MIN);
    const fresh = await repo.checkAlarms();
    const a = fresh.find((x) => x.templateId === 'khalda-top_bathroom' && x.branchId === 'khalda-top')!;
    assert.equal(a.kind, 'no_one_on_shift');
    assert.deepEqual(a.targetUserIds, ['u_rami']);
  });

  test('alarms only for tasks due after the demo started (no replay of the morning)', async () => {
    const fresh = await repo.checkAlarms();
    assert.equal(fresh.length, 0);
    await repo.demoSkip(MIN);
    assert.ok((await repo.checkAlarms()).every((a) => a.dueAt > repo.demoInfo().startedAt));
  });
});

describe('daily report and owner', () => {
  test('manager report shows who missed what today, and keeps the reason', async () => {
    const rows = await repo.getDailyReport('u_rami', 'khalda-top');
    const omar = rows.find((r) => r.employee?.id === 'u_omar')!;
    assert.equal(omar.counts.missed, 1);
    assert.ok(omar.items.some((i) => i.status === 'missed' && i.templateId === 'khalda-top_bathroom'));
    const missed = omar.items.find((i) => i.status === 'missed')!;
    await repo.setReason('u_rami', { instanceKeys: [missed.key], employeeId: 'u_omar', code: 'busy', note: 'helped in the kitchen' });
    const reasons = await repo.getReasons('u_rami', 'khalda-top');
    assert.equal(reasons.length, 1);
    assert.equal(reasons[0].note, 'helped in the kitchen');
  });

  test('at 11:00 unfinished opening tasks become missed', async () => {
    await repo.demoSkip(16 * MIN);
    const rows = await repo.getDailyReport('u_rami', 'khalda-top');
    const tareq = rows.find((r) => r.employee?.id === 'u_tareq')!;
    assert.ok(tareq.items.some((i) => i.templateId === 'khalda-top_sandwich_table' && i.status === 'missed'));
  });

  test('Tabarbour is the weakest branch today and over 30 days', async () => {
    for (const range of ['today', '30d'] as const) {
      const s = await repo.getBranchSummaries('u_owner', range);
      const weakest = [...s].sort((a, b) => a.pct.onTime - b.pct.onTime)[0];
      assert.equal(weakest.branch.id, 'tabarbour', range);
    }
    const cal = await repo.getCalendar('u_owner', 'tabarbour');
    assert.equal(cal.length, 31);
  });

  test('owner edits a checklist and the employee sees it', async () => {
    const t = (await repo.listTemplates('u_owner', 'khalda-top')).find((x) => x.id === 'khalda-top_pizza_table')!;
    await repo.saveTemplate('u_owner', { ...t, name: { ar: 'طاولة البيتزا (جديد)', en: 'Pizza table (new)' } });
    const added = await repo.saveTemplate('u_owner', {
      branchId: 'khalda-top', sectionId: 'sec_pizza', kind: 'opening', time: '10:50',
      name: { ar: 'فحص الفرن + صورة', en: 'Check the oven + photo' }, requirePhoto: true, active: true,
    });
    const tasks = await repo.getMyTasks('u_yousef');
    assert.ok(tasks.some((x) => x.template.name.en === 'Pizza table (new)'));
    assert.ok(tasks.some((x) => x.templateId === added.id));
    assert.ok(!(await repo.getMyTasks('u_omar')).some((x) => x.templateId === added.id));
    assert.equal((await repo.getAudit('u_owner')).length, 2);
  });

  test('compare photos of the same task across branches', async () => {
    const yesterday = dateKey(repo.now() - 24 * 60 * MIN);
    const items = await repo.getComparePhotos('u_owner', 'pizza_table', yesterday);
    assert.ok(items.length >= 2);
    assert.equal(new Set(items.map((i) => i.branch.id)).size, items.length);
  });
});

describe('shortages', () => {
  test('pizza employee sees pizza items only and reports one', async () => {
    const items = await repo.listShortageItems('u_yousef');
    assert.ok(items.some((i) => i.name.en === 'Mozzarella'));
    assert.ok(!items.some((i) => i.name.en === 'Burger buns'));
    const buns = (await repo.listShortageItems('u_owner', 'khalda-top')).find((i) => i.name.en === 'Burger buns')!;
    await assert.rejects(repo.createShortage('u_yousef', { itemId: buns.id, qty: 5, urgent: false }), AccessError);
    const burgerHut = await repo.listShortageItems('u_owner', 'khalda-sedeen');
    assert.ok(!burgerHut.some((i) => i.name.en === 'Pepperoni'));
    const pepperoni = items.find((i) => i.name.en === 'Pepperoni')!;
    const req = await repo.createShortage('u_yousef', { itemId: pepperoni.id, qty: 3, urgent: true });
    assert.equal(req.status, 'new');
    await assert.rejects(repo.advanceShortage('u_yousef', req.id), AccessError);
    await repo.advanceShortage('u_samer', req.id);
    await repo.advanceShortage('u_samer', req.id);
    await repo.advanceShortage('u_samer', req.id);
    const final = (await repo.listShortages('u_yousef')).find((s) => s.id === req.id)!;
    assert.equal(final.status, 'received');
    assert.deepEqual(final.history.map((h) => h.status), ['new', 'preparing', 'sent', 'received']);
    assert.ok(!(await repo.listShortages('u_omar')).some((s) => s.id === req.id));
  });

  test('a mistaken step can be undone, and the undo stays in the history', async () => {
    const items = await repo.listShortageItems('u_yousef');
    const dough = items.find((i) => i.name.en === 'Pizza dough')!;
    const req = await repo.createShortage('u_yousef', { itemId: dough.id, qty: 5, urgent: false });
    await assert.rejects(repo.undoShortage('u_samer', req.id), /nothing_to_undo/);
    await repo.advanceShortage('u_owner', req.id);
    await repo.undoShortage('u_owner', req.id);
    let s = (await repo.listShortages('u_owner')).find((x) => x.id === req.id)!;
    assert.equal(s.status, 'new');
    assert.deepEqual(s.history.map((h) => [h.status, h.action]), [['new', undefined], ['preparing', undefined], ['new', 'undo']]);
    // The branch may take back its own "received", but not the warehouse steps.
    await repo.advanceShortage('u_samer', req.id);
    await repo.advanceShortage('u_samer', req.id, { sentQty: 4 });
    await assert.rejects(repo.undoShortage('u_yousef', req.id), AccessError);
    await repo.advanceShortage('u_yousef', req.id);
    await repo.undoShortage('u_yousef', req.id);
    s = (await repo.listShortages('u_owner')).find((x) => x.id === req.id)!;
    assert.equal(s.status, 'sent');
    assert.equal(s.sentQty, 4);
  });

  test('warehouse records what it really sent and can correct it before receipt', async () => {
    const items = await repo.listShortageItems('u_yousef');
    const cheese = items.find((i) => i.name.en === 'Mozzarella')!;
    const req = await repo.createShortage('u_yousef', { itemId: cheese.id, qty: 40, urgent: true });
    await repo.advanceShortage('u_samer', req.id);
    await assert.rejects(repo.advanceShortage('u_samer', req.id, { sentQty: 0 }), /qty_required/);
    await repo.advanceShortage('u_samer', req.id, { sentQty: 30 });
    await assert.rejects(repo.updateSentQty('u_yousef', req.id, 40), AccessError);
    await repo.updateSentQty('u_samer', req.id, 28);
    const s = (await repo.listShortages('u_yousef')).find((x) => x.id === req.id)!;
    assert.equal(s.qty, 40);
    assert.equal(s.sentQty, 28);
    assert.deepEqual(s.history.slice(-2).map((h) => [h.action, h.qty]), [[undefined, 30], ['qty', 28]]);
    await repo.advanceShortage('u_yousef', req.id);
    await assert.rejects(repo.updateSentQty('u_samer', req.id, 30), /not_sent/);
  });

  test('warehouse can send without a request; the branch sees it and confirms it', async () => {
    const items = await repo.listShortageItems('u_samer', 'khalda-top');
    const cups = items.find((i) => i.name.en === 'Cola cups')!;
    await assert.rejects(repo.createWarehouseSend('u_omar', { branchId: 'khalda-top', itemId: cups.id, qty: 3 }), AccessError);
    const req = await repo.createWarehouseSend('u_samer', { branchId: 'khalda-top', itemId: cups.id, qty: 3, note: '  extra  ' });
    assert.equal(req.status, 'sent');
    assert.equal(req.origin, 'warehouse');
    assert.equal(req.note, 'extra');
    assert.ok((await repo.listShortages('u_owner')).some((x) => x.id === req.id));
    const manager = (await repo.getCatalog('u_owner')).users.find((u) => u.role === 'manager' && u.branchId === 'khalda-top')!;
    assert.ok((await repo.listShortages(manager.id)).some((x) => x.id === req.id));
    // A mistaken unrequested send is simply removed.
    await repo.undoShortage('u_samer', req.id);
    assert.ok(!(await repo.listShortages('u_owner')).some((x) => x.id === req.id));
  });
});

describe('reset', () => {
  test('reset puts everything back', async () => {
    await repo.demoSkip(60 * MIN);
    const key = (await repo.getMyTasks('u_yousef')).find((t) => t.status === 'open' || t.status === 'due' || t.status === 'overdue');
    if (key) await repo.completeTask('u_yousef', { instanceKey: key.key, photoUri: 'p', temperature: 24, qrScanned: true });
    await repo.demoReset();
    assert.equal(minutesOfDay(repo.now()), 10 * 60 + 45);
    const dough = (await repo.getMyTasks('u_yousef')).find((t) => t.templateId === 'khalda-top_dough_temp')!;
    assert.equal(dough.status, 'due');
  });
});
