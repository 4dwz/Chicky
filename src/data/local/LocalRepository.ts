// Keeps all data on the phone (AsyncStorage). Implements the same Repository
// interface a Supabase version will implement later.
// The access checks below copy what the database will enforce with
// row-level security in the full app.

import {
  Alarm,
  AuditEntry,
  Completion,
  DB,
  Counts,
  EmployeeReportRow,
  ExtraInstance,
  IssueGroup,
  L10n,
  ShortageRequest,
  ShortageStatus,
  Reason,
  Schedule,
  TaskTemplate,
  TaskView,
  User,
  Account,
} from '../types';
import {
  AccessError,
  Catalog,
  CompleteInput,
  CompleteResult,
  DayCell,
  PhotoItem,
  Repository,
  TemplateInput,
} from '../repository';
import {
  canDoShortageStep,
  completionIndex,
  countViews,
  groupIssues,
  isIssue,
  managersOf,
  nextAlarmTime,
  onShiftUserIds,
  pendingAlarms,
  percentages,
  viewsForDay,
} from '../rules/engine';
import { createSeedDB, SCHEMA_VERSION } from '../seed';
import { addDays, businessDate, dateKey, DAY, MIN } from '../../lib/time';
import { newId } from '../../lib/random';

export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface PhotoStore {
  /** Moves a fresh camera photo somewhere permanent and returns its uri. */
  save(uri: string): Promise<string>;
  clear(): Promise<void>;
}

const DB_KEY = 'dawam.db';
const SESSION_KEY = 'dawam.session';
const SHORTAGE_FLOW: ShortageStatus[] = ['new', 'preparing', 'sent', 'received'];

export class LocalRepository implements Repository {
  private db!: DB;
  private sessionUserId: string | null = null;
  private listeners = new Set<() => void>();
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private ready = false;
  private writeFailed = false;
  /** Tasks being saved right now, so a double tap cannot save one twice. */
  private saving = new Set<string>();

  constructor(
    private store: KeyValueStore,
    private photos: PhotoStore,
    private realNow: () => number = () => Date.now(),
  ) {}

  // ---------------- lifecycle ----------------

