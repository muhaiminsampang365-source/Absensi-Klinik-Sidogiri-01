import { ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  Calendar,
  Camera,
  CheckCircle2,
  Copy,
  Fingerprint,
  KeyRound,
  LogOut,
  Moon,
  Printer,
  RefreshCw,
  Sun,
  Trash2,
} from 'lucide-react';
import {
  AttendanceLog,
  AttendancePolicy,
  ClinicServiceInfo,
  DaySchedule,
  FULL_MONTH_NAMES_ID,
  INITIAL_ATTENDANCE_POLICY,
  StaffMember,
  buildBisyarahSummary,
  formatHijriMonthId,
  formatHoursMinutes,
  formatRupiah,
  isAdmin,
  pad2,
} from '../data/clinicData';
import {
  BiometricCredentialRecord,
  QuickPinRecord,
  checkBiometricSupport,
  getBiometricForUid,
  getQuickPinForUid,
  registerBiometricCredential,
  removeBiometricForUid,
  removeQuickPinForUid,
  saveQuickPinForUser,
} from '../utils/biometric';
import { compressImageToDataUrl } from '../utils/mediaStorage';
import { StaffAvatar } from './StaffAvatar';
import { BisyarahSlipModal } from './BisyarahSlipModal';

interface PersonalSlipBisyarahViewProps {
  me: StaffMember;
  myLogs: AttendanceLog[];
  attendancePolicy?: AttendancePolicy;
  hijriOffset?: number;
  onBack: () => void;
}

