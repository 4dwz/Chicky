// Data model for the app. Each interface maps to one future Supabase table.
// Every record carries companyId so the app can later serve several companies
// with row-level security keeping them apart.

export type Lang = 'ar' | 'en';
export type L10n = { ar: string; en: string };

export type Role =
  | 'owner'
  | 'manager'
  | 'employee'
  | 'warehouse'
  | 'call_center'
  | 'prep_kitchen'
  | 'accountant';

export type SectionKey = 'chicken' | 'burger' | 'pizza' | 'cashier' | 'dining';

export interface Company {
  id: string;
  name: L10n;
}

export interface Brand {
  id: string;
  companyId: string;
  name: L10n;
}

export interface Section {
  id: string;
  companyId: string;
  key: SectionKey;
  name: L10n;
  icon: string;
}

export interface Branch {
  id: string;
  companyId: string;
  name: L10n;
  landmark: L10n;
  brandIds: string[];
  sectionIds: string[];
  /** Opening hours, 'HH:mm' Amman time. Close may be after midnight (e.g. 01:00). */
  openTime: string;
  closeTime: string;
  sortOrder: number;
}

export interface User {
  id: string;
  companyId: string;
  username: string;
  role: Role;
  name: L10n;
  branchId?: string;
  sectionId?: string;
}

/** Stored account. The password never leaves the data layer: screens only get `User`. */
export interface Account extends User {
  /** Demo only. The real app keeps passwords in Supabase Auth, never in this table. */
  password: string;
}

export type DeviceKind = 'fryer' | 'fridge' | 'dough';

export interface Device {
  id: string;
  companyId: string;
  branchId: string;
  sectionId: string;
  kind: DeviceKind;
  name: L10n;
  min: number;
  max: number;
  /** What to do when a reading is out of range. Written by the owner. */
  fixSteps: L10n;
}

export type ChecklistKind = 'opening' | 'closing' | 'recurring';

/** When a task runs. */
export interface Schedule {
  kind: ChecklistKind;
  time?: string;
  intervalMin?: number;
  startTime?: string;
  endTime?: string;
  active: boolean;
}

export interface TaskTemplate {
  id: string;
  companyId: string;
  branchId: string;
  sectionId: string;
  kind: ChecklistKind;
  name: L10n;
  instruction?: L10n;
  /** Opening / closing: due time 'HH:mm'. */
  time?: string;
  /** Recurring: every N minutes between startTime and endTime. */
  intervalMin?: number;
  startTime?: string;
  endTime?: string;
  requirePhoto: boolean;
  /** Requires a temperature reading from this device. */
  deviceId?: string;
  /** Requires scanning the QR code fixed at the place. */
  qrCode?: string;
  /** The code used before QR was switched off, kept so the printed sticker still works. */
  lastQrCode?: string;
  /** Example photo shown to the employee (sample image key). */
  exampleImage?: string;
  /** Bathroom: remind "no people in the photo" before the camera opens. */
  privacyNotice?: boolean;
  /** Appearance photos: only the manager and owner may see them. */
  restrictedPhoto?: boolean;
  /** Same task across branches, used to compare photos side by side. */
  compareKey?: string;
  active: boolean;
  sortOrder: number;
  updatedAt: number;
  /** The task did not exist before this moment, so nothing earlier can count as missed. */
  createdAt?: number;
  /** Earlier schedules, oldest first. Editing a task never rewrites what was already due. */
  past?: (Schedule & { until: number })[];
}

export type PhotoRef = { kind: 'sample'; key: string } | { kind: 'uri'; uri: string };

export interface Completion {
  id: string;
  companyId: string;
  instanceKey: string;
  templateId: string;
  branchId: string;
  sectionId: string;
  userId: string;
  dueAt: number;
  doneAt: number;
  photo?: PhotoRef;
  temperature?: number;
  outOfRange?: boolean;
  qrScanned?: boolean;
  /** Saved offline and uploaded later. */
  uploadedLate?: boolean;
}

/** A one-off task, e.g. the new check required after an out-of-range temperature. */
export interface ExtraInstance {
  key: string;
  companyId: string;
  templateId: string;
  branchId: string;
  sectionId: string;
  dueAt: number;
  deadline: number;
  reason: 'recheck';
  parentKey: string;
}

export interface Shift {
  id: string;
  companyId: string;
  userId: string;
  branchId: string;
  sectionId: string;
  startAt: number;
  endAt?: number;
}

export type AlarmKind = 'due' | 'late' | 'manager_late' | 'out_of_range' | 'no_one_on_shift';

export interface Alarm {
  id: string;
  /** Prevents duplicates: one alarm per kind per task occurrence. */
  key: string;
  companyId: string;
  kind: AlarmKind;
  branchId: string;
  sectionId: string;
  templateId: string;
  instanceKey: string;
  /** Copy of the task name, as the alarm text showed it. */
  taskName?: L10n;
  dueAt: number;
  employeeId?: string;
  targetUserIds: string[];
  createdAt: number;
  seenBy: string[];
  temperature?: number;
}

