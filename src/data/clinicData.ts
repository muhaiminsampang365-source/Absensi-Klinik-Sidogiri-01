import * as XLSX from 'xlsx';

export type TabKey = 'a' | 'j' | 's' | 'r' | 'l';
export type AttendanceKind = 'Masuk' | 'Pulang' | 'Izin';
export type ShiftGroup = 'nurse' | 'petugas';

export type ShiftKey =
  | 'Pagi'
  | 'Siang'
  | 'Malam'
  | 'Sopir Pagi'
  | 'Sopir Sore'
  | 'Petugas Pagi'
  | 'Petugas Sore'
  | 'Petugas Malam';

export interface StaffMember {
  id: number;
  uid: string;
  n: string;
  r: string;
  order?: number;
  isAdmin?: boolean;
  isShift?: boolean;
  fixedShift?: ShiftKey;
  shiftGroup?: ShiftGroup;
  aliasUid?: string;
  face?: string;
  cred?: string;
}

export interface AttendanceLog {
  id?: string;
  uid?: string;
  ts?: number;
  w: string;
  n: string;
  r: string;
  k: AttendanceKind;
  m: string;
  st: string;
  sh?: ShiftKey;
}

export interface ShiftDefinition {
  s: number;
  h: number;
  l: string;
}

export interface PoliItem {
  poli: string;
  dokter: string;
  jam: string;
}

export interface DaySchedule {
  id: string;
  hari: string;
  order: number;
  items: PoliItem[];
  catatan?: string;
}

export interface ClinicServiceInfo {
  judul: string;
  layanan: string;
  alamat: string;
  catatan: string;
}

export const LOGO_SRC = '/assets/aistudio/WhatsApp_Image_2026-11-06_at_21.11.32_2486a405.jpeg';

export interface LocationSettings {
  lat: number;
  lng: number;
  radiusMeters: number;
  maxAccuracyMeters: number;
  enabled: boolean;
  allowDesktopNoGps: boolean;
}

export interface LocationPoint {
  id: string;
  name: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  active: boolean;
}

export type StaffLocationMap = Record<string, string[]>;

export interface AttendancePolicy {
  autoCheckoutEnabled: boolean;
  noCheckoutPenaltyMinutes: number;
  exemptUids: string[];
}

export const DEFAULT_GPS_EXEMPT_UIDS: readonly string[] = ['14480026', '14480025'];

export const INITIAL_ATTENDANCE_POLICY: AttendancePolicy = {
  autoCheckoutEnabled: true,
  noCheckoutPenaltyMinutes: 60, // 1 jam default
  exemptUids: [...DEFAULT_GPS_EXEMPT_UIDS],
};

export const STORAGE_KEYS = {
  staff: 'ks_staff',
  logs: 'ks_logs',
  schedule: 'ks_schedule',
  serviceInfo: 'ks_service_info',
  locationSettings: 'ks_location_settings',
  locationPoints: 'ks_location_points',
  staffLocations: 'ks_staff_locations',
  attendancePolicy: 'ks_attendance_policy',
  session: 'ks_me',
  theme: 'ks_theme',
  biometricCreds: 'ks_biometric_creds',
  quickPins: 'ks_quick_pins',
} as const;

export const CLINIC_LOCATION = {
  lat: -7.6686248,
  lng: 112.8381351,
  radiusMeters: 150,
  maxAccuracyMeters: 200,
} as const;

export const INITIAL_LOCATION_SETTINGS: LocationSettings = {
  lat: CLINIC_LOCATION.lat,
  lng: CLINIC_LOCATION.lng,
  radiusMeters: CLINIC_LOCATION.radiusMeters,
  maxAccuracyMeters: CLINIC_LOCATION.maxAccuracyMeters,
  enabled: true,
  allowDesktopNoGps: true,
};

export const INITIAL_LOCATION_POINTS: LocationPoint[] = [
  {
    id: 'utama',
    name: 'Klinik Pratama Sidogiri',
    lat: CLINIC_LOCATION.lat,
    lng: CLINIC_LOCATION.lng,
    radiusMeters: CLINIC_LOCATION.radiusMeters,
    active: true,
  },
];

export const SHIFT_OPEN_MAX_AGE_MS = 57600000; // 16 jam

export const ADMIN_UIDS: readonly string[] = ['14380768', '14380760', '14380788'];
export const LOGIN_ALIAS: Record<string, string> = {
  '14381218': '14380788',
};

export const PETUGAS_UIDS: readonly string[] = [
  '14480011',
  '14480012',
  '14480013',
  '14480014',
  '14480015',
];

export const SHIFT_UIDS: readonly string[] = [
  '14410739',
  '14431696',
  '14432312',
  '14400878',
  '14410637',
  '14401484',
  '14390499',
  '14480025',
  '14480026',
  ...PETUGAS_UIDS,
];

export const FIXED_SHIFTS: Record<string, ShiftKey> = {
  '14480025': 'Sopir Sore',
  '14480026': 'Sopir Pagi',
};

export const NURSE_SHIFTS: readonly ShiftKey[] = ['Pagi', 'Siang', 'Malam'];
export const PETUGAS_SHIFTS: readonly ShiftKey[] = [
  'Petugas Pagi',
  'Petugas Sore',
  'Petugas Malam',
];

/**
 * Custom minimum GPS radius (in meters) for specific staff members.
 * dr. Ery Ardiana & Indah Wijayanti (Piket Banat) may check in/out up to 300 meters.
 */
export const CUSTOM_RADIUS_BY_UID: Record<string, number> = {
  '14410477': 300, // dr. Ery Ardiana (Piket Banat)
  '14410478': 300, // Indah Wijayanti Amd.Keb (Piket Banat)
};

export interface CustomPiketSlot {
  label: string;
  startMin: number; // minutes from 00:00
  endMin: number; // minutes from 00:00
  range: string;
  durationMinutes: number;
  dayOfWeek?: number; // 0 = Minggu, 1 = Senin, ..., 5 = Jumat
}

/**
 * Specific 1-2 hour duty rules for doctors & nurses whose piket does NOT reduce bisyarah.
 */
export const CUSTOM_PIKET_SLOTS_BY_UID: Record<
  string,
  Partial<Record<'P' | 'S' | 'M', CustomPiketSlot>>
> = {
  '14371261': {
    // dr. Taufik
    P: {
      label: 'Pagi',
      startMin: 10 * 60,
      endMin: 12 * 60,
      range: '10.00–12.00 WIB',
      durationMinutes: 120,
    },
    M: {
      label: 'Malam',
      startMin: 20 * 60 + 30,
      endMin: 22 * 60,
      range: '20.30–22.00 WIB',
      durationMinutes: 90,
    },
  },
  '14380205': {
    // dr. Gatot (selalu malam)
    M: {
      label: 'Malam',
      startMin: 20 * 60,
      endMin: 22 * 60,
      range: '20.00–22.00 WIB',
      durationMinutes: 120,
    },
  },
  '14410477': {
    // dr. Ery Ardiana (Piket Banat, radius 300 m)
    M: {
      label: 'Piket Banat',
      startMin: 19 * 60,
      endMin: 21 * 60,
      range: '19.00–21.00 WIB',
      durationMinutes: 120,
    },
  },
  '14410478': {
    // Indah Wijayanti Amd.Keb (Piket Banat, radius 300 m)
    M: {
      label: 'Piket Banat',
      startMin: 19 * 60,
      endMin: 21 * 60,
      range: '19.00–21.00 WIB',
      durationMinutes: 120,
    },
  },
  '14391614': {
    // Romly Amd.Kep (Piket Daerah)
    M: {
      label: 'Piket Daerah',
      startMin: 20 * 60 + 30,
      endMin: 22 * 60,
      range: '20.30–22.00 WIB',
      durationMinutes: 90,
    },
  },
  '14430300': {
    // Ahyan Fadly Amd.Kep (Piket Daerah)
    M: {
      label: 'Piket Daerah',
      startMin: 20 * 60 + 30,
      endMin: 22 * 60,
      range: '20.30–22.00 WIB',
      durationMinutes: 90,
    },
  },
  '14422544': {
    // H. Walid Amd.Kep (khusus hari Senin)
    S: {
      label: 'Piket Senin',
      startMin: 14 * 60,
      endMin: 16 * 60,
      range: '14.00–16.00 WIB',
      durationMinutes: 120,
      dayOfWeek: 1,
    },
  },
  '14400045': {
    // Darmawan S.Kep., Ns (khusus hari Jumat)
    S: {
      label: 'Piket Jumat',
      startMin: 14 * 60,
      endMin: 16 * 60,
      range: '14.00–16.00 WIB',
      durationMinutes: 120,
      dayOfWeek: 5,
    },
  },
};

