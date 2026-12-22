export type TabKey = 'a' | 'j' | 's' | 'r';
export type AttendanceKind = 'Masuk' | 'Pulang';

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
  face?: string;
  cred?: string;
}

export interface AttendanceLog {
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
  hari: string;
  items: PoliItem[];
  catatan?: string;
}

export const LOGO_SRC = '/assets/logo-klinik-sidogiri.jpg';

export const STORAGE_KEYS = {
  staff: 'ks_staff',
  logs: 'ks_logs',
  session: 'ks_me',
  theme: 'ks_theme',
} as const;

export const CLINIC_LOCATION = {
  lat: -7.6686248,
  lng: 112.8381351,
  radiusMeters: 150,
  maxAccuracyMeters: 200,
} as const;

export const SHIFT_OPEN_MAX_AGE_MS = 57600000; // 16 jam

export const ADMIN_UIDS: readonly string[] = ['14380768', '14380788'];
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

export const SHIFTS: Record<ShiftKey, ShiftDefinition> = {
  Pagi: { s: 7, h: 7, l: '07.00–14.00' },
  Siang: { s: 14, h: 7, l: '14.00–21.00' },
  Malam: { s: 21, h: 10, l: '21.00–07.00' },
  'Sopir Pagi': { s: 7, h: 8, l: '07.00–15.00' },
  'Sopir Sore': { s: 15, h: 8, l: '15.00–23.00' },
  'Petugas Pagi': { s: 7, h: 8, l: '07.00–15.00' },
  'Petugas Sore': { s: 15, h: 8, l: '15.00–23.00' },
  'Petugas Malam': { s: 23, h: 8, l: '23.00–07.00' },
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
  ['Muhaimin', 'Admin', '14380768'],
  ['M. Hatta Hamid S.Kep., Ns', 'Kabag Klinik Sidogiri', '14380788'],
];

export const INITIAL_STAFF: StaffMember[] = RAW_USERS.map(([n, r, uid], i) => ({
  id: i + 1,
  uid,
  n,
  r,
}));

export const JADWAL_POLI: DaySchedule[] = [
  {
    hari: 'Senin',
    items: [
      { poli: 'Poli Gigi', dokter: 'H. Mahrus', jam: '09.00–11.00 WIB' },
      { poli: 'Poli THT', dokter: 'dr. Prasetyo', jam: '09.00–11.00 WIB' },
      { poli: 'Poli Spesialis Kulit', dokter: '', jam: 'Kondisional' },
    ],
  },
  {
    hari: 'Selasa',
    items: [
      { poli: 'Poli Gigi', dokter: 'H. Mahrus', jam: '09.00–11.00 WIB' },
      { poli: 'Poli THT', dokter: 'dr. Prasetyo', jam: '09.00–11.00 WIB' },
    ],
  },
  {
    hari: 'Rabu',
    items: [
      { poli: 'Poli Gigi', dokter: 'dr. Suliono', jam: '12.00–14.00 WIB' },
      { poli: 'Poli THT', dokter: 'dr. Prasetyo', jam: '09.00–11.00 WIB' },
      { poli: 'Poli Optik', dokter: '', jam: '09.00–15.00 WIB' },
    ],
  },
  {
    hari: 'Kamis',
    items: [
      { poli: 'Poli Gigi', dokter: 'dr. Agung Prasetyo', jam: '09.00–11.00 WIB' },
      { poli: 'Poli THT', dokter: 'dr. Prasetyo', jam: '09.00–11.00 WIB' },
      { poli: 'Poli Spesialis Kulit', dokter: '', jam: 'Kondisional' },
    ],
  },
  {
    hari: 'Jumat',
    items: [{ poli: 'Poli Gigi', dokter: 'dr. Suliono', jam: '12.00–14.00 WIB' }],
  },
  {
    hari: 'Sabtu',
    items: [
      { poli: 'Poli Gigi', dokter: 'dr. Suliono', jam: '12.00–14.00 WIB' },
      { poli: 'Poli THT', dokter: 'dr. Prasetyo', jam: '09.00–11.00 WIB' },
      { poli: 'Poli Optik', dokter: '', jam: '09.00–15.00 WIB' },
    ],
  },
  {
    hari: 'Ahad',
    items: [],
    catatan: 'Semua poli libur kecuali Poli Umum & UGD.',
  },
];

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

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatClock(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}

export function formatDateId(date: Date): string {
  return `${DAY_NAMES_ID[date.getDay()]}, ${date.getDate()} ${MONTH_NAMES_ID[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatLogTime(date: Date): string {
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function formatDuration(minutes: number): string {
  return `${Math.floor(minutes / 60)} jam ${minutes % 60} menit`;
}

export function isAdmin(user: StaffMember | null): boolean {
  return Boolean(user && ADMIN_UIDS.includes(user.uid));
}

export function isShiftStaff(user: StaffMember | null): boolean {
  return Boolean(user && SHIFT_UIDS.includes(user.uid));
}

export function isPetugasStaff(user: StaffMember | null): boolean {
  return Boolean(user && PETUGAS_UIDS.includes(user.uid));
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
  return /Terlambat|Kurang/.test(status);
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

export function loadStoredStaff(): StaffMember[] {
  let old: StaffMember[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.staff);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) old = parsed;
    }
  } catch {
    old = [];
  }

  return RAW_USERS.map(([n, r, uid], i) => {
    const existing = old.find((s) => s.uid === uid);
    return {
      id: i + 1,
      uid,
      n,
      r,
      face: existing?.face,
      cred: existing?.cred,
    };
  });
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

export function exportLogsToCsv(logs: AttendanceLog[]): void {
  const header = ['Waktu', 'Nama', 'Jabatan', 'Jenis', 'Metode', 'Status'];
  const escapeCsv = (value: string) => `"${String(value).replace(/"/g, '""')}"`;
  const rows = logs.map((l) => [l.w, l.n, l.r, l.k, l.m, l.st].map(escapeCsv).join(','));
  const csv = [header.join(','), ...rows].join('\r\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const now = new Date();
  a.href = url;
  a.download = `rekap-absensi-sidogiri-${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
