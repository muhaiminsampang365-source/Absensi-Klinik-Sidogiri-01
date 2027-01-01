import {
  AttendanceLog,
  CUSTOM_PIKET_SLOTS_BY_UID,
  PETUGAS_UIDS,
  formatHoursMinutes,
  isIzinLog,
  normalizePersonName,
  pad2,
} from './clinicData';

export type PiketCode = 'P' | 'S' | 'M';

export const PIKET_YEAR = 2027;
export const PIKET_MONTH = 0; // Januari (0-indexed)
export const PIKET_MONTH_LABEL = 'Januari 2027 (1448 H)';

export const PIKET_SPECIAL_RED_DAYS: ReadonlySet<number> = new Set([3, 10, 17, 23, 24]);
export const PIKET_SPECIAL_GREEN_DAYS: ReadonlySet<number> = new Set([1, 8, 15, 22, 28, 29, 30, 31]);

export interface PiketShiftMeta {
  code: PiketCode;
  label: string;
  startHour: number;
  endHour: number;
  range: string;
  bg: string;
  color: string;
}

export const PIKET_SHIFT_INFO: Record<PiketCode, PiketShiftMeta> = {
  P: {
    code: 'P',
    label: 'Pagi',
    startHour: 7,
    endHour: 14,
    range: '07:00–14:00 WIB',
    bg: '#dcfce7',
    color: '#15803d',
  },
  S: {
    code: 'S',
    label: 'Sore',
    startHour: 14,
    endHour: 21,
    range: '14:00–21:00 WIB',
    bg: '#fef3c7',
    color: '#b45309',
  },
  M: {
    code: 'M',
    label: 'Malam',
    startHour: 21,
    endHour: 7,
    range: '21:00–07:00 WIB',
    bg: '#dbeafe',
    color: '#1d4ed8',
  },
};

export interface StaffPiketSchedule {
  uid: string;
  name: string;
  role: string;
  group: 'Dokter' | 'Perawat' | 'Shift Potong Bisyarah' | 'Penunjang & Sopir';
  days: Partial<Record<number, PiketCode>>;
  expectedTotal: number;
}

function buildDays(
  entries: ReadonlyArray<readonly [number, PiketCode]>
): Partial<Record<number, PiketCode>> {
  const out: Partial<Record<number, PiketCode>> = {};
  for (const [day, code] of entries) {
    out[day] = code;
  }
  return out;
}

function buildRange(from: number, to: number, code: PiketCode): Array<[number, PiketCode]> {
  const arr: Array<[number, PiketCode]> = [];
  for (let d = from; d <= to; d += 1) {
    arr.push([d, code]);
  }
  return arr;
}