export function getCustomPiketSlotForDate(
  uid: string | undefined,
  date: Date
): CustomPiketSlot | null {
  if (!uid) return null;
  const slotsMap = CUSTOM_PIKET_SLOTS_BY_UID[uid];
  if (!slotsMap) return null;
  const entries = Object.values(slotsMap).filter((s): s is CustomPiketSlot => Boolean(s));
  if (entries.length === 0) return null;

  // Match day-of-week restriction first (e.g. Walid Senin, Darmawan Jumat)
  const day = date.getDay();
  const hasDayRestriction = entries.some((s) => s.dayOfWeek !== undefined);
  if (hasDayRestriction) {
    return entries.find((s) => s.dayOfWeek === day) ?? null;
  }

  if (entries.length === 1) return entries[0];

  // Pick nearest start time (e.g. dr. Taufik Pagi 10:00 vs Malam 20:30)
  const nowMin = date.getHours() * 60 + date.getMinutes();
  let best = entries[0];
  let bestDist = Math.abs(nowMin - best.startMin);
  for (const s of entries.slice(1)) {
    const dist = Math.abs(nowMin - s.startMin);
    if (dist < bestDist) {
      best = s;
      bestDist = dist;
    }
  }
  return best;
}

export function getCustomPiketSummaryText(uid: string | undefined): string | null {
  if (!uid) return null;
  switch (uid) {
    case '14371261':
      return 'Pagi 10.00–12.00 · Malam 20.30–22.00 WIB';
    case '14380205':
      return 'Malam 20.00–22.00 WIB';
    case '14410477':
    case '14410478':
      return 'Piket Banat 19.00–21.00 WIB · Radius 300 m';
    case '14391614':
    case '14430300':
      return 'Piket Daerah 20.30–22.00 WIB';
    case '14422544':
      return 'Khusus Senin 14.00–16.00 WIB';
    case '14400045':
      return 'Khusus Jumat 14.00–16.00 WIB';
    default:
      return null;
  }
}

export function getRequiredMinutesForLog(
  log: AttendanceLog,
  member?: StaffMember | null
): number {
  const uid = log.uid ?? member?.uid;
  if (uid && CUSTOM_PIKET_SLOTS_BY_UID[uid]) {
    const slot = log.ts
      ? getCustomPiketSlotForDate(uid, new Date(log.ts))
      : Object.values(CUSTOM_PIKET_SLOTS_BY_UID[uid])[0] ?? null;
    if (slot) return slot.durationMinutes;
  }
  const resolvedShift = log.sh ?? getFixedShift(member ?? null);
  const shiftHours = resolvedShift && SHIFTS[resolvedShift] ? SHIFTS[resolvedShift].h : 8;
  return shiftHours * 60;
}

export const ROLE_OPTIONS: readonly string[] = [
  'Dokter Umum',
  'Dokter Gigi',
  'Dokter Kulit',
  'Dokter THT',
  'Piket Banat',
  'Perawat',
  'Perawat Gigi',
  'Bidan',
  'Analis Lab',
  'Apoteker',
  'Sopir Ambulan',
  'Petugas',
  'Admin',
  'Kabag Klinik Sidogiri',
  'Lainnya',
];

export const SHIFTS: Record<ShiftKey, ShiftDefinition> = {
  Pagi: { s: 7, h: 7, l: '07.00–14.00' },
  Siang: { s: 14, h: 7, l: '14.00–21.00' },
  Malam: { s: 21, h: 10, l: '21.00–07.00' },
  'Sopir Pagi': { s: 7, h: 8, l: '07.00–15.00' },
  'Sopir Sore': { s: 15, h: 8, l: '15.00–23.00' },
  'Petugas Pagi': { s: 7, h: 8, l: '07.00–15.00' },
  'Petugas Sore': { s: 15, h: 8, l: '15.00–23.00' },
  'Petugas Malam': { s: 23, h: 10, l: '23.00–07.00' },
};

const RAW_USERS: ReadonlyArray<readonly [string, string, string]> = [
  ['dr. Taufik', 'Dokter Umum', '14371261'],
  ['dr. Gatot', 'Dokter Umum', '14380205'],
  ['Romly Amd.Kep', 'Perawat', '14391614'],
  ['H. Walid Amd.Kep', 'Perawat', '14422544'],
  ['Darmawan S.Kep., Ns', 'Perawat', '14400045'],
  ['H. Wagino Ali M', 'Perawat', '14401567'],
  ['M. Khoirul Amd.Kep', 'Perawat', '14410739'],
  ["Safiyulloh As'ad S.Kep., Ns", 'Perawat', '14431696'],
  ['Didin Mujahidin Amd.Kep', 'Perawat', '14432312'],
  ['drg. Prasetyo Agung M', 'Dokter Gigi', '14441269'],
  ['M. Mahrus Amd.K.G', 'Dokter Gigi', '14422304'],
  ['drg. Suliono', 'Dokter Gigi', '14401069'],
  ['dr. Prasetyo', 'Dokter THT', '14410995'],
  ['Elis Wahda Sarifa Amd.Kep', 'Perawat', '14390499'],
  ['dr. Asmahani T Sp. DVE', 'Dokter Kulit', '14430328'],
  ['Tutut Amalia Amd.Kep', 'Perawat', '14410637'],
  ['Ahyan Fadly Amd.Kep', 'Perawat', '14430300'],
  ['Setiawan S.D Amd.Kep', 'Perawat', '14400878'],
  ['Erina Purnama S Amd.Kep', 'Perawat', '14401484'],
  ['Dianusvita Amd.Kep', 'Analis Lab', '14421342'],
  ['Apt Yusril Dwi R.S Fram', 'Apoteker', '14421343'],
  ['Misnawar', 'Sopir Ambulan', '14480025'],
  ['Solihan', 'Sopir Ambulan', '14480026'],
  ['Misbahul Munir', 'Petugas', '14480011'],
  ['Rahmatulloh', 'Petugas', '14480012'],
  ['Samsul Arifin', 'Petugas', '14480013'],
  ['Imamul Muttaqin', 'Petugas', '14480014'],
  ['Masykur', 'Petugas', '14480015'],
  ['dr. Ery Ardiana', 'Dokter Umum', '14410477'],
  ['Indah Wijayanti Amd.Keb', 'Bidan', '14410478'],
  ['Muhaimin', 'Admin', '14380768'],
  ['Muhammad Infaqih', 'Admin', '14380760'],
  ['M. Hatta Hamid S.Kep., Ns', 'Kabag Klinik Sidogiri', '14380788'],
];

export const INITIAL_STAFF: StaffMember[] = RAW_USERS.map(([n, r, uid], i) => {
  const fixedShift = FIXED_SHIFTS[uid];
  const isPet = PETUGAS_UIDS.includes(uid);
  const isSh = SHIFT_UIDS.includes(uid);
  const isAdm = ADMIN_UIDS.includes(uid);
  return {
    id: i + 1,
    uid,
    n,
    r,
    order: i + 1,
    isAdmin: isAdm,
    isShift: isSh,
    ...(fixedShift ? { fixedShift } : {}),
    ...(isSh && !fixedShift ? { shiftGroup: isPet ? 'petugas' : 'nurse' } : {}),
    ...(uid === '14380788' ? { aliasUid: '14381218' } : {}),
  };
});

// Official Klinik Pratama Sidogiri bisyarah / gaji per kehadiran (Rp)
export const BISYARAH_BY_UID: Record<string, number> = {
  '14430328': 400000, // dr. Asmahani T Sp.DVE
  '14410995': 200000, // dr. Prasetyo
  '14401069': 200000, // drg. Suliono
  '14441269': 200000, // drg. Prasetyo Agung M
  '14371261': 200000, // dr. Taufik
  '14380205': 200000, // dr. HR. Gatot Trisila
  '14391614': 130000, // Romly Amd.Kep
  '14430300': 130000, // Ahyan Fadly Amd.Kep
  '14422544': 150000, // H. Walid Amd.Kep
  '14400045': 150000, // Darmawan S.Kep.,Ns
  '14401567': 150000, // H. Wagino Ali M
  '14380788': 150000, // M. Hatta Hamid S.Kep.,Ns
  '14410739': 110000, // M. Khoirul Amd.Kep
  '14431696': 110000, // Safiyulloh As'ad S.Kep., Ns
  '14432312': 110000, // Didin Mujahidin Amd.Kep
  '14400878': 110000, // Setiawan S.D Amd.Kep
  '14410477': 150000, // dr. Ery Ardiana
  '14410478': 60000,  // Indah Wijayanti Amd.Keb
  '14410637': 110000, // Tutut Amalia Amd.Kep
  '14401484': 110000, // Erina Purnama S Amd.Kep
  '14390499': 110000, // Elis Wahda S Amd.Kep
  '14422304': 150000, // H. Mahrus Amd.K.G
  '14421342': 80000,  // Dianusvita Amd.A.K
  '14480026': 60000,  // Bpk. Sulhan / Solihan
  '14480025': 60000,  // Misnawar
  '14480012': 60000,  // M. Rohmatullah / Rahmatulloh
  '14480013': 60000,  // M. Samsul Arifin
  '14480015': 60000,  // M. Masykur
  '14480011': 60000,  // Misbahul Munir
  '14480014': 60000,  // Imam Muttaqin / Imamul Muttaqin
  '14421343': 100000, // Apt Yusril Dwi R.S. Farm
};

