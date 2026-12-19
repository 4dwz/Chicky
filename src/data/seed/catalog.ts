// Starting data for the demo. All of it is editable data, not code paths:
// branches, brands, sections, devices and checklists can all be changed in the app.
// Employee names are made up.

import {
  Branch,
  Brand,
  Company,
  Device,
  L10n,
  Section,
  SectionKey,
  Settings,
  ShortageCategory,
  ShortageItem,
  TaskTemplate,
  User,
} from '../types';

export const COMPANY_ID = 'co_demo';

export const company: Company = { id: COMPANY_ID, name: { ar: 'مطاعم المجموعة', en: 'Restaurant Group' } };

const l = (ar: string, en: string): L10n => ({ ar, en });

export const brands: Brand[] = [
  { id: 'chicky', companyId: COMPANY_ID, name: l('تشيكي', 'Chicky') },
  { id: 'starwood', companyId: COMPANY_ID, name: l('ستاروود بيتزا', 'StarWood Pizza') },
  { id: 'arabfried', companyId: COMPANY_ID, name: l('عرب فرايد تشيكن', 'Arab Fried Chicken') },
  { id: 'burgerhut', companyId: COMPANY_ID, name: l('برجر هت', 'Burger Hut') },
];

export const sections: Section[] = [
  { id: 'sec_chicken', companyId: COMPANY_ID, key: 'chicken', name: l('الدجاج', 'Chicken'), icon: 'food-drumstick' },
  { id: 'sec_burger', companyId: COMPANY_ID, key: 'burger', name: l('البرجر', 'Burger'), icon: 'hamburger' },
  { id: 'sec_pizza', companyId: COMPANY_ID, key: 'pizza', name: l('البيتزا', 'Pizza'), icon: 'pizza' },
  { id: 'sec_cashier', companyId: COMPANY_ID, key: 'cashier', name: l('الكاشير', 'Cashier'), icon: 'cash-register' },
  { id: 'sec_dining', companyId: COMPANY_ID, key: 'dining', name: l('الصالة', 'Dining hall'), icon: 'table-chair' },
];

const ALL_SECTIONS = ['sec_chicken', 'sec_burger', 'sec_pizza', 'sec_cashier', 'sec_dining'];

export const branches: Branch[] = [
  {
    id: 'khalda-top',
    companyId: COMPANY_ID,
    name: l('خلدا', 'Khalda'),
    landmark: l('بجانب توب آند توب', 'next to TOP & TOP'),
    brandIds: ['chicky', 'starwood'],
    sectionIds: ALL_SECTIONS,
    openTime: '11:00',
    closeTime: '23:00',
    sortOrder: 1,
  },
  {
    id: 'yasmeen',
    companyId: COMPANY_ID,
    name: l('ضاحية الياسمين', 'Dahiyat Al-Yasmeen'),
    landmark: l('', ''),
    brandIds: ['chicky', 'starwood'],
    sectionIds: ALL_SECTIONS,
    openTime: '11:00',
    closeTime: '23:00',
    sortOrder: 2,
  },
  {
    id: 'tabarbour',
    companyId: COMPANY_ID,
    name: l('طبربور', 'Tabarbour'),
    landmark: l('', ''),
    brandIds: ['arabfried', 'starwood'],
    sectionIds: ALL_SECTIONS,
    openTime: '11:00',
    closeTime: '23:00',
    sortOrder: 3,
  },
  {
    id: 'khalda-sedeen',
    companyId: COMPANY_ID,
    name: l('خلدا', 'Khalda'),
    landmark: l('بجانب فندق سدين', 'next to Sedeen Hotel'),
    brandIds: ['burgerhut'],
    sectionIds: ['sec_burger', 'sec_chicken', 'sec_cashier', 'sec_dining'],
    openTime: '11:00',
    closeTime: '23:00',
    sortOrder: 4,
  },
];

type StaffRow = [username: string, ar: string, en: string, role: User['role'], branchId?: string, sectionId?: string];

