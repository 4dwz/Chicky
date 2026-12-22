/// <reference types="node" />
// One test per problem found in the December 2026 audit (docs/audit-2026-12.md).
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { LocalRepository, KeyValueStore } from '../../local/LocalRepository';
import { AccessError } from '../../repository';
import { addDays, dateKey, MIN } from '../../../lib/time';

function memoryStore() {
  const m = new Map<string, string>();
  const store: KeyValueStore = {
    getItem: async (k) => m.get(k) ?? null,
    setItem: async (k, v) => {
      m.set(k, v);
    },
    removeItem: async (k) => {
      m.delete(k);
    },
  };
  return { m, store };
}
const slowPhotos = {
  save: async (u: string) => {
    await new Promise((r) => setTimeout(r, 15));
    return u;
  },
  clear: async () => {},
};

let repo: LocalRepository;
beforeEach(async () => {
  repo = new LocalRepository(memoryStore().store, slowPhotos);
  await repo.init();
});
const doughKey = async () => (await repo.getMyTasks('u_yousef')).find((t) => t.templateId === 'khalda-top_dough_temp')!.key;

describe('double taps', () => {
  test('finishing a task twice at once saves it once and alarms the manager once', async () => {
    const instanceKey = await doughKey();
    const input = { instanceKey, photoUri: 'x', temperature: 31 };
    const res = await Promise.allSettled([repo.completeTask('u_yousef', input), repo.completeTask('u_yousef', input)]);
    assert.equal(res.filter((r) => r.status === 'fulfilled').length, 1);
    assert.equal(repo.snapshot().completions.filter((c) => c.instanceKey === instanceKey).length, 1);
    assert.equal((await repo.getAlarms('u_rami')).filter((a) => a.instanceKey === instanceKey && a.kind === 'out_of_range').length, 1);
  });

  test('sending a shortage twice makes one request; moving a card twice moves it one step', async () => {
    const item = (await repo.listShortageItems('u_yousef'))[0];
    const input = { itemId: item.id, qty: 3, urgent: false };
    const a = await repo.createShortage('u_yousef', input);
    const b = await repo.createShortage('u_yousef', input);
    assert.equal(a.id, b.id);
    await repo.advanceShortage('u_samer', a.id, { from: 'new' });
    await repo.advanceShortage('u_samer', a.id, { from: 'new' });
    assert.equal((await repo.listShortages('u_samer')).find((s) => s.id === a.id)!.status, 'preparing');
  });
});

describe('the report shows everything', () => {
  test('tasks missed while nobody was on shift are in the report', async () => {
    await repo.endShift('u_omar');
    await repo.demoSkip(60 * MIN);
    const rows = await repo.getDailyReport('u_owner', 'khalda-top');
    const total = (await repo.getBranchSummaries('u_owner', 'today'))[0].counts;
    assert.equal(rows.reduce((a, r) => a + r.counts.missed, 0), total.missed);
    assert.equal(rows.reduce((a, r) => a + r.counts.late, 0), total.late);
    assert.ok(rows.some((r) => !r.employee && r.counts.missed > 0));
  });

  test('an out-of-range reading is listed, even when it was on time', async () => {
    const instanceKey = await doughKey();
    await repo.completeTask('u_yousef', { instanceKey, photoUri: 'x', temperature: 31 });
    const group = (await repo.getIssues('u_owner')).find((g) => g.items.some((i) => i.key === instanceKey))!;
    assert.equal(group.outOfRange, true);
    assert.equal(group.employeeId, 'u_yousef');
  });

  test('repeats are one line, and one reason covers them all', async () => {
    await repo.demoSkip(60 * MIN);
    const missed = async () => (await repo.getIssues('u_rami')).find((g) => g.employeeId === 'u_omar' && g.status === 'missed')!;
    const g = await missed();
    assert.ok(g.items.length >= 3);
    await repo.setReason('u_rami', { instanceKeys: g.items.map((i) => i.key), employeeId: 'u_omar', code: 'busy' });
    assert.equal((await missed()).reason?.code, 'busy');
    // A new miss needs a new answer.
    await repo.demoSkip(30 * MIN);
    assert.equal((await missed()).reason, undefined);
  });

  test('the owner gets all branches in one list, the manager only their own', async () => {
    assert.ok(new Set((await repo.getIssues('u_owner')).map((g) => g.branchId)).size >= 3);
    assert.deepEqual([...new Set((await repo.getIssues('u_rami')).map((g) => g.branchId))], ['khalda-top']);
  });

  test("yesterday can be read, and matches the calendar", async () => {
    const yesterday = addDays((await repo.getCatalog('u_owner')).today, -1);
    const rows = await repo.getDailyReport('u_owner', 'tabarbour', yesterday);
    const cell = (await repo.getCalendar('u_owner', 'tabarbour')).find((c) => c.date === yesterday)!;
    assert.ok(cell.counts.missed > 0);
    assert.equal(rows.reduce((a, r) => a + r.counts.missed, 0), cell.counts.missed);
  });

  test('a day is not lost once it is over', async () => {
    const first = (await repo.getCatalog('u_owner')).today;
    await repo.demoSkip(24 * 60 * MIN);
    const cal = await repo.getCalendar('u_owner', 'khalda-top');
    assert.ok(cal.find((c) => c.date === first)!.total > 0);
    assert.equal(cal.length, 32);
  });
});

