import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Lock,
  Minus,
  Moon,
  Plus,
  RefreshCw,
  Sun,
  Tag,
  Trash2,
  Type,
  Volume2,
  VolumeX,
  ZoomIn,
} from 'lucide-react';
import {
  AppPreferences,
  FONT_OPTIONS,
  clampScalePercent,
  playNotificationSound,
} from '../utils/appPrefs';
import { StaffMember, isAdmin } from '../data/clinicData';
import {
  AuthPasswordMap,
  hashPassword,
  verifyUserPassword,
} from '../data/communityData';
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

interface PengaturanViewProps {
  me: StaffMember;
  authPasswords: AuthPasswordMap;
  prefs: AppPreferences;
  isDark: boolean;
  onUpdatePrefs: (patch: Partial<AppPreferences>) => void;
  onToggleTheme: () => void;
  onSavePasswordHash: (hash: string) => Promise<void>;
  onBack: () => void;
}

export function PengaturanView({
  me,
  authPasswords,
  prefs,
  isDark,
  onUpdatePrefs,
  onToggleTheme,
  onSavePasswordHash,
  onBack,
}: PengaturanViewProps) {
  const adminUser = isAdmin(me);
  const hasCustomPassword = Boolean(authPasswords[me.uid]);
  const requiresOldPassword = adminUser || hasCustomPassword;

  // Password state
  const [oldPwd, setOldPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [pwdBusy, setPwdBusy] = useState(false);
  const [pwdFeedback, setPwdFeedback] = useState<{ text: string; isWarning: boolean } | null>(
    null
  );

  // Biometric state
  const [bioRecord, setBioRecord] = useState<BiometricCredentialRecord | undefined>(() =>
    getBiometricForUid(me.uid)
  );
  const [bioSupported, setBioSupported] = useState<boolean | null>(null);
  const [bioHint, setBioHint] = useState<string | null>(null);
  const [bioBusy, setBioBusy] = useState(false);
  const [bioFeedback, setBioFeedback] = useState<{ text: string; isWarning: boolean } | null>(
    null
  );

  // Quick PIN state
  const [pinRecord, setPinRecord] = useState<QuickPinRecord | undefined>(() =>
    getQuickPinForUid(me.uid)
  );
  const [pinFormOpen, setPinFormOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinBusy, setPinBusy] = useState(false);

  const refreshBioSupport = useCallback(async () => {
    const res = await checkBiometricSupport();
    setBioSupported(res.available);
    setBioHint(res.reason ?? null);
  }, []);

  useEffect(() => {
    void refreshBioSupport();
  }, [refreshBioSupport]);

  const handleSavePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (pwdBusy) return;
    setPwdFeedback(null);

    if (requiresOldPassword) {
      if (!oldPwd.trim()) {
        setPwdFeedback({ text: 'Masukkan kata sandi saat ini terlebih dahulu.', isWarning: true });
        return;
      }
      const validOld = await verifyUserPassword(me.uid, oldPwd.trim(), authPasswords);
      if (!validOld) {
        setPwdFeedback({
          text: hasCustomPassword
            ? 'Kata sandi saat ini salah.'
            : 'Kata sandi lama salah (default awal adalah ID Personalia Anda).',
          isWarning: true,
        });
        return;
      }
    }

    if (newPwd.trim().length < 4) {
      setPwdFeedback({ text: 'Kata sandi baru minimal 4 karakter.', isWarning: true });
      return;
    }

    if (newPwd.trim() !== confirmPwd.trim()) {
      setPwdFeedback({ text: 'Konfirmasi kata sandi baru tidak sama.', isWarning: true });
      return;
    }

    setPwdBusy(true);
    try {
      const nextHash = await hashPassword(me.uid, newPwd.trim());
      await onSavePasswordHash(nextHash);
      setOldPwd('');
      setNewPwd('');
      setConfirmPwd('');
      setPwdFeedback({
        text: 'Kata sandi berhasil diperbarui. Gunakan sandi baru saat login berikutnya.',
        isWarning: false,
      });
    } catch (err) {
      setPwdFeedback({
        text: err instanceof Error ? err.message : 'Gagal menyimpan kata sandi.',
        isWarning: true,
      });
    } finally {
      setPwdBusy(false);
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
        text: `Sidik jari / biometrik berhasil diperbarui untuk ${me.n} (ID ${me.uid}).`,
        isWarning: false,
      });
    } finally {
      setBioBusy(false);
    }
  };

  const handleRemoveBiometric = () => {
    removeBiometricForUid(me.uid);
    setBioRecord(undefined);
    setBioFeedback({ text: 'Sidik jari / biometrik dihapus dari HP ini.', isWarning: false });
  };

  const handleCopyUrl = async () => {
    const url = typeof window !== 'undefined' ? window.location.origin : '';
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setBioFeedback({
        text: 'Link disalin. Buka di Google Chrome lalu pilih menu ⋮ → Instal Aplikasi agar sidik jari HP aktif.',
        isWarning: false,
      });
    } catch {
      setBioFeedback({ text: `Buka link ini di Google Chrome: ${url}`, isWarning: false });
    }
  };

  const handleSavePin = async () => {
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
        text: `PIN Cepat berhasil disimpan untuk ID ${me.uid}.`,
        isWarning: false,
      });
    } finally {
      setPinBusy(false);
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
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--ks-ink)' }}>
            Pengaturan
          </h1>
          <p className="text-xs" style={{ color: 'var(--ks-mut)' }}>
            Kata sandi, sidik jari/biometrik &amp; tampilan
          </p>
        </div>
      </div>

      {/* Ubah Kata Sandi */}
      <form
        onSubmit={(e) => void handleSavePassword(e)}
        className="rounded-2xl border p-4 shadow-sm space-y-3"
        style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-3">
            <div
              className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'rgba(27,78,95,0.12)', color: '#1b4e5f' }}
            >
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <div className="font-bold text-sm" style={{ color: 'var(--ks-ink)' }}>
                Ubah Kata Sandi
              </div>
              <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
                {adminUser
                  ? hasCustomPassword
                    ? 'Kata sandi khusus aktif untuk akun Admin/Kabag ini.'
                    : 'Sandi bawaan saat ini adalah ID Personalia Anda.'
                  : hasCustomPassword
                    ? 'Kata sandi login aktif untuk akun Anda.'
                    : 'Opsional: buat kata sandi tambahan agar akun Anda lebih aman.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowPwd((prev) => !prev)}
            aria-label={showPwd ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
            className="h-9 w-9 rounded-lg border flex items-center justify-center cursor-pointer shrink-0"
            style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-mut)' }}
          >
            {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        <div className="space-y-2.5">
          {requiresOldPassword && (
            <input
              type={showPwd ? 'text' : 'password'}
              value={oldPwd}
              onChange={(e) => setOldPwd(e.target.value)}
              placeholder={
                hasCustomPassword ? 'Kata sandi saat ini' : 'Kata sandi lama (default: ID Personalia)'
              }
              autoComplete="current-password"
              className="w-full min-h-[42px] px-3 rounded-xl border text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#1b4e5f]/30"
              style={{
                backgroundColor: 'var(--ks-bg)',
                borderColor: 'var(--ks-line)',
                color: 'var(--ks-ink)',
              }}
            />
          )}
          <input
            type={showPwd ? 'text' : 'password'}
            value={newPwd}
            onChange={(e) => setNewPwd(e.target.value)}
            placeholder="Kata sandi baru (min. 4 karakter)"
            autoComplete="new-password"
            className="w-full min-h-[42px] px-3 rounded-xl border text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#1b4e5f]/30"
            style={{
              backgroundColor: 'var(--ks-bg)',
              borderColor: 'var(--ks-line)',
              color: 'var(--ks-ink)',
            }}
          />
          <input
            type={showPwd ? 'text' : 'password'}
            value={confirmPwd}
            onChange={(e) => setConfirmPwd(e.target.value)}
            placeholder="Ulangi kata sandi baru"
            autoComplete="new-password"
            className="w-full min-h-[42px] px-3 rounded-xl border text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#1b4e5f]/30"
            style={{
              backgroundColor: 'var(--ks-bg)',
              borderColor: 'var(--ks-line)',
              color: 'var(--ks-ink)',
            }}
          />
        </div>

        <button
          type="submit"
          disabled={pwdBusy}
          className="w-full min-h-[44px] rounded-xl text-sm font-semibold text-white cursor-pointer disabled:opacity-60"
          style={{ backgroundColor: '#1b4e5f' }}
        >
          {pwdBusy ? 'Menyimpan…' : 'Simpan Kata Sandi'}
        </button>

        {pwdFeedback && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl p-3 text-xs leading-relaxed"
            style={{
              backgroundColor: pwdFeedback.isWarning
                ? 'color-mix(in srgb, var(--ks-warn) 14%, transparent)'
                : 'color-mix(in srgb, var(--ks-ok) 14%, transparent)',
              color: pwdFeedback.isWarning ? 'var(--ks-warn)' : 'var(--ks-ok)',
            }}
          >
            {pwdFeedback.isWarning ? (
              <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0" />
            )}
            <span>{pwdFeedback.text}</span>
          </div>
        )}
      </form>

      {/* Ubah Sidik Jari / Biometrik */}
      <div
        className="rounded-2xl border p-4 shadow-sm space-y-3"
        style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
      >
        <div className="flex items-start gap-3">
          <div
            className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: bioRecord ? '#dcfce7' : '#fce7f3',
              color: bioRecord ? '#15803d' : '#be185d',
            }}
          >
            <Fingerprint className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm" style={{ color: 'var(--ks-ink)' }}>
              Ubah Sidik Jari / Biometrik
            </div>
            <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
              {bioRecord
                ? `Sidik jari aktif di HP ini untuk ID ${me.uid}. Anda bisa mendaftarkan ulang atau menghapusnya.`
                : bioSupported === false
                  ? bioHint ?? 'Browser/APK ini belum mendukung sensor sidik jari.'
                  : 'Aktifkan untuk login & absen cepat menggunakan sidik jari atau wajah.'}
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
              {bioBusy
                ? 'Menunggu scan…'
                : bioRecord
                  ? 'Daftarkan Ulang Sidik Jari'
                  : 'Aktifkan Sidik Jari'}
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
              className="min-h-[42px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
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
                {pinRecord ? `Aktif di HP ini untuk ID ${me.uid}.` : 'Alternatif cepat di semua HP.'}
              </p>
            </div>
            {pinRecord && !pinFormOpen && (
              <button
                type="button"
                onClick={() => {
                  removeQuickPinForUid(me.uid);
                  setPinRecord(undefined);
                  setBioFeedback({ text: 'PIN Cepat dihapus dari HP ini.', isWarning: false });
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

        {bioFeedback && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl p-3 text-xs leading-relaxed"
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

      {/* Ukuran Tampilan, Jenis Huruf & Label Menu */}
      <div
        className="rounded-2xl border p-4 shadow-sm space-y-4"
        style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
      >
        {/* Zoom / Scale */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-sm" style={{ color: 'var(--ks-ink)' }}>
              <ZoomIn className="h-4 w-4" style={{ color: '#1b4e5f' }} />
              Ukuran Tampilan Aplikasi
            </div>
            <span
              className="px-2 py-0.5 rounded-lg text-xs font-bold tabular-nums"
              style={{ backgroundColor: 'rgba(27,78,95,0.12)', color: '#1b4e5f' }}
            >
              {prefs.scalePercent}%
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Perkecil tampilan"
              onClick={() =>
                onUpdatePrefs({ scalePercent: clampScalePercent(prefs.scalePercent - 5) })
              }
              className="h-9 w-9 rounded-xl border flex items-center justify-center cursor-pointer shrink-0"
              style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
            >
              <Minus className="h-4 w-4" />
            </button>
            <input
              type="range"
              min={85}
              max={125}
              step={5}
              value={prefs.scalePercent}
              onChange={(e) =>
                onUpdatePrefs({ scalePercent: clampScalePercent(Number(e.target.value)) })
              }
              aria-label="Skala tampilan aplikasi"
              className="flex-1 accent-[#1b4e5f]"
            />
            <button
              type="button"
              aria-label="Perbesar tampilan"
              onClick={() =>
                onUpdatePrefs({ scalePercent: clampScalePercent(prefs.scalePercent + 5) })
              }
              className="h-9 w-9 rounded-xl border flex items-center justify-center cursor-pointer shrink-0"
              style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          {prefs.scalePercent !== 100 && (
            <button
              type="button"
              onClick={() => onUpdatePrefs({ scalePercent: 100 })}
              className="text-xs font-semibold underline cursor-pointer"
              style={{ color: '#1b4e5f' }}
            >
              Kembalikan ke ukuran normal (100%)
            </button>
          )}
        </div>

        {/* Font selector */}
        <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--ks-line)' }}>
          <div className="flex items-center gap-2 font-bold text-sm" style={{ color: 'var(--ks-ink)' }}>
            <Type className="h-4 w-4" style={{ color: '#1b4e5f' }} />
            Jenis Huruf (Font)
          </div>
          <div className="grid grid-cols-2 gap-2">
            {FONT_OPTIONS.map((opt) => {
              const active = prefs.fontFamily === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdatePrefs({ fontFamily: opt.id })}
                  className="rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer"
                  style={{
                    fontFamily: opt.family,
                    backgroundColor: active ? '#1b4e5f' : 'var(--ks-bg)',
                    borderColor: active ? '#1b4e5f' : 'var(--ks-line)',
                    color: active ? '#ffffff' : 'var(--ks-ink)',
                  }}
                >
                  <div className="text-xs font-bold leading-tight">{opt.label}</div>
                  <div
                    className="text-[11px] mt-0.5"
                    style={{ color: active ? 'rgba(255,255,255,0.82)' : 'var(--ks-mut)' }}
                  >
                    {opt.sample}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Menu Label toggle */}
        <div className="pt-3 border-t" style={{ borderColor: 'var(--ks-line)' }}>
          <button
            type="button"
            onClick={() => onUpdatePrefs({ showMenuLabels: !prefs.showMenuLabels })}
            className="w-full min-h-[44px] px-3.5 rounded-xl border text-sm font-medium flex items-center justify-between gap-2 cursor-pointer"
            style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
          >
            <span className="inline-flex items-center gap-2">
              <Tag className="h-4 w-4" style={{ color: '#1b4e5f' }} />
              Label Menu Beranda
            </span>
            <span
              className="px-2.5 py-0.5 rounded-lg text-xs font-bold"
              style={{
                backgroundColor: prefs.showMenuLabels ? '#dcfce7' : '#fee2e2',
                color: prefs.showMenuLabels ? '#15803d' : '#b91c1c',
              }}
            >
              {prefs.showMenuLabels ? 'Ditampilkan' : 'Disembunyikan'}
            </span>
          </button>
        </div>
      </div>

      {/* Suara & Notifikasi Pengumuman */}
      <div
        className="rounded-2xl border p-4 shadow-sm space-y-2.5"
        style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
      >
        <div className="flex items-center gap-2 font-bold text-sm" style={{ color: 'var(--ks-ink)' }}>
          <Bell className="h-4 w-4" style={{ color: '#d97706' }} />
          Notifikasi Pengumuman
        </div>
        <button
          type="button"
          onClick={() => onUpdatePrefs({ soundEnabled: !prefs.soundEnabled })}
          className="w-full min-h-[44px] px-3.5 rounded-xl border text-sm font-medium flex items-center justify-between gap-2 cursor-pointer"
          style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
        >
          <span className="inline-flex items-center gap-2">
            {prefs.soundEnabled ? (
              <Volume2 className="h-4 w-4" style={{ color: '#15803d' }} />
            ) : (
              <VolumeX className="h-4 w-4" style={{ color: 'var(--ks-mut)' }} />
            )}
            Suara Pengumuman Baru
          </span>
          <span
            className="px-2.5 py-0.5 rounded-lg text-xs font-bold"
            style={{
              backgroundColor: prefs.soundEnabled ? '#dcfce7' : '#e2e8f0',
              color: prefs.soundEnabled ? '#15803d' : '#475569',
            }}
          >
            {prefs.soundEnabled ? 'Aktif' : 'Mati'}
          </span>
        </button>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              playNotificationSound();
              setBioFeedback({
                text: 'Suara notifikasi diputar. Jika terdengar, notifikasi pengumuman siap berbunyi.',
                isWarning: false,
              });
            }}
            className="flex-1 min-w-[140px] min-h-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
          >
            <Volume2 className="h-3.5 w-3.5" />
            Tes Suara
          </button>
          {typeof Notification !== 'undefined' && (
            <button
              type="button"
              onClick={() => {
                void Notification.requestPermission().then((perm) => {
                  setBioFeedback({
                    text:
                      perm === 'granted'
                        ? 'Izin notifikasi HP aktif.'
                        : 'Izin notifikasi belum diberikan di browser/HP ini.',
                    isWarning: perm !== 'granted',
                  });
                });
              }}
              className="flex-1 min-w-[140px] min-h-[40px] px-3 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: '#1b4e5f' }}
            >
              <Bell className="h-3.5 w-3.5" />
              Izin Notifikasi HP
            </button>
          )}
        </div>
      </div>

      {/* Mode Tampilan */}
      <div
        className="rounded-2xl border p-4 shadow-sm"
        style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
      >
        <button
          type="button"
          onClick={onToggleTheme}
          className="w-full min-h-[44px] px-3.5 rounded-xl border text-sm font-medium flex items-center justify-between cursor-pointer"
          style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
        >
          <span>Tema Warna</span>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: '#1b4e5f' }}>
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {isDark ? 'Mode Terang' : 'Mode Gelap'}
          </span>
        </button>
      </div>
    </div>
  );
}
