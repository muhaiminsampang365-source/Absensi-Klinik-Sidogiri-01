import { STORAGE_KEYS, StaffMember, isAdmin } from '../data/clinicData';

export interface BiometricCredentialRecord {
  credId: string;
  uid: string;
  name: string;
  isAdmin: boolean;
  createdAt: number;
}

export interface BiometricSupportStatus {
  available: boolean;
  reason?: string;
  isWebView?: boolean;
  isIframe?: boolean;
}

export type BiometricResult =
  | { ok: true; record: BiometricCredentialRecord }
  | { ok: false; message: string };

export interface QuickPinRecord {
  uid: string;
  name: string;
  isAdmin: boolean;
  salt: string;
  pinHash: string;
  createdAt: number;
}

export type QuickPinVerifyResult =
  | { ok: true; record: QuickPinRecord }
  | { ok: false; message: string };

function isAndroidWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /\bwv\b/i.test(ua) || (/Android/i.test(ua) && /Version\/\d/i.test(ua) && !/Chrome\/\d+.*Mobile Safari/i.test(ua));
}

function isInsideIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function bufferToBase64Url(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUint8Array(base64url: string): Uint8Array<ArrayBuffer> {
  const padded = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function randomChallenge(length = 32): Uint8Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(length);
  const bytes = new Uint8Array(buffer);
  crypto.getRandomValues(bytes);
  return bytes;
}

function formatBiometricError(err: unknown, mode: 'register' | 'auth'): string {
  if (err && typeof err === 'object' && 'name' in err) {
    const name = String((err as { name: unknown }).name);
    if (name === 'NotAllowedError') {
      return mode === 'register'
        ? 'Pendaftaran sidik jari dibatalkan atau diblokir oleh APK/browser. Pastikan dibuka lewat Google Chrome (bukan WebView APK) dan kunci layar HP sudah aktif.'
        : 'Scan sidik jari dibatalkan atau gagal dikenali. Silakan coba lagi, gunakan PIN Cepat, atau ID Personalia.';
    }
    if (name === 'SecurityError') {
      return 'Browser tidak mengizinkan biometrik pada alamat/tampilan ini. Gunakan koneksi HTTPS di Google Chrome.';
    }
    if (name === 'InvalidStateError') {
      return 'Sidik jari untuk akun ini sudah terdaftar di HP ini.';
    }
    if (name === 'NotSupportedError') {
      return 'Perangkat ini belum mendukung sensor sidik jari/biometrik di browser. Gunakan PIN Cepat sebagai alternatif.';
    }
    if (name === 'AbortError') {
      return 'Proses scan sidik jari dihentikan. Silakan coba kembali.';
    }
  }
  return mode === 'register'
    ? 'Gagal mengaktifkan sidik jari/biometrik pada perangkat ini. Anda bisa memakai PIN Cepat.'
    : 'Gagal memverifikasi sidik jari/biometrik pada perangkat ini. Gunakan PIN Cepat atau ID Personalia.';
}

export function loadBiometricCredentials(): BiometricCredentialRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.biometricCreds);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is BiometricCredentialRecord =>
        Boolean(
          item &&
            typeof item.credId === 'string' &&
            item.credId.length > 0 &&
            typeof item.uid === 'string' &&
            item.uid.length > 0 &&
            typeof item.name === 'string'
        )
    );
  } catch {
    return [];
  }
}