describe('time', () => {
  test('closing tasks stay open after midnight when the branch closes at 1 AM', async () => {
    await repo.updateBranchHours('u_owner', 'khalda-top', '11:00', '01:00');
    await repo.demoSkip((13 * 60 + 30) * MIN); // 00:15
    const closing = (await repo.getMyTasks('u_yousef')).filter((t) => t.kind === 'closing');
    assert.ok(closing.length > 0 && closing.every((t) => t.status === 'overdue'));
    assert.notEqual(dateKey(repo.now()), (await repo.getCatalog('u_owner')).today);
  });

  test('a shift nobody ended closes with the day', async () => {
    assert.ok(await repo.getActiveShift('u_omar'));
    await repo.demoSkip(24 * 60 * MIN);
    assert.equal(await repo.getActiveShift('u_omar'), null);
  });

  test('a new task is never missed for the time before it existed', async () => {
    const t = await repo.saveTemplate('u_owner', {
      branchId: 'khalda-top', sectionId: 'sec_pizza', kind: 'recurring', intervalMin: 15, startTime: '09:00', endTime: '22:00',
      name: { ar: 'فحص', en: 'Check' }, requirePhoto: true, active: true,
    });
    const mine = (await repo.getMyTasks('u_yousef')).filter((v) => v.templateId === t.id);
    assert.ok(mine.length > 0 && mine.every((v) => v.status !== 'missed' && v.status !== 'overdue'));
  });

  test('changing or pausing a task keeps what was already missed', async () => {
    const count = async () => (await repo.getMyTasks('u_omar')).filter((v) => v.status === 'missed').length;
    const before = await count();
    assert.ok(before > 0);
    const t = (await repo.listTemplates('u_owner', 'khalda-top')).find((x) => x.id === 'khalda-top_bathroom')!;
    await repo.saveTemplate('u_owner', { ...t, intervalMin: 60 });
    assert.equal(await count(), before);
    await repo.saveTemplate('u_owner', { ...t, active: false });
    assert.equal(await count(), before);
    await repo.demoSkip(120 * MIN);
    assert.ok((await count()) <= before + 1); // only the round already due when it was paused
  });
});

