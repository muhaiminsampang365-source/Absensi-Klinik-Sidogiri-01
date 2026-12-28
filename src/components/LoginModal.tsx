import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarOff,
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
  SHIFTS,
  ShiftKey,
  StaffMember,
  detectAutoShift,
  formatClock,
  formatDecimalHours,
  formatDuration,
  formatFullDateId,
  formatHijriDateId,
  getFixedShift,
  getShiftOptionsForUser,
  isActiveOpenCheckIn,
  isAdmin,
  isShiftStaff,
} from '../data/clinicData';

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
  onAdminLogin: (userInput: string, passwordInput: string) => boolean;
  onBiometricLogin: (uid: string) => boolean;
  onKeepSession: (
    staffMember: StaffMember,
    feedback?: { text: string; isWarning: boolean }
  ) => void;
  onStaffKioskSubmit: (
    staffMember: StaffMember,
    kind: AttendanceKind,
    selectedShift: ShiftKey,
    latestLog: AttendanceLog | null
  ) => Promise<KioskAttendanceResult>;
  findStaffByLogin: (userInput: string) => StaffMember | undefined;
  getCachedLatestLog: (member: StaffMember) => AttendanceLog | null;
  fetchLatestLog: (member: StaffMember) => Promise<AttendanceLog | null>;
}