// Transcribed & cross-verified against the spreadsheet "PIKET" totals (Januari 2027 / 1448 H)
export const JAN_2027_PIKET_SCHEDULES: readonly StaffPiketSchedule[] = [
  // Dokter
  {
    uid: '14430328',
    name: 'dr. Asmahani T Sp. DVE',
    role: 'Dokter Kulit',
    group: 'Dokter',
    expectedTotal: 3,
    days: buildDays([
      [7, 'S'],
      [14, 'S'],
      [21, 'S'],
    ]),
  },
  {
    uid: '14410995',
    name: 'dr. Prasetyo',
    role: 'Dokter THT',
    group: 'Dokter',
    expectedTotal: 18,
    days: buildDays([
      [2, 'P'],
      [4, 'P'],
      [5, 'P'],
      [6, 'P'],
      [7, 'P'],
      [9, 'P'],
      [11, 'P'],
      [12, 'P'],
      [13, 'P'],
      [14, 'P'],
      [16, 'P'],
      [18, 'P'],
      [19, 'P'],
      [20, 'P'],
      [21, 'P'],
      [23, 'P'],
      [25, 'P'],
      [26, 'P'],
    ]),
  },
  {
    uid: '14401069',
    name: 'drg. Suliono',
    role: 'Dokter Gigi',
    group: 'Dokter',
    expectedTotal: 11,
    days: buildDays([
      [1, 'S'],
      [2, 'S'],
      [6, 'S'],
      [8, 'S'],
      [9, 'S'],
      [13, 'S'],
      [15, 'S'],
      [16, 'S'],
      [20, 'S'],
      [22, 'S'],
      [23, 'S'],
    ]),
  },
  {
    uid: '14441269',
    name: 'drg. Prasetyo Agung M',
    role: 'Dokter Gigi',
    group: 'Dokter',
    expectedTotal: 3,
    days: buildDays([
      [7, 'P'],
      [14, 'P'],
      [21, 'P'],
    ]),
  },
  {
    uid: '14371261',
    name: 'dr. Taufik',
    role: 'Dokter Umum',
    group: 'Dokter',
    expectedTotal: 15,
    days: buildDays([
      [1, 'M'],
      [2, 'M'],
      [3, 'P'],
      [7, 'M'],
      [8, 'M'],
      [9, 'M'],
      [10, 'P'],
      [14, 'M'],
      [15, 'M'],
      [16, 'M'],
      [17, 'P'],
      [21, 'M'],
      [22, 'M'],
      [23, 'M'],
      [24, 'P'],
    ]),
  },
  {
    uid: '14380205',
    name: 'dr. Gatot',
    role: 'Dokter Umum',
    group: 'Dokter',
    expectedTotal: 11,
    days: buildDays([
      [4, 'M'],
      [5, 'M'],
      [6, 'M'],
      [11, 'M'],
      [12, 'M'],
      [13, 'M'],
      [18, 'M'],
      [19, 'M'],
      [20, 'M'],
      [25, 'M'],
      [26, 'M'],
    ]),
  },

  // Perawat
  {
    uid: '14391614',
    name: 'Romly Amd.Kep',
    role: 'Perawat',
    group: 'Perawat',
    expectedTotal: 11,
    days: buildDays([
      [1, 'M'],
      [2, 'M'],
      [7, 'M'],
      [8, 'M'],
      [9, 'M'],
      [15, 'M'],
      [16, 'M'],
      [17, 'M'],
      [21, 'M'],
      [22, 'M'],
      [23, 'M'],
    ]),
  },
  {
    uid: '14430300',
    name: 'Ahyan Fadly Amd.Kep',
    role: 'Perawat',
    group: 'Perawat',
    expectedTotal: 16,
    days: buildDays([
      ...buildRange(3, 6, 'M'),
      ...buildRange(10, 13, 'M'),
      ...buildRange(17, 20, 'M'),
      ...buildRange(24, 27, 'M'),
    ]),
  },
  {
    uid: '14422544',
    name: 'H. Walid Amd.Kep',
    role: 'Perawat',
    group: 'Perawat',
    expectedTotal: 4,
    days: buildDays([
      [4, 'S'],
      [11, 'S'],
      [18, 'S'],
      [25, 'S'],
    ]),
  },
  {
    uid: '14400045',
    name: 'Darmawan S.Kep., Ns',
    role: 'Perawat',
    group: 'Perawat',
    expectedTotal: 4,
    days: buildDays([
      [1, 'S'],
      [8, 'S'],
      [15, 'S'],
      [22, 'S'],
    ]),
  },
  {
    uid: '14401567',
    name: 'H. Wagino Ali M',
    role: 'Perawat',
    group: 'Perawat',
    expectedTotal: 19,
    days: buildDays([
      [2, 'P'],
      [4, 'P'],
      [5, 'P'],
      [6, 'P'],
      [7, 'P'],
      [9, 'P'],
      [11, 'P'],
      [12, 'P'],
      [13, 'P'],
      [14, 'P'],
      [16, 'P'],
      [18, 'P'],
      [19, 'P'],
      [20, 'P'],
      [21, 'P'],
      [23, 'P'],
      [25, 'P'],
      [26, 'P'],
      [27, 'P'],
    ]),
  },
  {
    uid: '14380788',
    name: 'M. Hatta Hamid S.Kep., Ns',
    role: 'Kabag Klinik Sidogiri',
    group: 'Perawat',
    expectedTotal: 19,
    days: buildDays([
      [2, 'S'],
      [3, 'S'],
      [5, 'S'],
      [6, 'S'],
      [7, 'S'],
      [9, 'S'],
      [10, 'S'],
      [12, 'S'],
      [13, 'S'],
      [14, 'S'],
      [16, 'S'],
      [17, 'S'],
      [19, 'S'],
      [20, 'S'],
      [21, 'S'],
      [23, 'S'],
      [24, 'S'],
      [26, 'S'],
      [27, 'S'],
    ]),
  },

  // Shift Potong Bisyarah (Image 2 zoomed cross-verification)
  {
    uid: '14410739',
    name: 'M. Khoirul Amd.Kep',
    role: 'Perawat',
    group: 'Shift Potong Bisyarah',
    expectedTotal: 21,
    days: buildDays([
      [1, 'P'],
      [2, 'P'],
      [4, 'M'],
      [5, 'M'],
      [6, 'S'],
      [7, 'S'],
      [8, 'P'],
      [10, 'M'],
      [11, 'S'],
      [12, 'P'],
      [14, 'S'],
      [15, 'P'],
      [16, 'P'],
      [18, 'M'],
      [19, 'M'],
      [20, 'S'],
      [22, 'P'],
      [23, 'P'],
      [24, 'M'],
      [26, 'P'],
      [27, 'S'],
    ]),
  },
  {
    uid: '14432312',
    name: 'Didin Mujahidin Amd.Kep',
    role: 'Perawat',
    group: 'Shift Potong Bisyarah',
    expectedTotal: 21,
    days: buildDays([
      [2, 'S'],
      [3, 'S'],
      [4, 'P'],
      [6, 'P'],
      [7, 'M'],
      [9, 'P'],
      [10, 'S'],
      [11, 'M'],
      [13, 'P'],
      [14, 'M'],
      [15, 'M'],
      [17, 'S'],
      [18, 'S'],
      [19, 'S'],
      [21, 'P'],
      [22, 'S'],
      [24, 'P'],
      [25, 'M'],
      [26, 'M'],
      [29, 'M'],
      [30, 'M'],
    ]),
  },
  {
    uid: '14400878',
    name: 'Setiawan S.D Amd.Kep',
    role: 'Perawat',
    group: 'Shift Potong Bisyarah',
    expectedTotal: 22,
    days: buildDays([
      [1, 'S'],
      [2, 'M'],
      [3, 'M'],
      [5, 'P'],
      [6, 'M'],
      [8, 'S'],
      [9, 'S'],
      [10, 'P'],
      [12, 'M'],
      [13, 'M'],
      [15, 'S'],
      [16, 'S'],
      [17, 'P'],
      [18, 'P'],
      [20, 'P'],
      [21, 'S'],
      [22, 'M'],
      [23, 'M'],
      [25, 'P'],
      [26, 'S'],
      [27, 'P'],
      [31, 'M'],
    ]),
  },
  {
    uid: '14431696',
    name: "Safiyulloh As'ad S.Kep., Ns",
    role: 'Perawat',
    group: 'Shift Potong Bisyarah',
    expectedTotal: 21,
    days: buildDays([
      [1, 'M'],
      [3, 'P'],
      [4, 'S'],
      [5, 'S'],
      [7, 'P'],
      [8, 'M'],
      [9, 'M'],
      [11, 'P'],
      [12, 'S'],
      [13, 'S'],
      [14, 'P'],
      [16, 'M'],
      [17, 'M'],
      [19, 'P'],
      [20, 'M'],
      [21, 'M'],
      [23, 'S'],
      [24, 'S'],
      [25, 'S'],
      [27, 'M'],
      [28, 'M'],
    ]),
  },
  {
    uid: '14410477',
    name: 'dr. Ery Ardiana',
    role: 'Piket Banat',
    group: 'Dokter',
    expectedTotal: 6,
    days: buildDays([
      [5, 'M'],
      [6, 'M'],
      [12, 'M'],
      [13, 'M'],
      [19, 'M'],
      [20, 'M'],
    ]),
  },
  {
    uid: '14410478',
    name: 'Indah Wijayanti Amd.Keb',
    role: 'Piket Banat',
    group: 'Perawat',
    expectedTotal: 17,
    days: buildDays([
      ...buildRange(1, 4, 'M'),
      ...buildRange(7, 11, 'M'),
      ...buildRange(14, 18, 'M'),
      ...buildRange(21, 23, 'M'),
    ]),
  },
  {
    uid: '14410637',
    name: 'Tutut Amalia Amd.Kep',
    role: 'Perawat',
    group: 'Shift Potong Bisyarah',
    expectedTotal: 21,
    days: buildDays([
      [1, 'P'],
      [2, 'S'],
      [4, 'P'],
      [5, 'S'],
      [6, 'P'],
      [8, 'S'],
      [9, 'S'],
      [10, 'P'],
      [12, 'S'],
      [13, 'P'],
      [15, 'S'],
      [16, 'S'],
      [18, 'P'],
      [20, 'P'],
      [21, 'P'],
      [22, 'P'],
      [25, 'P'],
      [26, 'S'],
      [28, 'P'],
      [30, 'S'],
      [31, 'P'],
    ]),
  },
  {
    uid: '14401484',
    name: 'Erina Purnama S Amd.Kep',
    role: 'Perawat',
    group: 'Shift Potong Bisyarah',
    expectedTotal: 21,
    days: buildDays([
      [2, 'P'],
      [3, 'S'],
      [5, 'P'],
      [7, 'P'],
      [8, 'P'],
      [10, 'S'],
      [11, 'S'],
      [13, 'S'],
      [14, 'S'],
      [16, 'P'],
      [17, 'S'],
      [19, 'P'],
      [20, 'S'],
      [21, 'S'],
      [23, 'P'],
      [24, 'S'],
      [25, 'S'],
      [27, 'P'],
      [28, 'S'],
      [29, 'P'],
      [31, 'S'],
    ]),
  },
  {
    uid: '14390499',
    name: 'Elis Wahda Sarifa Amd.Kep',
    role: 'Perawat',
    group: 'Shift Potong Bisyarah',
    expectedTotal: 20,
    days: buildDays([
      [1, 'S'],
      [3, 'P'],
      [4, 'S'],
      [6, 'S'],
      [7, 'S'],
      [9, 'P'],
      [11, 'P'],
      [12, 'P'],
      [14, 'P'],
      [15, 'P'],
      [17, 'P'],
      [18, 'S'],
      [19, 'S'],
      [22, 'S'],
      [23, 'S'],
      [24, 'P'],
      [26, 'P'],
      [27, 'S'],
      [29, 'S'],
      [30, 'P'],
    ]),
  },

  // Penunjang & Sopir
  {
    uid: '14422304',
    name: 'M. Mahrus Amd.K.G',
    role: 'Perawat Gigi',
    group: 'Penunjang & Sopir',
    expectedTotal: 8,
    days: buildDays([
      [4, 'P'],
      [5, 'P'],
      [11, 'P'],
      [12, 'P'],
      [18, 'P'],
      [19, 'P'],
      [25, 'P'],
      [26, 'P'],
    ]),
  },
  {
    uid: '14421342',
    name: 'Dianusvita Amd.Kep',
    role: 'Analis Lab',
    group: 'Penunjang & Sopir',
    expectedTotal: 23,
    days: buildDays([
      [1, 'P'],
      [2, 'P'],
      ...buildRange(4, 9, 'P'),
      ...buildRange(11, 16, 'P'),
      ...buildRange(18, 23, 'P'),
      ...buildRange(25, 27, 'P'),
    ]),
  },
  {
    uid: '14421343',
    name: 'Apt Yusril Dwi R.S Fram',
    role: 'Apoteker',
    group: 'Penunjang & Sopir',
    expectedTotal: 19,
    days: buildDays([
      [2, 'P'],
      ...buildRange(4, 7, 'P'),
      [9, 'P'],
      ...buildRange(11, 14, 'P'),
      [16, 'P'],
      ...buildRange(18, 22, 'P'),
      ...buildRange(25, 27, 'P'),
    ]),
  },
  {
    uid: '14480026',
    name: 'Solihan',
    role: 'Sopir Ambulan',
    group: 'Penunjang & Sopir',
    expectedTotal: 27,
    days: buildDays(buildRange(1, 27, 'P')),
  },
  {
    uid: '14480025',
    name: 'Misnawar',
    role: 'Sopir Ambulan',
    group: 'Penunjang & Sopir',
    expectedTotal: 23,
    days: buildDays([
      ...buildRange(2, 7, 'S'),
      ...buildRange(9, 14, 'S'),
      ...buildRange(16, 21, 'S'),
      ...buildRange(23, 27, 'S'),
    ]),
  },
];