export type ReasonCode = 'busy' | 'equipment' | 'forgot' | 'shift_change' | 'not_trained' | 'other';

export interface Reason {
  id: string;
  companyId: string;
  instanceKey: string;
  employeeId?: string;
  managerId: string;
  code: ReasonCode;
  note?: string;
  at: number;
}

export interface DayStat {
  branchId: string;
  date: string;
  onTime: number;
  late: number;
  missed: number;
}

export type ShortageCategory = 'meat' | 'bread' | 'cheese' | 'veg' | 'sauce' | 'sides';

export interface ShortageItem {
  id: string;
  companyId: string;
  category: ShortageCategory;
  name: L10n;
  unit: L10n;
  brandIds: string[];
  sectionKeys: SectionKey[];
}

export type ShortageStatus = 'new' | 'preparing' | 'sent' | 'received';

export interface ShortageHistoryEntry {
  status: ShortageStatus;
  at: number;
  by: string;
  /** 'undo': stepped back after a mistaken press. 'qty': the sent quantity was changed. */
  action?: 'undo' | 'qty';
  /** Sent quantity at this step (set when sending and when it is changed). */
  qty?: number;
}

export interface ShortageRequest {
  id: string;
  companyId: string;
  branchId: string;
  sectionId: string;
  itemId: string;
  /** Requested quantity. For a warehouse send without a request, the sent quantity. */
  qty: number;
  /** What the warehouse actually sent. Missing until it is sent. */
  sentQty?: number;
  urgent: boolean;
  /** 'warehouse': sent without a request from the branch. */
  origin?: 'branch' | 'warehouse';
  note?: string;
  status: ShortageStatus;
  createdBy: string;
  createdAt: number;
  history: ShortageHistoryEntry[];
}

export interface Settings {
  photoRetentionDays: number;
  /** Done within this many minutes of the due time counts as on time. */
  onTimeGraceMin: number;
  /** Second alarm to the employee this many minutes after the due time. */
  employeeRepeatMin: number;
  /** Alarm the manager this many minutes after the due time. */
  managerAfterMin: number;
  /** For short repeating tasks (interval up to shortTaskMaxMin) alarm the manager sooner. */
  shortTaskManagerAfterMin: number;
  shortTaskMaxMin: number;
  /** Default interval for temperature checks. */
  tempIntervalMin: number;
}

export interface AuditEntry {
  id: string;
  companyId: string;
  at: number;
  userId: string;
  action: 'checklist_edit' | 'checklist_add' | 'settings_edit' | 'hours_edit' | 'range_edit';
  detail: L10n;
}

export interface DemoState {
  /** Demo clock = real clock + offsetMs. Reset puts the clock at 10:45 today. */
  offsetMs: number;
  /** Demo time when the demo was reset. Alarms are only raised for tasks due after this. */
  startedAt: number;
  today: string;
  /** First day with full task detail. Days before it only have totals. */
  detailFrom?: string;
}

export interface DB {
  schemaVersion: number;
  company: Company;
  brands: Brand[];
  sections: Section[];
  branches: Branch[];
  users: Account[];
  devices: Device[];
  templates: TaskTemplate[];
  completions: Completion[];
  extraInstances: ExtraInstance[];
  shifts: Shift[];
  alarms: Alarm[];
  reasons: Reason[];
  dayStats: DayStat[];
  shortageItems: ShortageItem[];
  shortages: ShortageRequest[];
  settings: Settings;
  audit: AuditEntry[];
  demo: DemoState;
}

// ---------- Computed views (not stored) ----------

export type InstanceStatus =
  | 'upcoming' // not open yet
  | 'open' // can be done now, not due yet
  | 'due' // due now (within the grace minutes)
  | 'overdue' // past grace, still doable: will be late
  | 'missed'
  | 'on_time'
  | 'late';

export interface TaskInstance {
  key: string;
  templateId: string;
  branchId: string;
  sectionId: string;
  kind: ChecklistKind;
  dueAt: number;
  availableAt: number;
  deadline: number;
  isRecheck: boolean;
}

export interface TaskView extends TaskInstance {
  template: TaskTemplate;
  status: InstanceStatus;
  completion?: Completion;
  /** Who is responsible: the person who did it, or who was on shift in that section. */
  employeeId?: string;
}

export interface Counts {
  onTime: number;
  late: number;
  missed: number;
}

export interface EmployeeReportRow {
  /** Missing when the task was due while nobody from that section was on shift. */
  employee?: User;
  counts: Counts;
  items: TaskView[]; // missed, late, and out-of-range readings
}

/** Same task, same person, same problem: "Clean the bathroom, missed 3 times". */
export interface IssueGroup {
  id: string;
  branchId: string;
  sectionId: string;
  employeeId?: string;
  template: TaskTemplate;
  status: InstanceStatus;
  outOfRange: boolean;
  items: TaskView[];
  reason?: Reason;
}

export interface BranchSummary {
  branch: Branch;
  counts: Counts;
  total: number;
  pct: { onTime: number; late: number; missed: number };
}