const staff: StaffRow[] = [
  ['owner', 'المالك', 'Owner', 'owner'],
  ['samer', 'سامر الخطيب', 'Samer Khatib', 'warehouse'],
  // Khalda, next to TOP & TOP
  ['rami', 'رامي حداد', 'Rami Haddad', 'manager', 'khalda-top'],
  ['mahmoud', 'محمود صالح', 'Mahmoud Saleh', 'employee', 'khalda-top', 'sec_chicken'],
  ['tareq', 'طارق عودة', 'Tareq Odeh', 'employee', 'khalda-top', 'sec_burger'],
  ['yousef', 'يوسف ناصر', 'Yousef Nasser', 'employee', 'khalda-top', 'sec_pizza'],
  ['lina', 'لينا منصور', 'Lina Mansour', 'employee', 'khalda-top', 'sec_cashier'],
  ['omar', 'عمر خليل', 'Omar Khalil', 'employee', 'khalda-top', 'sec_dining'],
  // Dahiyat Al-Yasmeen
  ['sami', 'سامي عيسى', 'Sami Issa', 'manager', 'yasmeen'],
  ['anas', 'أنس جابر', 'Anas Jaber', 'employee', 'yasmeen', 'sec_chicken'],
  ['hamza', 'حمزة يوسف', 'Hamza Youssef', 'employee', 'yasmeen', 'sec_burger'],
  ['zaid', 'زيد قاسم', 'Zaid Qasem', 'employee', 'yasmeen', 'sec_pizza'],
  ['rana', 'رنا سليمان', 'Rana Suleiman', 'employee', 'yasmeen', 'sec_cashier'],
  ['bilal', 'بلال حسن', 'Bilal Hasan', 'employee', 'yasmeen', 'sec_dining'],
  // Tabarbour
  ['fadi', 'فادي سمارة', 'Fadi Samara', 'manager', 'tabarbour'],
  ['moath', 'معاذ علي', 'Moath Ali', 'employee', 'tabarbour', 'sec_chicken'],
  ['ibrahim', 'إبراهيم نوفل', 'Ibrahim Nofal', 'employee', 'tabarbour', 'sec_burger'],
  ['laith', 'ليث مراد', 'Laith Murad', 'employee', 'tabarbour', 'sec_pizza'],
  ['salma', 'سلمى داود', 'Salma Dawood', 'employee', 'tabarbour', 'sec_cashier'],
  ['odai', 'عدي سالم', 'Odai Salem', 'employee', 'tabarbour', 'sec_dining'],
  // Khalda, next to Sedeen Hotel
  ['haitham', 'هيثم شريف', 'Haitham Sharif', 'manager', 'khalda-sedeen'],
  ['ahmad', 'أحمد زيدان', 'Ahmad Zidan', 'employee', 'khalda-sedeen', 'sec_burger'],
  ['karim', 'كريم عواد', 'Karim Awad', 'employee', 'khalda-sedeen', 'sec_chicken'],
  ['dana', 'دانا فريج', 'Dana Freij', 'employee', 'khalda-sedeen', 'sec_cashier'],
  ['mustafa', 'مصطفى رشيد', 'Mustafa Rashid', 'employee', 'khalda-sedeen', 'sec_dining'],
];

export const users: User[] = staff.map(([username, ar, en, role, branchId, sectionId]) => ({
  id: `u_${username}`,
  companyId: COMPANY_ID,
  username,
  password: '1234',
  role,
  name: l(ar, en),
  branchId,
  sectionId,
}));

const FIX_FRYER = l(
  'اخفض الحرارة من منظّم القلاية، انتظر 10 دقائق ثم قِس مرة ثانية. إذا ما زبطت، وقّف القلاية وبلّغ المدير.',
  'Lower the thermostat, wait 10 minutes and measure again. If it is still wrong, stop using the fryer and tell the manager.',
);
const FIX_FRIDGE = l(
  'تأكد إن الباب مسكّر منيح وإن الجلدة سليمة، انقل الأكل الحساس لثلاجة ثانية، وقِس مرة ثانية بعد 15 دقيقة.',
  'Make sure the door is fully closed and the seal is fine, move sensitive food to another fridge, and measure again in 15 minutes.',
);
const FIX_DOUGH = l(
  'إذا العجين سخن: حطه بالثلاجة 20 دقيقة. إذا بارد: اتركه على حرارة الغرفة 20 دقيقة. بعدها قِس مرة ثانية.',
  'If the dough is too warm, put it in the fridge for 20 minutes. If too cold, leave it at room temperature for 20 minutes. Then measure again.',
);