describe('who may do what', () => {
  test('employee, manager and warehouse cannot use any owner action', async () => {
    const tpl = (await repo.listTemplates('u_owner', 'khalda-top'))[0];
    const device = (await repo.getCatalog('u_owner')).devices[0].id;
    for (const id of ['u_yousef', 'u_rami', 'u_samer']) {
      await assert.rejects(repo.saveTemplate(id, { ...tpl }), AccessError, id);
      await assert.rejects(repo.updateBranchHours(id, 'khalda-top', '10:00', '22:00'), AccessError, id);
      await assert.rejects(repo.updateDevice(id, device, { min: 1 }), AccessError, id);
      await assert.rejects(repo.updateSettings(id, { managerAfterMin: 1 }), AccessError, id);
      await assert.rejects(repo.getAudit(id), AccessError, id);
      await assert.rejects(repo.getComparePhotos(id, 'bathroom', '2026-01-01'), AccessError, id);
    }
  });

  test('employee and warehouse cannot read reports, reasons, photos or checklists', async () => {
    for (const id of ['u_yousef', 'u_samer']) {
      await assert.rejects(repo.getIssues(id), AccessError);
      await assert.rejects(repo.getDailyReport(id, 'khalda-top'), AccessError);
      await assert.rejects(repo.getReasons(id, 'khalda-top'), AccessError);
      await assert.rejects(repo.getPhotos(id, 'khalda-top'), AccessError);
      await assert.rejects(repo.listTemplates(id, 'khalda-top'), AccessError);
      await assert.rejects(repo.getCalendar(id, 'khalda-top'), AccessError);
      assert.deepEqual(await repo.getBranchSummaries(id, 'today'), []);
    }
    await assert.rejects(repo.setReason('u_yousef', { instanceKeys: [await doughKey()], code: 'busy' }), AccessError);
    await assert.rejects(repo.setReason('u_owner', { instanceKeys: [await doughKey()], code: 'busy' }), AccessError);
    await assert.rejects(repo.setReason('u_fadi', { instanceKeys: [await doughKey()], code: 'busy' }), AccessError);
  });

  test('no screen ever receives a password', async () => {
    const seen = JSON.stringify([
      await repo.getCatalog('u_yousef'),
      await repo.getCatalog('u_owner'),
      await repo.login('yousef', '1234'),
      await repo.currentUser(),
      await repo.getDailyReport('u_owner', 'khalda-top'),
    ]);
    assert.ok(!seen.includes('password'));
  });

  test("an employee cannot confirm another section's delivery", async () => {
    const chicken = (await repo.listShortages('u_owner')).find((s) => s.branchId === 'yasmeen' && s.status === 'sent')!;
    await assert.rejects(repo.advanceShortage('u_bilal', chicken.id), AccessError);
    await repo.advanceShortage('u_anas', chicken.id);
  });
});

describe('storage', () => {
  test('a failed write is reported, and clears once saving works again', async () => {
    const { store } = memoryStore();
    let broken = false;
    const r = new LocalRepository({ ...store, setItem: async (k, v) => (broken ? Promise.reject(new Error('full')) : store.setItem(k, v)) }, slowPhotos);
    await r.init();
    broken = true;
    await r.startShift('u_yousef');
    await r.flush();
    assert.equal(r.saveFailed(), true);
    broken = false;
    await r.flush();
    assert.equal(r.saveFailed(), false);
  });

  test('a finished task is on disk before the employee sees "done"', async () => {
    const { m, store } = memoryStore();
    const r = new LocalRepository(store, slowPhotos);
    await r.init();
    const key = (await r.getMyTasks('u_yousef')).find((t) => t.status === 'due')!.key;
    await r.completeTask('u_yousef', { instanceKey: key, photoUri: 'x', temperature: 24 });
    assert.ok(m.get('dawam.db')!.includes(`"instanceKey":"${key}","templateId":"khalda-top_dough_temp"`));
  });

  test('bad settings are refused, unchanged ones leave no log entry', async () => {
    const d = (await repo.getCatalog('u_owner')).devices[0];
    await assert.rejects(repo.updateDevice('u_owner', d.id, { min: d.max }), /bad_range/);
    await assert.rejects(repo.updateBranchHours('u_owner', 'khalda-top', '11:00', '11:00'), /same_time/);
    await repo.updateDevice('u_owner', d.id, { min: d.min });
    await repo.updateBranchHours('u_owner', 'khalda-top', '11:00', '23:00');
    assert.equal((await repo.getAudit('u_owner')).length, 0);
  });
});