export function normalizePersonName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export const BISYARAH_BY_NAME: Record<string, number> = {
  [normalizePersonName('dr. Asmahani T Sp.DVE')]: 400000,
  [normalizePersonName('dr. Prasetyo')]: 200000,
  [normalizePersonName('drg. Suliono')]: 200000,
  [normalizePersonName('drg. Prasetyo Agung M')]: 200000,
  [normalizePersonName('dr. Taufik')]: 200000,
  [normalizePersonName('dr. HR. Gatot Trisila')]: 200000,
  [normalizePersonName('dr. Gatot')]: 200000,
  [normalizePersonName('Romly Amd.Kep')]: 130000,
  [normalizePersonName('Ahyan Fadly Amd.Kep')]: 130000,
  [normalizePersonName('H. Walid Amd.Kep')]: 150000,
  [normalizePersonName('Darmawan S.Kep.,Ns')]: 150000,
  [normalizePersonName('H. Wagino Ali M')]: 150000,
  [normalizePersonName('M. Hatta Hamid S.Kep.,Ns')]: 150000,
  [normalizePersonName('M. Khoirul Amd.Kep')]: 110000,
  [normalizePersonName("Safiyulloh As'ad S.Kep., Ns")]: 110000,
  [normalizePersonName('Didin Mujahidin Amd.Kep')]: 110000,
  [normalizePersonName('Setiawan S.D Amd.Kep')]: 110000,
  [normalizePersonName('dr. Ery Ardiana')]: 150000,
  [normalizePersonName('Indah Wijayanti Amd.Keb')]: 60000,
  [normalizePersonName('Tutut Amalia Amd.Kep')]: 110000,
  [normalizePersonName('Erina Purnama S Amd.Kep')]: 110000,
  [normalizePersonName('Elis Wahda S Amd.Kep')]: 110000,
  [normalizePersonName('Elis Wahda Sarifa Amd.Kep')]: 110000,
  [normalizePersonName('H. Mahrus Amd.K.G')]: 150000,
  [normalizePersonName('M. Mahrus Amd.K.G')]: 150000,
  [normalizePersonName('Dianusvita Amd.A.K')]: 80000,
  [normalizePersonName('Dianusvita Amd.Kep')]: 80000,
  [normalizePersonName('Bpk. Sulhan')]: 60000,
  [normalizePersonName('Solihan')]: 60000,
  [normalizePersonName('Misnawar')]: 60000,
  [normalizePersonName('M. ROHMATULLAH')]: 60000,
  [normalizePersonName('Rahmatulloh')]: 60000,
  [normalizePersonName('M. SAMSUL ARIFIN')]: 60000,
  [normalizePersonName('Samsul Arifin')]: 60000,
  [normalizePersonName('M. MASYKUR')]: 60000,
  [normalizePersonName('Masykur')]: 60000,
  [normalizePersonName('MISBAHUL MUNIR')]: 60000,
  [normalizePersonName('IMAM MUTTAQIN')]: 60000,
  [normalizePersonName('Imamul Muttaqin')]: 60000,
  [normalizePersonName('Apt Yusril Dwi R.S. Farm')]: 100000,
  [normalizePersonName('Apt Yusril Dwi R.S Fram')]: 100000,
};

export function getBisyarahRate(uid?: string, name?: string): number {
  if (uid && BISYARAH_BY_UID[uid] !== undefined) {
    return BISYARAH_BY_UID[uid];
  }
  if (uid && LOGIN_ALIAS[uid] && BISYARAH_BY_UID[LOGIN_ALIAS[uid]] !== undefined) {
    return BISYARAH_BY_UID[LOGIN_ALIAS[uid]];
  }
  if (name) {
    const key = normalizePersonName(name);
    if (BISYARAH_BY_NAME[key] !== undefined) {
      return BISYARAH_BY_NAME[key];
    }
  }
  return 0;
}

export function formatRupiah(amount: number): string {
  const safe = Math.round(amount);
  const abs = Math.abs(safe);
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return safe < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

export function getLogMonthKey(log: AttendanceLog): string | null {
  if (log.ts && log.ts > 0) {
    const d = new Date(log.ts);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
  }
  return null;
}

export function formatMonthKeyId(monthKey: string): string {
  const [y, m] = monthKey.split('-');
  const monthIdx = Number(m) - 1;
  if (!y || Number.isNaN(monthIdx) || monthIdx < 0 || monthIdx > 11) {
    return monthKey;
  }
  return `${FULL_MONTH_NAMES_ID[monthIdx]} ${y}`;
}

export function calculateLogDeduction(log: AttendanceLog, ratePerHadir: number): number {
  if (ratePerHadir <= 0 || isIzinLog(log)) return 0;
  const metrics = parseAttendanceMetrics(log);
  if (!metrics.potongBisyarah || metrics.deductibleMinutes <= 0) return 0;
  const shiftHours = log.sh && SHIFTS[log.sh] ? SHIFTS[log.sh].h : 8;
  const shiftMinutes = shiftHours * 60;
  const cappedMinutes = Math.min(metrics.deductibleMinutes, shiftMinutes);
  return Math.round((cappedMinutes / shiftMinutes) * ratePerHadir);
}

export interface BisyarahStaffSummary {
  key: string;
  uid?: string;
  name: string;
  role: string;
  ratePerHadir: number;
  hadirCount: number;
  pulangCount: number;
  izinCount: number;
  requiredMinutes: number;
  actualMinutes: number;
  lateMinutes: number;
  deficitMinutes: number;
  deductibleMinutes: number;
  bisyarahKotor: number;
  potongan: number;
  bisyarahBersih: number;
}

export function buildBisyarahSummary(
  logs: AttendanceLog[],
  staffList: StaffMember[] = [],
  policy: AttendancePolicy = INITIAL_ATTENDANCE_POLICY
): BisyarahStaffSummary[] {
  const effectiveLogs = policy.autoCheckoutEnabled
    ? withVirtualAutoCheckouts(logs, policy)
    : logs;
  const sortedLogs = [...effectiveLogs].sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0));
  const map = new Map<string, BisyarahStaffSummary>();
  const openMasukByKey = new Map<string, AttendanceLog>();
  const staffByUid = new Map<string, StaffMember>();
  for (const s of staffList) staffByUid.set(s.uid, s);

  const ensureEntry = (uid: string | undefined, name: string, role: string): BisyarahStaffSummary => {
    const key = normalizePersonName(name) || uid || 'unknown';
    const existing = map.get(key);
    if (existing) {
      if (!existing.uid && uid) existing.uid = uid;
      if (existing.ratePerHadir === 0) {
        existing.ratePerHadir = getBisyarahRate(uid, name);
      }
      return existing;
    }
    const entry: BisyarahStaffSummary = {
      key,
      uid,
      name,
      role,
      ratePerHadir: getBisyarahRate(uid, name),
      hadirCount: 0,
      pulangCount: 0,
      izinCount: 0,
      requiredMinutes: 0,
      actualMinutes: 0,
      lateMinutes: 0,
      deficitMinutes: 0,
      deductibleMinutes: 0,
      bisyarahKotor: 0,
      potongan: 0,
      bisyarahBersih: 0,
    };
    map.set(key, entry);
    return entry;
  };

  // Seed roster entries that have a configured bisyarah rate
  for (const s of staffList) {
    const rate = getBisyarahRate(s.uid, s.n);
    if (rate > 0) {
      ensureEntry(s.uid, s.n, s.r);
    }
  }

  for (const log of sortedLogs) {
    const entry = ensureEntry(log.uid, log.n, log.r);
    if (isIzinLog(log)) {
      entry.izinCount += 1;
      continue;
    }
    if (log.k === 'Masuk') {
      entry.hadirCount += 1;
      const member = log.uid ? staffByUid.get(log.uid) : undefined;
      entry.requiredMinutes += getRequiredMinutesForLog(log, member);
      openMasukByKey.set(entry.key, log);
    } else if (log.k === 'Pulang') {
      entry.pulangCount += 1;
      const durMatch = (log.st || '').match(
        /Durasi\s+((?:\d+\s*jam(?:\s*\d+\s*menit)?)|(?:\d+\s*menit))/i
      );
      if (durMatch) {
        entry.actualMinutes += parseMinutesFragment(durMatch[1]);
      } else {
        const openMasuk = openMasukByKey.get(entry.key);
        if (openMasuk?.ts && log.ts && log.ts > openMasuk.ts) {
          const diffMin = Math.floor((log.ts - openMasuk.ts) / 60000);
          entry.actualMinutes += Math.min(diffMin, 24 * 60);
        }
      }
      openMasukByKey.delete(entry.key);
    }
    const metrics = parseAttendanceMetrics(log);
    if (metrics.potongBisyarah) {
      entry.lateMinutes += metrics.lateMinutes;
      entry.deficitMinutes += metrics.deficitMinutes;
      entry.deductibleMinutes += metrics.deductibleMinutes;
      entry.potongan += calculateLogDeduction(log, entry.ratePerHadir);
    }
  }

  const rows = Array.from(map.values()).map((row) => {
    const bisyarahKotor = row.hadirCount * row.ratePerHadir;
    const potongan = Math.min(row.potongan, bisyarahKotor);
    const bisyarahBersih = Math.max(0, bisyarahKotor - potongan);
    return { ...row, bisyarahKotor, potongan, bisyarahBersih };
  });

  // Sort staff with activity first, then by name
  rows.sort((a, b) => {
    const aActive = a.hadirCount + a.izinCount > 0 ? 1 : 0;
    const bActive = b.hadirCount + b.izinCount > 0 ? 1 : 0;
    if (aActive !== bActive) return bActive - aActive;
    if (a.bisyarahBersih !== b.bisyarahBersih) return b.bisyarahBersih - a.bisyarahBersih;
    return a.name.localeCompare(b.name, 'id');
  });

  return rows;
}