  async init() {
    if (this.ready) return;
    const raw = await this.store.getItem(DB_KEY);
    let db: DB | null = null;
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as DB;
        if (parsed.schemaVersion === SCHEMA_VERSION) db = parsed;
      } catch {
        db = null;
      }
    }
    this.db = db ?? createSeedDB(this.realNow());
    this.sessionUserId = await this.store.getItem(SESSION_KEY);
    this.ready = true;
    if (!db) await this.flush();
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  now() {
    return this.realNow() + ((this.db as DB | undefined)?.demo.offsetMs ?? 0);
  }

  private changed() {
    for (const l of this.listeners) l();
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => void this.flush(), 300);
  }

  saveFailed() {
    return this.writeFailed;
  }

  /** Writes everything now. Never throws: a failure shows a warning in the app and the next change retries. */
  async flush() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = null;
    if (!this.ready) return;
    let failed = false;
    try {
      await this.store.setItem(DB_KEY, JSON.stringify(this.db));
    } catch {
      failed = true;
    }
    if (failed !== this.writeFailed) {
      this.writeFailed = failed;
      for (const l of this.listeners) l();
    }
  }

  /** Test helper: direct read-only access to the stored data. */
  snapshot(): DB {
    return this.db;
  }

  // ---------------- access rules ----------------

  private today() {
    return businessDate(this.now());
  }

  /** Oldest day with full task detail. Data saved by older versions only has the day it was made. */
  private detailFrom() {
    return this.db.demo.detailFrom ?? this.db.demo.today;
  }

  /** Screens never receive passwords. */
  private pub({ password: _password, ...u }: Account): User {
    return u;
  }

  private user(userId: string): Account {
    const u = this.db.users.find((x) => x.id === userId);
    if (!u) throw new AccessError('unknown_user');
    return u;
  }

  private canSeeBranch(u: User, branchId: string) {
    if (u.role === 'owner' || u.role === 'warehouse') return true;
    return u.branchId === branchId;
  }

  private canSeeTask(u: User, branchId: string, sectionId: string) {
    if (u.role === 'owner') return true;
    if (u.role === 'manager') return u.branchId === branchId;
    if (u.role === 'employee') return u.branchId === branchId && u.sectionId === sectionId;
    return false;
  }

  private canSeePhoto(u: User, c: Completion, t: TaskTemplate) {
    if (u.role === 'owner') return true;
    if (u.role === 'manager') return u.branchId === c.branchId;
    if (u.role === 'employee') return !t.restrictedPhoto && u.branchId === c.branchId && u.sectionId === c.sectionId;
    return false;
  }

  private requireOwner(u: User) {
    if (u.role !== 'owner') throw new AccessError('owner_only');
  }

  private audit(userId: string, action: AuditEntry['action'], detail: L10n) {
    this.db.audit.unshift({ id: newId('audit'), companyId: this.db.company.id, at: this.now(), userId, action, detail });
  }

  // ---------------- auth ----------------

  async login(username: string, password: string) {
    const u = this.db.users.find((x) => x.username.toLowerCase() === username.trim().toLowerCase() && x.password === password);
    if (!u) return null;
    this.sessionUserId = u.id;
    await this.store.setItem(SESSION_KEY, u.id);
    this.changed();
    return this.pub(u);
  }

  async logout() {
    this.sessionUserId = null;
    await this.store.removeItem(SESSION_KEY);
    this.changed();
  }

  async currentUser() {
    const u = this.db.users.find((x) => x.id === this.sessionUserId);
    return u ? this.pub(u) : null;
  }

  // ---------------- catalog ----------------

  async getCatalog(userId: string): Promise<Catalog> {
    const u = this.user(userId);
    const branches = this.db.branches.filter((b) => this.canSeeBranch(u, b.id)).sort((a, b) => a.sortOrder - b.sortOrder);
    const branchIds = new Set(branches.map((b) => b.id));
    const users =
      u.role === 'owner' || u.role === 'manager'
        ? this.db.users.filter((x) => u.role === 'owner' || x.branchId === u.branchId)
        : this.db.users.filter((x) => x.id === u.id || (x.role === 'manager' && x.branchId === u.branchId));
    return {
      companyName: this.db.company.name,
      brands: this.db.brands,
      sections: this.db.sections,
      branches,
      devices: this.db.devices.filter((d) => branchIds.has(d.branchId) && (u.role !== 'employee' || d.sectionId === u.sectionId)),
      users: users.map((x) => this.pub(x)),
      settings: this.db.settings,
      today: this.today(),
      reportFrom: this.detailFrom(),
    };
  }

  // ---------------- employee ----------------

  async getMyTasks(userId: string): Promise<TaskView[]> {
    const u = this.user(userId);
    if (u.role !== 'employee' || !u.branchId || !u.sectionId) return [];
    return viewsForDay(this.db, u.branchId, this.today(), this.now()).filter((v) => v.sectionId === u.sectionId);
  }

  async getTask(userId: string, instanceKey: string) {
    const u = this.user(userId);
    const branchId = this.branchOfKey(instanceKey);
    if (!branchId) return null;
    const views = viewsForDay(this.db, branchId, this.dayOfKey(instanceKey), this.now());
    const v = views.find((x) => x.key === instanceKey);
    if (!v) return null;
    if (!this.canSeeTask(u, v.branchId, v.sectionId)) throw new AccessError();
    return v;
  }

  private dayOfKey(instanceKey: string) {
    return instanceKey.split('@')[1]?.split('#')[0] ?? this.today();
  }

  private branchOfKey(instanceKey: string) {
    const templateId = instanceKey.split('@')[0];
    return this.db.templates.find((t) => t.id === templateId)?.branchId;
  }

  async completeTask(userId: string, input: CompleteInput): Promise<CompleteResult> {
    if (this.saving.has(input.instanceKey)) throw new Error('already_saving');
    this.saving.add(input.instanceKey);
    try {
      const result = await this.saveCompletion(userId, input);
      await this.flush(); // proof of work is written before the employee sees "done"
      return result;
    } finally {
      this.saving.delete(input.instanceKey);
    }
  }

  private async saveCompletion(userId: string, input: CompleteInput): Promise<CompleteResult> {
    const u = this.user(userId);
    const v = await this.getTask(userId, input.instanceKey);
    if (!v) throw new Error('task_not_found');
    if (u.role !== 'employee' || u.sectionId !== v.sectionId) throw new AccessError();
    if (v.completion) throw new Error('already_done');
    if (v.status === 'missed') throw new Error('task_missed');
    if (v.status === 'upcoming') throw new Error('task_not_open');
    const t = v.template;
    if (t.requirePhoto && !input.photoUri) throw new Error('photo_required');
    if (t.qrCode && !input.qrScanned) throw new Error('qr_required');
    const device = t.deviceId ? this.db.devices.find((d) => d.id === t.deviceId) : undefined;
    if (device && (!Number.isFinite(input.temperature))) throw new Error('temperature_required');

    const now = this.now();
    const photoUri = input.photoUri ? await this.photos.save(input.photoUri) : undefined;
    const outOfRange = !!device && input.temperature !== undefined && (input.temperature < device.min || input.temperature > device.max);
    const completion: Completion = {
      id: newId('done'),
      companyId: this.db.company.id,
      instanceKey: v.key,
      templateId: v.templateId,
      branchId: v.branchId,
      sectionId: v.sectionId,
      userId,
      dueAt: v.dueAt,
      doneAt: now,
      photo: photoUri ? { kind: 'uri', uri: photoUri } : undefined,
      temperature: device ? input.temperature : undefined,
      outOfRange: outOfRange || undefined,
      qrScanned: t.qrCode ? true : undefined,
    };
    this.db.completions.push(completion);

    let recheckKey: string | undefined;
    if (outOfRange) {
      const recheck: ExtraInstance = {
        key: `${v.key}#recheck${this.db.extraInstances.filter((x) => x.parentKey === v.key).length + 1}`,
        companyId: this.db.company.id,
        templateId: v.templateId,
        branchId: v.branchId,
        sectionId: v.sectionId,
        dueAt: now + 15 * MIN,
        deadline: now + 30 * MIN,
        reason: 'recheck',
        parentKey: v.key,
      };
      this.db.extraInstances.push(recheck);
      recheckKey = recheck.key;
      const managers = managersOf(this.db, v.branchId).map((m) => m.id);
      this.db.alarms.push({
        id: newId('alarm'),
        key: `${v.key}:out_of_range`,
        companyId: this.db.company.id,
        kind: 'out_of_range',
        branchId: v.branchId,
        sectionId: v.sectionId,
        templateId: v.templateId,
        instanceKey: v.key,
        taskName: t.name,
        dueAt: v.dueAt,
        employeeId: userId,
        targetUserIds: managers,
        createdAt: now,
        seenBy: [],
        temperature: input.temperature,
      });
    }
    // Alarms for this task are answered now.
    for (const a of this.db.alarms) {
      if (a.instanceKey === v.key && a.targetUserIds.includes(userId) && !a.seenBy.includes(userId)) a.seenBy.push(userId);
    }
    this.changed();
    return { completion, outOfRange, device, recheckKey };
  }

  async getActiveShift(userId: string) {
    return this.db.shifts.find((s) => s.userId === userId && s.endAt === undefined && businessDate(s.startAt) === this.today() && s.startAt <= this.now()) ?? null;
  }

  async startShift(userId: string) {
    const u = this.user(userId);
    if (!u.branchId || !u.sectionId) throw new AccessError();
    if (await this.getActiveShift(userId)) return;
    this.db.shifts.push({ id: newId('shift'), companyId: u.companyId, userId, branchId: u.branchId, sectionId: u.sectionId, startAt: this.now() });
    this.changed();
  }

  async endShift(userId: string) {
    const s = await this.getActiveShift(userId);
    if (!s) return;
    s.endAt = this.now();
    this.changed();
  }

  // ---------------- alarms ----------------

  async getAlarms(userId: string): Promise<Alarm[]> {
    const u = this.user(userId);
    const list = this.db.alarms.filter((a) => {
      if (u.role === 'owner') return a.kind !== 'due' && a.kind !== 'late';
      if (u.role === 'manager') return a.branchId === u.branchId && a.targetUserIds.includes(u.id);
      return a.targetUserIds.includes(u.id);
    });
    return list.sort((a, b) => b.createdAt - a.createdAt);
  }

  async markAlarmsSeen(userId: string, alarmIds: string[]) {
    const ids = new Set(alarmIds);
    let changed = false;
    for (const a of this.db.alarms) {
      if (ids.has(a.id) && !a.seenBy.includes(userId)) {
        a.seenBy.push(userId);
        changed = true;
      }
    }
    if (changed) this.changed();
  }

  async checkAlarms() {
    const fresh = pendingAlarms(this.db, this.now(), () => newId('alarm'));
    if (fresh.length) {
      this.db.alarms.push(...fresh);
      this.changed();
    }
    return fresh;
  }

  // ---------------- manager / owner ----------------

  private requireBranchView(u: User, branchId: string) {
    if (u.role === 'owner') return;
    if (u.role === 'manager' && u.branchId === branchId) return;
    throw new AccessError();
  }

  async getBranchDay(userId: string, branchId: string) {
    const u = this.user(userId);
    this.requireBranchView(u, branchId);
    return viewsForDay(this.db, branchId, this.today(), this.now());
  }

  async getOnShift(userId: string, branchId: string) {
    const u = this.user(userId);
    this.requireBranchView(u, branchId);
    const out: Record<string, string[]> = {};
    for (const s of this.db.sections) {
      const ids = onShiftUserIds(this.db, branchId, s.id, this.now());
      if (ids.length) out[s.id] = ids;
    }
    return out;
  }

  /** The day a report may show: today, or back to the first day with task detail. */
  private reportDay(date?: string) {
    const today = this.today();
    if (!date || date > today) return today;
    return date < this.detailFrom() ? this.detailFrom() : date;
  }

  async getDailyReport(userId: string, branchId: string, date?: string): Promise<EmployeeReportRow[]> {
    const u = this.user(userId);
    this.requireBranchView(u, branchId);
    const views = viewsForDay(this.db, branchId, this.reportDay(date), this.now());
    const employees = this.db.users.filter((x) => x.role === 'employee' && x.branchId === branchId);
    const rowFor = (mine: TaskView[], employee?: User): EmployeeReportRow => ({
      employee,
      counts: countViews(mine),
      items: mine.filter(isIssue),
    });
    const rows = employees.map((e) => rowFor(views.filter((v) => v.employeeId === e.id), this.pub(e)));
    // Due while nobody was on shift: no person to blame, but the report must still show it.
    const nobody = rowFor(views.filter((v) => !v.employeeId));
    if (nobody.items.length) rows.push(nobody);
    return rows.sort((a, b) => b.counts.missed - a.counts.missed || b.counts.late - a.counts.late);
  }

  async getIssues(userId: string, date?: string): Promise<IssueGroup[]> {
    const u = this.user(userId);
    if (u.role !== 'owner' && u.role !== 'manager') throw new AccessError();
    const day = this.reportDay(date);
    const index = completionIndex(this.db);
    return this.db.branches
      .filter((b) => this.canSeeBranch(u, b.id))
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .flatMap((b) => groupIssues(viewsForDay(this.db, b.id, day, this.now(), index), this.db.reasons));
  }

  async getReasons(userId: string, branchId: string, date?: string) {
    const u = this.user(userId);
    this.requireBranchView(u, branchId);
    const day = this.reportDay(date);
    return this.db.reasons.filter((r) => this.branchOfKey(r.instanceKey) === branchId && this.dayOfKey(r.instanceKey) === day);
  }

  async setReason(userId: string, input: { instanceKeys: string[]; employeeId?: string; code: Reason['code']; note?: string }) {
    const u = this.user(userId);
    // The branch manager was there and talks to the employee. The owner only reads the answer.
    if (u.role !== 'manager') throw new AccessError();
    for (const key of input.instanceKeys) {
      const branchId = this.branchOfKey(key);
      if (!branchId) throw new Error('task_not_found');
      this.requireBranchView(u, branchId);
    }
    const { instanceKeys, ...rest } = input;
    const keys = new Set(instanceKeys);
    this.db.reasons = this.db.reasons.filter((r) => !keys.has(r.instanceKey));
    for (const instanceKey of keys) {
      this.db.reasons.push({ id: newId('reason'), companyId: u.companyId, managerId: u.id, at: this.now(), instanceKey, ...rest });
    }
    this.changed();
  }

  /** Totals per day before today: stored totals for old days, counted from the tasks for recent ones. */
  private earlierDays(branchId: string, from: string, index = completionIndex(this.db)): Map<string, Counts> {
    const today = this.today();
    const detail = this.detailFrom();
    const out = new Map<string, Counts>();
    for (const s of this.db.dayStats) {
      if (s.branchId === branchId && s.date >= from && s.date < today) out.set(s.date, { onTime: s.onTime, late: s.late, missed: s.missed });
    }
    for (let d = detail > from ? detail : from; d < today; d = addDays(d, 1)) {
      out.set(d, countViews(viewsForDay(this.db, branchId, d, this.now(), index)));
    }
    return out;
  }

  async getBranchSummaries(userId: string, range: 'today' | '30d') {
    const u = this.user(userId);
    const now = this.now();
    const today = this.today();
    const branches = this.db.branches.filter((b) => u.role === 'owner' || (u.role === 'manager' && u.branchId === b.id));
    const index = completionIndex(this.db);
    return branches
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((branch) => {
        const counts = countViews(viewsForDay(this.db, branch.id, today, now, index));
        if (range === '30d') {
          for (const [, c] of this.earlierDays(branch.id, addDays(today, -30), index)) {
            counts.onTime += c.onTime;
            counts.late += c.late;
            counts.missed += c.missed;
          }
        }
        const pct = percentages(counts);
        return { branch, counts, total: pct.total, pct: { onTime: pct.onTime, late: pct.late, missed: pct.missed } };
      });
  }

  async getCalendar(userId: string, branchId: string): Promise<DayCell[]> {
    const u = this.user(userId);
    this.requireBranchView(u, branchId);
    const today = this.today();
    const cells: DayCell[] = [...this.earlierDays(branchId, '')].map(([date, counts]) => ({
      date,
      counts,
      total: counts.onTime + counts.late + counts.missed,
    }));
    const counts = countViews(viewsForDay(this.db, branchId, today, this.now()));
    cells.push({ date: today, counts, total: counts.onTime + counts.late + counts.missed });
    return cells.sort((a, b) => a.date.localeCompare(b.date));
  }

  private photoItems(u: User, filter: (c: Completion, t: TaskTemplate) => boolean): PhotoItem[] {
    const templates = new Map(this.db.templates.map((t) => [t.id, t]));
    const retentionCut = this.now() - this.db.settings.photoRetentionDays * DAY;
    const out: PhotoItem[] = [];
    for (const c of this.db.completions) {
      if (!c.photo || c.doneAt > this.now()) continue;
      const t = templates.get(c.templateId);
      const branch = this.db.branches.find((b) => b.id === c.branchId);
      if (!t || !branch || !filter(c, t) || !this.canSeePhoto(u, c, t)) continue;
      out.push({
        completion: c,
        template: t,
        employee: this.db.users.find((x) => x.id === c.userId),
        branch,
        available: c.doneAt >= retentionCut,
      });
    }
    return out.sort((a, b) => b.completion.doneAt - a.completion.doneAt);
  }

  async getPhotos(userId: string, branchId: string, date?: string) {
    const u = this.user(userId);
    this.requireBranchView(u, branchId);
    return this.photoItems(u, (c) => c.branchId === branchId && (!date || businessDate(c.doneAt) === date));
  }

  async getComparePhotos(userId: string, compareKey: string, date: string) {
    const u = this.user(userId);
    this.requireOwner(u);
    const items = this.photoItems(u, (c, t) => t.compareKey === compareKey && businessDate(c.dueAt) === date && !c.instanceKey.includes('#'));
    // One photo per branch: the latest.
    const byBranch = new Map<string, PhotoItem>();
    for (const it of items) if (!byBranch.has(it.branch.id)) byBranch.set(it.branch.id, it);
    return [...byBranch.values()].sort((a, b) => a.branch.sortOrder - b.branch.sortOrder);
  }

  // ---------------- checklists ----------------

  async listTemplates(userId: string, branchId: string) {
    const u = this.user(userId);
    this.requireBranchView(u, branchId);
    return this.db.templates.filter((t) => t.branchId === branchId).sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async saveTemplate(userId: string, input: TemplateInput) {
    const u = this.user(userId);
    this.requireOwner(u);
    const now = this.now();
    if (!input.name.ar.trim() && !input.name.en.trim()) throw new Error('name_required');
    const branch = this.db.branches.find((b) => b.id === input.branchId);
    if (!branch || !branch.sectionIds.includes(input.sectionId)) throw new Error('not_found');
    if (input.id) {
      const t = this.db.templates.find((x) => x.id === input.id);
      if (!t || t.branchId !== input.branchId) throw new Error('not_found');
      const schedule = (x: Schedule): Schedule => ({
        kind: x.kind,
        time: x.time,
        intervalMin: x.intervalMin,
        startTime: x.startTime,
        endTime: x.endTime,
        active: x.active,
      });
      if (JSON.stringify(schedule(t)) !== JSON.stringify(schedule(input))) {
        t.past = [...(t.past ?? []), { ...schedule(t), until: now }];
      }
      // Keep the printed code, so turning QR off and on again still matches the sticker on the wall.
      if (t.qrCode && !input.qrCode) t.lastQrCode = t.qrCode;
      Object.assign(t, schedule(input), {
        sectionId: input.sectionId,
        name: input.name,
        instruction: input.instruction,
        requirePhoto: input.requirePhoto,
        deviceId: input.deviceId,
        qrCode: input.qrCode,
        updatedAt: now,
      });
      this.audit(userId, 'checklist_edit', { ar: `تعديل مهمة: ${t.name.ar}`, en: `Edited task: ${t.name.en}` });
      this.changed();
      return t;
    }
    const maxOrder = Math.max(0, ...this.db.templates.filter((t) => t.branchId === input.branchId).map((t) => t.sortOrder));
    const t: TaskTemplate = {
      ...input,
      id: newId(`${input.branchId}_custom`),
      companyId: u.companyId,
      sortOrder: maxOrder + 1,
      createdAt: now,
      updatedAt: now,
    };
    this.db.templates.push(t);
    this.audit(userId, 'checklist_add', { ar: `مهمة جديدة: ${t.name.ar}`, en: `New task: ${t.name.en}` });
    this.changed();
    return t;
  }

  // ---------------- settings ----------------

  async updateBranchHours(userId: string, branchId: string, openTime: string, closeTime: string) {
    const u = this.user(userId);
    this.requireOwner(u);
    const b = this.db.branches.find((x) => x.id === branchId);
    if (!b) throw new Error('not_found');
    if (openTime === closeTime) throw new Error('same_time');
    if (b.openTime === openTime && b.closeTime === closeTime) return;
    b.openTime = openTime;
    b.closeTime = closeTime;
    this.audit(userId, 'hours_edit', {
      ar: `ساعات ${b.name.ar}: ${openTime} - ${closeTime}`,
      en: `${b.name.en} hours: ${openTime} - ${closeTime}`,
    });
    this.changed();
  }

  async updateDevice(userId: string, deviceId: string, patch: { min?: number; max?: number; fixSteps?: L10n }) {
    const u = this.user(userId);
    this.requireOwner(u);
    const d = this.db.devices.find((x) => x.id === deviceId);
    if (!d) throw new Error('not_found');
    const merged = { ...d, ...patch };
    if (!(merged.min < merged.max)) throw new Error('bad_range');
    if (JSON.stringify(merged) === JSON.stringify(d)) return;
    Object.assign(d, patch);
    this.audit(userId, 'range_edit', { ar: `${d.name.ar}: ${d.min} إلى ${d.max}`, en: `${d.name.en}: ${d.min} to ${d.max}` });
    this.changed();
  }

  async updateSettings(userId: string, patch: Partial<DB['settings']>) {
    const u = this.user(userId);
    this.requireOwner(u);
    if (Object.values(patch).some((v) => !Number.isFinite(v) || v < 1)) throw new Error('bad_value');
    const s = this.db.settings;
    if ((Object.keys(patch) as (keyof typeof patch)[]).every((k) => s[k] === patch[k])) return;
    Object.assign(s, patch);
    this.audit(userId, 'settings_edit', { ar: 'تعديل الإعدادات', en: 'Settings changed' });
    this.changed();
  }

  async getAudit(userId: string) {
    this.requireOwner(this.user(userId));
    return this.db.audit;
  }

  // ---------------- shortages ----------------

  async listShortageItems(userId: string, branchId?: string) {
    const u = this.user(userId);
    const bId = branchId ?? u.branchId;
    const branch = this.db.branches.find((b) => b.id === bId);
    if (!branch) return [];
    if (!this.canSeeBranch(u, branch.id)) throw new AccessError();
    const sectionKey = this.db.sections.find((s) => s.id === u.sectionId)?.key;
    return this.db.shortageItems.filter(
      (i) =>
        i.brandIds.some((b) => branch.brandIds.includes(b)) &&
        (u.role !== 'employee' || (sectionKey !== undefined && i.sectionKeys.includes(sectionKey))),
    );
  }

  async listShortages(userId: string) {
    const u = this.user(userId);
    const list = this.db.shortages.filter((s) => {
      if (u.role === 'owner' || u.role === 'warehouse') return true;
      if (u.role === 'manager') return s.branchId === u.branchId;
      if (u.role === 'employee') return s.branchId === u.branchId && s.sectionId === u.sectionId;
      return false;
    });
    return list.sort((a, b) => Number(b.urgent) - Number(a.urgent) || b.createdAt - a.createdAt);
  }

  async createShortage(userId: string, input: { itemId: string; qty: number; urgent: boolean }) {
    const u = this.user(userId);
    if (u.role !== 'employee' && u.role !== 'manager') throw new AccessError();
    const items = await this.listShortageItems(userId);
    if (!items.some((i) => i.id === input.itemId)) throw new AccessError('item_not_for_section');
    if (!(input.qty > 0)) throw new Error('qty_required');
    const now = this.now();
    const twin = this.justCreated(userId, u.branchId!, input.itemId, input.qty);
    if (twin) return twin;
    const req: ShortageRequest = {
      id: newId('short'),
      companyId: u.companyId,
      branchId: u.branchId!,
      sectionId: u.sectionId ?? this.db.shortageItems.find((i) => i.id === input.itemId)!.sectionKeys
        .map((k) => this.db.sections.find((s) => s.key === k)!.id)[0],
      itemId: input.itemId,
      qty: input.qty,
      urgent: input.urgent,
      status: 'new',
      createdBy: userId,
      createdAt: now,
      history: [{ status: 'new', at: now, by: userId }],
    };
    this.db.shortages.push(req);
    this.changed();
    return req;
  }

  /** The same request from the same person seconds ago is a double tap, not a second order. */
  private justCreated(userId: string, branchId: string, itemId: string, qty: number) {
    return this.db.shortages.find(
      (s) => s.createdBy === userId && s.branchId === branchId && s.itemId === itemId && s.qty === qty && Math.abs(this.now() - s.createdAt) < 5000,
    );
  }

  private shortage(id: string) {
    const s = this.db.shortages.find((x) => x.id === id);
    if (!s) throw new Error('not_found');
    return s;
  }

  async advanceShortage(userId: string, id: string, opts?: { sentQty?: number; from?: ShortageStatus }) {
    const u = this.user(userId);
    const s = this.shortage(id);
    // The card was already moved (double tap, or someone else was faster).
    if (opts?.from && opts.from !== s.status) return;
    const next = SHORTAGE_FLOW[SHORTAGE_FLOW.indexOf(s.status) + 1];
    if (!next) return;
    if (!canDoShortageStep(u, s, next)) throw new AccessError();
    const entry: ShortageRequest['history'][number] = { status: next, at: this.now(), by: userId };
    if (next === 'sent') {
      const sentQty = opts?.sentQty ?? s.qty;
      if (!(sentQty > 0)) throw new Error('qty_required');
      s.sentQty = sentQty;
      entry.qty = sentQty;
    }
    s.status = next;
    s.history.push(entry);
    this.changed();
  }

  async undoShortage(userId: string, id: string) {
    const u = this.user(userId);
    const s = this.shortage(id);
    if (!canDoShortageStep(u, s, s.status)) throw new AccessError();
    // A send the branch never asked for has no earlier step: undoing it removes it.
    if (s.origin === 'warehouse' && s.status === 'sent') {
      this.db.shortages = this.db.shortages.filter((x) => x.id !== id);
      this.changed();
      return;
    }
    const prev = SHORTAGE_FLOW[SHORTAGE_FLOW.indexOf(s.status) - 1];
    if (!prev) throw new Error('nothing_to_undo');
    if (s.status === 'sent') s.sentQty = undefined;
    s.status = prev;
    s.history.push({ status: prev, at: this.now(), by: userId, action: 'undo' });
    this.changed();
  }

  async updateSentQty(userId: string, id: string, sentQty: number) {
    const u = this.user(userId);
    const s = this.shortage(id);
    if (u.role !== 'warehouse' && u.role !== 'owner') throw new AccessError();
    if (s.status !== 'sent') throw new Error('not_sent');
    if (!(sentQty > 0)) throw new Error('qty_required');
    if (s.sentQty === sentQty) return;
    s.sentQty = sentQty;
    if (s.origin === 'warehouse') s.qty = sentQty;
    s.history.push({ status: 'sent', at: this.now(), by: userId, action: 'qty', qty: sentQty });
    this.changed();
  }

  async createWarehouseSend(userId: string, input: { branchId: string; itemId: string; qty: number; note?: string }) {
    const u = this.user(userId);
    if (u.role !== 'warehouse' && u.role !== 'owner') throw new AccessError();
    const branch = this.db.branches.find((b) => b.id === input.branchId);
    if (!branch) throw new Error('not_found');
    const items = await this.listShortageItems(userId, branch.id);
    const item = items.find((i) => i.id === input.itemId);
    if (!item) throw new AccessError('item_not_for_branch');
    if (!(input.qty > 0)) throw new Error('qty_required');
    const section =
      this.db.sections.find((sec) => branch.sectionIds.includes(sec.id) && item.sectionKeys.includes(sec.key)) ??
      this.db.sections.find((sec) => item.sectionKeys.includes(sec.key))!;
    const now = this.now();
    const twin = this.justCreated(userId, branch.id, item.id, input.qty);
    if (twin) return twin;
    const note = input.note?.trim() || undefined;
    const req: ShortageRequest = {
      id: newId('short'),
      companyId: u.companyId,
      branchId: branch.id,
      sectionId: section.id,
      itemId: item.id,
      qty: input.qty,
      sentQty: input.qty,
      urgent: false,
      origin: 'warehouse',
      note,
      status: 'sent',
      createdBy: userId,
      createdAt: now,
      history: [{ status: 'sent', at: now, by: userId, qty: input.qty }],
    };
    this.db.shortages.push(req);
    this.changed();
    return req;
  }

  // ---------------- demo ----------------

  demoInfo() {
    return { now: this.now(), startedAt: (this.db as DB | undefined)?.demo.startedAt ?? 0,
      stale: !!(this.db as DB | undefined) && this.db.demo.today !== dateKey(this.realNow()),
    };
  }

  async demoSkip(ms: number) {
    this.db.demo.offsetMs += ms;
    this.changed();
  }

  async demoSkipToNextAlarm(userId: string) {
    const t = nextAlarmTime(this.db, this.now(), userId);
    if (t === undefined) return false;
    this.db.demo.offsetMs += t - this.now() + 1000;
    this.changed();
    return true;
  }

  async demoReset() {
    const keepSession = this.sessionUserId;
    await this.photos.clear();
    this.db = createSeedDB(this.realNow());
    this.sessionUserId = keepSession && this.db.users.some((u) => u.id === keepSession) ? keepSession : null;
    this.changed();
    await this.flush();
  }
}

