// Task rules: which tasks exist on a day, their status, who is responsible,
// which alarms are due, and the counts for reports.
// Pure functions with no React or storage code, so the same rules can move to
// the server (a Supabase scheduled function) in the full app.

import {
  Alarm,
  Branch,
  Completion,
  Counts,
  DB,
  InstanceStatus,
  Settings,
  TaskInstance,
  TaskTemplate,
  TaskView,
  User,
} from '../types';
import { atMinutes, dateKey, hhmmToMin, minToHhmm, MIN } from '../../lib/time';

export const OPENING_LEAD_MIN = 90; // opening checklist starts 90 min before opening
export const CLOSING_TAIL_MIN = 45; // closing checklist ends 45 min after closing

export function branchWindows(branch: Branch) {
  const open = hhmmToMin(branch.openTime);
  let close = hhmmToMin(branch.closeTime);
  if (close <= open) close += 1440;
  return {
    open,
    close,
    openingStart: open - OPENING_LEAD_MIN,
    openingEnd: open,
    closingStart: close,
    closingEnd: close + CLOSING_TAIL_MIN,
  };
}

function minutesInBusinessDay(hhmm: string, open: number): number {
  const m = hhmmToMin(hhmm);
  // Times before the opening checklist belong to the night after (e.g. 00:30 closing).
  return m < open - OPENING_LEAD_MIN ? m + 1440 : m;
}

export function templateInstances(template: TaskTemplate, branch: Branch, date: string): TaskInstance[] {
  if (!template.active) return [];
  const w = branchWindows(branch);
  const base = {
    templateId: template.id,
    branchId: template.branchId,
    sectionId: template.sectionId,
    kind: template.kind,
    isRecheck: false,
  };
  if (template.kind === 'opening' || template.kind === 'closing') {
    const t = minutesInBusinessDay(template.time ?? branch.openTime, w.open);
    const dueAt = atMinutes(date, t);
    const windowStart = template.kind === 'opening' ? w.openingStart : w.closingStart - 30;
    const windowEnd = template.kind === 'opening' ? w.openingEnd : w.closingEnd;
    return [
      {
        ...base,
        key: `${template.id}@${date}`,
        dueAt,
        availableAt: atMinutes(date, Math.min(windowStart, t)),
        deadline: Math.max(atMinutes(date, windowEnd), dueAt + 15 * MIN),
      },
    ];
  }
  const interval = Math.max(5, template.intervalMin ?? 120);
  const start = hhmmToMin(template.startTime ?? branch.openTime);
  let end = hhmmToMin(template.endTime ?? branch.closeTime);
  if (end < start) end += 1440;
  const earlyMin = Math.min(15, Math.floor(interval / 3));
  const out: TaskInstance[] = [];
  for (let m = start; m <= end; m += interval) {
    const dueAt = atMinutes(date, m);
    out.push({
      ...base,
      key: `${template.id}@${date}@${minToHhmm(m)}`,
      dueAt,
      availableAt: dueAt - earlyMin * MIN,
      deadline: dueAt + interval * MIN,
    });
  }
  return out;
}

export function instancesForDay(db: DB, branchId: string, date: string): TaskInstance[] {
  const branch = db.branches.find((b) => b.id === branchId);
  if (!branch) return [];
  const list: TaskInstance[] = [];
  for (const t of db.templates) {
    if (t.branchId !== branchId) continue;
    list.push(...templateInstances(t, branch, date));
  }
  for (const x of db.extraInstances) {
    if (x.branchId !== branchId || dateKey(x.dueAt) !== date) continue;
    const t = db.templates.find((tt) => tt.id === x.templateId);
    list.push({
      key: x.key,
      templateId: x.templateId,
      branchId: x.branchId,
      sectionId: x.sectionId,
      kind: t?.kind ?? 'recurring',
      dueAt: x.dueAt,
      availableAt: x.dueAt - 15 * MIN, // a re-check can be done right away
      deadline: x.deadline,
      isRecheck: true,
    });
  }
  return list.sort((a, b) => a.dueAt - b.dueAt || a.key.localeCompare(b.key));
}

export function statusAt(
  inst: TaskInstance,
  completion: Completion | undefined,
  now: number,
  settings: Settings,
): InstanceStatus {
  const grace = settings.onTimeGraceMin * MIN;
  if (completion) return completion.doneAt <= inst.dueAt + grace ? 'on_time' : 'late';
  if (now >= inst.deadline) return 'missed';
  if (now >= inst.dueAt + grace) return 'overdue';
  if (now >= inst.dueAt) return 'due';
  if (now >= inst.availableAt) return 'open';
  return 'upcoming';
}

export function onShiftUserIds(db: DB, branchId: string, sectionId: string, at: number): string[] {
  return db.shifts
    .filter(
      (s) =>
        s.branchId === branchId &&
        s.sectionId === sectionId &&
        s.startAt <= at &&
        (s.endAt === undefined || s.endAt > at),
    )
    .map((s) => s.userId);
}

export function managersOf(db: DB, branchId: string): User[] {
  return db.users.filter((u) => u.role === 'manager' && u.branchId === branchId);
}

export function completionIndex(db: DB): Map<string, Completion> {
  const map = new Map<string, Completion>();
  for (const c of db.completions) map.set(c.instanceKey, c);
  return map;
}

