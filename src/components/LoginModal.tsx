import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Lock,
  RefreshCw,
  User,
} from 'lucide-react';
import { PWAInstallButton, clearCachesAndReload } from './AppUpdateManager';
import {
  BiometricCredentialRecord,
  QuickPinRecord,
  authenticateBiometricCredential,
  loadBiometricCredentials,
  loadQuickPins,
  verifyQuickPin,
} from '../utils/biometric';
import {
  AttendanceKind,
  AttendanceLog,
  LOGO_SRC,
  ShiftKey,
  StaffMember,
  formatClock,
  formatFullDateId,
  formatHijriDateId,
  isAdmin,
} from '../data/clinicData';
import { AuthPasswordMap } from '../data/communityData';

export interface KioskAttendanceResult {
  ok: boolean;
  kind: AttendanceKind;
  staff: StaffMember;
  checkInTs: number;
  checkOutTs?: number;
  durationMinutes: number;
  shift?: ShiftKey;
  statusText: string;
  message: string;
  isWarning: boolean;
}

interface LoginModalProps {
  now: Date;
  dbReady: boolean;
  authPasswords: AuthPasswordMap;
  onAdminLogin: (userInput: string, passwordInput: string) => boolean | Promise<boolean>;
  onBiometricLogin: (uid: string) => boolean;
  onKeepSession?: (
    staffMember: StaffMember,
    feedback?: { text: string; isWarning: boolean }
  ) => void;
  onStaffKioskSubmit?: (
    staffMember: StaffMember,
    kind: AttendanceKind,
    selectedShift: ShiftKey,
    latestLog: AttendanceLog | null
  ) => Promise<KioskAttendanceResult>;
  findStaffByLogin: (userInput: string) => StaffMember | undefined;
  getCachedLatestLog?: (member: StaffMember) => AttendanceLog | null;
  fetchLatestLog?: (member: StaffMember) => Promise<AttendanceLog | null>;
}

