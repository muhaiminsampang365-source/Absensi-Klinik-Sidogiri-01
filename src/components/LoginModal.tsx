import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Eye,
  EyeOff,
  Lock,
  MapPin,
  User,
} from 'lucide-react';
import {
  AttendanceKind,
  AttendanceLog,
  CLINIC_LOCATION,
  LOGO_SRC,
  SHIFTS,
  ShiftKey,
  StaffMember,
  calculateDistanceMeters,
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
  isMobileDevice,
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
  onStaffKioskSubmit,
  findStaffByLogin,
  getCachedLatestLog,
  fetchLatestLog,
}: LoginModalProps) {
  const [userInput, setUserInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedShift, setSelectedShift] = useState<ShiftKey>('Pagi');
  const [needsShiftPick, setNeedsShiftPick] = useState(false);
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [remoteLatestLog, setRemoteLatestLog] = useState<{
    uid: string;
    log: AttendanceLog | null;
  } | null>(null);
  const [lastResult, setLastResult] = useState<KioskAttendanceResult | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const isMobile = isMobileDevice();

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

  const checkLocationIfMobile = (): Promise<string | null> => {
    if (!isMobile) return Promise.resolve(null);
    if (!navigator.geolocation) {
      return Promise.resolve(
        'Browser HP tidak mendukung lokasi GPS. Absen lewat HP wajib mengaktifkan GPS.'
      );
    }
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const distance = Math.round(
            calculateDistanceMeters(
              position.coords.latitude,
              position.coords.longitude,
              CLINIC_LOCATION.lat,
              CLINIC_LOCATION.lng
            )
          );
          const accuracy = Math.round(position.coords.accuracy);

          if (accuracy > CLINIC_LOCATION.maxAccuracyMeters) {
            resolve(
              `Akurasi lokasi kurang baik (±${accuracy} m). Aktifkan lokasi presisi/GPS lalu coba lagi.`
            );
            return;
          }
          if (distance > CLINIC_LOCATION.radiusMeters) {
            resolve(
              `Anda berada ±${distance} m dari Klinik Sidogiri. Absen lewat HP wajib di area klinik (maks. ${CLINIC_LOCATION.radiusMeters} m).`
            );
            return;
          }
          resolve(null);
        },
        (err) => {
          resolve(
            err.code === 1
              ? 'Izin lokasi ditolak. Absen lewat HP wajib mengaktifkan izin lokasi GPS.'
              : 'Lokasi GPS tidak dapat dibaca. Pastikan GPS HP aktif lalu coba lagi.'
          );
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      );
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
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

    // Regular staff: instant kiosk check-in / check-out by ID Personalia alone
    setError('');
    setIsBusy(true);
    try {
      const freshLatest = dbReady
        ? (await fetchLatestLog(found)) ?? getCachedLatestLog(found)
        : getCachedLatestLog(found);
      const isOpen = isActiveOpenCheckIn(freshLatest, Date.now());
      const targetKind: AttendanceKind = isOpen ? 'Pulang' : 'Masuk';

      const fixed = getFixedShift(found);
      let shiftToUse: ShiftKey = fixed ?? selectedShift;
      if (targetKind === 'Masuk' && isShiftStaff(found) && !fixed && needsShiftPick) {
        // use staff's selected shift from inline picker
        shiftToUse = selectedShift;
      } else if (targetKind === 'Masuk' && isShiftStaff(found) && !fixed) {
        const auto = detectAutoShift(found);
        if (!auto) {
          setNeedsShiftPick(true);
          setError(
            'Shift tidak terdeteksi otomatis untuk jam sekarang. Pilih shift di bawah lalu tekan panah.'
          );
          return;
        }
        shiftToUse = auto;
      }

      const gpsError = await checkLocationIfMobile();
      if (gpsError) {
        setError(gpsError);
        return;
      }

      const result = await onStaffKioskSubmit(found, targetKind, shiftToUse, freshLatest);
      if (!result.ok) {
        setError(result.message);
        return;
      }

      setLastResult(result);
      setUserInput('');
      setPasswordInput('');
      setNeedsShiftPick(false);
      setRemoteLatestLog(null);
      window.setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
    } finally {
      setIsBusy(false);
    }
  };

  // Only display the summary card AFTER the staff submits their ID Personalia via the arrow button / Enter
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

        {/* Primary White Kiosk Input + Red Arrow Button */}
        <form onSubmit={(e) => void handleSubmit(e)} className="w-full mt-7 space-y-3">
          <div className="flex items-stretch w-full rounded-2xl bg-white shadow-2xl overflow-hidden focus-within:ring-4 focus-within:ring-white/40 transition-shadow">
            <input
              ref={inputRef}
              id="login-user"
              type="text"
              inputMode="numeric"
              autoComplete="username"
              autoFocus
              disabled={isBusy}
              placeholder="Ketik / scan ID Personalia"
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
              aria-label={requiresPassword ? 'Masuk Admin atau Kabag' : 'Kirim Absensi'}
              className="w-16 sm:w-[72px] shrink-0 bg-[#c81e1e] hover:bg-[#a81818] active:bg-[#8d1313] text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-70"
            >
              <ArrowRight className="h-6 w-6 sm:h-7 sm:w-7" />
            </button>
          </div>

          {/* Admin & Kabag Password Input (only shown for Admin/Kabag IDs) */}
          {requiresPassword && (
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

          {/* Optional Shift Picker (only when a shift staff scans outside auto-window) */}
          {isRegularStaffMatched &&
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

          <p className="text-center text-xs text-[#ffe4e6] leading-relaxed">
            {requiresPassword ? (
              'Akun Admin & Kabag wajib memasukkan username dan sandi.'
            ) : (
              <>
                Tekan <strong className="text-white">Enter</strong> setelah scan / ketik ID Personalia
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

        {/* Red & White Summary Card (appears ONLY after clicking arrow / pressing Enter) */}
        {resultCard && (
          <div
            className="w-full mt-6 rounded-[24px] p-5 sm:p-6 shadow-2xl transition-colors border"
            style={{
              backgroundColor: isPulangCard ? '#c81e1e' : '#ffffff',
              borderColor: isPulangCard ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.9)',
              color: isPulangCard ? '#ffffff' : '#7f1d1d',
            }}
          >
            <div className="flex items-center gap-3.5">
              <div
                className="h-12 w-12 shrink-0 rounded-full flex items-center justify-center shadow-sm"
                style={{
                  backgroundColor: isPulangCard ? '#ffffff' : '#b91c1c',
                  color: isPulangCard ? '#b91c1c' : '#ffffff',
                }}
              >
                <User className="h-7 w-7" />
              </div>
              <div className="min-w-0">
                <div className="font-bold text-lg sm:text-xl leading-tight tracking-wide uppercase truncate">
                  {resultCard.staff.n}
                </div>
                <div
                  className="mt-0.5 text-sm truncate"
                  style={{
                    color: isPulangCard ? 'rgba(255,255,255,0.9)' : '#6b474b',
                  }}
                >
                  {resultCard.staff.r}
                  {resultCard.shift ? ` · ${resultCard.shift}` : ''}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 mt-4">
              <div
                className="rounded-2xl px-2 py-3 text-center"
                style={{
                  backgroundColor: isPulangCard
                    ? 'rgba(255,255,255,0.18)'
                    : 'rgba(185,28,28,0.08)',
                }}
              >
                <div
                  className="text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase"
                  style={{
                    color: isPulangCard ? 'rgba(255,255,255,0.88)' : '#991b1b',
                  }}
                >
                  Masuk
                </div>
                <div className="mt-1 font-bold text-sm sm:text-base tabular-nums">
                  {formatClock(new Date(resultCard.checkInTs))}
                </div>
              </div>

              <div
                className="rounded-2xl px-2 py-3 text-center"
                style={{
                  backgroundColor: isPulangCard
                    ? 'rgba(255,255,255,0.18)'
                    : 'rgba(185,28,28,0.08)',
                }}
              >
                <div
                  className="text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase"
                  style={{
                    color: isPulangCard ? 'rgba(255,255,255,0.88)' : '#991b1b',
                  }}
                >
                  Pulang
                </div>
                <div className="mt-1 font-bold text-sm sm:text-base tabular-nums">
                  {resultCard.checkOutTs
                    ? formatClock(new Date(resultCard.checkOutTs))
                    : '—'}
                </div>
              </div>

              <div
                className="rounded-2xl px-2 py-3 text-center"
                style={{
                  backgroundColor: isPulangCard
                    ? 'rgba(255,255,255,0.18)'
                    : 'rgba(185,28,28,0.08)',
                }}
              >
                <div
                  className="text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase"
                  style={{
                    color: isPulangCard ? 'rgba(255,255,255,0.88)' : '#991b1b',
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
                color: isPulangCard ? 'rgba(255,255,255,0.92)' : '#6b474b',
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

        {/* Quiet GPS rule note */}
        <p className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-[#fecdd3] text-center leading-relaxed">
          <MapPin className="h-3.5 w-3.5 shrink-0" />
          <span>
            {isMobile
              ? `Absen lewat HP wajib mengaktifkan GPS di area Klinik Sidogiri (maks. ${CLINIC_LOCATION.radiusMeters} m).`
              : 'Akses laptop/komputer tetap bisa absen tanpa mengaktifkan GPS.'}
          </span>
        </p>
      </main>
    </div>
  );
}