export function PersonalSlipBisyarahView({
  me,
  myLogs,
  attendancePolicy = INITIAL_ATTENDANCE_POLICY,
  hijriOffset = 0,
  onBack,
}: PersonalSlipBisyarahViewProps) {
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [printOpen, setPrintOpen] = useState(false);

  const yearOptions = useMemo(() => {
    const years = new Set<number>([now.getFullYear(), now.getFullYear() - 1]);
    for (const l of myLogs) {
      if (l.ts) years.add(new Date(l.ts).getFullYear());
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [myLogs, now]);

  const periodLogs = useMemo(
    () =>
      myLogs.filter((l) => {
        if (!l.ts) return false;
        const d = new Date(l.ts);
        return d.getMonth() === selectedMonth && d.getFullYear() === selectedYear;
      }),
    [myLogs, selectedMonth, selectedYear]
  );

  const periodLabel = `${FULL_MONTH_NAMES_ID[selectedMonth]} ${selectedYear}`;
  const periodHijriLabel = formatHijriMonthId(
    `${selectedYear}-${pad2(selectedMonth + 1)}`,
    hijriOffset
  );

  const summary = useMemo(() => {
    const rows = buildBisyarahSummary(periodLogs, [me], attendancePolicy);
    return (
      rows.find((r) => r.uid === me.uid || r.name === me.n) ?? {
        key: me.uid,
        uid: me.uid,
        name: me.n,
        role: me.r,
        ratePerHadir: 0,
        hadirCount: 0,
        pulangCount: 0,
        izinCount: 0,
        requiredMinutes: 0,
        actualMinutes: 0,
        lateMinutes: 0,
        deficitMinutes: 0,
        deductibleMinutes: 0,
        bisyarahKotor: 0,
        potongan: 0,
        bisyarahBersih: 0,
      }
    );
  }, [periodLogs, me, attendancePolicy]);

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali"
          className="h-10 w-10 rounded-full flex items-center justify-center border cursor-pointer shrink-0"
          style={{
            backgroundColor: 'var(--ks-card)',
            borderColor: 'var(--ks-line)',
            color: 'var(--ks-ink)',
          }}
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--ks-ink)' }}>
            Slip Bisyarah
          </h1>
          <p className="text-xs" style={{ color: 'var(--ks-mut)' }}>
            Estimasi pribadi · {me.n}
          </p>
        </div>
      </div>

      <div
        className="rounded-2xl border p-4 shadow-sm grid grid-cols-2 gap-3"
        style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
      >
        <select
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(Number(e.target.value))}
          className="min-h-[42px] px-2.5 rounded-xl border text-sm font-medium"
          style={{
            backgroundColor: 'var(--ks-card)',
            borderColor: 'var(--ks-line)',
            color: 'var(--ks-ink)',
          }}
        >
          {FULL_MONTH_NAMES_ID.map((m, i) => (
            <option key={m} value={i}>
              {m}
            </option>
          ))}
        </select>
        <select
          value={selectedYear}
          onChange={(e) => setSelectedYear(Number(e.target.value))}
          className="min-h-[42px] px-2.5 rounded-xl border text-sm font-medium tabular-nums"
          style={{
            backgroundColor: 'var(--ks-card)',
            borderColor: 'var(--ks-line)',
            color: 'var(--ks-ink)',
          }}
        >
          {yearOptions.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>

      <div
        className="rounded-2xl p-5 text-white shadow-md"
        style={{ background: 'linear-gradient(135deg, #1b4e5f 0%, #245b6c 100%)' }}
      >
        <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-white/80">
          <Banknote className="h-4 w-4" />
          <span>Estimasi Bisyarah Bersih</span>
        </div>
        <div className="mt-2 text-3xl font-bold tabular-nums">
          {formatRupiah(summary.bisyarahBersih)}
        </div>
        <div className="mt-1 text-xs text-white/85">
          Periode {FULL_MONTH_NAMES_ID[selectedMonth]} {selectedYear}
          {(() => {
            const hj = formatHijriMonthId(`${selectedYear}-${pad2(selectedMonth + 1)}`, hijriOffset);
            return hj ? ` · ${hj}` : '';
          })()}
        </div>
      </div>

      <div
        className="rounded-2xl border p-4 shadow-sm space-y-3 text-sm"
        style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
      >
        <div className="flex justify-between gap-2">
          <span style={{ color: 'var(--ks-mut)' }}>Tarif / Hadir</span>
          <strong className="tabular-nums" style={{ color: 'var(--ks-ink)' }}>
            {summary.ratePerHadir > 0 ? formatRupiah(summary.ratePerHadir) : '—'}
          </strong>
        </div>
        <div className="flex justify-between gap-2">
          <span style={{ color: 'var(--ks-mut)' }}>Jumlah Hadir</span>
          <strong className="tabular-nums" style={{ color: 'var(--ks-ok)' }}>
            {summary.hadirCount} hari
          </strong>
        </div>
        <div className="flex justify-between gap-2">
          <span style={{ color: 'var(--ks-mut)' }}>Jumlah Izin (tanpa jam)</span>
          <strong className="tabular-nums" style={{ color: 'var(--ks-warn)' }}>
            {summary.izinCount} hari
          </strong>
        </div>
        <div className="flex justify-between gap-2">
          <span style={{ color: 'var(--ks-mut)' }}>Total Jam Wajib Piket</span>
          <strong className="tabular-nums" style={{ color: 'var(--ks-ink)' }}>
            {summary.requiredMinutes > 0 ? formatHoursMinutes(summary.requiredMinutes) : '—'}
          </strong>
        </div>
        <div className="flex justify-between gap-2">
          <span style={{ color: 'var(--ks-mut)' }}>Total Jam Piket Aktual</span>
          <strong
            className="tabular-nums"
            style={{
              color:
                summary.actualMinutes === 0
                  ? 'var(--ks-mut)'
                  : summary.actualMinutes < summary.requiredMinutes
                    ? 'var(--ks-warn)'
                    : 'var(--ks-ok)',
            }}
          >
            {summary.actualMinutes > 0 ? formatHoursMinutes(summary.actualMinutes) : '—'}
          </strong>
        </div>
        <div className="flex justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--ks-line)' }}>
          <span style={{ color: 'var(--ks-mut)' }}>Bisyarah Kotor</span>
          <strong className="tabular-nums" style={{ color: 'var(--ks-ink)' }}>
            {formatRupiah(summary.bisyarahKotor)}
          </strong>
        </div>
        <div className="flex justify-between gap-2">
          <span style={{ color: 'var(--ks-mut)' }}>
            Potongan ({summary.deductibleMinutes} mnt)
          </span>
          <strong className="tabular-nums" style={{ color: 'var(--ks-err)' }}>
            −{formatRupiah(summary.potongan)}
          </strong>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setPrintOpen(true)}
        className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] rounded-2xl text-sm font-semibold text-white shadow-sm cursor-pointer hover:opacity-95 active:scale-[0.99]"
        style={{ backgroundColor: 'var(--ks-accent)' }}
      >
        <Printer className="h-4 w-4" />
        Cetak / Unduh Slip Bisyarah
      </button>

      {printOpen && (
        <BisyarahSlipModal
          key={`personal-${selectedYear}-${selectedMonth}`}
          open
          initialMode="single"
          allowModeSwitch={false}
          singleRow={summary}
          rows={[summary]}
          logs={periodLogs}
          staff={[me]}
          periodLabel={periodLabel}
          periodHijriLabel={periodHijriLabel}
          hijriOffset={hijriOffset}
          onClose={() => setPrintOpen(false)}
        />
      )}
    </div>
  );
}