export const INITIAL_JADWAL_POLI: DaySchedule[] = [
  {
    id: 'senin',
    hari: 'Senin',
    order: 0,
    items: [
      { poli: 'Poli Gigi', dokter: 'H. Mahrus', jam: '09.00–11.00 WIB' },
      { poli: 'Poli THT', dokter: 'dr. Prasetyo', jam: '09.00–11.00 WIB' },
      { poli: 'Poli Spesialis Kulit', dokter: '', jam: 'Kondisional' },
    ],
  },
  {
    id: 'selasa',
    hari: 'Selasa',
    order: 1,
    items: [
      { poli: 'Poli Gigi', dokter: 'H. Mahrus', jam: '09.00–11.00 WIB' },
      { poli: 'Poli THT', dokter: 'dr. Prasetyo', jam: '09.00–11.00 WIB' },
    ],
  },
  {
    id: 'rabu',
    hari: 'Rabu',
    order: 2,
    items: [
      { poli: 'Poli Gigi', dokter: 'dr. Suliono', jam: '12.00–14.00 WIB' },
      { poli: 'Poli THT', dokter: 'dr. Prasetyo', jam: '09.00–11.00 WIB' },
      { poli: 'Poli Optik', dokter: '', jam: '09.00–15.00 WIB' },
    ],
  },
  {
    id: 'kamis',
    hari: 'Kamis',
    order: 3,
    items: [
      { poli: 'Poli Gigi', dokter: 'dr. Agung Prasetyo', jam: '09.00–11.00 WIB' },
      { poli: 'Poli THT', dokter: 'dr. Prasetyo', jam: '09.00–11.00 WIB' },
      { poli: 'Poli Spesialis Kulit', dokter: '', jam: 'Kondisional' },
    ],
  },
  {
    id: 'jumat',
    hari: 'Jumat',
    order: 4,
    items: [{ poli: 'Poli Gigi', dokter: 'dr. Suliono', jam: '12.00–14.00 WIB' }],
  },
  {
    id: 'sabtu',
    hari: 'Sabtu',
    order: 5,
    items: [
      { poli: 'Poli Gigi', dokter: 'dr. Suliono', jam: '12.00–14.00 WIB' },
      { poli: 'Poli THT', dokter: 'dr. Prasetyo', jam: '09.00–11.00 WIB' },
      { poli: 'Poli Optik', dokter: '', jam: '09.00–15.00 WIB' },
    ],
  },
  {
    id: 'ahad',
    hari: 'Ahad',
    order: 6,
    items: [],
    catatan: 'Semua poli libur kecuali Poli Umum & UGD.',
  },
];

export const INITIAL_SERVICE_INFO: ClinicServiceInfo = {
  judul: 'Informasi Pelayanan',
  layanan: 'Ambulance 24 Jam',
  alamat: 'Alamat: Jalan Asrama Putra Pondok Pesantren Sidogiri RT 2 RW 2 Kraton Pasuruan.',
  catatan:
    'Catatan: Pelayanan Spesialis Kulit menyesuaikan ketersediaan dokter spesialis. Harap konfirmasi terlebih dahulu.',
};

export const DAY_NAMES_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

export const MONTH_NAMES_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export const FULL_MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatClock(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}