export type StaffPhoneMap = Record<string, string>;

export const STAFF_PHONES_STORAGE_KEY = 'ks_staff_phones';

export const DEFAULT_STAFF_PHONES: StaffPhoneMap = {
  '14380788': '6285257293317', // Kabag (M. Hatta Hamid S.Kep., Ns)
  '14380768': '6281252880851', // Admin (Muhaimin)
  '14371261': '6281332202544', // dr. Taufik
  '14410637': '6285855832369', // Tutut Amalia Amd.Kep
  '14410478': '6289655257701', // Indah Wijayanti Amd.Keb
  '14380205': '628125291042', // dr. Gatot
  '14410477': '6281232404000', // dr. Ery Ardiana
  '14410995': '6282244093389', // dr. Prasetyo
  '14430328': '6285648825520', // dr. Asmahani T Sp. DVE
  '14391614': '6281246709416', // Romly Amd.Kep
  '14431696': '6285546489927', // Safiyulloh As'ad S.Kep., Ns
  '14400045': '6285236608441', // Darmawan S.Kep., Ns
  '14422544': '6287712630450', // H. Walid Amd.Kep
  '14432312': '6285755035808', // Didin Mujahidin Amd.Kep
  '14410739': '6283846286542', // M. Khoirul Amd.Kep
  '14480025': '6285331906477', // Misnawar
  '14480026': '6288231961452', // Solihan
  '14401567': '6281335834597', // H. Wagino Ali M
  '14480015': '6285888784016', // Masykur
  '14480012': '6287881806155', // Rahmatulloh
  '14480013': '6285791656244', // Samsul Arifin
};