export function devicesFor(branch: Branch): Device[] {
  const has = (s: string) => branch.sectionIds.includes(s);
  const d = (
    key: string,
    sectionId: string,
    kind: Device['kind'],
    name: L10n,
    min: number,
    max: number,
    fixSteps: L10n,
  ): Device => ({ id: `${branch.id}_${key}`, companyId: COMPANY_ID, branchId: branch.id, sectionId, kind, name, min, max, fixSteps });
  const list: Device[] = [];
  if (has('sec_chicken')) {
    list.push(d('fryer_chicken', 'sec_chicken', 'fryer', l('قلاية الدجاج', 'Chicken fryer'), 165, 180, FIX_FRYER));
    list.push(d('fridge_chicken', 'sec_chicken', 'fridge', l('ثلاجة الدجاج', 'Chicken fridge'), 0, 4, FIX_FRIDGE));
  }
  if (has('sec_burger')) {
    list.push(d('fryer_burger', 'sec_burger', 'fryer', l('قلاية البطاطا', 'Fries fryer'), 170, 185, FIX_FRYER));
    list.push(d('fridge_burger', 'sec_burger', 'fridge', l('ثلاجة البرجر', 'Burger fridge'), 0, 4, FIX_FRIDGE));
  }
  if (has('sec_pizza')) {
    list.push(d('dough', 'sec_pizza', 'dough', l('العجين', 'Dough'), 22, 27, FIX_DOUGH));
    list.push(d('fridge_pizza', 'sec_pizza', 'fridge', l('ثلاجة مخزن البيتزا', 'Pizza storage fridge'), 1, 5, FIX_FRIDGE));
  }
  return list;
}

const SECTION_NAME: Record<SectionKey, L10n> = {
  chicken: l('الدجاج', 'chicken'),
  burger: l('البرجر', 'burger'),
  pizza: l('البيتزا', 'pizza'),
  cashier: l('الكاشير', 'cashier'),
  dining: l('الصالة', 'dining hall'),
};

