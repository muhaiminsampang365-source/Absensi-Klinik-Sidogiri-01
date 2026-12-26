import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock, Lock, LogOut, MapPin, AlertTriangle } from 'lucide-react';
import {
  AttendanceKind,
  AttendanceLog,
  CLINIC_LOCATION,
  SHIFTS,
  ShiftKey,
  StaffMember,
  calculateDistanceMeters,
  detectAutoShift,
  formatClock,
  formatDuration,
  formatFullDateId,
  getFixedShift,
  getShiftOptionsForUser,
  isActiveOpenCheckIn,
  isMobileDevice,
  isPetugasStaff,
  isShiftStaff,
  isWarningStatus,
} from '../data/clinicData';
import { TarifKendaraanCard } from './TarifKendaraanCard';

interface FeedbackState {
  text: string;
  isWarning: boolean;
}

interface AbsenViewProps {
  me: StaffMember;
  now: Date;
  myLogs: AttendanceLog[];
  autoAbsenPending?: boolean;
  logsLoaded?: boolean;
  onAutoAbsenHandled?: () => void;
  onLogout: () => void;
  onSubmitAttendance: (
    kind: AttendanceKind,
    shiftSel: ShiftKey
  ) => Promise<FeedbackState | null>;
}

export function AbsenView({
  me,
  now,
  myLogs,
  autoAbsenPending = false,
  logsLoaded = false,
  onAutoAbsenHandled,
  onLogout,
  onSubmitAttendance,
}: AbsenViewProps) {
  const [kind, setKind] = useState<AttendanceKind>('Masuk');
  const [shiftSel, setShiftSel] = useState<ShiftKey>(() => {
    const fixed = getFixedShift(me);
    if (fixed) return fixed;
    if (isShiftStaff(me)) {
      return detectAutoShift(me) ?? getShiftOptionsForUser(me)[0];
    }
    return 'Pagi';
  });
  const [isCheckingGps, setIsCheckingGps] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const autoTriggeredRef = useRef(false);

  const userIsShift = isShiftStaff(me);
  const fixedShift = getFixedShift(me);
  const shiftOptions = userIsShift && !fixedShift ? getShiftOptionsForUser(me) : [];
  const showShiftPicker = userIsShift && !fixedShift && kind === 'Masuk';

  useEffect(() => {
    const fixed = getFixedShift(me);
    if (fixed) {
      setShiftSel(fixed);
    } else if (isShiftStaff(me)) {
      const options = getShiftOptionsForUser(me);
      const detected = detectAutoShift(me);
      setShiftSel(detected ?? options[0]);
    } else {
      setShiftSel('Pagi');
    }
    setFeedback(null);
    autoTriggeredRef.current = false;
  }, [me]);

  const lastLog = myLogs.length > 0 ? myLogs[myLogs.length - 1] : null;
  const activeCheckIn = isActiveOpenCheckIn(lastLog) ? lastLog : null;
  const hasActiveCheckIn = Boolean(activeCheckIn);

  useEffect(() => {
    if (hasActiveCheckIn) {
      setKind('Pulang');
    }
  }, [hasActiveCheckIn]);

  const isMobile = isMobileDevice();

  const submitDirect = useCallback(
    (targetKind: AttendanceKind, targetShift: ShiftKey) => {
      setIsSaving(true);
      void onSubmitAttendance(targetKind, targetShift)
        .then((result) => {
          if (result) {
            setFeedback(result);
            if (targetKind === 'Pulang' && result.text.startsWith('✓')) {
              setKind('Masuk');
            }
          }
        })
        .finally(() => {
          setIsSaving(false);
        });
    },
    [onSubmitAttendance]
  );

  const runAttendanceCheck = useCallback(
    (targetKind: AttendanceKind, targetShift: ShiftKey) => {
      if (!isMobile) {
        submitDirect(targetKind, targetShift);
        return;
      }

      if (!navigator.geolocation) {
        setFeedback({
          text: 'Browser HP tidak mendukung lokasi GPS. Absen lewat HP wajib mengaktifkan GPS.',
          isWarning: true,
        });
        return;
      }

      setIsCheckingGps(true);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setIsCheckingGps(false);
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
            setFeedback({
              text: `Akurasi lokasi kurang baik (±${accuracy} m). Aktifkan lokasi presisi/GPS lalu tekan Absen Sekarang.`,
              isWarning: true,
            });
            return;
          }

          if (distance > CLINIC_LOCATION.radiusMeters) {
            setFeedback({
              text: `Anda berada ±${distance} m dari Klinik Sidogiri. Absen lewat HP hanya bisa dilakukan di area klinik (maks. ${CLINIC_LOCATION.radiusMeters} m).`,
              isWarning: true,
            });
            return;
          }

          submitDirect(targetKind, targetShift);
        },
        (err) => {
          setIsCheckingGps(false);
          setFeedback({
            text:
              err.code === 1
                ? 'Izin lokasi ditolak. Absen lewat HP wajib mengaktifkan izin lokasi GPS.'
                : 'Lokasi GPS tidak dapat dibaca. Pastikan GPS HP aktif lalu tekan Absen Sekarang.',
            isWarning: true,
          });
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      );
    },
    [isMobile, submitDirect]
  );

  // Auto-submit Masuk / Pulang on fresh login for non-admin staff once Firestore logs are synced
  useEffect(() => {
    if (!autoAbsenPending || !logsLoaded || autoTriggeredRef.current) return;
    autoTriggeredRef.current = true;
    onAutoAbsenHandled?.();

    const targetKind: AttendanceKind = hasActiveCheckIn ? 'Pulang' : 'Masuk';
    if (targetKind === 'Masuk' && userIsShift && !fixedShift) {
      const detected = detectAutoShift(me);
      if (!detected) {
        setKind('Masuk');
        setFeedback({
          text: 'Login berhasil. Shift tidak terdeteksi otomatis untuk jam sekarang — pilih shift lalu tekan Absen Sekarang.',
          isWarning: true,
        });
        return;
      }
      setShiftSel(detected);
      runAttendanceCheck('Masuk', detected);
      return;
    }

    setKind(targetKind);
    runAttendanceCheck(targetKind, fixedShift ?? shiftSel);
  }, [
    autoAbsenPending,
    logsLoaded,
    hasActiveCheckIn,
    userIsShift,
    fixedShift,
    me,
    shiftSel,
    onAutoAbsenHandled,
    runAttendanceCheck,
  ]);

  const handleAbsenClick = () => {
    const effectiveKind: AttendanceKind = hasActiveCheckIn ? 'Pulang' : kind;
    runAttendanceCheck(effectiveKind, fixedShift ?? shiftSel);
  };

  const recentPersonalLogs = [...myLogs].reverse().slice(0, 6);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <section
        className="lg:col-span-7 rounded-2xl border p-5 sm:p-6 shadow-sm"
        style={{
          backgroundColor: 'var(--ks-card)',
          borderColor: 'var(--ks-line)',
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <h2
              className="font-display font-semibold text-2xl leading-tight tracking-[0.02em]"
              style={{ color: 'var(--ks-accent)' }}
            >
              Absensi Hari Ini
            </h2>
            <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
              Masuk sebagai{' '}
              <span className="font-semibold" style={{ color: 'var(--ks-ink)' }}>
                {me.n}
              </span>{' '}
              · {me.r}
              {fixedShift && (
                <span>
                  {' '}
                  · {SHIFTS[fixedShift].l} WIB (wajib {SHIFTS[fixedShift].h} jam)
                </span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 hover:bg-[var(--ks-bg)]"
            style={{
              borderColor: 'var(--ks-line)',
              color: 'var(--ks-mut)',
            }}
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label
              htmlFor="staff-select"
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--ks-mut)' }}
            >
              Nama
            </label>
            <select
              id="staff-select"
              value={me.id}
              onChange={() => {}}
              className="w-full min-h-[44px] px-3.5 rounded-xl border text-sm"
              style={{
                backgroundColor: 'var(--ks-bg)',
                borderColor: 'var(--ks-line)',
                color: 'var(--ks-ink)',
              }}
            >
              <option value={me.id}>
                {me.n} — {me.r}
              </option>
            </select>
          </div>

          <div>
            <span
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--ks-mut)' }}
            >
              Jenis absen
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              {(['Masuk', 'Pulang'] as const).map((item) => {
                const locked = item === 'Masuk' && hasActiveCheckIn;
                const active = hasActiveCheckIn ? item === 'Pulang' : kind === item;
                return (
                  <button
                    key={item}
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      if (locked) return;
                      setKind(item);
                      if (item === 'Masuk' && userIsShift && !fixedShift) {
                        const detected = detectAutoShift(me);
                        if (detected) setShiftSel(detected);
                      }
                    }}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[46px] px-4 rounded-xl border text-sm font-semibold transition-all whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                    style={{
                      borderColor: active ? 'var(--ks-gold)' : 'var(--ks-line)',
                      backgroundColor: active
                        ? 'color-mix(in srgb, var(--ks-gold) 18%, transparent)'
                        : 'transparent',
                      color: active ? 'var(--ks-ink)' : 'var(--ks-mut)',
                    }}
                  >
                    {locked && <Lock className="h-3.5 w-3.5 shrink-0" />}
                    {item}
                  </button>
                );
              })}
            </div>
            {hasActiveCheckIn && activeCheckIn && (
              <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
                Tombol <strong>Masuk</strong> terkunci karena Anda sudah tercatat masuk sejak{' '}
                <span className="tabular-nums font-medium">{activeCheckIn.w}</span>. Silakan tekan{' '}
                <strong>Pulang</strong> saat jam kerja selesai.
              </p>
            )}
          </div>

          {showShiftPicker && (
            <div>
              <span
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--ks-mut)' }}
              >
                Shift ({isPetugasStaff(me) ? 'petugas shift' : 'perawat shift'})
              </span>
              <div className="grid grid-cols-3 gap-2">
                {shiftOptions.map((key) => {
                  const active = shiftSel === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setShiftSel(key)}
                      className="min-h-[60px] px-2 py-2.5 rounded-xl border text-center transition-all cursor-pointer"
                      style={{
                        borderColor: active ? 'var(--ks-gold)' : 'var(--ks-line)',
                        backgroundColor: active
                          ? 'color-mix(in srgb, var(--ks-gold) 18%, transparent)'
                          : 'transparent',
                        color: 'var(--ks-ink)',
                      }}
                    >
                      <div className="text-sm font-semibold leading-tight">
                        {key.replace('Petugas ', '')}
                      </div>
                      <div
                        className="mt-1 text-[11px] tabular-nums"
                        style={{ color: 'var(--ks-mut)' }}
                      >
                        {SHIFTS[key].l}
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
                {isPetugasStaff(me)
                  ? 'Wajib 8 jam per shift. Keterlambatan atau kekurangan jam pada shift 8 jam mengurangi bisyarah.'
                  : 'Wajib 7 jam (Pagi/Siang) dan 10 jam (Malam). Keterlambatan atau kekurangan jam pada semua shift mengurangi bisyarah.'}
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={handleAbsenClick}
            disabled={isCheckingGps || isSaving}
            className="w-full min-h-[52px] rounded-xl font-semibold text-base text-white transition-opacity hover:opacity-95 active:scale-[0.99] disabled:opacity-70 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ks-gold)]"
            style={{ backgroundColor: 'var(--ks-accent)' }}
          >
            {isCheckingGps
              ? 'Memeriksa lokasi…'
              : isSaving
                ? 'Menyimpan absensi…'
                : 'Absen Sekarang'}
          </button>

          <p
            className="flex items-start justify-center gap-1.5 text-center text-xs leading-relaxed"
            style={{ color: 'var(--ks-mut)' }}
          >
            <MapPin className="h-3.5 w-3.5 mt-0.5 shrink-0" />
            <span>
              {isMobile
                ? `Absen lewat HP wajib mengaktifkan GPS di area Klinik Sidogiri, Kraton, Pasuruan (radius maks. ${CLINIC_LOCATION.radiusMeters} m).`
                : 'Akses dari laptop/komputer tetap bisa absen walaupun lokasi GPS tidak diaktifkan.'}
            </span>
          </p>

          {feedback && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl p-3.5 text-sm leading-relaxed"
              style={{
                backgroundColor: feedback.isWarning
                  ? 'color-mix(in srgb, var(--ks-warn) 15%, transparent)'
                  : 'color-mix(in srgb, var(--ks-ok) 15%, transparent)',
                color: feedback.isWarning ? 'var(--ks-warn)' : 'var(--ks-ok)',
              }}
            >
              {feedback.isWarning ? (
                <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
              ) : (
                <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}
        </div>
      </section>

      <aside className="lg:col-span-5 space-y-4">
        {activeCheckIn && (
          <div
            className="rounded-2xl border p-5 shadow-sm"
            style={{
              backgroundColor: 'var(--ks-card)',
              borderColor: 'var(--ks-gold)',
            }}
          >
            <div className="flex items-center gap-2 mb-2" style={{ color: 'var(--ks-accent)' }}>
              <Clock className="h-4 w-4" />
              <h3 className="font-display font-semibold text-xl">
                {activeCheckIn.sh ? 'Shift Aktif' : 'Absen Masuk Aktif'}
              </h3>
            </div>
            {activeCheckIn.ts ? (
              <div className="space-y-1.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span style={{ color: 'var(--ks-mut)' }}>Masuk</span>
                  <span className="font-medium text-right tabular-nums" style={{ color: 'var(--ks-ink)' }}>
                    {formatFullDateId(new Date(activeCheckIn.ts))} ·{' '}
                    {formatClock(new Date(activeCheckIn.ts))}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1.5 border-t" style={{ borderColor: 'var(--ks-line)' }}>
                  <span className="font-semibold" style={{ color: 'var(--ks-accent)' }}>
                    Total Jam Piket
                  </span>
                  <span
                    className="font-display font-semibold text-xl tabular-nums"
                    style={{ color: 'var(--ks-accent)' }}
                  >
                    {formatDuration(
                      Math.max(0, Math.floor((now.getTime() - activeCheckIn.ts) / 60000))
                    )}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-sm leading-relaxed" style={{ color: 'var(--ks-ink)' }}>
                Anda tercatat masuk sejak <span className="tabular-nums">{activeCheckIn.w}</span>.
              </p>
            )}
            <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
              Hanya tombol <strong>Pulang</strong> yang aktif sampai Anda absen pulang.
              {activeCheckIn.sh && (
                <>
                  {' '}
                  Shift {activeCheckIn.sh} ({SHIFTS[activeCheckIn.sh].l} WIB · wajib{' '}
                  {SHIFTS[activeCheckIn.sh].h} jam).
                </>
              )}
            </p>
          </div>
        )}

        <div
          className="rounded-2xl border p-5 shadow-sm"
          style={{
            backgroundColor: 'var(--ks-card)',
            borderColor: 'var(--ks-line)',
          }}
        >
          <h3
            className="font-display font-semibold text-xl mb-3"
            style={{ color: 'var(--ks-accent)' }}
          >
            Riwayat Absensi Anda
          </h3>
          {recentPersonalLogs.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--ks-mut)' }}>
              Belum ada data absensi tercatat.
            </p>
          ) : (
            <ul className="divide-y" style={{ borderColor: 'var(--ks-line)' }}>
              {recentPersonalLogs.map((log, idx) => {
                const warn = isWarningStatus(log.st);
                return (
                  <li
                    key={log.id ?? `${log.w}-${log.k}-${idx}`}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                    style={{ borderColor: 'var(--ks-line)' }}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium" style={{ color: 'var(--ks-ink)' }}>
                        {log.k}
                        <span style={{ color: 'var(--ks-mut)' }}> · </span>
                        <span
                          className="text-xs font-normal tabular-nums"
                          style={{ color: 'var(--ks-mut)' }}
                        >
                          {log.w}
                        </span>
                      </div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--ks-mut)' }}>
                        {log.m}
                      </div>
                    </div>
                    <span
                      className="text-xs font-semibold text-right shrink-0 max-w-[46%]"
                      style={{ color: warn ? 'var(--ks-warn)' : 'var(--ks-ok)' }}
                    >
                      {log.st}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <TarifKendaraanCard compact />
      </aside>
    </div>
  );
}
