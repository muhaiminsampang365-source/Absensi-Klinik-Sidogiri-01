import * as XLSX from 'xlsx';

export type TabKey = 'a' | 'j' | 's' | 'r';
export type AttendanceKind = 'Masuk' | 'Pulang';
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

export const LOGO_SRC = '/assets/logo-klinik-sidogiri.jpg';

export const STORAGE_KEYS = {
  staff: 'ks_staff',
  logs: 'ks_logs',
  schedule: 'ks_schedule',
  serviceInfo: 'ks_service_info',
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

export function formatDuration(minutes: number): string {
  return `${Math.floor(minutes / 60)} jam ${minutes % 60} menit`;
}

export function formatDecimalHours(minutes: number): string {
  const safe = Math.max(0, minutes);
  return (safe / 60).toFixed(1);
}

export function formatHijriDateId(date: Date): string {
  try {
    const formatter = new Intl.DateTimeFormat('id-ID-u-ca-islamic', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const parts = formatter.formatToParts(date);
    const day = parts.find((p) => p.type === 'day')?.value ?? '';
    const month = parts.find((p) => p.type === 'month')?.value ?? '';
    const year = parts.find((p) => p.type === 'year')?.value ?? '';
    const dayName = date.getDay() === 0 ? 'AHAD' : DAY_NAMES_ID[date.getDay()].toUpperCase();
    if (day && month && year) {
      return `${dayName}, ${day} ${month} ${year.replace(/\s*H$/i, '')}`;
    }
  } catch {
    // fallback below
  }
  return formatFullDateId(date);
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

export function isActiveOpenCheckIn(
  lastLog: AttendanceLog | null,
  nowMs: number = Date.now()
): boolean {
  if (!lastLog || lastLog.k !== 'Masuk' || !lastLog.ts) return false;
  const ageMs = nowMs - lastLog.ts;
  if (ageMs < 0 || ageMs >= SHIFT_OPEN_MAX_AGE_MS) return false;
  if (lastLog.sh) {
    return true;
  }
  return isSameLocalDate(new Date(lastLog.ts), new Date(nowMs));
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

export function loadStoredStaff(): StaffMember[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.staff);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((s: StaffMember, idx: number) => ({
          ...s,
          id: typeof s.id === 'number' ? s.id : idx + 1,
          order: typeof s.order === 'number' ? s.order : idx + 1,
          isAdmin: typeof s.isAdmin === 'boolean' ? s.isAdmin : ADMIN_UIDS.includes(s.uid),
          isShift: typeof s.isShift === 'boolean' ? s.isShift : SHIFT_UIDS.includes(s.uid),
          fixedShift: s.fixedShift ?? FIXED_SHIFTS[s.uid],
          shiftGroup:
            s.shiftGroup ??
            (SHIFT_UIDS.includes(s.uid) && !FIXED_SHIFTS[s.uid]
              ? PETUGAS_UIDS.includes(s.uid)
                ? 'petugas'
                : 'nurse'
              : undefined),
          aliasUid: s.aliasUid ?? (s.uid === '14380788' ? '14381218' : undefined),
        }));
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

export function exportLogsToCsv(logs: AttendanceLog[]): void {
  const header = [
    'Waktu',
    'Nama',
    'Jabatan',
    'Jenis',
    'Shift',
    'Metode',
    'Telat (Menit)',
    'Kurang (Menit)',
    'Potong Bisyarah',
    'Status',
  ];
  const escapeCsv = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
  const rows = logs.map((l) => {
    const m = parseAttendanceMetrics(l);
    return [
      l.w,
      l.n,
      l.r,
      l.k,
      l.sh ?? '-',
      l.m,
      m.lateMinutes,
      m.deficitMinutes,
      m.potongBisyarah ? 'Ya' : 'Tidak',
      l.st,
    ]
      .map(escapeCsv)
      .join(',');
  });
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

export function exportLogsToExcel(logs: AttendanceLog[]): void {
  const now = new Date();
  const header = [
    'No',
    'Waktu',
    'Nama',
    'Jabatan',
    'Jenis',
    'Shift',
    'Metode',
    'Telat (Menit)',
    'Kurang (Menit)',
    'Potong Bisyarah',
    'Nominal Potongan (Rp)',
    'Status',
  ];
  const dataRows = logs.map((l, idx) => {
    const m = parseAttendanceMetrics(l);
    return [
      idx + 1,
      l.w,
      l.n,
      l.r,
      l.k,
      l.sh ?? '-',
      l.m,
      m.lateMinutes,
      m.deficitMinutes,
      m.potongBisyarah ? 'Ya' : 'Tidak',
      '',
      l.st,
    ];
  });

  const detailSheet = XLSX.utils.aoa_to_sheet([header, ...dataRows]);
  detailSheet['!cols'] = [
    { wch: 6 },
    { wch: 15 },
    { wch: 28 },
    { wch: 22 },
    { wch: 10 },
    { wch: 16 },
    { wch: 15 },
    { wch: 14 },
    { wch: 15 },
    { wch: 16 },
    { wch: 22 },
    { wch: 44 },
  ];

  let masuk = 0;
  let pulang = 0;
  let potongCount = 0;
  let totalDeductibleMinutes = 0;
  for (const l of logs) {
    if (l.k === 'Masuk') masuk += 1;
    if (l.k === 'Pulang') pulang += 1;
    const m = parseAttendanceMetrics(l);
    if (m.potongBisyarah) {
      potongCount += 1;
      totalDeductibleMinutes += m.deductibleMinutes;
    }
  }

  const summarySheet = XLSX.utils.aoa_to_sheet([
    ['Keterangan', 'Nilai'],
    ['Klinik', 'Klinik Pratama Sidogiri'],
    ['Waktu Unduh', `${formatDateId(now)} ${pad2(now.getHours())}:${pad2(now.getMinutes())}`],
    ['Total Tercatat', logs.length],
    ['Absen Masuk', masuk],
    ['Absen Pulang', pulang],
    ['Kejadian Potong Bisyarah (Semua Shift)', potongCount],
    ['Total Menit Kena Potong (Semua Shift)', totalDeductibleMinutes],
    ['Keterangan Aturan', 'Potongan berlaku untuk seluruh staf shift wajib 7 jam, 8 jam, dan 10 jam (Malam). Staf non-shift tidak mengurangi.'],
  ]);
  summarySheet['!cols'] = [{ wch: 40 }, { wch: 64 }];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, detailSheet, 'Rekap Kehadiran');
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Ringkasan');

  const filename = `rekap-absensi-sidogiri-${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}.xlsx`;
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