export function normalizeWaPhone(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  if (digits.startsWith('62')) return digits;
  return digits;
}

export function formatWaDisplay(raw?: string): string {
  const norm = normalizeWaPhone(raw ?? '');
  if (!norm) return '';
  if (norm.startsWith('62')) return `0${norm.slice(2)}`;
  return norm;
}

export function loadStoredStaffPhones(): StaffPhoneMap {
  try {
    const raw = localStorage.getItem(STAFF_PHONES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STAFF_PHONES };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return { ...DEFAULT_STAFF_PHONES, ...(parsed as StaffPhoneMap) };
    }
    return { ...DEFAULT_STAFF_PHONES };
  } catch {
    return { ...DEFAULT_STAFF_PHONES };
  }
}

export function saveStoredStaffPhones(map: StaffPhoneMap): void {
  try {
    localStorage.setItem(STAFF_PHONES_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export type PiketOverrideMap = Record<string, Partial<Record<number, PiketCode>>>;

export const PIKET_OVERRIDES_STORAGE_KEY = 'ks_piket_overrides';

export function loadStoredPiketOverrides(): PiketOverrideMap {
  try {
    const raw = localStorage.getItem(PIKET_OVERRIDES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as PiketOverrideMap) : {};
  } catch {
    return {};
  }
}

export function saveStoredPiketOverrides(map: PiketOverrideMap): void {
  try {
    localStorage.setItem(PIKET_OVERRIDES_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function buildMergedPiketSchedules(
  overrides: PiketOverrideMap = {}
): StaffPiketSchedule[] {
  return JAN_2027_PIKET_SCHEDULES.map((row) => {
    const customDays = overrides[row.uid];
    if (!customDays) return row;
    return {
      ...row,
      days: { ...customDays },
    };
  });
}

export function getPiketForStaff(
  uid: string,
  overrides: PiketOverrideMap = {}
): StaffPiketSchedule | undefined {
  const row = JAN_2027_PIKET_SCHEDULES.find((r) => r.uid === uid);
  if (!row) return undefined;
  const customDays = overrides[uid];
  if (!customDays) return row;
  return { ...row, days: { ...customDays } };
}

export function countScheduleDays(schedule: StaffPiketSchedule): number {
  return Object.values(schedule.days).filter(Boolean).length;
}

export function getShiftDurationMinutesForStaff(uid: string, code: PiketCode): number {
  const custom = CUSTOM_PIKET_SLOTS_BY_UID[uid]?.[code];
  if (custom) return custom.durationMinutes;

  // Sopir Ambulan: Pagi (07:00-15:00) & Sore (15:00-23:00) = 8 jam
  if (uid === '14480026' || uid === '14480025') {
    return code === 'M' ? 10 * 60 : 8 * 60;
  }

  // Petugas shift: Pagi/Sore = 8 jam, Malam = 10 jam
  if (PETUGAS_UIDS.includes(uid)) {
    return code === 'M' ? 10 * 60 : 8 * 60;
  }

  // Shift reguler: Pagi 07:00-14:00 (7j), Sore 14:00-21:00 (7j), Malam 21:00-07:00 (10j)
  return code === 'M' ? 10 * 60 : 7 * 60;
}

export interface ScheduledPiketQuota {
  uid: string;
  name: string;
  monthlyDays: number;
  monthlyMinutes: number;
  minDailyMinutes: number;
  maxDailyMinutes: number;
  todayCode: PiketCode | null;
  todayMinutes: number;
  dailyLabel: string;
}

export function getScheduledPiketQuotaForStaff(
  schedule: StaffPiketSchedule,
  todayDay: number = new Date().getDate()
): ScheduledPiketQuota {
  let monthlyDays = 0;
  let monthlyMinutes = 0;
  let minDailyMinutes = Infinity;
  let maxDailyMinutes = 0;

  for (const [, code] of Object.entries(schedule.days)) {
    if (!code) continue;
    const mins = getShiftDurationMinutesForStaff(schedule.uid, code);
    monthlyDays += 1;
    monthlyMinutes += mins;
    if (mins < minDailyMinutes) minDailyMinutes = mins;
    if (mins > maxDailyMinutes) maxDailyMinutes = mins;
  }

  if (monthlyDays === 0) {
    minDailyMinutes = 0;
    maxDailyMinutes = 0;
  }

  const todayCode = schedule.days[todayDay] ?? null;
  const todayMinutes = todayCode
    ? getShiftDurationMinutesForStaff(schedule.uid, todayCode)
    : 0;

  const dailyLabel =
    monthlyDays === 0
      ? '—'
      : minDailyMinutes === maxDailyMinutes
        ? formatHoursMinutes(minDailyMinutes)
        : `${formatHoursMinutes(minDailyMinutes)}–${formatHoursMinutes(maxDailyMinutes)}`;

  return {
    uid: schedule.uid,
    name: schedule.name,
    monthlyDays,
    monthlyMinutes,
    minDailyMinutes,
    maxDailyMinutes,
    todayCode,
    todayMinutes,
    dailyLabel,
  };
}

export function buildScheduleQuotaMap(
  overrides: PiketOverrideMap = {},
  todayDay: number = new Date().getDate()
): Record<string, ScheduledPiketQuota> {
  const map: Record<string, ScheduledPiketQuota> = {};
  const merged = buildMergedPiketSchedules(overrides);
  for (const sched of merged) {
    const quota = getScheduledPiketQuotaForStaff(sched, todayDay);
    map[sched.uid] = quota;
    const norm = normalizePersonName(sched.name);
    if (norm) map[norm] = quota;
  }
  return map;
}

export function buildWaWarningMessage(reason: 'belum_absen' | 'telat_10'): string {
  if (reason === 'telat_10') {
    return 'Assalamualaikum mohon maaf anda telat lebih 10 menit. Mohon agar tidak terulang kembali, semoga hari esok anda lebih baik dari hari ini amin.';
  }
  return 'Assalamualaikum mohon maaf anda belum absen. Mohon agar tidak terulang kembali, semoga hari esok anda lebih baik dari hari ini amin.';
}

export type PiketMonitorStatus =
  | 'hadir'
  | 'izin'
  | 'telat_10'
  | 'belum_absen'
  | 'belum_mulai';

export interface PiketMonitorEntry {
  uid: string;
  name: string;
  role: string;
  group: StaffPiketSchedule['group'];
  code: PiketCode;
  shift: PiketShiftMeta;
  status: PiketMonitorStatus;
  checkInTimeLabel: string | null;
  lateMinutes: number;
  needsWarning: boolean;
  waPhone: string;
  waMessage: string;
  waUrl: string | null;
}

export function evaluatePiketAttendanceForDate(
  year: number,
  month: number,
  day: number,
  logs: AttendanceLog[],
  staffPhones: StaffPhoneMap,
  nowMs: number = Date.now(),
  overrides: PiketOverrideMap = {}
): PiketMonitorEntry[] {
  const entries: PiketMonitorEntry[] = [];
  const mergedSchedules = buildMergedPiketSchedules(overrides);

  for (const sched of mergedSchedules) {
    const code = sched.days[day];
    if (!code) continue;

    const baseShift = PIKET_SHIFT_INFO[code];
    const customSlot = CUSTOM_PIKET_SLOTS_BY_UID[sched.uid]?.[code];
    const shift: PiketShiftMeta = customSlot
      ? {
          ...baseShift,
          label: customSlot.label,
          range: customSlot.range,
          startHour: Math.floor(customSlot.startMin / 60),
          endHour: Math.floor(customSlot.endMin / 60),
        }
      : baseShift;
    const startH = customSlot ? Math.floor(customSlot.startMin / 60) : baseShift.startHour;
    const startM = customSlot ? customSlot.startMin % 60 : 0;
    const startTs = new Date(year, month, day, startH, startM, 0, 0).getTime();
    const graceTs = startTs + 10 * 60 * 1000;
    const windowStart = startTs - 4 * 60 * 60 * 1000;
    const windowEnd = startTs + 14 * 60 * 60 * 1000;
    const normName = normalizePersonName(sched.name);

    const personLogs = logs.filter((l) => {
      if (l.uid && l.uid === sched.uid) return true;
      return normalizePersonName(l.n) === normName;
    });

    const hasIzin = personLogs.some((l) => {
      if (!isIzinLog(l) || !l.ts) return false;
      const d = new Date(l.ts);
      return d.getFullYear() === year && d.getMonth() === month && d.getDate() === day;
    });

    const checkInLog = personLogs
      .filter((l) => {
        if (isIzinLog(l) || l.k !== 'Masuk' || !l.ts) return false;
        const d = new Date(l.ts);
        const sameDay =
          d.getFullYear() === year && d.getMonth() === month && d.getDate() === day;
        if (code === 'M') {
          return l.ts >= windowStart && l.ts <= windowEnd;
        }
        return sameDay || (l.ts >= windowStart && l.ts <= windowEnd);
      })
      .sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0))[0];

    let status: PiketMonitorStatus = 'belum_mulai';
    let checkInTimeLabel: string | null = null;
    let lateMinutes = 0;
    let needsWarning = false;
    let warningReason: 'belum_absen' | 'telat_10' = 'belum_absen';

    if (hasIzin) {
      status = 'izin';
    } else if (checkInLog && checkInLog.ts) {
      const cd = new Date(checkInLog.ts);
      checkInTimeLabel = `${pad2(cd.getHours())}.${pad2(cd.getMinutes())}`;
      lateMinutes = Math.max(0, Math.floor((checkInLog.ts - startTs) / 60000));
      if (lateMinutes >= 10) {
        status = 'telat_10';
        needsWarning = true;
        warningReason = 'telat_10';
      } else {
        status = 'hadir';
      }
    } else if (nowMs >= graceTs) {
      status = 'belum_absen';
      needsWarning = true;
      warningReason = 'belum_absen';
    } else {
      status = 'belum_mulai';
    }

    const waPhone = normalizeWaPhone(staffPhones[sched.uid] ?? '');
    const waMessage = buildWaWarningMessage(warningReason);
    const waUrl =
      waPhone && needsWarning
        ? `https://wa.me/${waPhone}?text=${encodeURIComponent(waMessage)}`
        : null;

    entries.push({
      uid: sched.uid,
      name: sched.name,
      role: sched.role,
      group: sched.group,
      code,
      shift,
      status,
      checkInTimeLabel,
      lateMinutes,
      needsWarning,
      waPhone,
      waMessage,
      waUrl,
    });
  }

  // Sort: Belum Absen & Telat >= 10 mnt first so Admin acts immediately
  const priority: Record<PiketMonitorStatus, number> = {
    belum_absen: 0,
    telat_10: 1,
    belum_mulai: 2,
    hadir: 3,
    izin: 4,
  };
  entries.sort((a, b) => {
    if (priority[a.status] !== priority[b.status]) {
      return priority[a.status] - priority[b.status];
    }
    if (a.shift.startHour !== b.shift.startHour) {
      return a.shift.startHour - b.shift.startHour;
    }
    return a.name.localeCompare(b.name, 'id');
  });

  return entries;
}