interface ReadOnlyJadwalViewProps {
  schedule: DaySchedule[];
  serviceInfo: ClinicServiceInfo;
  onBack: () => void;
}

export function ReadOnlyJadwalView({
  schedule,
  serviceInfo,
  onBack,
}: ReadOnlyJadwalViewProps) {
  const todayIdx = (new Date().getDay() + 6) % 7;

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali"
          className="h-10 w-10 rounded-full flex items-center justify-center border cursor-pointer shrink-0"
          style={{
            backgroundColor: 'var(--ks-card)',
            borderColor: 'var(--ks-line)',
            color: 'var(--ks-ink)',
          }}
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--ks-ink)' }}>
            Jadwal Poli &amp; Info
          </h1>
          <p className="text-xs" style={{ color: 'var(--ks-mut)' }}>
            Klinik Pratama Sidogiri
          </p>
        </div>
      </div>

      <div
        className="rounded-2xl border p-4 shadow-sm"
        style={{
          backgroundColor: 'var(--ks-card)',
          borderColor: 'var(--ks-line)',
          borderLeftWidth: '5px',
          borderLeftColor: '#3b82f6',
        }}
      >
        <div className="text-base font-bold" style={{ color: 'var(--ks-ink)' }}>
          {serviceInfo.judul}
        </div>
        <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
          {serviceInfo.layanan}
        </p>
        <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
          {serviceInfo.alamat}
        </p>
        {serviceInfo.catatan && (
          <p className="mt-1.5 text-xs font-medium" style={{ color: '#1b4e5f' }}>
            {serviceInfo.catatan}
          </p>
        )}
      </div>

      <div className="space-y-3">
        {schedule.map((day, idx) => {
          const isToday = idx === todayIdx;
          return (
            <div
              key={day.id}
              className="rounded-2xl border p-4 shadow-sm"
              style={{
                backgroundColor: 'var(--ks-card)',
                borderColor: isToday ? '#1b4e5f' : 'var(--ks-line)',
              }}
            >
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2 font-bold text-sm" style={{ color: 'var(--ks-ink)' }}>
                  <Calendar className="h-4 w-4" style={{ color: '#1b4e5f' }} />
                  <span>{day.hari}</span>
                </div>
                {isToday && (
                  <span className="px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-[#dcfce7] text-[#15803d]">
                    Hari Ini
                  </span>
                )}
              </div>
              {day.items.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--ks-mut)' }}>
                  Tidak ada jadwal poli.
                </p>
              ) : (
                <ul className="divide-y" style={{ borderColor: 'var(--ks-line)' }}>
                  {day.items.map((it, i) => (
                    <li
                      key={`${day.id}-${i}`}
                      className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs"
                      style={{ borderColor: 'var(--ks-line)' }}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold" style={{ color: 'var(--ks-ink)' }}>
                          {it.poli}
                        </div>
                        {it.dokter && (
                          <div style={{ color: 'var(--ks-mut)' }}>{it.dokter}</div>
                        )}
                      </div>
                      <span className="font-medium tabular-nums shrink-0" style={{ color: '#1b4e5f' }}>
                        {it.jam}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface ProfilViewProps {
  me: StaffMember;
  isDark: boolean;
  photoUrl?: string;
  onSaveAvatar?: (dataUrl: string) => Promise<{ syncedCloud: boolean }>;
  onDeleteAvatar?: () => Promise<void>;
  onToggleTheme: () => void;
  onLogout: () => void;
  onBack: () => void;
}

export function ProfilView({
  me,
  isDark,
  photoUrl,
  onSaveAvatar,
  onDeleteAvatar,
  onToggleTheme,
  onLogout,
  onBack,
}: ProfilViewProps) {
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [bioRecord, setBioRecord] = useState<BiometricCredentialRecord | undefined>(() =>
    getBiometricForUid(me.uid)
  );
  const [bioSupported, setBioSupported] = useState<boolean | null>(null);
  const [bioHint, setBioHint] = useState<string | null>(null);
  const [bioBusy, setBioBusy] = useState(false);
  const [pinRecord, setPinRecord] = useState<QuickPinRecord | undefined>(() =>
    getQuickPinForUid(me.uid)
  );
  const [pinFormOpen, setPinFormOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinBusy, setPinBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; isWarning: boolean } | null>(null);

  const refreshBioSupport = useCallback(async () => {
    const res = await checkBiometricSupport();
    setBioSupported(res.available);
    setBioHint(res.reason ?? null);
  }, []);

  useEffect(() => {
    void refreshBioSupport();
  }, [refreshBioSupport]);

  const handleRegisterBiometric = async () => {
    if (bioBusy) return;
    setBioBusy(true);
    setFeedback(null);
    try {
      const res = await registerBiometricCredential(me);
      if (!res.ok) {
        setFeedback({ text: res.message, isWarning: true });
        return;
      }
      setBioRecord(res.record);
      setFeedback({
        text: `✓ Sidik jari berhasil diaktifkan untuk ${me.n} (ID ${me.uid}).`,
        isWarning: false,
      });
    } finally {
      setBioBusy(false);
    }
  };

  const handleRemoveBiometric = () => {
    removeBiometricForUid(me.uid);
    setBioRecord(undefined);
    setFeedback({ text: 'Sidik jari dihapus dari HP ini.', isWarning: false });
  };

  const handleCopyUrl = async () => {
    const url = typeof window !== 'undefined' ? window.location.origin : '';
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setFeedback({
        text: 'Link disalin! Buka Google Chrome, tempel link ini, lalu pilih menu ⋮ → Instal Aplikasi agar sidik jari HP aktif.',
        isWarning: false,
      });
    } catch {
      setFeedback({ text: `Buka link ini di Google Chrome: ${url}`, isWarning: false });
    }
  };

  const handleSavePin = async () => {
    if (pinBusy) return;
    setPinBusy(true);
    setFeedback(null);
    try {
      const res = await saveQuickPinForUser(me, pinInput);
      if (!res.ok) {
        setFeedback({ text: res.message, isWarning: true });
        return;
      }
      setPinRecord(res.record);
      setPinFormOpen(false);
      setPinInput('');
      setFeedback({
        text: `✓ PIN Cepat berhasil disimpan untuk ${me.n} (ID ${me.uid}).`,
        isWarning: false,
      });
    } finally {
      setPinBusy(false);
    }
  };

  const handleAvatarSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onSaveAvatar) return;
    setAvatarBusy(true);
    setFeedback(null);
    try {
      const dataUrl = await compressImageToDataUrl(file, {
        maxDim: 240,
        quality: 0.78,
        squareCrop: true,
      });
      const res = await onSaveAvatar(dataUrl);
      setFeedback({
        text: res.syncedCloud
          ? 'Foto profil berhasil diperbarui & tersimpan ke server.'
          : 'Foto profil berhasil diperbarui di perangkat ini.',
        isWarning: false,
      });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal memproses foto profil.',
        isWarning: true,
      });
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!onDeleteAvatar || avatarBusy) return;
    setAvatarBusy(true);
    setFeedback(null);
    try {
      await onDeleteAvatar();
      setFeedback({ text: 'Foto profil dikembalikan ke inisial nama.', isWarning: false });
    } finally {
      setAvatarBusy(false);
    }
  };

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali"
          className="h-10 w-10 rounded-full flex items-center justify-center border cursor-pointer shrink-0"
          style={{
            backgroundColor: 'var(--ks-card)',
            borderColor: 'var(--ks-line)',
            color: 'var(--ks-ink)',
          }}
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--ks-ink)' }}>
          Profil &amp; Keamanan
        </h1>
      </div>

      {/* User Card with Editable Profile Photo */}
      <div
        className="rounded-2xl border p-5 shadow-sm space-y-4"
        style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
      >
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            <StaffAvatar
              name={me.n}
              photoUrl={photoUrl}
              sizeClass="h-16 w-16"
              textClass="text-xl"
            />
            {onSaveAvatar && (
              <button
                type="button"
                disabled={avatarBusy}
                onClick={() => avatarInputRef.current?.click()}
                aria-label="Ubah foto profil"
                className="absolute -bottom-1 -right-1 h-7 w-7 rounded-full border-2 border-white flex items-center justify-center text-white shadow cursor-pointer disabled:opacity-60"
                style={{ backgroundColor: '#1b4e5f' }}
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
            )}
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleAvatarSelected(e)}
              className="hidden"
            />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-base truncate" style={{ color: 'var(--ks-ink)' }}>
              {me.n}
            </div>
            <div className="text-xs mt-0.5" style={{ color: 'var(--ks-mut)' }}>
              {me.r} · {isAdmin(me) ? 'Admin / Kabag' : 'Staf'}
            </div>
            <div className="text-xs mt-1 font-semibold tabular-nums" style={{ color: '#1b4e5f' }}>
              ID Personalia: {me.uid}
            </div>
          </div>
        </div>

        {onSaveAvatar && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t" style={{ borderColor: 'var(--ks-line)' }}>
            <button
              type="button"
              disabled={avatarBusy}
              onClick={() => avatarInputRef.current?.click()}
              className="flex-1 min-w-[140px] min-h-[38px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
            >
              <Camera className="h-3.5 w-3.5" />
              {avatarBusy ? 'Menyimpan…' : photoUrl ? 'Ganti Foto Profil' : 'Unggah Foto Profil'}
            </button>
            {photoUrl && onDeleteAvatar && (
              <button
                type="button"
                disabled={avatarBusy}
                onClick={() => void handleRemoveAvatar()}
                className="min-h-[38px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-err)' }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Hapus Foto
              </button>
            )}
          </div>
        )}
      </div>

      {/* Sidik Jari / Biometrik & PIN Cepat */}
      <div
        className="rounded-2xl border p-4 shadow-sm space-y-3"
        style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
      >
        <div className="flex items-start gap-3">
          <div
            className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: bioRecord ? '#dcfce7' : 'rgba(27,78,95,0.12)',
              color: bioRecord ? '#15803d' : '#1b4e5f',
            }}
          >
            <Fingerprint className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm" style={{ color: 'var(--ks-ink)' }}>
              Sidik Jari / Biometrik
            </div>
            <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
              {bioRecord
                ? `Aktif di HP ini untuk ID ${me.uid}.`
                : bioSupported === false
                  ? bioHint ?? 'APK/browser ini belum membuka sensor sidik jari.'
                  : 'Aktifkan agar bisa masuk & absen cepat memakai scan jari.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {bioSupported !== false ? (
            <button
              type="button"
              disabled={bioBusy}
              onClick={() => void handleRegisterBiometric()}
              className="flex-1 min-w-[160px] min-h-[42px] px-3.5 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: '#1b4e5f' }}
            >
              <Fingerprint className="h-4 w-4" />
              {bioBusy ? 'Menunggu scan…' : bioRecord ? 'Daftarkan Ulang' : 'Aktifkan Sidik Jari'}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="flex-1 min-w-[155px] min-h-[42px] px-3.5 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{ backgroundColor: '#1b4e5f' }}
              >
                <Copy className="h-4 w-4" />
                Salin Link ke Chrome
              </button>
              <button
                type="button"
                onClick={() => void refreshBioSupport()}
                className="min-h-[42px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Cek Ulang
              </button>
            </>
          )}
          {bioRecord && (
            <button
              type="button"
              onClick={handleRemoveBiometric}
              className="min-h-[42px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-err)' }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus
            </button>
          )}
        </div>

        {/* PIN Cepat */}
        <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--ks-line)' }}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-bold flex items-center gap-1.5" style={{ color: 'var(--ks-ink)' }}>
                <KeyRound className="h-3.5 w-3.5" style={{ color: '#d97706' }} />
                PIN Cepat (4–6 Angka)
              </div>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--ks-mut)' }}>
                {pinRecord
                  ? `Aktif di HP ini untuk ID ${me.uid}.`
                  : 'Alternatif login cepat di semua HP & APK WebView.'}
              </p>
            </div>
            {pinRecord && !pinFormOpen && (
              <button
                type="button"
                onClick={() => {
                  removeQuickPinForUid(me.uid);
                  setPinRecord(undefined);
                  setFeedback({ text: 'PIN Cepat dihapus dari HP ini.', isWarning: false });
                }}
                aria-label="Hapus PIN Cepat"
                className="h-8 w-8 rounded-lg border flex items-center justify-center cursor-pointer"
                style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-err)' }}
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
                setFeedback(null);
              }}
              className="w-full min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer"
              style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
            >
              {pinRecord ? 'Ubah PIN Cepat' : 'Buat PIN Cepat'}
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
                className="flex-1 min-w-0 min-h-[40px] px-3 rounded-xl border text-sm font-semibold tracking-widest tabular-nums"
                style={{
                  backgroundColor: 'var(--ks-bg)',
                  borderColor: 'var(--ks-line)',
                  color: 'var(--ks-ink)',
                }}
              />
              <button
                type="button"
                disabled={pinBusy}
                onClick={() => void handleSavePin()}
                className="px-3.5 min-h-[40px] rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                style={{ backgroundColor: 'var(--ks-ok)' }}
              >
                Simpan
              </button>
              <button
                type="button"
                onClick={() => setPinFormOpen(false)}
                className="px-2.5 min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer"
                style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-mut)' }}
              >
                Batal
              </button>
            </div>
          )}
        </div>

        {feedback && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl p-3 text-xs leading-relaxed"
            style={{
              backgroundColor: feedback.isWarning
                ? 'color-mix(in srgb, var(--ks-warn) 14%, transparent)'
                : 'color-mix(in srgb, var(--ks-ok) 14%, transparent)',
              color: feedback.isWarning ? 'var(--ks-warn)' : 'var(--ks-ok)',
            }}
          >
            {feedback.isWarning ? (
              <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </div>

      {/* Appearance & Logout */}
      <div
        className="rounded-2xl border p-4 shadow-sm space-y-2.5"
        style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
      >
        <button
          type="button"
          onClick={onToggleTheme}
          className="w-full min-h-[44px] px-3.5 rounded-xl border text-sm font-medium flex items-center justify-between cursor-pointer"
          style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
        >
          <span>Tampilan Aplikasi</span>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: '#1b4e5f' }}>
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {isDark ? 'Mode Terang' : 'Mode Gelap'}
          </span>
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="w-full min-h-[44px] px-3.5 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          style={{
            borderColor: 'color-mix(in srgb, var(--ks-err) 40%, var(--ks-line))',
            color: 'var(--ks-err)',
          }}
        >
          <LogOut className="h-4 w-4" />
          Keluar / Ganti Akun
        </button>
      </div>
    </div>
  );
}
