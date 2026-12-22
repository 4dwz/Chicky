// Builds the demo database. Reset calls this again, so the demo always starts
// at 10:45 today (Amman time) with the same story:
//  - Khalda (TOP & TOP) is the branch the demo roles belong to.
//  - Tabarbour is the weakest branch, Dahiyat Al-Yasmeen the strongest.

import {
  Completion,
  DB,
  DayStat,
  ExtraInstance,
  Shift,
  ShortageRequest,
  ShortageStatus,
  TaskView,
} from '../types';
import { addDays, atMinutes, dateKey, hhmmToMin, MIN, weekday } from '../../lib/time';
import { makeRandom } from '../../lib/random';
import { instancesForDay, pendingAlarms, viewsForDay } from '../rules/engine';
import {
  brands,
  branches,
  company,
  COMPANY_ID,
  defaultSettings,
  devicesFor,
  itemIdByEnglish,
  sections,
  shortageItems,
  templatesFor,
  users,
} from './catalog';

export const SCHEMA_VERSION = 5;
export const DEMO_START_TIME = '10:45';

const PROFILE: Record<string, { onTime: number; late: number }> = {
  'khalda-top': { onTime: 0.86, late: 0.09 },
  yasmeen: { onTime: 0.94, late: 0.04 },
  tabarbour: { onTime: 0.6, late: 0.2 },
  'khalda-sedeen': { onTime: 0.8, late: 0.12 },
};

/** Khalda (TOP & TOP) this morning: minutes after the due time each task was done; null = not done. */
const KHALDA_SCRIPT: Record<string, number | null> = {
  elec_on: -4,
  fryers_on: -2,
  clean_chicken: 3,
  clean_burger: 9, // late
  clean_pizza: -2,
  clean_cashier: 0,
  clean_dining: 1,
  appearance_chicken: -5,
  appearance_burger: 0,
  appearance_pizza: -3,
  appearance_cashier: -2,
  appearance_dining: 1,
  sandwich_table: null, // not done: late now, missed at 11:00
  pizza_table: -1,
  fryer_temp_open: 1,
  make_dough: 8, // late
  dough_temp: null, // the pizza employee does this in the demo
  'fridge_temp_chicken@10:00': 4,
  'fridge_temp_burger@10:00': 2,
  'fridge_temp_pizza@10:00': 4,
  'bathroom@10:00': 2,
  'bathroom@10:15': null, // missed
  'bathroom@10:30': 7, // late
  'bathroom@10:45': null, // the dining hall employee does this in the demo
};