export function templatesFor(branch: Branch, now: number): TaskTemplate[] {
  const out: TaskTemplate[] = [];
  let order = 0;
  const keyOf = (sectionId: string) => sections.find((s) => s.id === sectionId)!.key;
  const add = (code: string, sectionId: string, t: Partial<TaskTemplate> & Pick<TaskTemplate, 'kind' | 'name'>) => {
    if (!branch.sectionIds.includes(sectionId)) return;
    out.push({
      id: `${branch.id}_${code}`,
      companyId: COMPANY_ID,
      branchId: branch.id,
      sectionId,
      requirePhoto: true,
      active: true,
      sortOrder: order++,
      updatedAt: now,
      ...t,
    });
  };
  const dev = (key: string) => `${branch.id}_${key}`;

  // ---------- Opening ----------
  add('elec_on', 'sec_cashier', {
    kind: 'opening', time: '09:40', name: l('تشغيل الكهرباء والإنارة + صورة', 'Electricity and lights on + photo'),
    exampleImage: 'electric', compareKey: 'elec_on',
  });
  add('fryers_on', 'sec_chicken', {
    kind: 'opening', time: '09:45', name: l('تشغيل القلايات + صورة', 'Turn on the fryers + photo'),
    instruction: l('شغّل كل القلايات وتأكد إن الزيت نظيف.', 'Turn on all fryers and check that the oil is clean.'),
    exampleImage: 'fryer', compareKey: 'fryers_on',
  });
  for (const sid of branch.sectionIds) {
    const k = keyOf(sid);
    add(`clean_${k}`, sid, {
      kind: 'opening', time: '10:00', name: l(`تنظيف قسم ${SECTION_NAME[k].ar} + صورة`, `Clean the ${SECTION_NAME[k].en} section + photo`),
      exampleImage: 'clean', compareKey: `clean_${k}`,
    });
  }
  for (const sid of branch.sectionIds) {
    const k = keyOf(sid);
    add(`appearance_${k}`, sid, {
      kind: 'opening', time: '10:15', name: l('صورة الموظف: اللبس، الذقن، الترتيب', 'Employee photo: uniform, beard, tidy'),
      instruction: l('صورة سيلفي كاملة: الزي نظيف، الذقن مرتبة، غطاء الشعر.', 'Full selfie: clean uniform, tidy beard, hair cover.'),
      exampleImage: 'uniform', restrictedPhoto: true,
    });
  }
  add('sandwich_table', 'sec_burger', {
    kind: 'opening', time: '10:15', name: l('تجهيز طاولة السندويشات + صورة', 'Sandwich table ready + photo'),
    exampleImage: 'sandwich', compareKey: 'sandwich_table',
  });
  add('pizza_table', 'sec_pizza', {
    kind: 'opening', time: '10:15', name: l('تجهيز طاولة البيتزا + صورة', 'Pizza table ready + photo'),
    instruction: l('كل المواد معبّاة ومغطاة، والطاولة نظيفة.', 'All toppings filled and covered, table clean.'),
    exampleImage: 'pizza_table', compareKey: 'pizza_table',
  });
  add('fryer_temp_open', 'sec_chicken', {
    kind: 'opening', time: '10:20', name: l('حرارة القلاية + صورة', 'Fryer temperature + photo'),
    deviceId: dev('fryer_chicken'), exampleImage: 'thermo', compareKey: 'fryer_temp_open',
  });
  add('make_dough', 'sec_pizza', {
    kind: 'opening', time: '10:30', name: l('تحضير العجين + صورة', 'Make the dough + photo'),
    exampleImage: 'dough', compareKey: 'make_dough',
  });
  add('dough_temp', 'sec_pizza', {
    kind: 'opening', time: '10:45', name: l('حرارة العجين + صورة', 'Dough temperature + photo'),
    instruction: l('حط الميزان بنص العجين واستنى 10 ثواني.', 'Put the thermometer in the middle of the dough and wait 10 seconds.'),
    deviceId: dev('dough'), exampleImage: 'thermo', compareKey: 'dough_temp',
  });

  // ---------- During the day ----------
  add('fridge_temp_chicken', 'sec_chicken', {
    kind: 'recurring', intervalMin: 120, startTime: '10:00', endTime: '22:00',
    name: l('حرارة ثلاجة الدجاج + صورة', 'Chicken fridge temperature + photo'), deviceId: dev('fridge_chicken'), exampleImage: 'fridge',
  });
  add('fryer_temp', 'sec_chicken', {
    kind: 'recurring', intervalMin: 120, startTime: '12:00', endTime: '22:00',
    name: l('حرارة قلاية الدجاج + صورة', 'Chicken fryer temperature + photo'), deviceId: dev('fryer_chicken'), exampleImage: 'thermo',
  });
  add('fridge_temp_burger', 'sec_burger', {
    kind: 'recurring', intervalMin: 120, startTime: '10:00', endTime: '22:00',
    name: l('حرارة ثلاجة البرجر + صورة', 'Burger fridge temperature + photo'), deviceId: dev('fridge_burger'), exampleImage: 'fridge',
  });
  add('fries_fryer_temp', 'sec_burger', {
    kind: 'recurring', intervalMin: 120, startTime: '12:00', endTime: '22:00',
    name: l('حرارة قلاية البطاطا + صورة', 'Fries fryer temperature + photo'), deviceId: dev('fryer_burger'), exampleImage: 'thermo',
  });
  add('fridge_temp_pizza', 'sec_pizza', {
    kind: 'recurring', intervalMin: 120, startTime: '10:00', endTime: '22:00',
    name: l('حرارة ثلاجة مخزن البيتزا + صورة', 'Pizza storage fridge temperature + photo'), deviceId: dev('fridge_pizza'), exampleImage: 'fridge',
  });
  add('bathroom', 'sec_dining', {
    kind: 'recurring', intervalMin: 15, startTime: '10:00', endTime: '23:00',
    name: l('تنظيف الحمام + صورة', 'Clean the bathroom + photo'),
    instruction: l('نظّف المرحاض والمغسلة والمراية والأرض، وعبّي الصابون والمحارم.', 'Clean the toilet, sink, mirror and floor. Refill soap and paper.'),
    qrCode: `WC-${branch.id}`, privacyNotice: true, exampleImage: 'bathroom', compareKey: 'bathroom',
  });

  // ---------- Closing ----------
  add('fryers_off', 'sec_chicken', { kind: 'closing', time: '23:10', name: l('إطفاء القلايات وتنظيفها + صورة', 'Fryers off and cleaned + photo'), exampleImage: 'fryer' });
  add('dough_store', 'sec_pizza', { kind: 'closing', time: '23:10', name: l('تخزين العجين بالثلاجة + صورة', 'Store the dough in the fridge + photo'), exampleImage: 'dough' });
  add('sandwich_close', 'sec_burger', { kind: 'closing', time: '23:10', name: l('تغطية وتخزين مواد السندويشات + صورة', 'Cover and store sandwich items + photo'), exampleImage: 'sandwich' });
  for (const sid of branch.sectionIds) {
    const k = keyOf(sid);
    add(`clean_close_${k}`, sid, {
      kind: 'closing', time: '23:15', name: l(`تنظيف قسم ${SECTION_NAME[k].ar} عند الإغلاق + صورة`, `Clean the ${SECTION_NAME[k].en} section at closing + photo`),
      exampleImage: 'clean',
    });
  }
  add('trash_out', 'sec_dining', { kind: 'closing', time: '23:20', name: l('إخراج النفايات + صورة', 'Take out the trash + photo'), exampleImage: 'clean' });
  add('elec_off', 'sec_cashier', { kind: 'closing', time: '23:40', name: l('إطفاء الكهرباء وقفل المحل + صورة', 'Electricity off and lock up + photo'), exampleImage: 'electric' });
  return out;
}