export function formatDateId(date: Date): string {
  return `${DAY_NAMES_ID[date.getDay()]}, ${date.getDate()} ${MONTH_NAMES_ID[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatFullDateId(date: Date): string {
  return `${DAY_NAMES_ID[date.getDay()]}, ${date.getDate()} ${FULL_MONTH_NAMES_ID[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatLogTime(date: Date): string {
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function formatLogDateOnly(date: Date): string {
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}`;
}

export function isIzinLog(log: AttendanceLog | null | undefined): boolean {
  if (!log) return false;
  return log.k === 'Izin' || log.m === 'Izin' || /^Izin\b/i.test(log.st || '');
}

export function formatDuration(minutes: number): string {
  return `${Math.floor(minutes / 60)} jam ${minutes % 60} menit`;
}

export function formatHoursMinutes(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return m === 0 ? `${h}j` : `${h}j ${m}m`;
}

export function formatDecimalHours(minutes: number): string {
  const safe = Math.max(0, minutes);
  return (safe / 60).toFixed(1);
}

export const HIJRI_MONTH_NAMES_ID: readonly string[] = [
  'Muharram',
  'Safar',
  'Rabiul Awal',
  'Rabiul Akhir',
  'Jumadil Awal',
  'Jumadil Akhir',
  'Rajab',
  'Syaban',
  'Ramadhan',
  'Syawal',
  'Dzulqaidah',
  'Dzulhijjah',
];

function readDefaultHijriOffset(): number {
  try {
    const saved = Number(localStorage.getItem('ks_falak_hijri_offset'));
    return Number.isFinite(saved) && saved >= -2 && saved <= 2 ? saved : 0;
  } catch {
    return 0;
  }
}

function computeEquationOfTimeHours(date: Date): number {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const D = jd - 2451545.0;
  const rad = Math.PI / 180;
  const g = (((357.529 + 0.98560028 * D) % 360) + 360) % 360;
  const q = (((280.459 + 0.98564736 * D) % 360) + 360) % 360;
  const L = (((q + 1.915 * Math.sin(g * rad) + 0.02 * Math.sin(2 * g * rad)) % 360) + 360) % 360;
  const e = 23.439 - 0.00000036 * D;
  const raRaw =
    (Math.atan2(Math.cos(e * rad) * Math.sin(L * rad), Math.cos(L * rad)) * 180) /
    Math.PI /
    15;
  const ra = ((raRaw % 24) + 24) % 24;
  let eqTime = q / 15 - ra;
  if (eqTime > 12) eqTime -= 24;
  if (eqTime < -12) eqTime += 24;
  return eqTime;
}

/**
 * Mengembalikan objek Date yang komponen UTC-nya mewakili Waktu Istiwak (WIS)
 * lokal di Klinik Pratama Sidogiri (True Local Solar Time).
 */
export function getIstiwakDate(date: Date, lng: number = CLINIC_LOCATION.lng): Date {
  const eqTimeHours = computeEquationOfTimeHours(date);
  return new Date(date.getTime() + (lng / 15 + eqTimeHours) * 3600000);
}

export function formatIstiwakClock(date: Date, lng: number = CLINIC_LOCATION.lng): string {
  const wis = getIstiwakDate(date, lng);
  return `${pad2(wis.getUTCHours())}:${pad2(wis.getUTCMinutes())}:${pad2(wis.getUTCSeconds())} WIS`;
}

/**
 * Fallback konversi kalender Gregorian (UTC Y/M/D) ke Hijriyah (tabular Kuwaiti)
 * bila browser/WebView tidak mendukung Intl islamic calendar.
 */
function gregorianToHijriFallback(
  year: number,
  month1: number,
  day: number
): { day: number; month: number; year: number } {
  let y = year;
  let m = month1;
  if (m < 3) {
    y -= 1;
    m += 12;
  }
  let a = Math.floor(y / 100);
  let b = 2 - a + Math.floor(a / 4);
  if (y < 1583) b = 0;
  if (y === 1582 && (m > 10 || (m === 10 && day > 4))) b = -10;
  const jd =
    Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524;

  const epochAstro = 1948084;
  const iyear = 10631 / 30;
  const shift1 = 8.01 / 60;
  let z = jd - epochAstro;
  const cyc = Math.floor(z / 10631);
  z -= 10631 * cyc;
  const j = Math.floor((z - shift1) / iyear);
  const iy = 30 * cyc + j;
  z -= Math.floor(j * iyear + shift1);
  let im = Math.floor((z + 28.5001) / 29.5);
  if (im === 13) im = 12;
  const id = Math.max(1, z - Math.floor(29.5001 * im - 29));
  return { day: id, month: im, year: iy };
}

function getEffectiveHijriAnchorUtc(
  date: Date,
  offsetDays: number,
  applyIstiwakRollover = true
): { anchor: Date; dayOfWeek: number } {
  const wis = applyIstiwakRollover
    ? new Date(getIstiwakDate(date).getTime() + 6 * 3600000) // 18:00 WIS -> 00:00 hari berikutnya
    : getIstiwakDate(date);
  const y = wis.getUTCFullYear();
  const m = wis.getUTCMonth();
  const d = wis.getUTCDate() + offsetDays;
  const anchor = new Date(Date.UTC(y, m, d, 12, 0, 0));
  return { anchor, dayOfWeek: anchor.getUTCDay() };
}

function parseNumericInt(val: string | undefined): number {
  if (!val) return NaN;
  const digits = val.replace(/\D/g, '');
  return digits ? parseInt(digits, 10) : NaN;
}

export function getHijriParts(
  date: Date,
  offsetDays?: number,
  applyIstiwakRollover = true
): { day: string; month: string; year: string; monthNum: number; dayOfWeek: number } {
  const effectiveOffset = typeof offsetDays === 'number' ? offsetDays : readDefaultHijriOffset();
  const { anchor, dayOfWeek } = getEffectiveHijriAnchorUtc(
    date,
    effectiveOffset,
    applyIstiwakRollover
  );

  const locales = ['en-u-ca-islamic-umalqura', 'en-u-ca-islamic'];
  for (const loc of locales) {
    try {
      const formatter = new Intl.DateTimeFormat(loc, {
        day: 'numeric',
        month: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      });
      const parts = formatter.formatToParts(anchor);
      const dayNum = parseNumericInt(parts.find((p) => p.type === 'day')?.value);
      const monthNum = parseNumericInt(parts.find((p) => p.type === 'month')?.value);
      const yearNum = parseNumericInt(parts.find((p) => p.type === 'year')?.value);
      if (
        dayNum >= 1 &&
        dayNum <= 30 &&
        monthNum >= 1 &&
        monthNum <= 12 &&
        yearNum >= 1300 &&
        yearNum <= 1600
      ) {
        return {
          day: String(dayNum),
          month: HIJRI_MONTH_NAMES_ID[monthNum - 1],
          year: String(yearNum),
          monthNum,
          dayOfWeek,
        };
      }
    } catch {
      // try next locale / fallback
    }
  }

  const fb = gregorianToHijriFallback(
    anchor.getUTCFullYear(),
    anchor.getUTCMonth() + 1,
    anchor.getUTCDate()
  );
  return {
    day: String(fb.day),
    month: HIJRI_MONTH_NAMES_ID[Math.max(0, Math.min(11, fb.month - 1))],
    year: String(fb.year),
    monthNum: fb.month,
    dayOfWeek,
  };
}

export function formatHijriShortId(date: Date, offsetDays?: number): string {
  const parts = getHijriParts(date, offsetDays, true);
  return `${parts.day} ${parts.month} ${parts.year} H`;
}

export function formatHijriMonthId(monthKey: string, offsetDays?: number): string {
  const match = monthKey.match(/^(\d{4})-(\d{2})$/);
  if (!match) return '';
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const start = getHijriParts(new Date(year, monthIdx, 1, 12, 0, 0), offsetDays, false);
  const lastDay = new Date(year, monthIdx + 1, 0).getDate();
  const end = getHijriParts(new Date(year, monthIdx, lastDay, 12, 0, 0), offsetDays, false);
  if (start.month === end.month && start.year === end.year) {
    return `${start.month} ${start.year} H`;
  }
  if (start.year === end.year) {
    return `${start.month}–${end.month} ${start.year} H`;
  }
  return `${start.month} ${start.year}–${end.month} ${end.year} H`;
}

export function formatHijriDateId(date: Date, offsetDays?: number): string {
  const parts = getHijriParts(date, offsetDays, true);
  const dayName = parts.dayOfWeek === 0 ? 'AHAD' : DAY_NAMES_ID[parts.dayOfWeek].toUpperCase();
  return `${dayName}, ${parts.day} ${parts.month} ${parts.year} H`;
}

export function formatLateMinutes(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  if (safe < 60) return `${safe} menit`;
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return m === 0 ? `${h} jam` : `${h} jam ${m} menit`;
}

export function isDeductionShift(shift?: ShiftKey): boolean {
  if (!shift) return false;
  return Boolean(SHIFTS[shift]);
}

export function isSameLocalDate(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function isOvernightShift(shift?: ShiftKey): boolean {
  return shift === 'Malam' || shift === 'Petugas Malam';
}

export function isActiveOpenCheckIn(
  lastLog: AttendanceLog | null,
  nowMs: number = Date.now()
): boolean {
  if (!lastLog || isIzinLog(lastLog) || lastLog.k !== 'Masuk' || !lastLog.ts) return false;
  const ageMs = nowMs - lastLog.ts;
  if (ageMs < 0 || ageMs >= SHIFT_OPEN_MAX_AGE_MS) return false;
  if (isOvernightShift(lastLog.sh)) {
    return true;
  }
  return isSameLocalDate(new Date(lastLog.ts), new Date(nowMs));
}

export function isForgottenOpenCheckIn(
  log: AttendanceLog | null,
  nowMs: number = Date.now()
): boolean {
  if (!log || isIzinLog(log) || log.k !== 'Masuk' || !log.ts) return false;
  if (log.ts >= nowMs) return false;
  return !isActiveOpenCheckIn(log, nowMs);
}

export function buildAutoCheckoutLog(
  openMasuk: AttendanceLog,
  policy: AttendancePolicy = INITIAL_ATTENDANCE_POLICY,
  options?: { virtualId?: string; referenceTs?: number }
): AttendanceLog {
  const masukTs = openMasuk.ts ?? Date.now();
  const masukDate = new Date(masukTs);
  const penaltyMin = Math.max(0, Math.round(policy.noCheckoutPenaltyMinutes));
  const requiredHours = openMasuk.sh && SHIFTS[openMasuk.sh] ? SHIFTS[openMasuk.sh].h : 8;
  const requiredMin = requiredHours * 60;
  const eligibleForDeduction = Boolean(openMasuk.sh && isDeductionShift(openMasuk.sh));
  const appliedPenaltyMin = eligibleForDeduction ? penaltyMin : 0;
  const effectiveDurationMin = Math.max(0, requiredMin - appliedPenaltyMin);

  let autoTs = masukTs + effectiveDurationMin * 60000;
  if (!isOvernightShift(openMasuk.sh)) {
    const endOfDay = new Date(
      masukDate.getFullYear(),
      masukDate.getMonth(),
      masukDate.getDate(),
      23,
      59,
      0,
      0
    ).getTime();
    if (autoTs > endOfDay) autoTs = endOfDay;
  }
  if (options?.referenceTs && autoTs >= options.referenceTs) {
    autoTs = Math.max(masukTs + 60000, options.referenceTs - 60000);
  }
  if (autoTs <= masukTs) autoTs = masukTs + 60000;

  const durationText = formatDuration(effectiveDurationMin);
  const penaltyText = formatLateMinutes(appliedPenaltyMin);
  const statusText = eligibleForDeduction
    ? appliedPenaltyMin > 0
      ? `Otomatis pulang · Tidak absen pulang · Durasi ${durationText} · Kurang ${penaltyText} (potong bisyarah)`
      : `Otomatis pulang · Tidak absen pulang · Durasi ${durationText}`
    : `Otomatis pulang · Tidak absen pulang · Durasi ${durationText}`;

  return {
    ...(options?.virtualId ? { id: options.virtualId } : {}),
    uid: openMasuk.uid,
    ts: autoTs,
    w: formatLogTime(new Date(autoTs)),
    n: openMasuk.n,
    r: openMasuk.r,
    k: 'Pulang',
    m: 'Otomatis',
    st: statusText,
    ...(openMasuk.sh ? { sh: openMasuk.sh } : {}),
  };
}

export function withVirtualAutoCheckouts(
  logs: AttendanceLog[],
  policy: AttendancePolicy = INITIAL_ATTENDANCE_POLICY,
  nowMs: number = Date.now()
): AttendanceLog[] {
  if (!policy.autoCheckoutEnabled || logs.length === 0) return logs;

  const sorted = [...logs].sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0));
  const openByPerson = new Map<string, AttendanceLog>();
  const output: AttendanceLog[] = [];

  for (const log of sorted) {
    const personKey = normalizePersonName(log.n) || log.uid || 'unknown';
    const open = openByPerson.get(personKey);

    if (log.k === 'Masuk' && !isIzinLog(log)) {
      if (open && open.ts && log.ts && log.ts > open.ts) {
        output.push(
          buildAutoCheckoutLog(open, policy, {
            virtualId: `auto-${personKey}-${open.ts}`,
            referenceTs: log.ts,
          })
        );
      }
      openByPerson.set(personKey, log);
      output.push(log);
    } else if (log.k === 'Pulang') {
      if (open) {
        openByPerson.delete(personKey);
      }
      output.push(log);
    } else {
      output.push(log);
    }
  }

  // Close any remaining unclosed past-day check-ins relative to nowMs
  for (const [personKey, open] of openByPerson.entries()) {
    if (isForgottenOpenCheckIn(open, nowMs) && open.ts) {
      output.push(
        buildAutoCheckoutLog(open, policy, {
          virtualId: `auto-${personKey}-${open.ts}`,
          referenceTs: nowMs,
        })
      );
    }
  }

  output.sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0));
  return output;
}

function parseMinutesFragment(fragment: string): number {
  const hmMatch = fragment.match(/(\d+)\s*jam\s*(\d+)\s*menit/i);
  if (hmMatch) {
    return Number(hmMatch[1]) * 60 + Number(hmMatch[2]);
  }
  const hMatch = fragment.match(/(\d+)\s*jam/i);
  if (hMatch) {
    return Number(hMatch[1]) * 60;
  }
  const mMatch = fragment.match(/(\d+)\s*menit/i);
  if (mMatch) {
    return Number(mMatch[1]);
  }
  return 0;
}

export interface ParsedAttendanceMetrics {
  lateMinutes: number;
  deficitMinutes: number;
  totalMinutes: number;
  isDeductionEligible: boolean;
  potongBisyarah: boolean;
  deductibleMinutes: number;
}

export function parseAttendanceMetrics(log: AttendanceLog): ParsedAttendanceMetrics {
  if (isIzinLog(log)) {
    return {
      lateMinutes: 0,
      deficitMinutes: 0,
      totalMinutes: 0,
      isDeductionEligible: false,
      potongBisyarah: false,
      deductibleMinutes: 0,
    };
  }
  const text = log.st || '';
  const lateSeg = text.match(/Telat\s+((?:\d+\s*jam(?:\s*\d+\s*menit)?)|(?:\d+\s*menit))/i);
  const deficitSeg = text.match(/Kurang\s+((?:\d+\s*jam(?:\s*\d+\s*menit)?)|(?:\d+\s*menit))/i);

  const lateMinutes = lateSeg ? parseMinutesFragment(lateSeg[1]) : 0;
  const deficitMinutes = deficitSeg ? parseMinutesFragment(deficitSeg[1]) : 0;
  const totalMinutes = lateMinutes + deficitMinutes;

  const hasPotongFlag = /potong bisyarah|potong gaji/i.test(text);
  const hasTidakMengurangiFlag = /tidak mengurangi/i.test(text);
  const isDeductionEligible = log.sh
    ? isDeductionShift(log.sh)
    : hasPotongFlag && !hasTidakMengurangiFlag;

  const potongBisyarah = Boolean(
    hasPotongFlag || (!hasTidakMengurangiFlag && isDeductionEligible && totalMinutes > 0)
  );

  return {
    lateMinutes,
    deficitMinutes,
    totalMinutes,
    isDeductionEligible,
    potongBisyarah,
    deductibleMinutes: potongBisyarah ? totalMinutes : 0,
  };
}

/**
 * Strips legacy "tidak mengurangi" / "tidak mengurangi bisyarah" markers from displayed
 * status text (including older logs loaded from Firestore) while preserving all
 * "potong bisyarah" labels verbatim.
 */
export function formatStatusDisplay(status: string | undefined | null): string {
  return (status || '')
    .replace(/\s*\(\s*tidak mengurangi(?:\s+bisyarah)?\s*\)/gi, '')
    .replace(/\s*·\s*tidak mengurangi(?:\s+bisyarah)?/gi, '')
    .replace(/\s*-\s*tidak mengurangi(?:\s+bisyarah)?/gi, '')
    .replace(/\s+tidak mengurangi(?:\s+bisyarah)?/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function isAdmin(user: StaffMember | null): boolean {
  if (!user) return false;
  if (typeof user.isAdmin === 'boolean') return user.isAdmin;
  return ADMIN_UIDS.includes(user.uid);
}

export function getFixedShift(user: StaffMember | null): ShiftKey | undefined {
  if (!user) return undefined;
  return user.fixedShift ?? FIXED_SHIFTS[user.uid];
}

export function isShiftStaff(user: StaffMember | null): boolean {
  if (!user) return false;
  if (typeof user.isShift === 'boolean') return user.isShift;
  return SHIFT_UIDS.includes(user.uid);
}

export function isPetugasStaff(user: StaffMember | null): boolean {
  if (!user) return false;
  if (user.shiftGroup) return user.shiftGroup === 'petugas';
  return PETUGAS_UIDS.includes(user.uid);
}

export function getShiftOptionsForUser(user: StaffMember): readonly ShiftKey[] {
  return isPetugasStaff(user) ? PETUGAS_SHIFTS : NURSE_SHIFTS;
}

export function getShiftDeltaMinutes(date: Date, shift: ShiftKey): number {
  const nowMin = date.getHours() * 60 + date.getMinutes();
  return ((nowMin - SHIFTS[shift].s * 60 + 2160) % 1440) - 720;
}

export function detectAutoShift(user: StaffMember, date = new Date()): ShiftKey | null {
  const options = getShiftOptionsForUser(user);
  for (const key of options) {
    const delta = getShiftDeltaMinutes(date, key);
    if (delta >= -120 && delta <= 240) {
      return key;
    }
  }
  return null;
}

export function isWarningStatus(status: string): boolean {
  return /Telat|Terlambat|Kurang/i.test(status);
}

export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const uaData = (navigator as Navigator & { userAgentData?: { mobile?: boolean } })
    .userAgentData;
  if (typeof uaData?.mobile === 'boolean') {
    return uaData.mobile;
  }
  const ua = navigator.userAgent || '';
  if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua)) {
    return true;
  }
  // iPadOS 13+ may report a desktop Macintosh userAgent with multi-touch support
  if (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) {
    return true;
  }
  return false;
}

export function ensureRequiredAdmins(list: StaffMember[]): StaffMember[] {
  const next = [...list];
  const existingUids = new Set(next.map((s) => s.uid));
  const requiredAdmins = INITIAL_STAFF.filter((s) => ADMIN_UIDS.includes(s.uid));
  let maxId = next.reduce((m, s) => Math.max(m, s.id ?? 0, s.order ?? 0), 0);
  for (const adm of requiredAdmins) {
    if (!existingUids.has(adm.uid)) {
      maxId += 1;
      next.push({
        ...adm,
        id: maxId,
        order: maxId,
        isAdmin: true,
      });
    }
  }
  return next.map((s) =>
    ADMIN_UIDS.includes(s.uid) ? { ...s, isAdmin: true } : s
  );
}

export function loadStoredStaff(): StaffMember[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.staff);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return ensureRequiredAdmins(
          parsed.map((s: StaffMember, idx: number) => {
            const enforcedFixed = FIXED_SHIFTS[s.uid] ?? s.fixedShift;
            const enforcedPetugas = PETUGAS_UIDS.includes(s.uid);
            const enforcedShift =
              SHIFT_UIDS.includes(s.uid) || Boolean(enforcedFixed) || Boolean(s.isShift);
            return {
              ...s,
              id: typeof s.id === 'number' ? s.id : idx + 1,
              order: typeof s.order === 'number' ? s.order : idx + 1,
              isAdmin: typeof s.isAdmin === 'boolean' ? s.isAdmin : ADMIN_UIDS.includes(s.uid),
              isShift: enforcedShift,
              fixedShift: enforcedFixed,
              shiftGroup: enforcedPetugas
                ? 'petugas'
                : s.shiftGroup ??
                  (enforcedShift && !enforcedFixed ? 'nurse' : undefined),
              aliasUid: s.aliasUid ?? (s.uid === '14380788' ? '14381218' : undefined),
            };
          })
        );
      }
    }
  } catch {
    // fallback to initial list
  }
  return INITIAL_STAFF;
}

export function loadStoredLogs(): AttendanceLog[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.logs);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function loadStoredSchedule(): DaySchedule[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.schedule);
    if (!raw) return INITIAL_JADWAL_POLI;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_JADWAL_POLI;
  } catch {
    return INITIAL_JADWAL_POLI;
  }
}

export function loadStoredServiceInfo(): ClinicServiceInfo {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.serviceInfo);
    if (!raw) return INITIAL_SERVICE_INFO;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed.judul === 'string' ? parsed : INITIAL_SERVICE_INFO;
  } catch {
    return INITIAL_SERVICE_INFO;
  }
}

export function normalizeLocationSettings(raw: unknown): LocationSettings {
  if (!raw || typeof raw !== 'object') return INITIAL_LOCATION_SETTINGS;
  const obj = raw as Partial<LocationSettings>;
  const lat = Number(obj.lat);
  const lng = Number(obj.lng);
  const radius = Number(obj.radiusMeters);
  const maxAcc = Number(obj.maxAccuracyMeters);
  return {
    lat: Number.isFinite(lat) && lat >= -90 && lat <= 90 ? lat : CLINIC_LOCATION.lat,
    lng: Number.isFinite(lng) && lng >= -180 && lng <= 180 ? lng : CLINIC_LOCATION.lng,
    radiusMeters:
      Number.isFinite(radius) && radius >= 1 && radius <= 100000
        ? Math.round(radius)
        : CLINIC_LOCATION.radiusMeters,
    maxAccuracyMeters:
      Number.isFinite(maxAcc) && maxAcc >= 1 && maxAcc <= 10000
        ? Math.round(maxAcc)
        : CLINIC_LOCATION.maxAccuracyMeters,
    enabled: Boolean(obj.enabled),
    allowDesktopNoGps:
      typeof obj.allowDesktopNoGps === 'boolean' ? obj.allowDesktopNoGps : true,
  };
}

export function loadStoredLocationSettings(): LocationSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.locationSettings);
    if (!raw) return INITIAL_LOCATION_SETTINGS;
    return normalizeLocationSettings(JSON.parse(raw));
  } catch {
    return INITIAL_LOCATION_SETTINGS;
  }
}

export function saveStoredLocationSettings(settings: LocationSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.locationSettings, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function normalizeLocationPoint(id: string, name: string, raw: unknown): LocationPoint | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<LocationPoint>;
  const lat = Number(obj.lat);
  const lng = Number(obj.lng);
  const radius = Number(obj.radiusMeters);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) return null;
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) return null;
  const safeRadius =
    Number.isFinite(radius) && radius >= 1 && radius <= 100000
      ? Math.round(radius)
      : CLINIC_LOCATION.radiusMeters;
  return {
    id,
    name: (name || 'Titik Lokasi').trim().slice(0, 80),
    lat: Number(lat.toFixed(7)),
    lng: Number(lng.toFixed(7)),
    radiusMeters: safeRadius,
    active: obj.active !== false,
  };
}

export function loadStoredLocationPoints(): LocationPoint[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.locationPoints);
    if (!raw) return INITIAL_LOCATION_POINTS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.filter((p): p is LocationPoint => Boolean(p && p.id && p.active !== false));
    }
  } catch {
    // fallback below
  }
  return INITIAL_LOCATION_POINTS;
}

export function saveStoredLocationPoints(points: LocationPoint[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.locationPoints, JSON.stringify(points));
  } catch {
    // ignore storage quota errors
  }
}

export function loadStoredStaffLocations(): StaffLocationMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.staffLocations);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as StaffLocationMap) : {};
  } catch {
    return {};
  }
}

export function saveStoredStaffLocations(map: StaffLocationMap): void {
  try {
    localStorage.setItem(STORAGE_KEYS.staffLocations, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function normalizeAttendancePolicy(raw: unknown): AttendancePolicy {
  if (!raw || typeof raw !== 'object') {
    return {
      autoCheckoutEnabled: INITIAL_ATTENDANCE_POLICY.autoCheckoutEnabled,
      noCheckoutPenaltyMinutes: INITIAL_ATTENDANCE_POLICY.noCheckoutPenaltyMinutes,
      exemptUids: [...DEFAULT_GPS_EXEMPT_UIDS],
    };
  }
  const obj = raw as Partial<AttendancePolicy>;
  const penalty = Number(obj.noCheckoutPenaltyMinutes);
  const rawExempt = Array.isArray(obj.exemptUids)
    ? obj.exemptUids
        .map((x) => String(x).trim())
        .filter(Boolean)
    : [...DEFAULT_GPS_EXEMPT_UIDS];

  return {
    autoCheckoutEnabled:
      typeof obj.autoCheckoutEnabled === 'boolean'
        ? obj.autoCheckoutEnabled
        : INITIAL_ATTENDANCE_POLICY.autoCheckoutEnabled,
    noCheckoutPenaltyMinutes:
      Number.isFinite(penalty) && penalty >= 0 && penalty <= 480
        ? Math.round(penalty)
        : INITIAL_ATTENDANCE_POLICY.noCheckoutPenaltyMinutes,
    exemptUids: Array.from(new Set(rawExempt)),
  };
}

export function loadStoredAttendancePolicy(): AttendancePolicy {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.attendancePolicy);
    if (!raw) return normalizeAttendancePolicy(INITIAL_ATTENDANCE_POLICY);
    return normalizeAttendancePolicy(JSON.parse(raw));
  } catch {
    return normalizeAttendancePolicy(INITIAL_ATTENDANCE_POLICY);
  }
}

export function saveStoredAttendancePolicy(policy: AttendancePolicy): void {
  try {
    localStorage.setItem(
      STORAGE_KEYS.attendancePolicy,
      JSON.stringify(normalizeAttendancePolicy(policy))
    );
  } catch {
    // ignore storage quota errors
  }
}

export function isGpsExemptUser(
  user: Pick<StaffMember, 'uid' | 'aliasUid'> | null | undefined,
  policy: AttendancePolicy = INITIAL_ATTENDANCE_POLICY
): boolean {
  if (!user) return false;
  if (policy.exemptUids.includes(user.uid)) return true;
  if (user.aliasUid && policy.exemptUids.includes(user.aliasUid)) return true;
  return false;
}

export function getAllowedLocationsForStaff(
  uid: string,
  points: LocationPoint[],
  assignments: StaffLocationMap,
  fallback: LocationSettings
): LocationPoint[] {
  const minRadius = CUSTOM_RADIUS_BY_UID[uid] ?? 0;
  const applyCustomRadius = (list: LocationPoint[]): LocationPoint[] =>
    minRadius > 0
      ? list.map((p) => ({
          ...p,
          radiusMeters: Math.max(p.radiusMeters, minRadius),
        }))
      : list;

  const activePoints = points.filter((p) => p.active);
  const assignedIds = assignments[uid] ?? [];
  if (assignedIds.length > 0 && activePoints.length > 0) {
    const allowed = activePoints.filter((p) => assignedIds.includes(p.id));
    if (allowed.length > 0) return applyCustomRadius(allowed);
  }
  if (activePoints.length > 0) return applyCustomRadius(activePoints);
  return applyCustomRadius([
    {
      id: 'utama',
      name: 'Klinik Pratama Sidogiri',
      lat: fallback.lat,
      lng: fallback.lng,
      radiusMeters: fallback.radiusMeters,
      active: true,
    },
  ]);
}

export async function checkLocationRadius(
  cfg: LocationSettings,
  allowedPoints?: LocationPoint[],
  actionLabel: 'masuk' | 'pulang' = 'masuk'
): Promise<{ ok: true; matchedPoint?: LocationPoint } | { ok: false; message: string }> {
  if (!cfg.enabled) return { ok: true };
  if (cfg.allowDesktopNoGps && !isMobileDevice()) return { ok: true };
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return {
      ok: false,
      message:
        'Perangkat ini tidak mendukung GPS/lokasi. Aktifkan lokasi atau hubungi Admin untuk menyesuaikan radius.',
    };
  }

  const targets =
    allowedPoints && allowedPoints.length > 0
      ? allowedPoints
      : [
          {
            id: 'utama',
            name: 'Klinik Pratama Sidogiri',
            lat: cfg.lat,
            lng: cfg.lng,
            radiusMeters: cfg.radiusMeters,
            active: true,
          },
        ];

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        if (accuracy > cfg.maxAccuracyMeters) {
          resolve({
            ok: false,
            message: `Sinyal GPS kurang akurat (±${Math.round(accuracy)} m, maks. ${cfg.maxAccuracyMeters} m). Pindah ke area terbuka lalu coba lagi.`,
          });
          return;
        }

        const distances: Array<{ point: LocationPoint; distance: number }> = [];
        for (const pt of targets) {
          const d = calculateDistanceMeters(latitude, longitude, pt.lat, pt.lng);
          if (d <= pt.radiusMeters) {
            resolve({ ok: true, matchedPoint: pt });
            return;
          }
          distances.push({ point: pt, distance: d });
        }

        distances.sort((a, b) => a.distance - b.distance);
        const nearest = distances[0];
        const nearestDist = Math.round(nearest.distance);
        const remaining = Math.max(1, Math.round(nearest.distance - nearest.point.radiusMeters));
        const othersText =
          distances.length > 1
            ? ` Lokasi lain yang diizinkan: ${distances
                .slice(1, 4)
                .map(
                  (item) =>
                    `${item.point.name} (${Math.round(item.distance)} m, radius ${item.point.radiusMeters} m)`
                )
                .join(' · ')}.`
            : '';

        resolve({
          ok: false,
          message: `Absen ${actionLabel} ditolak — Anda berada di luar radius lokasi. Jarak Anda saat ini ${nearestDist} m dari ${nearest.point.name} (batas radius ${nearest.point.radiusMeters} m, perlu mendekat sekitar ${remaining} m lagi). Silakan masuk ke gerbang klinik lalu coba absen ${actionLabel} kembali.${othersText}`,
        });
      },
      (err) => {
        const msg =
          err.code === err.PERMISSION_DENIED
            ? `Absen ${actionLabel} ditolak — izin lokasi ditolak. Aktifkan izin lokasi di HP/browser lalu masuk ke gerbang klinik untuk absen.`
            : `Absen ${actionLabel} ditolak — gagal membaca lokasi GPS. Aktifkan GPS HP lalu masuk ke gerbang klinik dan coba kembali.`;
        resolve({ ok: false, message: msg });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
    );
  });
}

export function saveStoredStaff(staff: StaffMember[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.staff, JSON.stringify(staff));
  } catch {
    // ignore storage quota errors
  }
}

export function saveStoredLogs(logs: AttendanceLog[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.logs, JSON.stringify(logs));
  } catch {
    // ignore storage quota errors
  }
}

export function saveStoredSchedule(schedule: DaySchedule[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.schedule, JSON.stringify(schedule));
  } catch {
    // ignore storage quota errors
  }
}

export function saveStoredServiceInfo(info: ClinicServiceInfo): void {
  try {
    localStorage.setItem(STORAGE_KEYS.serviceInfo, JSON.stringify(info));
  } catch {
    // ignore storage quota errors
  }
}

export function exportLogsToCsv(
  logs: AttendanceLog[],
  labelSuffix?: string,
  hijriOffsetDays?: number
): void {
  const header = [
    'Waktu',
    'Tanggal Hijriyah',
    'Nama',
    'Jabatan',
    'Jenis',
    'Shift',
    'Metode',
    'Bisyarah / Hadir (Rp)',
    'Telat (Menit)',
    'Kurang (Menit)',
    'Potong Bisyarah',
    'Nominal Potongan (Rp)',
    'Status',
  ];
  const escapeCsv = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
  const rows = logs.map((l) => {
    const m = parseAttendanceMetrics(l);
    const rate = getBisyarahRate(l.uid, l.n);
    const potongan = calculateLogDeduction(l, rate);
    const hijriStr = l.ts ? formatHijriShortId(new Date(l.ts), hijriOffsetDays) : '-';
    return [
      l.w,
      hijriStr,
      l.n,
      l.r,
      l.k,
      l.sh ?? '-',
      isIzinLog(l) ? 'Tanpa jam' : l.m,
      rate,
      m.lateMinutes,
      m.deficitMinutes,
      m.potongBisyarah ? 'Ya' : 'Tidak',
      potongan,
      formatStatusDisplay(l.st),
    ]
      .map(escapeCsv)
      .join(',');
  });
  const csv = [header.join(','), ...rows].join('\r\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const now = new Date();
  const suffix = labelSuffix ? `-${labelSuffix}` : '';
  a.href = url;
  a.download = `rekap-absensi-sidogiri${suffix}-${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export interface ScheduleQuotaLookupItem {
  dailyLabel: string;
  monthlyMinutes: number;
  monthlyDays: number;
}

export function exportLogsToExcel(
  logs: AttendanceLog[],
  staffList: StaffMember[] = [],
  periodLabel = 'Semua Periode',
  policy: AttendancePolicy = INITIAL_ATTENDANCE_POLICY,
  scheduleQuotaMap?: Record<string, ScheduleQuotaLookupItem>,
  hijriOffsetDays?: number
): void {
  const now = new Date();
  const effectiveLogs = policy.autoCheckoutEnabled
    ? withVirtualAutoCheckouts(logs, policy)
    : logs;

  const payrollRows = buildBisyarahSummary(effectiveLogs, staffList, policy);
  const payrollHeader = [
    'No',
    'Nama',
    'Jabatan',
    'Bisyarah / Hadir (Rp)',
    'Hadir',
    'Izin',
    'Wajib Piket / Hari',
    'Hari Jadwal / Bulan',
    'Wajib Piket / Bulan (Jam)',
    'Wajib dari Hadir (Jam)',
    'Jam Piket Aktual (Jam)',
    'Bisyarah Kotor (Rp)',
    'Menit Kena Potong',
    'Potongan Bisyarah (Rp)',
    'Bisyarah Bersih (Rp)',
  ];
  let totalHadir = 0;
  let totalIzin = 0;
  let totalMonthlySchedMin = 0;
  let totalRequiredMin = 0;
  let totalActualMin = 0;
  let totalKotor = 0;
  let totalPotongan = 0;
  let totalBersih = 0;
  let totalDeductMin = 0;

  const payrollData = payrollRows.map((row, idx) => {
    const quota =
      (row.uid ? scheduleQuotaMap?.[row.uid] : undefined) ??
      scheduleQuotaMap?.[row.key];
    const monthlySchedMin = quota?.monthlyMinutes ?? 0;
    const monthlySchedDays = quota?.monthlyDays ?? 0;
    totalHadir += row.hadirCount;
    totalIzin += row.izinCount;
    totalMonthlySchedMin += monthlySchedMin;
    totalRequiredMin += row.requiredMinutes;
    totalActualMin += row.actualMinutes;
    totalKotor += row.bisyarahKotor;
    totalPotongan += row.potongan;
    totalBersih += row.bisyarahBersih;
    totalDeductMin += row.deductibleMinutes;
    return [
      idx + 1,
      row.name,
      row.role,
      row.ratePerHadir,
      row.hadirCount,
      row.izinCount,
      quota?.dailyLabel ?? '—',
      monthlySchedDays,
      Number((monthlySchedMin / 60).toFixed(2)),
      Number((row.requiredMinutes / 60).toFixed(2)),
      Number((row.actualMinutes / 60).toFixed(2)),
      row.bisyarahKotor,
      row.deductibleMinutes,
      row.potongan,
      row.bisyarahBersih,
    ];
  });
  payrollData.push([
    '',
    'TOTAL KESELURUHAN',
    '',
    '',
    totalHadir,
    totalIzin,
    '—',
    '',
    Number((totalMonthlySchedMin / 60).toFixed(2)),
    Number((totalRequiredMin / 60).toFixed(2)),
    Number((totalActualMin / 60).toFixed(2)),
    totalKotor,
    totalDeductMin,
    totalPotongan,
    totalBersih,
  ]);

  const payrollSheet = XLSX.utils.aoa_to_sheet([payrollHeader, ...payrollData]);
  payrollSheet['!cols'] = [
    { wch: 6 },
    { wch: 30 },
    { wch: 22 },
    { wch: 20 },
    { wch: 9 },
    { wch: 9 },
    { wch: 16 },
    { wch: 16 },
    { wch: 20 },
    { wch: 18 },
    { wch: 18 },
    { wch: 20 },
    { wch: 18 },
    { wch: 22 },
    { wch: 22 },
  ];

  const header = [
    'No',
    'Waktu',
    'Tanggal Hijriyah',
    'Nama',
    'Jabatan',
    'Jenis',
    'Shift',
    'Metode',
    'Bisyarah / Hadir (Rp)',
    'Telat (Menit)',
    'Kurang (Menit)',
    'Potong Bisyarah',
    'Nominal Potongan (Rp)',
    'Status',
  ];
  const dataRows = effectiveLogs.map((l, idx) => {
    const m = parseAttendanceMetrics(l);
    const rate = getBisyarahRate(l.uid, l.n);
    const potongan = calculateLogDeduction(l, rate);
    const hijriStr = l.ts ? formatHijriShortId(new Date(l.ts), hijriOffsetDays) : '-';
    return [
      idx + 1,
      l.w,
      hijriStr,
      l.n,
      l.r,
      l.k,
      l.sh ?? '-',
      isIzinLog(l) ? 'Tanpa jam' : l.m,
      rate,
      m.lateMinutes,
      m.deficitMinutes,
      m.potongBisyarah ? 'Ya' : 'Tidak',
      potongan,
      formatStatusDisplay(l.st),
    ];
  });

  const detailSheet = XLSX.utils.aoa_to_sheet([header, ...dataRows]);
  detailSheet['!cols'] = [
    { wch: 6 },
    { wch: 15 },
    { wch: 22 },
    { wch: 28 },
    { wch: 22 },
    { wch: 10 },
    { wch: 16 },
    { wch: 15 },
    { wch: 20 },
    { wch: 14 },
    { wch: 15 },
    { wch: 16 },
    { wch: 22 },
    { wch: 44 },
  ];

  let masuk = 0;
  let pulang = 0;
  let izin = 0;
  let potongCount = 0;
  let totalDeductibleMinutes = 0;
  for (const l of effectiveLogs) {
    if (isIzinLog(l)) {
      izin += 1;
    } else if (l.k === 'Masuk') {
      masuk += 1;
    } else if (l.k === 'Pulang') {
      pulang += 1;
    }
    const m = parseAttendanceMetrics(l);
    if (m.potongBisyarah) {
      potongCount += 1;
      totalDeductibleMinutes += m.deductibleMinutes;
    }
  }

  const summarySheet = XLSX.utils.aoa_to_sheet([
    ['Keterangan', 'Nilai'],
    ['Klinik', 'Klinik Pratama Sidogiri'],
    ['Periode Rekap', periodLabel],
    [
      'Waktu Unduh',
      `${formatDateId(now)} · ${formatHijriShortId(now, hijriOffsetDays)} ${pad2(now.getHours())}:${pad2(now.getMinutes())}`,
    ],
    ['Total Log Tercatat', effectiveLogs.length],
    ['Absen Masuk (Hadir)', masuk],
    ['Absen Pulang', pulang],
    ['Izin (Tanpa Jam)', izin],
    ['Total Wajib Piket Jadwal / Bulan (Jam)', Number((totalMonthlySchedMin / 60).toFixed(2))],
    ['Total Jam Piket Aktual (Jam)', Number((totalActualMin / 60).toFixed(2))],
    ['Kejadian Potong Bisyarah (Semua Shift)', potongCount],
    ['Total Menit Kena Potong (Semua Shift)', totalDeductibleMinutes],
    ['Total Bisyarah Kotor (Rp)', totalKotor],
    ['Total Potongan Bisyarah (Rp)', totalPotongan],
    ['Total Bisyarah Bersih (Rp)', totalBersih],
    [
      'Rumus Potongan',
      `Proporsional per menit keterlambatan/kurang jam terhadap durasi shift (7/8/10 jam). Tidak absen pulang otomatis ditutup & dipotong ${policy.autoCheckoutEnabled ? formatLateMinutes(policy.noCheckoutPenaltyMinutes) : '0 menit'} bagi shift yang dikenai potong bisyarah.`,
    ],
  ]);
  summarySheet['!cols'] = [{ wch: 40 }, { wch: 68 }];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, payrollSheet, 'Rekap Bisyarah');
  XLSX.utils.book_append_sheet(workbook, detailSheet, 'Rekap Kehadiran');
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Ringkasan');

  const safePeriod = periodLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const filename = `rekap-bisyarah-sidogiri-${safePeriod}-${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}.xlsx`;
  const buffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
