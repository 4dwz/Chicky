// The only door between screens and data.
// Today: LocalRepository keeps everything on the phone.
// Later: a SupabaseRepository implements this same interface, and the
// screens do not change. Role checks done here move into database
// row-level security and server functions in the full app.

import {
  Alarm,
  Branch,
  BranchSummary,
  Brand,
  ChecklistKind,
  Completion,
  Counts,
  Device,
  EmployeeReportRow,
  IssueGroup,
  L10n,
  Reason,
  ReasonCode,
  Section,
  Settings,
  Shift,
  ShortageItem,
  ShortageRequest,
  ShortageStatus,
  TaskTemplate,
  TaskView,
  User,
  AuditEntry,
} from './types';

export interface Catalog {
  companyName: L10n;
  brands: Brand[];
  sections: Section[];
  branches: Branch[];
  devices: Device[];
  users: User[];
  settings: Settings;
  today: string;
  /** Oldest day the detailed report can show. */
  reportFrom: string;
}

export interface CompleteInput {
  instanceKey: string;
  photoUri?: string;
  temperature?: number;
  qrScanned?: boolean;
}

export interface CompleteResult {
  completion: Completion;
  outOfRange: boolean;
  device?: Device;
  recheckKey?: string;
}

export interface PhotoItem {
  completion: Completion;
  template: TaskTemplate;
  employee?: User;
  branch: Branch;
  /** False when the photo was removed by the retention rule (record kept). */
  available: boolean;
}

export interface DayCell {
  date: string;
  counts: Counts;
  total: number;
}

export interface TemplateInput {
  id?: string;
  branchId: string;
  sectionId: string;
  kind: ChecklistKind;
  name: L10n;
  instruction?: L10n;
  time?: string;
  intervalMin?: number;
  startTime?: string;
  endTime?: string;
  requirePhoto: boolean;
  deviceId?: string;
  qrCode?: string;
  active: boolean;
}

export interface DemoInfo {
  now: number;
  startedAt: number;
  /** The demo data was made on an earlier day, so its times no longer line up. */
  stale: boolean;
}

export interface Repository {
  init(): Promise<void>;
  /** True while the last write to storage failed (for example, storage full). */
  saveFailed(): boolean;
  /** Writes anything still waiting. Called when the app goes to the background. */
  flush(): Promise<void>;
  subscribe(listener: () => void): () => void;
  /** Current time. In the demo this is the demo clock, which can be skipped forward. */
  now(): number;

  // Login
  login(username: string, password: string): Promise<User | null>;
  logout(): Promise<void>;
  currentUser(): Promise<User | null>;

  // Reference data the user may see
  getCatalog(userId: string): Promise<Catalog>;

  // Employee
  getMyTasks(userId: string): Promise<TaskView[]>;
  getTask(userId: string, instanceKey: string): Promise<TaskView | null>;
  completeTask(userId: string, input: CompleteInput): Promise<CompleteResult>;
  getActiveShift(userId: string): Promise<Shift | null>;
  startShift(userId: string): Promise<void>;
  endShift(userId: string): Promise<void>;

  // Alarms
  getAlarms(userId: string): Promise<Alarm[]>;
  markAlarmsSeen(userId: string, alarmIds: string[]): Promise<void>;
  /** In the full app the server runs this every minute and sends push alarms. */
  checkAlarms(): Promise<Alarm[]>;

  // Manager and owner
  getBranchDay(userId: string, branchId: string): Promise<TaskView[]>;
  /** Who is on shift now, by section id. */
  getOnShift(userId: string, branchId: string): Promise<Record<string, string[]>>;
  getDailyReport(userId: string, branchId: string, date?: string): Promise<EmployeeReportRow[]>;
  getReasons(userId: string, branchId: string, date?: string): Promise<Reason[]>;
  /** Everything missed, late or out of range, for every branch this person may see. */
  getIssues(userId: string, date?: string): Promise<IssueGroup[]>;
  /** Branch manager only. */
  setReason(userId: string, input: { instanceKeys: string[]; employeeId?: string; code: ReasonCode; note?: string }): Promise<void>;
  getBranchSummaries(userId: string, range: 'today' | '30d'): Promise<BranchSummary[]>;
  getCalendar(userId: string, branchId: string): Promise<DayCell[]>;
  getPhotos(userId: string, branchId: string, date?: string): Promise<PhotoItem[]>;
  getComparePhotos(userId: string, compareKey: string, date: string): Promise<PhotoItem[]>;

  // Checklists (owner only)
  listTemplates(userId: string, branchId: string): Promise<TaskTemplate[]>;
  saveTemplate(userId: string, input: TemplateInput): Promise<TaskTemplate>;

  // Settings (owner only)
  updateBranchHours(userId: string, branchId: string, openTime: string, closeTime: string): Promise<void>;
  updateDevice(userId: string, deviceId: string, patch: { min?: number; max?: number; fixSteps?: L10n }): Promise<void>;
  updateSettings(userId: string, patch: Partial<Settings>): Promise<void>;
  getAudit(userId: string): Promise<AuditEntry[]>;

  // Shortages
  listShortageItems(userId: string, branchId?: string): Promise<ShortageItem[]>;
  listShortages(userId: string): Promise<ShortageRequest[]>;
  createShortage(userId: string, input: { itemId: string; qty: number; urgent: boolean }): Promise<ShortageRequest>;
  /** Next step. When moving to 'sent', sentQty is what actually left the warehouse (defaults to the requested qty). */
  advanceShortage(userId: string, id: string, opts?: { sentQty?: number; from?: ShortageStatus }): Promise<void>;
  /** Back one step, after a mistaken press. Kept in the history. */
  undoShortage(userId: string, id: string): Promise<void>;
  /** Warehouse corrects the sent quantity before the branch confirms receipt. */
  updateSentQty(userId: string, id: string, sentQty: number): Promise<void>;
  /** Warehouse records a send the branch did not ask for. Starts at 'sent'. */
  createWarehouseSend(
    userId: string,
    input: { branchId: string; itemId: string; qty: number; note?: string },
  ): Promise<ShortageRequest>;

  // Demo controls (not in the real app)
  demoInfo(): DemoInfo;
  demoSkip(ms: number): Promise<void>;
  demoSkipToNextAlarm(userId: string): Promise<boolean>;
  demoReset(): Promise<void>;
}

export class AccessError extends Error {
  constructor(message = 'not_allowed') {
    super(message);
    this.name = 'AccessError';
  }
}
