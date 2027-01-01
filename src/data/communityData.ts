export type AuthPasswordMap = Record<string, string>;

export type AnnouncementPriority = 'normal' | 'penting';
export type AnnouncementTheme = 'teal' | 'emerald' | 'crimson' | 'gold';

export interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  priority: AnnouncementPriority;
  theme?: AnnouncementTheme;
  refNumber?: string;
  greeting?: string;
  authorName: string;
  authorUid: string;
  createdAt: number;
  updatedAt?: number;
  expiresAt?: number;
}

export interface BukberInfo {
  title: string;
  dateLabel: string;
  timeLabel: string;
  location: string;
  note: string;
  updatedAt: number;
  updatedBy: string;
}

export type BukberStatus = 'hadir' | 'tidak_hadir';

export interface BukberRsvp {
  uid: string;
  name: string;
  role: string;
  status: BukberStatus;
  guests: number;
  note: string;
  updatedAt: number;
}

export type SuggestionCategory = 'Usulan' | 'Kritikan' | 'Apresiasi';
export type SuggestionStatus = 'baru' | 'dibaca' | 'ditindaklanjuti';

export interface SuggestionItem {
  id: string;
  uid: string;
  name: string;
  role: string;
  category: SuggestionCategory;
  message: string;
  anonymous: boolean;
  status: SuggestionStatus;
  reply?: string;
  createdAt: number;
}

export const DEFAULT_BUKBER_INFO: BukberInfo = {
  title: 'Bukber Ramadhan Klinik Pratama Sidogiri',
  dateLabel: 'Akan diumumkan oleh Admin / Kabag',
  timeLabel: '16.30 WIB – selesai',
  location: 'Klinik Pratama Sidogiri',
  note: 'Silakan isi konfirmasi kehadiran agar panitia dapat menyiapkan hidangan dengan baik.',
  updatedAt: 0,
  updatedBy: 'Admin',
};

export const COMMUNITY_STORAGE_KEYS = {
  authPasswords: 'ks_auth_passwords',
  announcements: 'ks_announcements',
  bukberInfo: 'ks_bukber_info',
  bukberRsvps: 'ks_bukber_rsvps',
  suggestions: 'ks_suggestions',
  falakOffset: 'ks_falak_hijri_offset',
} as const;

function fallbackHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `fb_${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function hashPassword(uid: string, rawPassword: string): Promise<string> {
  const salted = `ks_pwd_v1:${uid.trim()}:${rawPassword.trim()}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(salted);
      const buffer = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(buffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback below for restricted WebViews
  }
  return fallbackHash(salted);
}

export async function verifyUserPassword(
  uid: string,
  inputPassword: string,
  authPasswords: AuthPasswordMap
): Promise<boolean> {
  const stored = authPasswords[uid];
  if (!stored) {
    // Default password for Admin / Kabag before any password change is their UID
    return inputPassword.trim() === uid.trim();
  }
  const hashed = await hashPassword(uid, inputPassword);
  return hashed === stored;
}

export function loadStoredAuthPasswords(): AuthPasswordMap {
  try {
    const raw = localStorage.getItem(COMMUNITY_STORAGE_KEYS.authPasswords);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as AuthPasswordMap) : {};
  } catch {
    return {};
  }
}

export function saveStoredAuthPasswords(map: AuthPasswordMap): void {
  try {
    localStorage.setItem(COMMUNITY_STORAGE_KEYS.authPasswords, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function loadStoredAnnouncements(): AnnouncementItem[] {
  try {
    const raw = localStorage.getItem(COMMUNITY_STORAGE_KEYS.announcements);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AnnouncementItem[]) : [];
  } catch {
    return [];
  }
}

export function saveStoredAnnouncements(items: AnnouncementItem[]): void {
  try {
    localStorage.setItem(COMMUNITY_STORAGE_KEYS.announcements, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export function loadStoredBukberInfo(): BukberInfo {
  try {
    const raw = localStorage.getItem(COMMUNITY_STORAGE_KEYS.bukberInfo);
    if (!raw) return DEFAULT_BUKBER_INFO;
    const parsed = JSON.parse(raw) as Partial<BukberInfo>;
    return {
      ...DEFAULT_BUKBER_INFO,
      ...parsed,
    };
  } catch {
    return DEFAULT_BUKBER_INFO;
  }
}

export function saveStoredBukberInfo(info: BukberInfo): void {
  try {
    localStorage.setItem(COMMUNITY_STORAGE_KEYS.bukberInfo, JSON.stringify(info));
  } catch {
    // ignore
  }
}

export function loadStoredBukberRsvps(): BukberRsvp[] {
  try {
    const raw = localStorage.getItem(COMMUNITY_STORAGE_KEYS.bukberRsvps);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BukberRsvp[]) : [];
  } catch {
    return [];
  }
}

export function saveStoredBukberRsvps(items: BukberRsvp[]): void {
  try {
    localStorage.setItem(COMMUNITY_STORAGE_KEYS.bukberRsvps, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export function loadStoredSuggestions(): SuggestionItem[] {
  try {
    const raw = localStorage.getItem(COMMUNITY_STORAGE_KEYS.suggestions);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SuggestionItem[]) : [];
  } catch {
    return [];
  }
}

export function saveStoredSuggestions(items: SuggestionItem[]): void {
  try {
    localStorage.setItem(COMMUNITY_STORAGE_KEYS.suggestions, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export function formatShortDateTimeId(ts: number): string {
  if (!ts) return '—';
  const d = new Date(ts);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} · ${hh}.${min} WIB`;
}

export function isAnnouncementExpired(
  item: Pick<AnnouncementItem, 'expiresAt'>,
  nowMs: number = Date.now()
): boolean {
  return typeof item.expiresAt === 'number' && item.expiresAt > 0 && nowMs >= item.expiresAt;
}
