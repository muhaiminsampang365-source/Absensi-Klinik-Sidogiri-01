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
}

export type BiometricResult =
  | { ok: true; record: BiometricCredentialRecord }
  | { ok: false; message: string };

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
        ? 'Pendaftaran sidik jari dibatalkan atau diblokir oleh browser/tampilan aplikasi ini. Pastikan dibuka lewat HTTPS/Chrome/APK dan kunci layar HP sudah aktif.'
        : 'Scan sidik jari dibatalkan atau gagal dikenali. Silakan coba lagi atau gunakan ID Personalia.';
    }
    if (name === 'SecurityError') {
      return 'Browser tidak mengizinkan biometrik pada alamat/tampilan ini. Gunakan koneksi HTTPS atau buka langsung aplikasi di HP.';
    }
    if (name === 'InvalidStateError') {
      return 'Sidik jari untuk akun ini sudah terdaftar di HP ini.';
    }
    if (name === 'NotSupportedError') {
      return 'Perangkat ini belum mendukung sensor sidik jari/biometrik di browser.';
    }
    if (name === 'AbortError') {
      return 'Proses scan sidik jari dihentikan. Silakan coba kembali.';
    }
  }
  return mode === 'register'
    ? 'Gagal mengaktifkan sidik jari/biometrik pada perangkat ini.'
    : 'Gagal memverifikasi sidik jari/biometrik pada perangkat ini.';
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
  if (!window.isSecureContext) {
    return {
      available: false,
      reason: 'Fitur sidik jari/biometrik membutuhkan koneksi HTTPS.',
    };
  }
  if (
    typeof PublicKeyCredential === 'undefined' ||
    typeof navigator.credentials?.create !== 'function' ||
    typeof navigator.credentials?.get !== 'function'
  ) {
    return {
      available: false,
      reason: 'Browser atau APK ini belum mendukung login sidik jari/biometrik (WebAuthn).',
    };
  }
  try {
    if (typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      const ok = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      if (!ok) {
        return {
          available: false,
          reason:
            'Sensor sidik jari / biometrik atau kunci layar HP belum diaktifkan pada perangkat ini.',
        };
      }
    }
    return { available: true };
  } catch {
    return {
      available: false,
      reason: 'Tidak dapat memeriksa ketersediaan sensor sidik jari pada perangkat ini.',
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