export function LoginModal({
  now,
  dbReady,
  onAdminLogin,
  onBiometricLogin,
  onKeepSession,
  onStaffKioskSubmit,
  findStaffByLogin,
  getCachedLatestLog,
  fetchLatestLog,
}: LoginModalProps) {
  const [userInput, setUserInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedMode, setSelectedMode] = useState<'hadir' | 'izin' | null>(null);
  const [selectedShift, setSelectedShift] = useState<ShiftKey>('Pagi');
  const [needsShiftPick, setNeedsShiftPick] = useState(false);
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [keepLoggedIn, setKeepLoggedIn] = useState(true);
  const [biometricCreds, setBiometricCreds] = useState<BiometricCredentialRecord[]>(() =>
    loadBiometricCredentials()
  );
  const [quickPins, setQuickPins] = useState<QuickPinRecord[]>(() => loadQuickPins());
  const [pinLoginOpen, setPinLoginOpen] = useState(false);
  const [pinLoginValue, setPinLoginValue] = useState('');
  const [remoteLatestLog, setRemoteLatestLog] = useState<{
    uid: string;
    log: AttendanceLog | null;
  } | null>(null);
  const [lastResult, setLastResult] = useState<KioskAttendanceResult | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setBiometricCreds(loadBiometricCredentials());
    setQuickPins(loadQuickPins());
  }, []);

  const handleChooseMode = (mode: 'hadir' | 'izin') => {
    if (isBusy) return;
    setSelectedMode(mode);
    setError('');
    setNeedsShiftPick(false);
    if (mode === 'izin' && passwordInput) {
      setPasswordInput('');
    }
    window.setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
  };

  const trimmedUser = userInput.trim();
  const matchedStaff = trimmedUser.length > 0 ? findStaffByLogin(trimmedUser) : undefined;
  const requiresPassword = Boolean(matchedStaff && isAdmin(matchedStaff));
  const isRegularStaffMatched = Boolean(matchedStaff && !requiresPassword);

  useEffect(() => {
    if (!matchedStaff || isAdmin(matchedStaff)) {
      setRemoteLatestLog(null);
      setNeedsShiftPick(false);
      return;
    }

    const fixed = getFixedShift(matchedStaff);
    if (fixed) {
      setSelectedShift(fixed);
      setNeedsShiftPick(false);
    } else if (isShiftStaff(matchedStaff)) {
      const detected = detectAutoShift(matchedStaff);
      setSelectedShift(detected ?? getShiftOptionsForUser(matchedStaff)[0]);
      setNeedsShiftPick(!detected);
    } else {
      setNeedsShiftPick(false);
    }

    if (!dbReady) {
      setRemoteLatestLog({
        uid: matchedStaff.uid,
        log: getCachedLatestLog(matchedStaff),
      });
      return;
    }

    let cancelled = false;
    void fetchLatestLog(matchedStaff).then((latest) => {
      if (cancelled) return;
      setRemoteLatestLog({
        uid: matchedStaff.uid,
        log: latest ?? getCachedLatestLog(matchedStaff),
      });
    });

    return () => {
      cancelled = true;
    };
  }, [matchedStaff?.uid, dbReady, fetchLatestLog, getCachedLatestLog]);

  const effectiveLatestLog = matchedStaff
    ? remoteLatestLog && remoteLatestLog.uid === matchedStaff.uid
      ? remoteLatestLog.log
      : getCachedLatestLog(matchedStaff)
    : null;

  const activeCheckIn =
    isRegularStaffMatched && isActiveOpenCheckIn(effectiveLatestLog, now.getTime())
      ? effectiveLatestLog
      : null;

  const submitKioskAction = async (mode: 'hadir' | 'izin') => {
    if (isBusy) return;

    if (!trimmedUser) {
      setError('Masukkan ID Personalia terlebih dahulu.');
      return;
    }

    const found = findStaffByLogin(trimmedUser);
    if (!found) {
      setError('ID Personalia tidak ditemukan.');
      return;
    }

    // Admin & Kabag must enter password to access dashboard
    if (isAdmin(found)) {
      if (mode === 'izin') {
        setError('Tombol Izin hanya untuk presensi staf. Akun Admin & Kabag wajib login dengan sandi.');
        return;
      }
      if (!passwordInput.trim()) {
        setError('Masukkan sandi untuk Admin / Kabag.');
        return;
      }
      const ok = onAdminLogin(trimmedUser, passwordInput.trim());
      if (!ok) {
        setError('Username atau sandi salah.');
      } else {
        setError('');
      }
      return;
    }

    // Regular staff: instant kiosk check-in / check-out / izin by ID Personalia alone (no GPS required)
    setError('');
    setIsBusy(true);
    try {
      const freshLatest = dbReady
        ? (await fetchLatestLog(found)) ?? getCachedLatestLog(found)
        : getCachedLatestLog(found);

      if (mode === 'izin') {
        const result = await onStaffKioskSubmit(found, 'Izin', selectedShift, freshLatest);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        if (keepLoggedIn) {
          onKeepSession(found, {
            text: `✓ ${found.n} — ${result.message}`,
            isWarning: result.isWarning,
          });
          return;
        }
        setLastResult(result);
        setUserInput('');
        setPasswordInput('');
        setNeedsShiftPick(false);
        setRemoteLatestLog(null);
        setSelectedMode(null);
        return;
      }

      const isOpen = isActiveOpenCheckIn(freshLatest, Date.now());
      const targetKind: AttendanceKind = isOpen ? 'Pulang' : 'Masuk';

      const fixed = getFixedShift(found);
      let shiftToUse: ShiftKey = fixed ?? selectedShift;
      if (targetKind === 'Masuk' && isShiftStaff(found) && !fixed && needsShiftPick) {
        shiftToUse = selectedShift;
      } else if (targetKind === 'Masuk' && isShiftStaff(found) && !fixed) {
        const auto = detectAutoShift(found);
        if (!auto) {
          setNeedsShiftPick(true);
          setError(
            'Shift tidak terdeteksi otomatis untuk jam sekarang. Pilih shift di bawah lalu tekan HADIR.'
          );
          return;
        }
        shiftToUse = auto;
      }

      const result = await onStaffKioskSubmit(found, targetKind, shiftToUse, freshLatest);
      if (!result.ok) {
        setError(result.message);
        return;
      }

      if (keepLoggedIn) {
        onKeepSession(found, {
          text: `✓ ${found.n} — Absen ${targetKind} berhasil. ${result.message}`,
          isWarning: result.isWarning,
        });
        return;
      }

      setLastResult(result);
      setUserInput('');
      setPasswordInput('');
      setNeedsShiftPick(false);
      setRemoteLatestLog(null);
      setSelectedMode(null);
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

      // If Admin/Kabag or user hasn't picked a mode, open their dashboard/Absensi directly with persistent session
      if (isAdmin(found) || selectedMode === null) {
        const ok = onBiometricLogin(found.uid);
        if (!ok) {
          setError('Gagal membuka akun dari sidik jari. Silakan login manual.');
        }
        return;
      }

      // Regular staff with HADIR / IZIN mode already picked: record attendance immediately using their scanned ID
      const freshLatest = dbReady
        ? (await fetchLatestLog(found)) ?? getCachedLatestLog(found)
        : getCachedLatestLog(found);

      if (selectedMode === 'izin') {
        const result = await onStaffKioskSubmit(found, 'Izin', selectedShift, freshLatest);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        if (keepLoggedIn) {
          onKeepSession(found, {
            text: `✓ ${found.n} — ${result.message}`,
            isWarning: result.isWarning,
          });
          return;
        }
        setLastResult(result);
        setSelectedMode(null);
        return;
      }

      const isOpen = isActiveOpenCheckIn(freshLatest, Date.now());
      const targetKind: AttendanceKind = isOpen ? 'Pulang' : 'Masuk';
      const fixed = getFixedShift(found);
      let shiftToUse: ShiftKey = fixed ?? selectedShift;
      if (targetKind === 'Masuk' && isShiftStaff(found) && !fixed) {
        const auto = detectAutoShift(found);
        if (!auto) {
          onKeepSession(found, {
            text: 'Login sidik jari berhasil. Shift tidak terdeteksi otomatis untuk jam sekarang — pilih shift lalu tekan Absen Sekarang.',
            isWarning: true,
          });
          return;
        }
        shiftToUse = auto;
      }

      const result = await onStaffKioskSubmit(found, targetKind, shiftToUse, freshLatest);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      if (keepLoggedIn) {
        onKeepSession(found, {
          text: `✓ ${found.n} — Absen ${targetKind} berhasil. ${result.message}`,
          isWarning: result.isWarning,
        });
        return;
      }
      setLastResult(result);
      setSelectedMode(null);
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
      if (isAdmin(found) || selectedMode === null) {
        const ok = onBiometricLogin(found.uid);
        if (!ok) {
          setError('Gagal membuka akun dari PIN Cepat. Silakan login manual.');
        }
        return;
      }
      const freshLatest = dbReady
        ? (await fetchLatestLog(found)) ?? getCachedLatestLog(found)
        : getCachedLatestLog(found);
      if (selectedMode === 'izin') {
        const result = await onStaffKioskSubmit(found, 'Izin', selectedShift, freshLatest);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        if (keepLoggedIn) {
          onKeepSession(found, {
            text: `✓ ${found.n} — ${result.message}`,
            isWarning: result.isWarning,
          });
          return;
        }
        setLastResult(result);
        setSelectedMode(null);
        return;
      }
      const isOpen = isActiveOpenCheckIn(freshLatest, Date.now());
      const targetKind: AttendanceKind = isOpen ? 'Pulang' : 'Masuk';
      const fixed = getFixedShift(found);
      let shiftToUse: ShiftKey = fixed ?? selectedShift;
      if (targetKind === 'Masuk' && isShiftStaff(found) && !fixed) {
        const auto = detectAutoShift(found);
        if (!auto) {
          onKeepSession(found, {
            text: 'Login PIN Cepat berhasil. Shift tidak terdeteksi otomatis — pilih shift lalu tekan Absen Sekarang.',
            isWarning: true,
          });
          return;
        }
        shiftToUse = auto;
      }
      const result = await onStaffKioskSubmit(found, targetKind, shiftToUse, freshLatest);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      if (keepLoggedIn) {
        onKeepSession(found, {
          text: `✓ ${found.n} — Absen ${targetKind} berhasil. ${result.message}`,
          isWarning: result.isWarning,
        });
        return;
      }
      setLastResult(result);
      setSelectedMode(null);
    } finally {
      setIsBusy(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedMode) {
      setError('Pilih tombol HADIR atau IZIN terlebih dahulu.');
      return;
    }
    await submitKioskAction(selectedMode);
  };

  // Only display the summary card AFTER the staff submits their ID Personalia via the buttons / Enter
  const resultCard = lastResult
    ? {
        mode: lastResult.kind,
        staff: lastResult.staff,
        checkInTs: lastResult.checkInTs,
        checkOutTs: lastResult.checkOutTs,
        durationMinutes: lastResult.durationMinutes,
        shift: lastResult.shift,
        caption: lastResult.message,
        isWarning: lastResult.isWarning,
      }
    : null;

  const isPulangCard = resultCard?.mode === 'Pulang';
  const isIzinCard = resultCard?.mode === 'Izin';

  return (
    <div className="ks-kiosk-bg min-h-screen w-full text-white flex flex-col">
      {/* Top Bar */}
      <header className="w-full max-w-5xl mx-auto px-5 sm:px-8 pt-5 pb-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 sm:h-11 sm:w-11 shrink-0 rounded-xl bg-white p-1 overflow-hidden flex items-center justify-center shadow-sm">
            <img
              src={LOGO_SRC}
              alt="Logo Klinik Sidogiri"
              className="h-full w-full object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-base sm:text-lg tracking-[0.04em] uppercase leading-tight truncate text-white">
              Kios Absensi — Sidogiri
            </div>
            <div className="text-xs text-[#ffe4e6] truncate">
              Presensi Staf · Klinik Pratama Sidogiri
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
      </header>

      {/* Main Centered Kiosk Stage */}
      <main className="flex-1 w-full max-w-lg mx-auto px-5 sm:px-6 py-8 sm:py-12 flex flex-col items-center justify-center">
        {/* Live Digital Clock */}
        <div className="flex items-center justify-center gap-2.5 sm:gap-3 text-white">
          <Clock className="h-6 w-6 sm:h-7 sm:w-7 text-[#fecdd3] shrink-0" />
          <span className="font-bold text-4xl sm:text-[3.25rem] leading-none tracking-[0.03em] tabular-nums">
            {formatClock(now)}
          </span>
          <span className="text-xs sm:text-sm font-semibold tracking-wider text-[#ffe4e6] self-end mb-1.5">
            WIB
          </span>
        </div>

        {/* Bold Kiosk Title */}
        <h1
          className="mt-3 text-center font-bold text-3xl sm:text-[2.5rem] leading-[1.12] tracking-tight text-white"
          style={{ textWrap: 'balance' }}
        >
          Presensi Staf
          <br />
          Klinik Sidogiri
        </h1>

        <p className="mt-3 text-sm sm:text-base text-white font-medium text-center">
          Awali dengan Bismillah
        </p>
        <p className="mt-1 text-sm sm:text-[0.95rem] text-[#ffe4e6] font-medium text-center tabular-nums">
          {formatHijriDateId(now)}
        </p>
        <p className="mt-0.5 text-xs text-[#fecdd3] text-center tabular-nums">
          {formatFullDateId(now)}
        </p>

        {/* Step 1: Choose HADIR or IZIN first; Step 2: Reveal ID Personalia input */}
        <form onSubmit={(e) => void handleSubmit(e)} className="w-full mt-7 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleChooseMode('hadir')}
              aria-pressed={selectedMode === 'hadir'}
              className={`rounded-2xl px-4 font-bold tracking-wide uppercase flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-70 border-2 ${
                selectedMode === null ? 'min-h-[68px] text-base sm:text-lg shadow-xl' : 'min-h-[48px] text-sm'
              }`}
              style={{
                backgroundColor:
                  selectedMode === 'hadir' || selectedMode === null
                    ? '#ffffff'
                    : 'rgba(255,255,255,0.12)',
                borderColor:
                  selectedMode === 'hadir'
                    ? '#ffffff'
                    : selectedMode === null
                      ? '#ffffff'
                      : 'rgba(255,255,255,0.32)',
                color:
                  selectedMode === 'hadir' || selectedMode === null ? '#b91c1c' : '#ffffff',
              }}
            >
              <ArrowRight className={selectedMode === null ? 'h-5 w-5 shrink-0' : 'h-4 w-4 shrink-0'} />
              <span>Hadir</span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleChooseMode('izin')}
              aria-pressed={selectedMode === 'izin'}
              className={`rounded-2xl px-4 font-bold tracking-wide uppercase flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-70 border-2 ${
                selectedMode === null ? 'min-h-[68px] text-base sm:text-lg shadow-xl' : 'min-h-[48px] text-sm'
              }`}
              style={{
                backgroundColor:
                  selectedMode === 'izin' || selectedMode === null
                    ? '#fef3c7'
                    : 'rgba(255,255,255,0.12)',
                borderColor:
                  selectedMode === 'izin'
                    ? '#fde68a'
                    : selectedMode === null
                      ? '#fde68a'
                      : 'rgba(255,255,255,0.32)',
                color:
                  selectedMode === 'izin' || selectedMode === null ? '#92400e' : '#ffffff',
              }}
            >
              <CalendarOff className={selectedMode === null ? 'h-5 w-5 shrink-0' : 'h-4 w-4 shrink-0'} />
              <span>Izin</span>
            </button>
          </div>

          {selectedMode !== null && (
            <div className="flex items-stretch w-full rounded-2xl bg-white shadow-2xl overflow-hidden focus-within:ring-4 focus-within:ring-white/40 transition-shadow">
              <input
                ref={inputRef}
                id="login-user"
                type="text"
                inputMode="numeric"
                autoComplete="username"
                disabled={isBusy}
                placeholder={
                  selectedMode === 'izin'
                    ? 'Ketik ID Personalia (Izin)'
                    : 'Ketik / scan ID Personalia'
                }
                value={userInput}
                onChange={(e) => {
                  const next = e.target.value;
                  setUserInput(next);
                  const nextStaff = findStaffByLogin(next.trim());
                  if (!(nextStaff && isAdmin(nextStaff)) && passwordInput) {
                    setPasswordInput('');
                  }
                  if (error) setError('');
                }}
                aria-label="Ketik atau scan ID Personalia"
                className="flex-1 min-w-0 min-h-[60px] sm:min-h-[64px] px-4 sm:px-5 bg-white text-[#1f0d10] placeholder-[#7c6166] text-lg sm:text-xl font-bold focus:outline-none disabled:opacity-70"
              />
              <button
                type="submit"
                disabled={isBusy}
                aria-label={
                  selectedMode === 'izin'
                    ? 'Kirim Izin tanpa jam'
                    : requiresPassword
                      ? 'Masuk Admin atau Kabag'
                      : 'Kirim Absen Hadir'
                }
                className="w-16 sm:w-[72px] shrink-0 text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-70"
                style={{
                  backgroundColor: selectedMode === 'izin' ? '#d97706' : '#c81e1e',
                }}
              >
                <ArrowRight className="h-6 w-6 sm:h-7 sm:w-7" />
              </button>
            </div>
          )}

          {/* Admin & Kabag Password Input (only shown in Hadir mode for Admin/Kabag IDs) */}
          {selectedMode === 'hadir' && requiresPassword && (
            <div className="flex items-stretch w-full rounded-2xl bg-white shadow-xl overflow-hidden focus-within:ring-4 focus-within:ring-white/40 transition-shadow">
              <div className="pl-4 flex items-center text-[#7c6166]">
                <Lock className="h-5 w-5" />
              </div>
              <input
                id="login-pass"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Masukkan sandi Admin / Kabag"
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value);
                  if (error) setError('');
                }}
                aria-label="Sandi Admin atau Kabag"
                className="flex-1 min-w-0 min-h-[52px] px-3 bg-white text-[#1f0d10] placeholder-[#7c6166] text-base font-semibold focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                className="w-12 shrink-0 flex items-center justify-center text-[#7c6166] hover:text-[#1f0d10] cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          )}

          {/* Optional Shift Picker (only in Hadir mode when a shift staff scans outside auto-window) */}
          {selectedMode === 'hadir' &&
            isRegularStaffMatched &&
            matchedStaff &&
            !activeCheckIn &&
            needsShiftPick &&
            isShiftStaff(matchedStaff) &&
            !getFixedShift(matchedStaff) && (
              <div className="grid grid-cols-3 gap-2 pt-1">
                {getShiftOptionsForUser(matchedStaff).map((key) => {
                  const active = selectedShift === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setSelectedShift(key);
                        if (error) setError('');
                      }}
                      className="min-h-[52px] px-2 py-2 rounded-xl border text-center transition-colors cursor-pointer"
                      style={{
                        borderColor: active ? '#ffffff' : 'rgba(255,255,255,0.28)',
                        backgroundColor: active
                          ? '#ffffff'
                          : 'rgba(255,255,255,0.1)',
                        color: active ? '#991b1b' : '#ffffff',
                      }}
                    >
                      <div className="text-xs font-bold leading-tight">
                        {key.replace('Petugas ', '')}
                      </div>
                      <div
                        className="mt-0.5 text-[11px] tabular-nums"
                        style={{ color: active ? '#7f1d1d' : 'rgba(255,255,255,0.85)' }}
                      >
                        {SHIFTS[key].l}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

          {selectedMode !== null && !requiresPassword && (
            <label className="flex items-center justify-center gap-2 text-xs text-[#ffe4e6] cursor-pointer select-none pt-0.5">
              <input
                type="checkbox"
                checked={keepLoggedIn}
                onChange={(e) => setKeepLoggedIn(e.target.checked)}
                className="h-4 w-4 accent-[#fef3c7] rounded cursor-pointer"
              />
              <span>
                Tetap masuk di HP ini (absensi selalu terbuka, tidak logout otomatis)
              </span>
            </label>
          )}

          {/* Biometric / Fingerprint Login & Quick Attendance */}
          <div className="space-y-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleBiometricScanLogin()}
              className="w-full min-h-[52px] px-4 rounded-2xl border border-white/35 bg-white/14 hover:bg-white/22 text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-65 shadow-md"
            >
              <Fingerprint className="h-5 w-5 text-[#fef3c7] shrink-0" />
              <span>
                {isBusy
                  ? 'Memproses…'
                  : selectedMode === 'hadir'
                    ? 'Scan Sidik Jari — Absen Hadir'
                    : selectedMode === 'izin'
                      ? 'Scan Sidik Jari — Izin'
                      : biometricCreds.length > 0
                        ? `Masuk dengan Sidik Jari / Biometrik (${biometricCreds.length})`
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
                className="w-full min-h-[46px] px-4 rounded-2xl border border-[#fef3c7]/50 bg-[#fef3c7]/16 hover:bg-[#fef3c7]/24 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-65"
              >
                <KeyRound className="h-4 w-4 text-[#fef3c7] shrink-0" />
                <span>Masuk dengan PIN Cepat ({quickPins.length})</span>
              </button>
            )}

            {pinLoginOpen && (
              <div className="flex items-stretch w-full rounded-2xl bg-white shadow-xl overflow-hidden focus-within:ring-4 focus-within:ring-white/40">
                <div className="pl-3.5 flex items-center text-[#7c6166]">
                  <KeyRound className="h-4 w-4" />
                </div>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus
                  placeholder="Masukkan PIN 4–6 angka"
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
                  className="flex-1 min-w-0 min-h-[50px] px-3 bg-white text-[#1f0d10] placeholder-[#7c6166] text-base font-bold tracking-widest tabular-nums focus:outline-none"
                />
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleQuickPinLogin()}
                  className="px-4 shrink-0 text-white text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-65"
                  style={{ backgroundColor: '#c81e1e' }}
                >
                  Masuk
                </button>
              </div>
            )}
          </div>

          <p className="text-center text-xs text-[#ffe4e6] leading-relaxed">
            {selectedMode === null ? (
              <>
                Pilih <strong className="text-white">Hadir</strong> atau <strong className="text-white">Izin</strong> untuk mengetik ID Personalia, atau gunakan <strong className="text-white">Sidik Jari / Biometrik</strong>.
              </>
            ) : selectedMode === 'izin' ? (
              <>
                Mode <strong className="text-white">Izin</strong> aktif · Masukkan ID Personalia lalu tekan panah (tanpa jam piket).
              </>
            ) : requiresPassword ? (
              'Akun Admin & Kabag wajib memasukkan username dan sandi.'
            ) : (
              <>
                Mode <strong className="text-white">Hadir</strong> aktif · Masukkan ID Personalia lalu tekan panah atau <strong className="text-white">Enter</strong>.
              </>
            )}
          </p>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl px-4 py-3 text-xs sm:text-sm font-medium bg-white text-[#991b1b] shadow-lg"
            >
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-[#c81e1e]" />
              <span>{error}</span>
            </div>
          )}
        </form>

        {/* Red & White Summary Card (appears ONLY after clicking HADIR / IZIN / Enter) */}
        {resultCard && (
          <div
            className="w-full mt-6 rounded-[24px] p-5 sm:p-6 shadow-2xl transition-colors border"
            style={{
              backgroundColor: isPulangCard ? '#c81e1e' : '#ffffff',
              borderColor: isPulangCard
                ? 'rgba(255,255,255,0.3)'
                : isIzinCard
                  ? '#f59e0b'
                  : 'rgba(255,255,255,0.9)',
              color: isPulangCard ? '#ffffff' : isIzinCard ? '#78350f' : '#7f1d1d',
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className="h-12 w-12 shrink-0 rounded-full flex items-center justify-center shadow-sm"
                  style={{
                    backgroundColor: isPulangCard
                      ? '#ffffff'
                      : isIzinCard
                        ? '#fef3c7'
                        : '#b91c1c',
                    color: isPulangCard
                      ? '#b91c1c'
                      : isIzinCard
                        ? '#b45309'
                        : '#ffffff',
                  }}
                >
                  {isIzinCard ? (
                    <CalendarOff className="h-6 w-6" />
                  ) : (
                    <User className="h-7 w-7" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-lg sm:text-xl leading-tight tracking-wide uppercase truncate">
                    {resultCard.staff.n}
                  </div>
                  <div
                    className="mt-0.5 text-sm truncate"
                    style={{
                      color: isPulangCard
                        ? 'rgba(255,255,255,0.9)'
                        : isIzinCard
                          ? '#92400e'
                          : '#6b474b',
                    }}
                  >
                    {resultCard.staff.r}
                    {!isIzinCard && resultCard.shift ? ` · ${resultCard.shift}` : ''}
                  </div>
                </div>
              </div>
              {isIzinCard && (
                <span className="shrink-0 px-3 py-1 rounded-lg bg-[#fef3c7] text-[#92400e] text-xs font-bold uppercase tracking-wider">
                  Izin
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5 mt-4">
              <div
                className="rounded-2xl px-2 py-3 text-center"
                style={{
                  backgroundColor: isPulangCard
                    ? 'rgba(255,255,255,0.18)'
                    : isIzinCard
                      ? 'rgba(217,119,6,0.09)'
                      : 'rgba(185,28,28,0.08)',
                }}
              >
                <div
                  className="text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase"
                  style={{
                    color: isPulangCard
                      ? 'rgba(255,255,255,0.88)'
                      : isIzinCard
                        ? '#92400e'
                        : '#991b1b',
                  }}
                >
                  Masuk
                </div>
                <div className="mt-1 font-bold text-sm sm:text-base tabular-nums">
                  {isIzinCard ? '—' : formatClock(new Date(resultCard.checkInTs))}
                </div>
              </div>

              <div
                className="rounded-2xl px-2 py-3 text-center"
                style={{
                  backgroundColor: isPulangCard
                    ? 'rgba(255,255,255,0.18)'
                    : isIzinCard
                      ? 'rgba(217,119,6,0.09)'
                      : 'rgba(185,28,28,0.08)',
                }}
              >
                <div
                  className="text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase"
                  style={{
                    color: isPulangCard
                      ? 'rgba(255,255,255,0.88)'
                      : isIzinCard
                        ? '#92400e'
                        : '#991b1b',
                  }}
                >
                  Pulang
                </div>
                <div className="mt-1 font-bold text-sm sm:text-base tabular-nums">
                  {!isIzinCard && resultCard.checkOutTs
                    ? formatClock(new Date(resultCard.checkOutTs))
                    : '—'}
                </div>
              </div>

              <div
                className="rounded-2xl px-2 py-3 text-center"
                style={{
                  backgroundColor: isPulangCard
                    ? 'rgba(255,255,255,0.18)'
                    : isIzinCard
                      ? 'rgba(217,119,6,0.09)'
                      : 'rgba(185,28,28,0.08)',
                }}
              >
                <div
                  className="text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase"
                  style={{
                    color: isPulangCard
                      ? 'rgba(255,255,255,0.88)'
                      : isIzinCard
                        ? '#92400e'
                        : '#991b1b',
                  }}
                >
                  Total Jam
                </div>
                <div className="mt-1 font-bold text-sm sm:text-base tabular-nums">
                  {resultCard.mode === 'Pulang'
                    ? formatDecimalHours(resultCard.durationMinutes)
                    : '—'}
                </div>
              </div>
            </div>

            <p
              className="mt-3 text-[11px] sm:text-xs text-center leading-relaxed"
              style={{
                color: isPulangCard
                  ? 'rgba(255,255,255,0.92)'
                  : isIzinCard
                    ? '#92400e'
                    : '#6b474b',
              }}
            >
              {resultCard.caption}
              {resultCard.mode === 'Pulang' && (
                <>
                  {' '}
                  · Total: <strong>{formatDuration(resultCard.durationMinutes)}</strong>
                </>
              )}
            </p>
          </div>
        )}

      </main>
    </div>
  );
}