function saveBiometricCredentials(list: BiometricCredentialRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.biometricCreds, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

export function getBiometricForUid(uid: string): BiometricCredentialRecord | undefined {
  return loadBiometricCredentials().find((item) => item.uid === uid);
}

export function removeBiometricForUid(uid: string): void {
  const next = loadBiometricCredentials().filter((item) => item.uid !== uid);
  saveBiometricCredentials(next);
}

export async function checkBiometricSupport(): Promise<BiometricSupportStatus> {
  if (typeof window === 'undefined') {
    return { available: false, reason: 'Lingkungan browser tidak tersedia.' };
  }
  const webView = isAndroidWebView();
  const inIframe = isInsideIframe();

  if (!window.isSecureContext) {
    return {
      available: false,
      isWebView: webView,
      isIframe: inIframe,
      reason: 'Fitur sidik jari/biometrik membutuhkan koneksi HTTPS. Gunakan PIN Cepat di bawah untuk login cepat.',
    };
  }
  if (
    typeof PublicKeyCredential === 'undefined' ||
    typeof navigator.credentials?.create !== 'function' ||
    typeof navigator.credentials?.get !== 'function'
  ) {
    if (webView) {
      return {
        available: false,
        isWebView: true,
        isIframe: inIframe,
        reason:
          'APK WebView ini tidak membuka akses sensor sidik jari HP. Buka link di Google Chrome lalu pilih "Instal Aplikasi" agar sidik jari aktif, atau gunakan PIN Cepat di bawah.',
      };
    }
    return {
      available: false,
      isWebView: false,
      isIframe: inIframe,
      reason:
        'Browser/APK ini belum menyediakan akses sidik jari (WebAuthn). Buka di Google Chrome terbaru atau gunakan PIN Cepat di bawah.',
    };
  }
  try {
    if (typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      const ok = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      if (!ok) {
        return {
          available: false,
          isWebView: webView,
          isIframe: inIframe,
          reason: inIframe
            ? 'Sensor sidik jari diblokir di tampilan pratinjau. Buka langsung di Google Chrome HP atau gunakan PIN Cepat.'
            : 'Sensor sidik jari / biometrik atau kunci layar HP belum aktif. Aktifkan di Pengaturan HP atau gunakan PIN Cepat di bawah.',
        };
      }
    }
    return { available: true, isWebView: webView, isIframe: inIframe };
  } catch {
    return {
      available: false,
      isWebView: webView,
      isIframe: inIframe,
      reason:
        'Tidak dapat membaca sensor sidik jari pada perangkat ini. Buka di Google Chrome atau gunakan PIN Cepat di bawah.',
    };
  }
}

export async function registerBiometricCredential(
  staff: StaffMember
): Promise<BiometricResult> {
  const support = await checkBiometricSupport();
  if (!support.available) {
    return {
      ok: false,
      message: support.reason ?? 'Perangkat tidak mendukung sidik jari/biometrik.',
    };
  }

  try {
    const userIdBytes = new TextEncoder().encode(staff.uid);
    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: randomChallenge(32),
        rp: {
          name: 'Absensi Klinik Sidogiri',
        },
        user: {
          id: userIdBytes,
          name: staff.uid,
          displayName: staff.n,
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 }, // ES256
          { type: 'public-key', alg: -257 }, // RS256
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;

    if (!credential) {
      return { ok: false, message: 'Pendaftaran sidik jari dibatalkan.' };
    }

    const credId = bufferToBase64Url(credential.rawId);
    const record: BiometricCredentialRecord = {
      credId,
      uid: staff.uid,
      name: staff.n,
      isAdmin: isAdmin(staff),
      createdAt: Date.now(),
    };

    const existing = loadBiometricCredentials().filter(
      (item) => item.uid !== staff.uid && item.credId !== credId
    );
    saveBiometricCredentials([record, ...existing]);

    return { ok: true, record };
  } catch (err) {
    return { ok: false, message: formatBiometricError(err, 'register') };
  }
}

export async function authenticateBiometricCredential(
  restrictToUid?: string
): Promise<BiometricResult> {
  const support = await checkBiometricSupport();
  if (!support.available) {
    return {
      ok: false,
      message: support.reason ?? 'Perangkat tidak mendukung sidik jari/biometrik.',
    };
  }

  const allRecords = loadBiometricCredentials();
  const candidates = restrictToUid
    ? allRecords.filter((item) => item.uid === restrictToUid)
    : allRecords;

  if (candidates.length === 0) {
    return {
      ok: false,
      message: restrictToUid
        ? 'Sidik jari belum diaktifkan untuk akun ini di HP ini. Tekan "Aktifkan Sidik Jari" terlebih dahulu.'
        : 'Belum ada sidik jari yang terdaftar di HP ini. Silakan login dulu dengan ID Personalia/Sandi lalu aktifkan sidik jari di halaman Absensi.',
    };
  }

  try {
    const assertion = (await navigator.credentials.get({
      publicKey: {
        challenge: randomChallenge(32),
        allowCredentials: candidates.map((item) => ({
          type: 'public-key' as const,
          id: base64UrlToUint8Array(item.credId),
          transports: ['internal' as const],
        })),
        userVerification: 'required',
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!assertion) {
      return { ok: false, message: 'Scan sidik jari dibatalkan.' };
    }

    const matchedId = bufferToBase64Url(assertion.rawId);
    const matched = candidates.find((item) => item.credId === matchedId);
    if (!matched) {
      return {
        ok: false,
        message: 'Sidik jari tidak cocok dengan akun yang terdaftar di HP ini.',
      };
    }

    return { ok: true, record: matched };
  } catch (err) {
    return { ok: false, message: formatBiometricError(err, 'auth') };
  }
}

// ============================================================
// QUICK PIN FALLBACK (salted SHA-256, works on ALL Android APKs & WebViews)
// ============================================================

async function hashPinWithSalt(pin: string, salt: string): Promise<string | null> {
  if (typeof crypto === 'undefined' || typeof crypto.subtle?.digest !== 'function') {
    return null;
  }
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

export function loadQuickPins(): QuickPinRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.quickPins);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is QuickPinRecord =>
        Boolean(
          item &&
            typeof item.uid === 'string' &&
            item.uid.length > 0 &&
            typeof item.salt === 'string' &&
            typeof item.pinHash === 'string'
        )
    );
  } catch {
    return [];
  }
}

function saveQuickPins(list: QuickPinRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.quickPins, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

export function getQuickPinForUid(uid: string): QuickPinRecord | undefined {
  return loadQuickPins().find((item) => item.uid === uid);
}

export function removeQuickPinForUid(uid: string): void {
  saveQuickPins(loadQuickPins().filter((item) => item.uid !== uid));
}

export async function saveQuickPinForUser(
  staff: StaffMember,
  rawPin: string
): Promise<QuickPinVerifyResult> {
  const pin = rawPin.trim();
  if (!/^\d{4,6}$/.test(pin)) {
    return { ok: false, message: 'PIN Cepat harus berupa 4 sampai 6 angka.' };
  }
  const saltBytes = randomChallenge(16);
  const salt = bytesToHex(saltBytes);
  const pinHash = await hashPinWithSalt(pin, salt);
  if (!pinHash) {
    return {
      ok: false,
      message: 'Browser/APK ini tidak mendukung enkripsi PIN lokal. Buka di Google Chrome terbaru.',
    };
  }
  const record: QuickPinRecord = {
    uid: staff.uid,
    name: staff.n,
    isAdmin: isAdmin(staff),
    salt,
    pinHash,
    createdAt: Date.now(),
  };
  const existing = loadQuickPins().filter((item) => item.uid !== staff.uid);
  saveQuickPins([record, ...existing]);
  return { ok: true, record };
}

export async function verifyQuickPin(
  rawPin: string,
  restrictToUid?: string
): Promise<QuickPinVerifyResult> {
  const pin = rawPin.trim();
  if (!/^\d{4,6}$/.test(pin)) {
    return { ok: false, message: 'Masukkan PIN 4 sampai 6 angka.' };
  }
  const all = loadQuickPins();
  const candidates = restrictToUid ? all.filter((item) => item.uid === restrictToUid) : all;
  if (candidates.length === 0) {
    return {
      ok: false,
      message: restrictToUid
        ? 'PIN Cepat belum dibuat untuk akun ini.'
        : 'Belum ada PIN Cepat terdaftar di HP ini. Silakan login dulu dengan ID Personalia/Sandi lalu buat PIN Cepat di halaman Absensi.',
    };
  }

  for (const rec of candidates) {
    const hashed = await hashPinWithSalt(pin, rec.salt);
    if (!hashed) {
      return {
        ok: false,
        message: 'Browser/APK ini tidak mendukung enkripsi PIN lokal.',
      };
    }
    if (hashed === rec.pinHash) {
      return { ok: true, record: rec };
    }
  }
  return { ok: false, message: 'PIN Cepat tidak cocok. Silakan coba lagi.' };
}
