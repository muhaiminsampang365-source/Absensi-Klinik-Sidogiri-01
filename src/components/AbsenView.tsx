import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  Fingerprint,
  KeyRound,
  Lock,
  LogOut,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  AttendanceKind,
  AttendanceLog,
  SHIFTS,
  ShiftKey,
  StaffMember,
  detectAutoShift,
  formatClock,
  formatDuration,
  formatFullDateId,
  formatHijriDateId,
  formatHijriShortId,
  formatIstiwakClock,
  formatStatusDisplay,
  getFixedShift,
  getShiftOptionsForUser,
  isActiveOpenCheckIn,
  isIzinLog,
  isPetugasStaff,
  isShiftStaff,
  isWarningStatus,
} from '../data/clinicData';
import {
  BiometricCredentialRecord,
  QuickPinRecord,
  authenticateBiometricCredential,
  checkBiometricSupport,
  getBiometricForUid,
  getQuickPinForUid,
  registerBiometricCredential,
  removeBiometricForUid,
  removeQuickPinForUid,
  saveQuickPinForUser,
} from '../utils/biometric';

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
  initialFeedback?: FeedbackState | null;
  onInitialFeedbackConsumed?: () => void;
  onAutoAbsenHandled?: () => void;
  onLogout: () => void;
  onSubmitAttendance: (
    kind: AttendanceKind,
    shiftSel: ShiftKey
  ) => Promise<FeedbackState | null>;
  hijriOffset?: number;
}