export const defaultSettings: Settings = {
  photoRetentionDays: 60,
  onTimeGraceMin: 5,
  employeeRepeatMin: 5,
  managerAfterMin: 10,
  shortTaskManagerAfterMin: 5,
  shortTaskMaxMin: 15,
  tempIntervalMin: 120,
};

// ---------- Shortage items ----------
const CHICKEN = ['chicky', 'arabfried'];
const PIZZA = ['starwood'];
const BURGER = ['burgerhut'];
const ALL = [...CHICKEN, ...PIZZA, ...BURGER];

const U = {
  kg: l('كيلو', 'kg'),
  pcs: l('حبة', 'pcs'),
  pack: l('باكيت', 'pack'),
  box: l('كرتونة', 'box'),
  bottle: l('علبة', 'bottle'),
};

type ItemRow = [category: ShortageCategory, ar: string, en: string, unit: L10n, brands: string[], sections: SectionKey[]];

const itemRows: ItemRow[] = [
  ['meat', 'قطع دجاج', 'Chicken pieces', U.kg, CHICKEN, ['chicken']],
  ['meat', 'تندر', 'Tenders', U.kg, [...CHICKEN, ...BURGER], ['chicken']],
  ['meat', 'فيليه', 'Fillets', U.kg, [...CHICKEN, ...BURGER], ['chicken', 'burger']],
  ['meat', 'أجنحة', 'Wings', U.kg, CHICKEN, ['chicken']],
  ['meat', 'أجنحة بدون عظم', 'Boneless wings', U.kg, [...CHICKEN, ...BURGER], ['chicken']],
  ['meat', 'صدر مشوي', 'Grilled breast', U.kg, [...CHICKEN, ...PIZZA], ['burger', 'pizza']],
  ['meat', 'زنجر', 'Zinger', U.kg, CHICKEN, ['burger']],
  ['meat', 'أنجوس', 'Angus patties', U.pcs, BURGER, ['burger']],
  ['meat', 'بيكن بقري', 'Beef bacon', U.kg, [...BURGER, ...PIZZA], ['burger', 'pizza']],
  ['meat', 'لحمة مدخنة', 'Smoked beef', U.kg, [...BURGER, ...PIZZA], ['burger', 'pizza']],
  ['meat', 'روست بيف', 'Roast beef', U.kg, BURGER, ['burger']],
  ['meat', 'ببروني', 'Pepperoni', U.kg, PIZZA, ['pizza']],
  ['meat', 'تيركي', 'Turkey', U.kg, PIZZA, ['pizza']],
  ['meat', 'هوت دوغ', 'Hot dogs', U.pcs, [...BURGER, ...PIZZA], ['burger', 'pizza']],
  ['meat', 'فيليه سمك', 'Fish fillets', U.kg, [...BURGER, ...CHICKEN], ['burger']],
  ['bread', 'خبز برجر', 'Burger buns', U.pcs, [...CHICKEN, ...BURGER], ['burger']],
  ['bread', 'خبز طويل', 'Long bread', U.pcs, [...CHICKEN, ...BURGER], ['burger', 'chicken']],
  ['bread', 'خبز هوت دوغ', 'Hot dog bread', U.pcs, BURGER, ['burger']],
  ['bread', 'خبز تورتيلا', 'Wraps', U.pack, [...CHICKEN, ...BURGER], ['chicken', 'burger']],
  ['bread', 'عجينة بيتزا', 'Pizza dough', U.kg, PIZZA, ['pizza']],
  ['cheese', 'شيدر', 'Cheddar', U.pack, [...CHICKEN, ...BURGER], ['burger']],
  ['cheese', 'موزاريلا', 'Mozzarella', U.kg, PIZZA, ['pizza']],
  ['cheese', 'جبنة سويسري', 'Swiss', U.pack, BURGER, ['burger']],
  ['cheese', 'إيمنتال', 'Emmental', U.pack, [...BURGER, ...PIZZA], ['burger', 'pizza']],
  ['cheese', 'صوص جبنة حار', 'Hot cheese sauce', U.bottle, [...CHICKEN, ...BURGER], ['chicken', 'burger']],
  ['veg', 'خس', 'Lettuce', U.kg, [...CHICKEN, ...BURGER], ['burger']],
  ['veg', 'بندورة', 'Tomato', U.kg, ALL, ['burger', 'pizza']],
  ['veg', 'بصل', 'Onion', U.kg, ALL, ['burger', 'pizza']],
  ['veg', 'مخلل', 'Pickles', U.kg, [...CHICKEN, ...BURGER], ['burger', 'chicken']],
  ['veg', 'فطر', 'Mushrooms', U.kg, [...PIZZA, ...BURGER], ['pizza', 'burger']],
  ['veg', 'فلفل حلو', 'Bell pepper', U.kg, PIZZA, ['pizza']],
  ['veg', 'هالبينو', 'Jalapeno', U.kg, [...PIZZA, ...BURGER], ['pizza', 'burger']],
  ['veg', 'زيتون أسود', 'Black olives', U.kg, PIZZA, ['pizza']],
  ['veg', 'ذرة', 'Corn', U.kg, PIZZA, ['pizza']],
  ['sauce', 'كاتشب', 'Ketchup', U.bottle, ALL, ['chicken', 'burger', 'dining']],
  ['sauce', 'مسطردة', 'Mustard', U.bottle, [...CHICKEN, ...BURGER], ['burger']],
  ['sauce', 'مايونيز', 'Mayonnaise', U.bottle, [...CHICKEN, ...BURGER], ['chicken', 'burger']],
  ['sauce', 'ثومية', 'Garlic', U.bottle, CHICKEN, ['chicken']],
  ['sauce', 'باربيكيو', 'BBQ', U.bottle, ALL, ['chicken', 'burger', 'pizza']],
  ['sauce', 'باربيكيو حار', 'Hot BBQ', U.bottle, [...CHICKEN, ...BURGER], ['chicken', 'burger']],
  ['sauce', 'باربيكيو عسل', 'Honey BBQ', U.bottle, [...CHICKEN, ...BURGER], ['chicken', 'burger']],
  ['sauce', 'هني ماسترد', 'Honey mustard', U.bottle, [...CHICKEN, ...BURGER], ['chicken', 'burger']],
  ['sauce', 'بافلو', 'Buffalo', U.bottle, [...CHICKEN, ...BURGER], ['chicken']],
  ['sauce', 'سويت تشيلي', 'Sweet chilli', U.bottle, [...CHICKEN, ...BURGER], ['chicken', 'burger']],
  ['sauce', 'داينمايت', 'Dynamite', U.bottle, [...CHICKEN, ...BURGER], ['burger']],
  ['sauce', 'رانش', 'Ranch', U.bottle, ALL, ['chicken', 'burger', 'pizza']],
  ['sauce', 'سموكي', 'Smoky', U.bottle, [...BURGER, ...CHICKEN], ['burger']],
  ['sauce', 'سبايسي', 'Spicy', U.bottle, [...CHICKEN, ...BURGER], ['chicken', 'burger']],
  ['sauce', 'ألفريدو', 'Alfredo', U.bottle, PIZZA, ['pizza']],
  ['sauce', 'صوص بيتزا', 'Pizza tomato', U.bottle, PIZZA, ['pizza']],
  ['sides', 'بطاطا', 'Fries', U.box, [...CHICKEN, ...BURGER], ['chicken', 'burger']],
  ['sides', 'كول سلو', 'Coleslaw', U.kg, CHICKEN, ['chicken']],
  ['sides', 'أرز', 'Rice', U.kg, CHICKEN, ['chicken']],
  ['sides', 'أكواب كولا', 'Cola cups', U.pack, ALL, ['cashier', 'dining']],
  ['sides', 'كولا 1 لتر', '1 L cola', U.box, ALL, ['cashier']],
];

export const shortageItems: ShortageItem[] = itemRows.map(([category, ar, en, unit, brandIds, sectionKeys], i) => ({
  id: `item_${i + 1}`,
  companyId: COMPANY_ID,
  category,
  name: l(ar, en),
  unit,
  brandIds,
  sectionKeys,
}));

export function itemIdByEnglish(en: string): string {
  return shortageItems.find((i) => i.name.en === en)!.id;
}