export function viewsForDay(
  db: DB,
  branchId: string,
  date: string,
  now: number,
  index: Map<string, Completion> = completionIndex(db),
): TaskView[] {
  const templates = new Map(db.templates.map((t) => [t.id, t]));
  const out: TaskView[] = [];
  for (const inst of instancesForDay(db, branchId, date)) {
    const template = templates.get(inst.templateId);
    if (!template) continue;
    const completion = index.get(inst.key);
    const status = statusAt(inst, completion, now, db.settings);
    const employeeId =
      completion?.userId ?? onShiftUserIds(db, inst.branchId, inst.sectionId, inst.dueAt)[0];
    out.push({ ...inst, template, status, completion, employeeId });
  }
  return out;
}

export function isSettled(status: InstanceStatus): boolean {
  return status === 'on_time' || status === 'late' || status === 'missed' || status === 'overdue';
}

/** Counts for reports. A task that is past due and not done yet counts as late. */
export function countViews(views: TaskView[]): Counts {
  const c: Counts = { onTime: 0, late: 0, missed: 0 };
  for (const v of views) {
    if (v.status === 'on_time') c.onTime++;
    else if (v.status === 'late' || v.status === 'overdue') c.late++;
    else if (v.status === 'missed') c.missed++;
  }
  return c;
}

export function percentages(c: Counts) {
  const total = c.onTime + c.late + c.missed;
  if (total === 0) return { onTime: 0, late: 0, missed: 0, total };
  const onTime = Math.round((c.onTime / total) * 100);
  const late = Math.round((c.late / total) * 100);
  return { onTime, late, missed: Math.max(0, 100 - onTime - late), total };
}

// ---------------- Alarms ----------------

export function managerDelayMin(template: TaskTemplate, settings: Settings): number {
  const short =
    template.kind === 'recurring' &&
    (template.intervalMin ?? 999) <= settings.shortTaskMaxMin;
  return short ? settings.shortTaskManagerAfterMin : settings.managerAfterMin;
}

/**
 * Alarms that should exist by `now` and are not stored yet.
 * Rules (defaults, owner can change them):
 *  - due: alarm the employees on shift in that section
 *  - 5 minutes late: alarm them again
 *  - 10 minutes late (5 for 15-minute tasks): alarm the branch manager once
 *  - nobody on shift in that section: alarm the manager instead
 * Only tasks due after the demo started raise alarms, so a reset does not
 * replay the whole morning and the demo starts quiet.
 */
export function pendingAlarms(db: DB, now: number, idFor: (key: string) => string): Alarm[] {
  const existing = new Set(db.alarms.map((a) => a.key));
  const index = completionIndex(db);
  const s = db.settings;
  const out: Alarm[] = [];
  const date = dateKey(now);
  for (const branch of db.branches) {
    const managers = managersOf(db, branch.id).map((m) => m.id);
    for (const v of viewsForDay(db, branch.id, date, now, index)) {
      if (v.dueAt <= db.demo.startedAt || v.dueAt > now) continue;
      const doneAt = v.completion?.doneAt ?? Infinity;
      const events: { kind: Alarm['kind']; at: number }[] = [
        { kind: 'due', at: v.dueAt },
        { kind: 'late', at: v.dueAt + s.employeeRepeatMin * MIN },
        {
          kind: 'manager_late',
          at: Math.min(v.dueAt + managerDelayMin(v.template, s) * MIN, v.deadline),
        },
      ];
      for (const e of events) {
        if (now < e.at || doneAt <= e.at) continue;
        const staff = onShiftUserIds(db, branch.id, v.sectionId, e.at);
        let kind = e.kind;
        let targets: string[];
        if (kind === 'manager_late') targets = managers;
        else if (staff.length > 0) targets = staff;
        else {
          // Nobody on shift in this section: tell the manager (once per task).
          kind = 'no_one_on_shift';
          targets = managers;
        }
        const key = `${v.key}:${kind}`;
        if (existing.has(key)) continue;
        existing.add(key);
        out.push({
          id: idFor(key),
          key,
          companyId: branch.companyId,
          kind,
          branchId: branch.id,
          sectionId: v.sectionId,
          templateId: v.templateId,
          instanceKey: v.key,
          taskName: v.template.name,
          dueAt: v.dueAt,
          employeeId: v.employeeId,
          targetUserIds: targets,
          createdAt: e.at,
          seenBy: [],
        });
      }
    }
  }
  return out;
}

/** The next moment, after `now`, when any alarm would fire for this user (demo "skip to next alarm"). */
export function nextAlarmTime(db: DB, now: number, userId: string): number | undefined {
  const user = db.users.find((u) => u.id === userId);
  if (!user) return undefined;
  const index = completionIndex(db);
  const s = db.settings;
  const date = dateKey(now);
  let best: number | undefined;
  const branches = db.branches.filter((b) => !user.branchId || b.id === user.branchId);
  for (const branch of branches) {
    for (const v of viewsForDay(db, branch.id, date, now, index)) {
      if (v.completion || v.dueAt <= db.demo.startedAt) continue;
      if (user.role === 'employee' && v.sectionId !== user.sectionId) continue;
      const times =
        user.role === 'employee'
          ? [v.dueAt, v.dueAt + s.employeeRepeatMin * MIN]
          : [Math.min(v.dueAt + managerDelayMin(v.template, s) * MIN, v.deadline)];
      for (const t of times) {
        if (t > now && (best === undefined || t < best)) best = t;
      }
    }
  }
  return best;
}