export function AbsenView({
  me,
  now,
  myLogs,
  autoAbsenPending = false,
  logsLoaded = false,
  initialFeedback = null,
  onInitialFeedbackConsumed,
  onAutoAbsenHandled,
  onLogout,
  onSubmitAttendance,
  hijriOffset = 0,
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
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [bioRecord, setBioRecord] = useState<BiometricCredentialRecord | undefined>(() =>
    getBiometricForUid(me.uid)
  );
  const [bioSupported, setBioSupported] = useState<boolean | null>(null);
  const [bioHint, setBioHint] = useState<string | null>(null);
  const [bioBusy, setBioBusy] = useState(false);
  const [bioFeedback, setBioFeedback] = useState<FeedbackState | null>(null);
  const [pinRecord, setPinRecord] = useState<QuickPinRecord | undefined>(() =>
    getQuickPinForUid(me.uid)
  );
  const [pinFormOpen, setPinFormOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinBusy, setPinBusy] = useState(false);
  const autoTriggeredRef = useRef(false);

  const userIsShift = isShiftStaff(me);
  const fixedShift = getFixedShift(me);
  const shiftOptions = userIsShift && !fixedShift ? getShiftOptionsForUser(me) : [];
  const showShiftPicker = userIsShift && !fixedShift && kind === 'Masuk';

  const refreshBioSupport = useCallback(async () => {
    const res = await checkBiometricSupport();
    setBioSupported(res.available);
    setBioHint(res.reason ?? null);
  }, []);

  useEffect(() => {
    void refreshBioSupport();
  }, [refreshBioSupport]);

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
    setBioRecord(getBiometricForUid(me.uid));
    setPinRecord(getQuickPinForUid(me.uid));
    setPinFormOpen(false);
    setPinInput('');
    setBioFeedback(null);
    autoTriggeredRef.current = false;
  }, [me]);

  useEffect(() => {
    if (initialFeedback) {
      setFeedback(initialFeedback);
      onInitialFeedbackConsumed?.();
    }
  }, [initialFeedback, onInitialFeedbackConsumed]);

  const lastLog = myLogs.length > 0 ? myLogs[myLogs.length - 1] : null;
  const activeCheckIn = isActiveOpenCheckIn(lastLog) ? lastLog : null;
  const hasActiveCheckIn = Boolean(activeCheckIn);

  useEffect(() => {
    if (hasActiveCheckIn) {
      setKind('Pulang');
    }
  }, [hasActiveCheckIn]);

  const runAttendanceCheck = useCallback(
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
    const effectiveKind: AttendanceKind = hasActiveCheckIn
      ? 'Pulang'
      : kind === 'Pulang'
        ? 'Masuk'
        : kind;
    runAttendanceCheck(effectiveKind, fixedShift ?? shiftSel);
  };

  const handleAbsenWithBiometric = async () => {
    if (isSaving || bioBusy) return;
    setBioBusy(true);
    setFeedback(null);
    try {
      const auth = await authenticateBiometricCredential(me.uid);
      if (!auth.ok) {
        setFeedback({ text: auth.message, isWarning: true });
        return;
      }
      const effectiveKind: AttendanceKind = hasActiveCheckIn
        ? 'Pulang'
        : kind === 'Pulang'
          ? 'Masuk'
          : kind;
      runAttendanceCheck(effectiveKind, fixedShift ?? shiftSel);
    } finally {
      setBioBusy(false);
    }
  };

  const handleRegisterBiometric = async () => {
    if (bioBusy) return;
    setBioBusy(true);
    setBioFeedback(null);
    try {
      const res = await registerBiometricCredential(me);
      if (!res.ok) {
        setBioFeedback({ text: res.message, isWarning: true });
        return;
      }
      setBioRecord(res.record);
      setBioFeedback({
        text: `✓ Sidik jari / biometrik berhasil diaktifkan untuk ${me.n} (ID ${me.uid}) di HP ini.`,
        isWarning: false,
      });
    } finally {
      setBioBusy(false);
    }
  };

  const handleRemoveBiometric = () => {
    removeBiometricForUid(me.uid);
    setBioRecord(undefined);
    setBioFeedback({
      text: 'Sidik jari / biometrik dihapus dari HP ini. Anda tetap bisa absen dengan PIN Cepat atau ID Personalia.',
      isWarning: false,
    });
  };

  const handleCopyAppUrlForChrome = async () => {
    const url = typeof window !== 'undefined' ? window.location.origin : '';
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setBioFeedback({
        text: 'Link disalin! Buka Google Chrome, tempel link ini, lalu pilih menu ⋮ → "Instal aplikasi / Tambahkan ke layar utama" agar sidik jari HP aktif.',
        isWarning: false,
      });
    } catch {
      setBioFeedback({
        text: `Buka link ini di Google Chrome lalu Instal Aplikasi: ${url}`,
        isWarning: false,
      });
    }
  };

  const handleSaveQuickPin = async () => {
    if (pinBusy) return;
    setPinBusy(true);
    setBioFeedback(null);
    try {
      const res = await saveQuickPinForUser(me, pinInput);
      if (!res.ok) {
        setBioFeedback({ text: res.message, isWarning: true });
        return;
      }
      setPinRecord(res.record);
      setPinFormOpen(false);
      setPinInput('');
      setBioFeedback({
        text: `✓ PIN Cepat berhasil disimpan untuk ${me.n} (ID ${me.uid}). Bisa langsung dipakai untuk login cepat di APK ini.`,
        isWarning: false,
      });
    } finally {
      setPinBusy(false);
    }
  };

  const handleRemoveQuickPin = () => {
    removeQuickPinForUid(me.uid);
    setPinRecord(undefined);
    setBioFeedback({
      text: 'PIN Cepat dihapus dari HP ini.',
      isWarning: false,
    });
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
            <div className="mt-0.5 text-xs font-semibold" style={{ color: 'var(--ks-accent)' }}>
              {formatHijriDateId(now, hijriOffset)} · {formatFullDateId(now)}
            </div>
            <div className="mt-0.5 text-[11px] tabular-nums" style={{ color: 'var(--ks-mut)' }}>
              Waktu Istiwak: {formatIstiwakClock(now)} (pergantian Hijriyah 18:00 WIS)
            </div>
            <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
              Masuk sebagai{' '}
              <span className="font-semibold" style={{ color: 'var(--ks-ink)' }}>
                {me.n}
              </span>{' '}
              · {me.r} · ID:{' '}
              <span className="font-semibold tabular-nums" style={{ color: 'var(--ks-ink)' }}>
                {me.uid}
              </span>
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
            Keluar / Ganti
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
            <div className="grid grid-cols-3 gap-2.5">
              {(['Masuk', 'Pulang', 'Izin'] as const).map((item) => {
                const locked =
                  item === 'Pulang' ? !hasActiveCheckIn : hasActiveCheckIn;
                const effectiveSelectedKind = hasActiveCheckIn
                  ? 'Pulang'
                  : kind === 'Pulang'
                    ? 'Masuk'
                    : kind;
                const active = effectiveSelectedKind === item;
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
            {hasActiveCheckIn && activeCheckIn ? (
              <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
                Tombol <strong>Masuk</strong> terkunci karena Anda sudah tercatat masuk sejak{' '}
                <span className="tabular-nums font-medium">{activeCheckIn.w}</span>. Silakan tekan{' '}
                <strong>Pulang</strong> saat jam kerja selesai.
              </p>
            ) : (
              <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
                Tombol <strong>Pulang</strong> terkunci — Anda tidak bisa absen Pulang sebelum absen <strong>Masuk</strong> terlebih dahulu.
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
                  ? 'Wajib 8 jam (Pagi 07.00–15.00 / Sore 15.00–23.00) dan 10 jam (Malam 23.00–07.00). Keterlambatan atau kekurangan jam pada semua shift mengurangi bisyarah.'
                  : 'Wajib 7 jam (Pagi/Siang) dan 10 jam (Malam). Keterlambatan atau kekurangan jam pada semua shift mengurangi bisyarah.'}
              </p>
            </div>
          )}

          <div className={bioRecord ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5' : ''}>
            <button
              type="button"
              onClick={handleAbsenClick}
              disabled={isSaving || bioBusy}
              className="w-full min-h-[52px] rounded-xl font-semibold text-base text-white transition-opacity hover:opacity-95 active:scale-[0.99] disabled:opacity-70 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ks-gold)]"
              style={{ backgroundColor: 'var(--ks-accent)' }}
            >
              {isSaving
                ? 'Menyimpan absensi…'
                : !hasActiveCheckIn && kind === 'Izin'
                  ? 'Catat Izin (Tanpa Jam)'
                  : 'Absen Sekarang'}
            </button>

            {bioRecord && (
              <button
                type="button"
                onClick={() => void handleAbsenWithBiometric()}
                disabled={isSaving || bioBusy}
                className="w-full min-h-[52px] px-4 rounded-xl border-2 font-semibold text-sm flex items-center justify-center gap-2 transition-colors hover:opacity-90 active:scale-[0.99] disabled:opacity-70 cursor-pointer"
                style={{
                  borderColor: 'var(--ks-accent)',
                  backgroundColor: 'color-mix(in srgb, var(--ks-accent) 10%, transparent)',
                  color: 'var(--ks-accent)',
                }}
              >
                <Fingerprint className="h-5 w-5 shrink-0" />
                <span>
                  {bioBusy
                    ? 'Memindai jari…'
                    : !hasActiveCheckIn && kind === 'Izin'
                      ? 'Izin dgn Sidik Jari'
                      : 'Absen dgn Sidik Jari'}
                </span>
              </button>
            )}
          </div>

          <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
            Akun tetap terbuka otomatis di HP ini (tidak logout otomatis). Setiap proses absensi otomatis membaca atas nama <strong>{me.n}</strong> (ID <strong>{me.uid}</strong>).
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
                    <span className="block text-[11px] font-normal" style={{ color: 'var(--ks-mut)' }}>
                      {formatHijriShortId(new Date(activeCheckIn.ts), hijriOffset)}
                    </span>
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
                const izin = isIzinLog(log);
                const warn = !izin && isWarningStatus(log.st);
                return (
                  <li
                    key={log.id ?? `${log.w}-${log.k}-${idx}`}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                    style={{ borderColor: 'var(--ks-line)' }}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium" style={{ color: 'var(--ks-ink)' }}>
                        {izin ? 'Izin' : log.k}
                        <span style={{ color: 'var(--ks-mut)' }}> · </span>
                        <span
                          className="text-xs font-normal tabular-nums"
                          style={{ color: 'var(--ks-mut)' }}
                        >
                          {log.w}
                        </span>
                      </div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--ks-mut)' }}>
                        {izin ? 'Tanpa jam piket' : log.m}
                        {log.ts ? (
                          <span className="ml-1.5" style={{ color: 'var(--ks-accent)' }}>
                            · {formatHijriShortId(new Date(log.ts), hijriOffset)}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <span
                      className="text-xs font-semibold text-right shrink-0 max-w-[46%]"
                      style={{
                        color: izin
                          ? 'var(--ks-gold)'
                          : warn
                            ? 'var(--ks-warn)'
                            : 'var(--ks-ok)',
                      }}
                    >
                      {formatStatusDisplay(log.st)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div
          className="rounded-2xl border p-5 shadow-sm"
          style={{
            backgroundColor: 'var(--ks-card)',
            borderColor: 'var(--ks-line)',
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div
                className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: bioRecord
                    ? 'color-mix(in srgb, var(--ks-ok) 16%, transparent)'
                    : 'color-mix(in srgb, var(--ks-accent) 12%, transparent)',
                  color: bioRecord ? 'var(--ks-ok)' : 'var(--ks-accent)',
                }}
              >
                <Fingerprint className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display font-semibold text-lg leading-tight" style={{ color: 'var(--ks-accent)' }}>
                  Sidik Jari / Biometrik
                </h3>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
                  {bioRecord
                    ? `Aktif di HP ini untuk ID ${me.uid}. Gunakan sidik jari untuk login & absen cepat.`
                    : bioSupported === false
                      ? bioHint ?? 'Perangkat ini belum mendukung login sidik jari di browser.'
                      : `Aktifkan agar bisa masuk & absen cepat memakai scan jari / Face ID di HP ini.`}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {bioSupported !== false ? (
              <button
                type="button"
                disabled={bioBusy}
                onClick={() => void handleRegisterBiometric()}
                className="flex-1 min-w-[160px] min-h-[42px] px-3.5 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: 'var(--ks-accent)' }}
              >
                <Fingerprint className="h-4 w-4 shrink-0" />
                {bioBusy
                  ? 'Menunggu scan…'
                  : bioRecord
                    ? 'Daftarkan Ulang'
                    : 'Aktifkan Sidik Jari'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void handleCopyAppUrlForChrome()}
                  className="flex-1 min-w-[155px] min-h-[42px] px-3.5 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--ks-accent)' }}
                >
                  <Copy className="h-4 w-4 shrink-0" />
                  Salin Link ke Chrome
                </button>
                <button
                  type="button"
                  onClick={() => void refreshBioSupport()}
                  aria-label="Cek ulang sensor sidik jari"
                  className="min-h-[42px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
                >
                  <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                  Cek Ulang
                </button>
              </>
            )}

            {bioRecord && (
              <button
                type="button"
                disabled={bioBusy}
                onClick={handleRemoveBiometric}
                className="min-h-[42px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                style={{
                  borderColor: 'var(--ks-line)',
                  color: 'var(--ks-warn)',
                }}
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" />
                Hapus
              </button>
            )}
          </div>

          {/* Quick PIN Fallback — works on every Android APK WebView & browser */}
          <div className="mt-4 pt-3.5 border-t space-y-2.5" style={{ borderColor: 'var(--ks-line)' }}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--ks-ink)' }}>
                  <KeyRound className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ks-gold)' }} />
                  PIN Cepat (Alternatif untuk Semua HP &amp; APK)
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
                  {pinRecord
                    ? `Aktif di HP ini untuk ID ${me.uid}. Masuk cepat cukup pakai 4–6 angka.`
                    : 'Buat PIN 4–6 angka agar bisa login cepat meski APK belum membuka sensor sidik jari.'}
                </p>
              </div>
              {pinRecord && !pinFormOpen && (
                <button
                  type="button"
                  onClick={handleRemoveQuickPin}
                  aria-label="Hapus PIN Cepat"
                  className="shrink-0 h-8 w-8 rounded-lg border flex items-center justify-center cursor-pointer"
                  style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-warn)' }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {!pinFormOpen ? (
              <button
                type="button"
                onClick={() => {
                  setPinFormOpen(true);
                  setPinInput('');
                  setBioFeedback(null);
                }}
                className="w-full min-h-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--ks-bg)]"
                style={{ borderColor: 'var(--ks-gold)', color: 'var(--ks-accent)' }}
              >
                <KeyRound className="h-3.5 w-3.5 shrink-0" />
                {pinRecord ? 'Ubah PIN Cepat' : 'Buat PIN Cepat (4–6 Angka)'}
              </button>
            ) : (
              <div className="flex items-stretch gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="PIN 4–6 angka"
                  aria-label="PIN Cepat 4 sampai 6 angka"
                  className="flex-1 min-w-0 min-h-[40px] px-3 rounded-xl border text-sm font-semibold tracking-widest tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--ks-accent)]/35"
                  style={{
                    backgroundColor: 'var(--ks-bg)',
                    borderColor: 'var(--ks-line)',
                    color: 'var(--ks-ink)',
                  }}
                />
                <button
                  type="button"
                  disabled={pinBusy}
                  onClick={() => void handleSaveQuickPin()}
                  className="px-3.5 min-h-[40px] rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  style={{ backgroundColor: 'var(--ks-ok)' }}
                >
                  {pinBusy ? 'Simpan…' : 'Simpan'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPinFormOpen(false);
                    setPinInput('');
                  }}
                  className="px-2.5 min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer"
                  style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-mut)' }}
                >
                  Batal
                </button>
              </div>
            )}
          </div>

          {bioFeedback && (
            <div
              role="status"
              className="mt-3 flex items-start gap-2 rounded-xl p-3 text-xs leading-relaxed"
              style={{
                backgroundColor: bioFeedback.isWarning
                  ? 'color-mix(in srgb, var(--ks-warn) 14%, transparent)'
                  : 'color-mix(in srgb, var(--ks-ok) 14%, transparent)',
                color: bioFeedback.isWarning ? 'var(--ks-warn)' : 'var(--ks-ok)',
              }}
            >
              {bioFeedback.isWarning ? (
                <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0" />
              )}
              <span>{bioFeedback.text}</span>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