export function createSeedDB(realNow: number): DB {
  const today = dateKey(realNow);
  const startedAt = atMinutes(today, hhmmToMin(DEMO_START_TIME));
  const rnd = makeRandom(20261216);
  let seq = 0;
  const id = (p: string) => `${p}_seed_${++seq}`;

  const db: DB = {
    schemaVersion: SCHEMA_VERSION,
    company,
    brands: structuredCloneSafe(brands),
    sections: structuredCloneSafe(sections),
    branches: structuredCloneSafe(branches),
    users: structuredCloneSafe(users),
    devices: branches.flatMap(devicesFor),
    templates: branches.flatMap((b) => templatesFor(b, startedAt - 7 * 24 * 60 * MIN)),
    completions: [],
    extraInstances: [],
    shifts: [],
    alarms: [],
    reasons: [],
    dayStats: [],
    shortageItems: structuredCloneSafe(shortageItems),
    shortages: [],
    settings: { ...defaultSettings },
    audit: [],
    demo: { offsetMs: startedAt - realNow, startedAt, today, detailFrom: addDays(today, -1) },
  };

  // Everyone on the morning shift started between 09:25 and 09:40.
  for (const u of db.users) {
    if (u.role !== 'employee' || !u.branchId || !u.sectionId) continue;
    const shift: Shift = {
      id: id('shift'),
      companyId: COMPANY_ID,
      userId: u.id,
      branchId: u.branchId,
      sectionId: u.sectionId,
      startAt: atMinutes(today, 9 * 60 + 25 + rnd.int(0, 15)),
    };
    db.shifts.push(shift);
  }

  const deviceOf = (deviceId?: string) => db.devices.find((d) => d.id === deviceId);
  const inRangeTemp = (deviceId?: string, random = rnd) => {
    const d = deviceOf(deviceId);
    if (!d) return undefined;
    const span = d.max - d.min;
    return Math.round((d.min + span * (0.25 + random.next() * 0.5)) * 2) / 2;
  };
  const complete = (v: TaskView, doneAt: number, userId: string, extra: Partial<Completion> = {}) => {
    db.completions.push({
      id: id('done'),
      companyId: COMPANY_ID,
      instanceKey: v.key,
      templateId: v.templateId,
      branchId: v.branchId,
      sectionId: v.sectionId,
      userId,
      dueAt: v.dueAt,
      doneAt,
      photo: v.template.requirePhoto ? { kind: 'sample', key: v.template.exampleImage ?? 'clean' } : undefined,
      temperature: v.template.deviceId ? inRangeTemp(v.template.deviceId) : undefined,
      ...extra,
    });
  };

  // ---------- Today, up to 10:45 ----------
  for (const branch of db.branches) {
    const profile = PROFILE[branch.id];
    const views = viewsForDay(db, branch.id, today, startedAt, new Map());
    for (const v of views) {
      if (v.availableAt > startedAt || v.dueAt > startedAt) continue;
      const userId = v.employeeId;
      if (!userId) continue;
      if (branch.id === 'khalda-top') {
        const code = v.templateId.slice(branch.id.length + 1);
        const timePart = v.key.split('@')[2];
        const scriptKey = timePart ? `${code}@${timePart}` : code;
        const offset = scriptKey in KHALDA_SCRIPT ? KHALDA_SCRIPT[scriptKey] : 0;
        if (offset === null) continue;
        complete(v, v.dueAt + offset * MIN, userId);
        continue;
      }
      if (branch.id === 'tabarbour' && v.templateId.endsWith('_fryer_temp_open')) {
        // Out-of-range fryer reading, fix steps shown, new check done late.
        const doneAt = v.dueAt + 4 * MIN;
        complete(v, doneAt, userId, { temperature: 192, outOfRange: true });
        const recheck: ExtraInstance = {
          key: `${v.key}#recheck`,
          companyId: COMPANY_ID,
          templateId: v.templateId,
          branchId: branch.id,
          sectionId: v.sectionId,
          dueAt: doneAt + 15 * MIN,
          deadline: doneAt + 30 * MIN,
          reason: 'recheck',
          parentKey: v.key,
        };
        db.extraInstances.push(recheck);
        db.completions.push({
          id: id('done'),
          companyId: COMPANY_ID,
          instanceKey: recheck.key,
          templateId: v.templateId,
          branchId: branch.id,
          sectionId: v.sectionId,
          userId,
          dueAt: recheck.dueAt,
          doneAt: recheck.dueAt + 6 * MIN,
          photo: { kind: 'sample', key: 'thermo' },
          temperature: 177,
        });
        db.alarms.push({
          id: id('alarm'),
          key: `${v.key}:out_of_range`,
          companyId: COMPANY_ID,
          kind: 'out_of_range',
          branchId: branch.id,
          sectionId: v.sectionId,
          templateId: v.templateId,
          instanceKey: v.key,
          taskName: v.template.name,
          dueAt: v.dueAt,
          employeeId: userId,
          targetUserIds: ['u_fadi'],
          createdAt: doneAt,
          seenBy: ['u_fadi'],
          temperature: 192,
        });
        continue;
      }
      const r = rnd.next();
      const isRecurring = v.kind === 'recurring';
      if (r < profile.onTime) {
        const early = isRecurring ? rnd.int(-3, 4) : rnd.int(-8, 4);
        const doneAt = Math.min(Math.max(v.dueAt + early * MIN, v.availableAt + MIN), startedAt - MIN);
        complete(v, doneAt, userId);
      } else if (r < profile.onTime + profile.late) {
        const doneAt = v.dueAt + rnd.int(6, 20) * MIN;
        if (doneAt < v.deadline && doneAt < startedAt) complete(v, doneAt, userId);
      }
    }
  }

  // Alarms that already went to managers this morning (already seen).
  const history = pendingAlarms({ ...db, demo: { ...db.demo, startedAt: 0 } }, startedAt, (k) => `alarm_seed_${k}`);
  for (const a of history) {
    if (a.kind !== 'manager_late' && a.kind !== 'no_one_on_shift') continue;
    db.alarms.push({ ...a, seenBy: [...a.targetUserIds] });
  }

  // ---------- Yesterday, in full, so the report can be read the morning after ----------
  const yesterday = addDays(today, -1);
  const rndY = makeRandom(20261215); // its own sequence, so the rest of the sample data stays the same
  for (const u of db.users) {
    if (u.role !== 'employee' || !u.branchId || !u.sectionId) continue;
    db.shifts.push({
      id: id('shift'),
      companyId: COMPANY_ID,
      userId: u.id,
      branchId: u.branchId,
      sectionId: u.sectionId,
      startAt: atMinutes(yesterday, 9 * 60 + 20 + rndY.int(0, 12)),
      endAt: atMinutes(yesterday, 24 * 60 + rndY.int(0, 10)),
    });
  }
  const endOfYesterday = atMinutes(yesterday, 24 * 60 + 60);
  for (const branch of db.branches) {
    const profile = PROFILE[branch.id];
    for (const inst of instancesForDay(db, branch.id, yesterday)) {
      const template = db.templates.find((t) => t.id === inst.templateId)!;
      const recurring = inst.kind === 'recurring';
      const employee = db.users.find((u) => u.branchId === branch.id && u.sectionId === inst.sectionId && u.role === 'employee');
      if (!employee) continue;
      const g = recurring ? rndY : rnd;
      const r = g.next();
      let doneAt: number | undefined;
      if (r < profile.onTime) doneAt = inst.dueAt + g.int(recurring ? -3 : -6, 4) * MIN;
      else if (r < profile.onTime + profile.late) doneAt = inst.dueAt + g.int(6, 14) * MIN;
      if (doneAt === undefined || doneAt > endOfYesterday) continue;
      db.completions.push({
        id: id('done'),
        companyId: COMPANY_ID,
        instanceKey: inst.key,
        templateId: inst.templateId,
        branchId: branch.id,
        sectionId: inst.sectionId,
        userId: employee.id,
        dueAt: inst.dueAt,
        doneAt,
        photo: template.requirePhoto ? { kind: 'sample', key: template.exampleImage ?? 'clean' } : undefined,
        temperature: template.deviceId ? inRangeTemp(template.deviceId, g) : undefined,
      });
    }
  }

  // ---------- 30 days of history (daily totals) ----------
  for (const branch of db.branches) {
    const profile = PROFILE[branch.id];
    const perDay = instancesForDay(db, branch.id, today).length;
    for (let d = 30; d >= 1; d--) {
      const date = addDays(today, -d);
      const wd = weekday(date);
      const busy = wd === 4 || wd === 5 ? 0.05 : 0; // Thursday and Friday nights are busier
      const onTimeRate = clamp(profile.onTime - busy + (rnd.next() - 0.5) * 0.12, 0.4, 0.99);
      const lateRate = clamp(profile.late + busy * 0.6 + (rnd.next() - 0.5) * 0.05, 0.005, 0.4);
      const total = perDay - rnd.int(0, 4);
      const onTime = Math.round(total * onTimeRate);
      const late = Math.min(total - onTime, Math.round(total * lateRate));
      const stat: DayStat = { branchId: branch.id, date, onTime, late, missed: Math.max(0, total - onTime - late) };
      db.dayStats.push(stat);
    }
  }

  // ---------- Shortages ----------
  const shortage = (
    branchId: string,
    sectionId: string,
    itemEn: string,
    qty: number,
    urgent: boolean,
    createdBy: string,
    createdAt: number,
    steps: [ShortageStatus, number, string][],
    sentQty?: number,
  ) => {
    const history: ShortageRequest['history'] = [
      { status: 'new', at: createdAt, by: createdBy },
      ...steps.map(([status, at, by]) => (status === 'sent' ? { status, at, by, qty: sentQty ?? qty } : { status, at, by })),
    ];
    const sent = steps.some(([status]) => status === 'sent');
    const req: ShortageRequest = {
      id: id('short'),
      companyId: COMPANY_ID,
      branchId,
      sectionId,
      itemId: itemIdByEnglish(itemEn),
      qty,
      sentQty: sent ? (sentQty ?? qty) : undefined,
      urgent,
      status: history[history.length - 1].status,
      createdBy,
      createdAt,
      history,
    };
    db.shortages.push(req);
  };
  const t = (hhmm: string, dayOffset = 0) => atMinutes(addDays(today, dayOffset), hhmmToMin(hhmm));
  shortage('khalda-top', 'sec_pizza', 'Mozzarella', 10, true, 'u_yousef', t('09:50'), [['preparing', t('10:05'), 'u_samer']]);
  shortage('tabarbour', 'sec_burger', 'Burger buns', 120, true, 'u_ibrahim', t('10:20'), []);
  shortage('khalda-sedeen', 'sec_burger', 'Angus patties', 60, false, 'u_ahmad', t('10:10'), []);
  shortage('tabarbour', 'sec_pizza', 'Pizza dough', 15, true, 'u_laith', t('09:55'), [['preparing', t('10:15'), 'u_samer']]);
  // Asked for 40, the warehouse only had 30.
  shortage(
    'yasmeen',
    'sec_chicken',
    'Chicken pieces',
    40,
    false,
    'u_anas',
    t('22:10', -1),
    [
      ['preparing', t('08:30'), 'u_samer'],
      ['sent', t('09:40'), 'u_samer'],
    ],
    30,
  );
  // Sent by the warehouse without a request.
  db.shortages.push({
    id: id('short'),
    companyId: COMPANY_ID,
    branchId: 'khalda-sedeen',
    sectionId: 'sec_burger',
    itemId: itemIdByEnglish('Fries'),
    qty: 4,
    sentQty: 4,
    urgent: false,
    origin: 'warehouse',
    note: 'تجهيز للويكند',
    status: 'sent',
    createdBy: 'u_samer',
    createdAt: t('09:20'),
    history: [{ status: 'sent', at: t('09:20'), by: 'u_samer', qty: 4 }],
  });
  shortage('khalda-top', 'sec_cashier', 'Cola cups', 5, false, 'u_lina', t('18:00', -1), [
    ['preparing', t('19:00', -1), 'u_samer'],
    ['sent', t('20:30', -1), 'u_samer'],
    ['received', t('21:15', -1), 'u_lina'],
  ]);

  return db;
}

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

function structuredCloneSafe<T>(v: T): T {
  return JSON.parse(JSON.stringify(v));
}