export function LoginModal({
  now,
  authPasswords,
  onAdminLogin,
  onBiometricLogin,
  findStaffByLogin,
}: LoginModalProps) {
  const [userInput, setUserInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [biometricCreds, setBiometricCreds] = useState<BiometricCredentialRecord[]>(() =>
    loadBiometricCredentials()
  );
  const [quickPins, setQuickPins] = useState<QuickPinRecord[]>(() => loadQuickPins());
  const [pinLoginOpen, setPinLoginOpen] = useState(false);
  const [pinLoginValue, setPinLoginValue] = useState('');

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setBiometricCreds(loadBiometricCredentials());
    setQuickPins(loadQuickPins());
    window.setTimeout(() => {
      inputRef.current?.focus();
    }, 80);
  }, []);

  const trimmedUser = userInput.trim();
  const matchedStaff = trimmedUser.length > 0 ? findStaffByLogin(trimmedUser) : undefined;
  const hasCustomPwd = Boolean(matchedStaff && authPasswords[matchedStaff.uid]);
  const requiresPassword = Boolean(matchedStaff && (isAdmin(matchedStaff) || hasCustomPwd));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isBusy) return;

    if (!trimmedUser) {
      setError('Masukkan ID Personalia terlebih dahulu.');
      inputRef.current?.focus();
      return;
    }

    const found = findStaffByLogin(trimmedUser);
    if (!found) {
      setError('ID Personalia tidak ditemukan. Periksa kembali angka ID Anda.');
      return;
    }

    const needsPwd = isAdmin(found) || Boolean(authPasswords[found.uid]);
    if (needsPwd && !passwordInput.trim()) {
      setError(
        isAdmin(found)
          ? 'Akun Admin / Kabag wajib memasukkan sandi.'
          : 'Akun ini dilindungi kata sandi. Masukkan sandi Anda.'
      );
      return;
    }

    setIsBusy(true);
    try {
      const ok = await onAdminLogin(trimmedUser, passwordInput.trim());
      if (!ok) {
        setError(
          needsPwd
            ? 'ID Personalia atau kata sandi salah.'
            : 'Gagal masuk. Periksa kembali ID Personalia Anda.'
        );
        return;
      }
      setError('');
    } finally {
      setIsBusy(false);
    }
  };

  const handleBiometricScanLogin = async () => {
    if (isBusy) return;
    setError('');
    setIsBusy(true);
    try {
      const authRes = await authenticateBiometricCredential();
      if (!authRes.ok) {
        setError(authRes.message);
        return;
      }
      const found = findStaffByLogin(authRes.record.uid);
      if (!found) {
        setError(
          `Data staf untuk ID ${authRes.record.uid} tidak ditemukan. Periksa daftar staf terbaru.`
        );
        return;
      }
      const ok = onBiometricLogin(found.uid);
      if (!ok) {
        setError('Gagal membuka akun dari sidik jari. Silakan login dengan ID Personalia.');
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleQuickPinLogin = async () => {
    if (isBusy) return;
    setError('');
    setIsBusy(true);
    try {
      const verify = await verifyQuickPin(pinLoginValue);
      if (!verify.ok) {
        setError(verify.message);
        return;
      }
      const found = findStaffByLogin(verify.record.uid);
      if (!found) {
        setError(`Data staf untuk ID ${verify.record.uid} tidak ditemukan.`);
        return;
      }
      setPinLoginValue('');
      setPinLoginOpen(false);
      const ok = onBiometricLogin(found.uid);
      if (!ok) {
        setError('Gagal membuka akun dari PIN Cepat. Silakan login dengan ID Personalia.');
      }
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      className="min-h-screen w-full flex flex-col"
      style={{ backgroundColor: '#eef8f5', color: '#0f1f16' }}
    >
      {/* Top Slate-Teal Header Bar */}
      <header
        className="w-full text-white pt-5 pb-16 px-5 sm:px-8"
        style={{
          background: 'linear-gradient(135deg, #163f4e 0%, #1b4e5f 55%, #255d70 100%)',
        }}
      >
        <div className="max-w-lg mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-11 w-11 shrink-0 rounded-xl bg-white p-1 overflow-hidden flex items-center justify-center shadow-sm">
              <img
                src={LOGO_SRC}
                alt="Logo Klinik Sidogiri"
                className="h-full w-full object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-base tracking-[0.02em] leading-tight truncate text-white">
                Klinik Pratama Sidogiri
              </div>
              <div className="text-xs text-white/80 truncate">
                Presensi &amp; Layanan Staf
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => void clearCachesAndReload()}
              aria-label="Refresh versi terbaru"
              title="Refresh versi terbaru"
              className="h-10 w-10 shrink-0 rounded-xl border border-white/25 bg-white/12 hover:bg-white/22 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Live Digital Clock */}
        <div className="max-w-lg mx-auto mt-7 text-center">
          <div className="inline-flex items-center justify-center gap-2 text-white">
            <Clock className="h-5 w-5 text-[#9ee6d4] shrink-0" />
            <span className="font-bold text-3xl sm:text-4xl leading-none tracking-[0.03em] tabular-nums">
              {formatClock(now)}
            </span>
            <span className="text-xs font-semibold tracking-wider text-white/80 self-end mb-0.5">
              WIB
            </span>
          </div>
          <p className="mt-2 text-xs sm:text-sm font-medium text-white/90 tabular-nums">
            {formatHijriDateId(now)} · {formatFullDateId(now)}
          </p>
        </div>
      </header>

      {/* Main Centered Login Card */}
      <main className="flex-1 w-full max-w-lg mx-auto px-4 sm:px-6 -mt-10 pb-10">
        <div
          className="rounded-[24px] bg-white border p-5 sm:p-6 shadow-xl space-y-5"
          style={{
            borderColor: '#d7ebe4',
            boxShadow: '0 14px 36px rgba(22, 63, 78, 0.12)',
          }}
        >
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight" style={{ color: '#143f4d' }}>
              Masuk Akun
            </h1>
            <p className="mt-1 text-xs sm:text-sm leading-relaxed" style={{ color: '#5a6e62' }}>
              Login menggunakan <strong>ID Personalia</strong> Anda untuk membuka Beranda. Proses absen dilakukan di dalam menu <strong>Presensi</strong>.
            </p>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
            <div>
              <label
                htmlFor="login-user"
                className="block text-xs font-semibold mb-1.5"
                style={{ color: '#143f4d' }}
              >
                ID Personalia
              </label>
              <div
                className="flex items-center rounded-2xl border bg-[#f6fbf9] overflow-hidden focus-within:ring-2 focus-within:ring-[#1b4e5f]/35"
                style={{ borderColor: matchedStaff ? '#16a34a' : '#cde0d8' }}
              >
                <div className="pl-3.5 pr-2 text-[#5a6e62]">
                  <User className="h-5 w-5" />
                </div>
                <input
                  ref={inputRef}
                  id="login-user"
                  type="text"
                  inputMode="numeric"
                  autoComplete="username"
                  disabled={isBusy}
                  placeholder="Contoh: 14410477"
                  value={userInput}
                  onChange={(e) => {
                    const next = e.target.value;
                    setUserInput(next);
                    const nextStaff = findStaffByLogin(next.trim());
                    if (!(nextStaff && (isAdmin(nextStaff) || authPasswords[nextStaff.uid])) && passwordInput) {
                      setPasswordInput('');
                    }
                    if (error) setError('');
                  }}
                  aria-label="ID Personalia"
                  className="flex-1 min-w-0 min-h-[52px] pr-4 bg-transparent text-[#0f1f16] placeholder-[#7f9489] text-base sm:text-lg font-bold tabular-nums focus:outline-none disabled:opacity-70"
                />
              </div>

              {matchedStaff && (
                <div
                  className="mt-2 px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2"
                  style={{ backgroundColor: '#dcfce7', color: '#166534' }}
                >
                  <span className="truncate">{matchedStaff.n}</span>
                  <span className="shrink-0 opacity-85">
                    {isAdmin(matchedStaff) ? 'Admin / Kabag' : matchedStaff.r}
                  </span>
                </div>
              )}
            </div>

            {requiresPassword && (
              <div>
                <label
                  htmlFor="login-pass"
                  className="block text-xs font-semibold mb-1.5"
                  style={{ color: '#143f4d' }}
                >
                  {matchedStaff && isAdmin(matchedStaff)
                    ? 'Sandi Admin / Kabag'
                    : 'Kata Sandi Akun'}
                </label>
                <div
                  className="flex items-center rounded-2xl border bg-[#f6fbf9] overflow-hidden focus-within:ring-2 focus-within:ring-[#1b4e5f]/35"
                  style={{ borderColor: '#cde0d8' }}
                >
                  <div className="pl-3.5 pr-2 text-[#5a6e62]">
                    <Lock className="h-5 w-5" />
                  </div>
                  <input
                    id="login-pass"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Masukkan sandi"
                    value={passwordInput}
                    onChange={(e) => {
                      setPasswordInput(e.target.value);
                      if (error) setError('');
                    }}
                    className="flex-1 min-w-0 min-h-[50px] bg-transparent text-[#0f1f16] placeholder-[#7f9489] text-base font-semibold focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                    className="w-12 shrink-0 flex items-center justify-center text-[#5a6e62] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isBusy}
              className="w-full min-h-[52px] rounded-2xl text-white text-sm sm:text-base font-bold flex items-center justify-center gap-2 transition-opacity hover:opacity-95 active:scale-[0.99] disabled:opacity-65 cursor-pointer shadow-md"
              style={{ backgroundColor: '#1b4e5f' }}
            >
              <span>{isBusy ? 'Memproses…' : 'Masuk ke Beranda'}</span>
              <ArrowRight className="h-5 w-5" />
            </button>
          </form>

          {/* Divider */}
          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-[#dcebe5]" />
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#6e8277]">
              atau
            </span>
            <div className="flex-1 h-px bg-[#dcebe5]" />
          </div>

          {/* Alternative Quick Login: Biometric & Quick PIN */}
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleBiometricScanLogin()}
              className="w-full min-h-[48px] px-4 rounded-2xl border text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors hover:bg-[#f2faf7] cursor-pointer disabled:opacity-65"
              style={{
                borderColor: '#bcd6cd',
                color: '#1b4e5f',
              }}
            >
              <Fingerprint className="h-5 w-5 shrink-0" />
              <span>
                {biometricCreds.length > 0
                  ? `Masuk dengan Sidik Jari (${biometricCreds.length})`
                  : 'Masuk dengan Sidik Jari / Biometrik'}
              </span>
            </button>

            {quickPins.length > 0 && !pinLoginOpen && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  setPinLoginOpen(true);
                  setPinLoginValue('');
                  setError('');
                }}
                className="w-full min-h-[46px] px-4 rounded-2xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors hover:bg-[#fffbeb] cursor-pointer disabled:opacity-65"
                style={{
                  borderColor: '#fde68a',
                  backgroundColor: '#fef9e7',
                  color: '#92400e',
                }}
              >
                <KeyRound className="h-4 w-4 shrink-0" />
                <span>Masuk dengan PIN Cepat ({quickPins.length})</span>
              </button>
            )}

            {pinLoginOpen && (
              <div
                className="flex items-stretch w-full rounded-2xl border bg-[#f6fbf9] overflow-hidden focus-within:ring-2 focus-within:ring-[#1b4e5f]/35"
                style={{ borderColor: '#bcd6cd' }}
              >
                <div className="pl-3.5 flex items-center text-[#5a6e62]">
                  <KeyRound className="h-4 w-4" />
                </div>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus
                  placeholder="PIN 4–6 angka"
                  value={pinLoginValue}
                  onChange={(e) => {
                    setPinLoginValue(e.target.value.replace(/\D/g, '').slice(0, 6));
                    if (error) setError('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleQuickPinLogin();
                    }
                  }}
                  aria-label="PIN Cepat"
                  className="flex-1 min-w-0 min-h-[48px] px-3 bg-transparent text-[#0f1f16] placeholder-[#7f9489] text-base font-bold tracking-widest tabular-nums focus:outline-none"
                />
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleQuickPinLogin()}
                  className="px-4 shrink-0 text-white text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-65"
                  style={{ backgroundColor: '#1b4e5f' }}
                >
                  Masuk
                </button>
              </div>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl px-4 py-3 text-xs sm:text-sm font-medium bg-[#fee2e2] text-[#991b1b]"
            >
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-[#dc2626]" />
              <span>{error}</span>
            </div>
          )}

          <p className="text-center text-[11px] leading-relaxed text-[#6e8277]">
            Akun tetap tersimpan di HP ini (tidak logout otomatis) sampai Anda memilih <strong>Keluar / Ganti Akun</strong>.
          </p>
        </div>
      </main>
    </div>
  );
}
