import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Crosshair,
  ExternalLink,
  MapPin,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  AttendancePolicy,
  CLINIC_LOCATION,
  INITIAL_ATTENDANCE_POLICY,
  LocationPoint,
  LocationSettings,
  StaffLocationMap,
  StaffMember,
  calculateDistanceMeters,
  formatLateMinutes,
  normalizeLocationSettings,
} from '../data/clinicData';
import { LocationMapPicker } from './LocationMapPicker';

interface LokasiRadiusViewProps {
  settings: LocationSettings;
  points: LocationPoint[];
  staff: StaffMember[];
  staffLocations: StaffLocationMap;
  attendancePolicy?: AttendancePolicy;
  onSaveSettings: (next: LocationSettings) => Promise<void>;
  onSavePoint: (point: LocationPoint) => Promise<void>;
  onDeletePoint: (point: LocationPoint) => Promise<void>;
  onSaveStaffLocations: (member: StaffMember, locationIds: string[]) => Promise<void>;
  onSavePolicy?: (next: AttendancePolicy) => Promise<void>;
}

const RADIUS_PRESETS = [50, 100, 150, 250, 500, 1000] as const;
const PENALTY_PRESETS = [0, 30, 60, 90, 120] as const;

type LokasiSubTab = 'points' | 'staff';

export function LokasiRadiusView({
  settings,
  points,
  staff,
  staffLocations,
  attendancePolicy = INITIAL_ATTENDANCE_POLICY,
  onSaveSettings,
  onSavePoint,
  onDeletePoint,
  onSaveStaffLocations,
  onSavePolicy,
}: LokasiRadiusViewProps) {
  const [subTab, setSubTab] = useState<LokasiSubTab>('points');

  // Global switch state
  const [enabled, setEnabled] = useState(settings.enabled);
  const [allowDesktopNoGps, setAllowDesktopNoGps] = useState(settings.allowDesktopNoGps);
  const [maxAccInput, setMaxAccInput] = useState(String(settings.maxAccuracyMeters));
  const [isSavingGlobal, setIsSavingGlobal] = useState(false);

  // Auto-checkout & penalty policy state
  const [autoCheckoutEnabled, setAutoCheckoutEnabled] = useState(
    attendancePolicy.autoCheckoutEnabled
  );
  const [penaltyMinutesInput, setPenaltyMinutesInput] = useState(
    String(attendancePolicy.noCheckoutPenaltyMinutes)
  );
  const [isSavingPolicy, setIsSavingPolicy] = useState(false);

  // Add/Edit location point form
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [latInput, setLatInput] = useState(String(CLINIC_LOCATION.lat));
  const [lngInput, setLngInput] = useState(String(CLINIC_LOCATION.lng));
  const [radiusInput, setRadiusInput] = useState(String(CLINIC_LOCATION.radiusMeters));
  const [isLocating, setIsLocating] = useState(false);
  const [isSavingPoint, setIsSavingPoint] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [testingPointId, setTestingPointId] = useState<string | null>(null);
  const [distanceResult, setDistanceResult] = useState<{
    pointId: string;
    pointName: string;
    distance: number;
    accuracy: number;
    radiusMeters: number;
    inside: boolean;
  } | null>(null);

  // Per-staff multi-location assignment state
  const [staffQuery, setStaffQuery] = useState('');
  const [editingStaffUid, setEditingStaffUid] = useState<string | null>(null);
  const [draftIds, setDraftIds] = useState<string[]>([]);
  const [savingStaffUid, setSavingStaffUid] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  useEffect(() => {
    setEnabled(settings.enabled);
    setAllowDesktopNoGps(settings.allowDesktopNoGps);
    setMaxAccInput(String(settings.maxAccuracyMeters));
  }, [settings]);

  useEffect(() => {
    setAutoCheckoutEnabled(attendancePolicy.autoCheckoutEnabled);
    setPenaltyMinutesInput(String(attendancePolicy.noCheckoutPenaltyMinutes));
  }, [attendancePolicy]);

  const activePoints = useMemo(() => points.filter((p) => p.active), [points]);

  const filteredStaff = useMemo(() => {
    const q = staffQuery.trim().toLowerCase();
    return staff.filter((s) => {
      if (!q) return true;
      return (
        s.n.toLowerCase().includes(q) ||
        s.r.toLowerCase().includes(q) ||
        s.uid.includes(q)
      );
    });
  }, [staff, staffQuery]);

  const handleSaveGlobal = async () => {
    const parsedMaxAcc = Number(maxAccInput);
    if (!Number.isFinite(parsedMaxAcc) || parsedMaxAcc < 1 || parsedMaxAcc > 10000) {
      setFeedback({
        text: 'Toleransi akurasi GPS harus antara 1 hingga 10.000 meter.',
        isError: true,
      });
      return;
    }
    const primary = activePoints[0];
    const next = normalizeLocationSettings({
      lat: primary?.lat ?? settings.lat,
      lng: primary?.lng ?? settings.lng,
      radiusMeters: primary?.radiusMeters ?? settings.radiusMeters,
      maxAccuracyMeters: Math.round(parsedMaxAcc),
      enabled,
      allowDesktopNoGps,
    });
    setIsSavingGlobal(true);
    setFeedback(null);
    try {
      await onSaveSettings(next);
      setFeedback({
        text: `Pengaturan umum tersimpan (${next.enabled ? 'Pembatasan radius AKTIF' : 'Pembatasan lokasi NONAKTIF'}) dan langsung berlaku di semua HP.`,
        isError: false,
      });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan umum.',
        isError: true,
      });
    } finally {
      setIsSavingGlobal(false);
    }
  };

  const handleSavePolicy = async () => {
    if (!onSavePolicy) return;
    const parsedPenalty = Number(penaltyMinutesInput);
    if (!Number.isFinite(parsedPenalty) || parsedPenalty < 0 || parsedPenalty > 480) {
      setFeedback({
        text: 'Pengurangan jam piket harus antara 0 hingga 480 menit (8 jam).',
        isError: true,
      });
      return;
    }
    const nextPolicy: AttendancePolicy = {
      autoCheckoutEnabled,
      noCheckoutPenaltyMinutes: Math.round(parsedPenalty),
      exemptUids: attendancePolicy.exemptUids,
    };
    setIsSavingPolicy(true);
    setFeedback(null);
    try {
      await onSavePolicy(nextPolicy);
      setFeedback({
        text: `Aturan jam piket tersimpan: ${
          nextPolicy.autoCheckoutEnabled
            ? `otomatis absen pulang AKTIF dengan potongan ${formatLateMinutes(nextPolicy.noCheckoutPenaltyMinutes)}.`
            : 'otomatis absen pulang NONAKTIF.'
        }`,
        isError: false,
      });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal menyimpan aturan jam piket.',
        isError: true,
      });
    } finally {
      setIsSavingPolicy(false);
    }
  };

  const handleToggleExemptUid = async (member: StaffMember) => {
    if (!onSavePolicy) return;
    const isExempt = attendancePolicy.exemptUids.includes(member.uid);
    const nextExempt = isExempt
      ? attendancePolicy.exemptUids.filter((id) => id !== member.uid)
      : [...attendancePolicy.exemptUids, member.uid];
    setSavingStaffUid(member.uid);
    setFeedback(null);
    try {
      await onSavePolicy({
        ...attendancePolicy,
        exemptUids: Array.from(new Set(nextExempt)),
      });
      setFeedback({
        text: isExempt
          ? `${member.n} (ID ${member.uid}) sekarang wajib berada di dalam radius klinik saat absen Masuk & Pulang.`
          : `${member.n} (ID ${member.uid}) diizinkan absen Masuk & Pulang walaupun di luar klinik.`,
        isError: false,
      });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal mengubah status bebas radius.',
        isError: true,
      });
    } finally {
      setSavingStaffUid(null);
    }
  };

  const openAddPointForm = () => {
    setEditingId(null);
    setNameInput('');
    setLatInput(String(CLINIC_LOCATION.lat));
    setLngInput(String(CLINIC_LOCATION.lng));
    setRadiusInput(String(CLINIC_LOCATION.radiusMeters));
    setFormOpen(true);
    setFeedback(null);
  };

  const openEditPointForm = (pt: LocationPoint) => {
    setEditingId(pt.id);
    setNameInput(pt.name);
    setLatInput(String(pt.lat));
    setLngInput(String(pt.lng));
    setRadiusInput(String(pt.radiusMeters));
    setFormOpen(true);
    setFeedback(null);
  };

  const handleUseCurrentGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setFeedback({ text: 'Perangkat ini tidak mendukung pembacaan GPS.', isError: true });
      return;
    }
    setIsLocating(true);
    setFeedback(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatInput(String(Number(pos.coords.latitude.toFixed(7))));
        setLngInput(String(Number(pos.coords.longitude.toFixed(7))));
        setFeedback({
          text: `Koordinat berhasil diambil (akurasi ±${Math.round(pos.coords.accuracy)} m). Tekan Simpan Titik.`,
          isError: false,
        });
        setIsLocating(false);
      },
      (err) => {
        const msg =
          err.code === err.PERMISSION_DENIED
            ? 'Izin lokasi ditolak. Aktifkan izin lokasi di perangkat untuk mengambil koordinat.'
            : 'Gagal mengambil lokasi GPS. Pastikan GPS aktif lalu coba lagi.';
        setFeedback({ text: msg, isError: true });
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const handleSubmitPoint = async (e: FormEvent) => {
    e.preventDefault();
    const name = nameInput.trim();
    const lat = Number(latInput.replace(',', '.'));
    const lng = Number(lngInput.replace(',', '.'));
    const radius = Number(radiusInput);

    if (!name) {
      setFeedback({ text: 'Nama titik lokasi wajib diisi.', isError: true });
      return;
    }
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      setFeedback({
        text: 'Koordinat tidak valid. Latitude -90 s/d 90, Longitude -180 s/d 180.',
        isError: true,
      });
      return;
    }
    if (!Number.isFinite(radius) || radius < 1 || radius > 100000) {
      setFeedback({ text: 'Radius harus berupa angka antara 1 hingga 100.000 meter.', isError: true });
      return;
    }

    const id = editingId ?? `pt${Date.now()}`;
    const point: LocationPoint = {
      id,
      name,
      lat: Number(lat.toFixed(7)),
      lng: Number(lng.toFixed(7)),
      radiusMeters: Math.round(radius),
      active: true,
    };

    setIsSavingPoint(true);
    setFeedback(null);
    try {
      await onSavePoint(point);
      setFormOpen(false);
      setEditingId(null);
      setFeedback({
        text: `Titik lokasi "${point.name}" berhasil disimpan dan tersinkronisasi real-time.`,
        isError: false,
      });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal menyimpan titik lokasi.',
        isError: true,
      });
    } finally {
      setIsSavingPoint(false);
    }
  };

  const handleDeleteClick = async (pt: LocationPoint) => {
    if (activePoints.length <= 1) {
      setFeedback({
        text: 'Minimal harus ada 1 titik lokasi aktif.',
        isError: true,
      });
      return;
    }
    if (confirmDeleteId !== pt.id) {
      setConfirmDeleteId(pt.id);
      window.setTimeout(() => {
        setConfirmDeleteId((prev) => (prev === pt.id ? null : prev));
      }, 4000);
      return;
    }
    setConfirmDeleteId(null);
    try {
      await onDeletePoint(pt);
      setFeedback({ text: `Titik lokasi "${pt.name}" dihapus.`, isError: false });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal menghapus titik lokasi.',
        isError: true,
      });
    }
  };

  const handleTestPoint = (pt: LocationPoint) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setFeedback({ text: 'Perangkat ini tidak mendukung GPS.', isError: true });
      return;
    }
    setTestingPointId(pt.id);
    setFeedback(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const dist = calculateDistanceMeters(
          pos.coords.latitude,
          pos.coords.longitude,
          pt.lat,
          pt.lng
        );
        setDistanceResult({
          pointId: pt.id,
          pointName: pt.name,
          distance: Math.round(dist),
          accuracy: Math.round(pos.coords.accuracy),
          radiusMeters: pt.radiusMeters,
          inside: dist <= pt.radiusMeters,
        });
        setTestingPointId(null);
      },
      () => {
        setFeedback({ text: 'Gagal membaca GPS saat ini. Pastikan GPS aktif.', isError: true });
        setTestingPointId(null);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const startEditStaff = (member: StaffMember) => {
    if (editingStaffUid === member.uid) {
      setEditingStaffUid(null);
      return;
    }
    const existing = staffLocations[member.uid] ?? [];
    setEditingStaffUid(member.uid);
    setDraftIds(existing.filter((id) => activePoints.some((p) => p.id === id)));
    setFeedback(null);
  };

  const toggleDraftLocation = (locId: string) => {
    setDraftIds((prev) =>
      prev.includes(locId) ? prev.filter((id) => id !== locId) : [...prev, locId]
    );
  };

  const handleSaveStaffAssign = async (member: StaffMember, nextIds: string[]) => {
    setSavingStaffUid(member.uid);
    setFeedback(null);
    try {
      await onSaveStaffLocations(member, nextIds);
      setEditingStaffUid(null);
      setFeedback({
        text:
          nextIds.length === 0
            ? `${member.n} sekarang bisa absen di semua titik lokasi aktif (${activePoints.length} lokasi).`
            : `${member.n} diizinkan absen di ${nextIds.length} titik lokasi terpilih.`,
        isError: false,
      });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal menyimpan lokasi staf.',
        isError: true,
      });
    } finally {
      setSavingStaffUid(null);
    }
  };

  return (
    <section
      className="rounded-2xl border p-5 sm:p-6 shadow-sm space-y-5"
      style={{
        backgroundColor: 'var(--ks-card)',
        borderColor: 'var(--ks-line)',
      }}
    >
      <div>
        <h2
          className="font-display font-semibold text-2xl leading-tight tracking-[0.02em]"
          style={{ color: 'var(--ks-accent)' }}
        >
          Pengaturan Multi-Lokasi &amp; Radius
        </h2>
        <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
          Tambahkan beberapa titik koordinat (Latitude &amp; Longitude) beserta radius masing-masing, lalu tentukan satu atau lebih lokasi yang diizinkan untuk setiap staf.
        </p>
      </div>

      {/* Global Toggle & Max Accuracy */}
      <div
        className="rounded-xl border p-4 space-y-3"
        style={{
          backgroundColor: 'var(--ks-bg)',
          borderColor: enabled ? 'var(--ks-ok)' : 'var(--ks-line)',
        }}
      >
        <label className="flex items-start justify-between gap-4 cursor-pointer select-none">
          <div>
            <div className="text-sm font-semibold" style={{ color: 'var(--ks-ink)' }}>
              Aktifkan Pembatasan Radius Lokasi untuk Absen Masuk &amp; Pulang
            </div>
            <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
              {enabled
                ? 'Aktif: absen Masuk maupun Pulang di luar radius otomatis DITOLAK dan menampilkan jarak menuju gerbang klinik. Tombol Izin & ID pengecualian tetap bebas lokasi.'
                : 'Nonaktif: semua staf, petugas, Admin, dan Kabag tetap bisa absen walaupun GPS dimatikan.'}
            </p>
          </div>
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="mt-1 h-5 w-5 shrink-0 accent-[var(--ks-ok)] cursor-pointer"
          />
        </label>

        <div
          className="pt-3 border-t flex flex-wrap items-end justify-between gap-3"
          style={{ borderColor: 'var(--ks-line)' }}
        >
          <div className="flex flex-wrap items-center gap-4">
            <label
              className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer select-none"
              style={{ color: 'var(--ks-ink)' }}
            >
              <input
                type="checkbox"
                checked={allowDesktopNoGps}
                onChange={(e) => setAllowDesktopNoGps(e.target.checked)}
                className="h-4 w-4 accent-[var(--ks-accent)] cursor-pointer"
              />
              Laptop/komputer boleh tanpa GPS
            </label>

            <div className="flex items-center gap-2">
              <label htmlFor="global-acc" className="text-xs font-medium" style={{ color: 'var(--ks-mut)' }}>
                Akurasi maks. (m)
              </label>
              <input
                id="global-acc"
                type="number"
                min={1}
                max={10000}
                step={1}
                value={maxAccInput}
                onChange={(e) => setMaxAccInput(e.target.value)}
                className="w-24 min-h-[36px] px-2.5 rounded-lg border text-xs font-semibold tabular-nums"
                style={{
                  backgroundColor: 'var(--ks-card)',
                  borderColor: 'var(--ks-line)',
                  color: 'var(--ks-ink)',
                }}
              />
            </div>
          </div>

          <button
            type="button"
            disabled={isSavingGlobal}
            onClick={() => void handleSaveGlobal()}
            className="inline-flex items-center gap-1.5 px-4 min-h-[38px] rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60 whitespace-nowrap"
            style={{ backgroundColor: 'var(--ks-accent)' }}
          >
            <Save className="h-3.5 w-3.5" />
            {isSavingGlobal ? 'Menyimpan…' : 'Simpan Pengaturan'}
          </button>
        </div>
      </div>

      {/* Aturan Jam Piket & Auto-Pulang */}
      {onSavePolicy && (
        <div
          className="rounded-xl border p-4 space-y-3"
          style={{
            backgroundColor: 'var(--ks-bg)',
            borderColor: autoCheckoutEnabled ? 'var(--ks-gold)' : 'var(--ks-line)',
          }}
        >
          <label className="flex items-start justify-between gap-4 cursor-pointer select-none">
            <div>
              <div className="text-sm font-semibold" style={{ color: 'var(--ks-ink)' }}>
                Otomatis Pulang &amp; Potongan Jam Piket (Jika Tidak Absen Pulang)
              </div>
              <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
                Jika ada absen <strong>Masuk</strong> namun staf lupa absen <strong>Pulang</strong>, sistem otomatis mencatat <strong>Pulang</strong>. Potongan jam piket (default 60 menit / 1 jam) <strong>hanya berlaku bagi staf yang dipotong bisyarahnya</strong> (staf non-potong tidak terpengaruh).
              </p>
            </div>
            <input
              type="checkbox"
              checked={autoCheckoutEnabled}
              onChange={(e) => setAutoCheckoutEnabled(e.target.checked)}
              className="mt-1 h-5 w-5 shrink-0 accent-[var(--ks-accent)] cursor-pointer"
            />
          </label>

          <div
            className="pt-3 border-t flex flex-wrap items-end justify-between gap-3"
            style={{ borderColor: 'var(--ks-line)' }}
          >
            <div className="space-y-1.5">
              <label
                htmlFor="penalty-minutes"
                className="block text-xs font-semibold"
                style={{ color: 'var(--ks-ink)' }}
              >
                Pengurangan jam piket (menit) — bebas diatur admin
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  id="penalty-minutes"
                  type="number"
                  min={0}
                  max={480}
                  step={1}
                  value={penaltyMinutesInput}
                  onChange={(e) => setPenaltyMinutesInput(e.target.value)}
                  className="w-24 min-h-[38px] px-2.5 rounded-lg border text-sm font-semibold tabular-nums"
                  style={{
                    backgroundColor: 'var(--ks-card)',
                    borderColor: 'var(--ks-line)',
                    color: 'var(--ks-ink)',
                  }}
                />
                <span className="text-xs font-medium" style={{ color: 'var(--ks-accent)' }}>
                  = {formatLateMinutes(Number(penaltyMinutesInput) || 0)}
                </span>
                {PENALTY_PRESETS.map((preset) => {
                  const active = Number(penaltyMinutesInput) === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setPenaltyMinutesInput(String(preset))}
                      className="px-2 min-h-[30px] rounded-lg border text-[11px] font-semibold tabular-nums cursor-pointer"
                      style={{
                        borderColor: active ? 'var(--ks-accent)' : 'var(--ks-line)',
                        backgroundColor: active ? 'var(--ks-accent)' : 'var(--ks-card)',
                        color: active ? '#ffffff' : 'var(--ks-mut)',
                      }}
                    >
                      {preset === 0 ? '0 mnt' : preset % 60 === 0 ? `${preset / 60} jam` : `${preset} mnt`}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              disabled={isSavingPolicy}
              onClick={() => void handleSavePolicy()}
              className="inline-flex items-center gap-1.5 px-4 min-h-[38px] rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60 whitespace-nowrap"
              style={{ backgroundColor: 'var(--ks-ok)' }}
            >
              <Save className="h-3.5 w-3.5" />
              {isSavingPolicy ? 'Menyimpan…' : 'Simpan Aturan Jam'}
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div
          role={feedback.isError ? 'alert' : 'status'}
          className="flex items-start gap-2.5 rounded-xl p-3.5 text-xs sm:text-sm leading-relaxed"
          style={{
            backgroundColor: feedback.isError
              ? 'color-mix(in srgb, var(--ks-err) 14%, transparent)'
              : 'color-mix(in srgb, var(--ks-ok) 14%, transparent)',
            color: feedback.isError ? 'var(--ks-err)' : 'var(--ks-ok)',
          }}
        >
          {feedback.isError ? (
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl"
          style={{ backgroundColor: 'var(--ks-bg)' }}
        >
          <button
            type="button"
            onClick={() => setSubTab('points')}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: subTab === 'points' ? 'var(--ks-card)' : 'transparent',
              color: subTab === 'points' ? 'var(--ks-accent)' : 'var(--ks-mut)',
            }}
          >
            <MapPin className="h-3.5 w-3.5" />
            Titik Lokasi ({activePoints.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('staff')}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: subTab === 'staff' ? 'var(--ks-card)' : 'transparent',
              color: subTab === 'staff' ? 'var(--ks-accent)' : 'var(--ks-mut)',
            }}
          >
            <Users className="h-3.5 w-3.5" />
            Atur Lokasi Staf ({staff.length})
          </button>
        </div>

        {subTab === 'points' && (
          <button
            type="button"
            onClick={openAddPointForm}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-xl text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'var(--ks-ok)' }}
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Titik Lokasi
          </button>
        )}
      </div>

      {subTab === 'points' ? (
        <div className="space-y-4">
          {formOpen && (
            <form
              noValidate
              onSubmit={(e) => void handleSubmitPoint(e)}
              className="rounded-xl border p-4 space-y-3.5"
              style={{
                backgroundColor: 'var(--ks-bg)',
                borderColor: 'var(--ks-gold)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display font-semibold text-lg" style={{ color: 'var(--ks-accent)' }}>
                  {editingId ? 'Edit Titik Lokasi' : 'Tambah Titik Lokasi Baru'}
                </h3>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  aria-label="Tutup form"
                  className="h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer"
                  style={{ color: 'var(--ks-mut)' }}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--ks-ink)' }}>
                  Nama Titik Lokasi
                </label>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="mis. Klinik Utama, Pos Banat, Poli Cabang"
                  className="w-full min-h-[42px] px-3.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ks-accent)]/35"
                  style={{
                    backgroundColor: 'var(--ks-card)',
                    borderColor: 'var(--ks-line)',
                    color: 'var(--ks-ink)',
                  }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--ks-ink)' }}>
                    Latitude (Lintang)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={latInput}
                    onChange={(e) => setLatInput(e.target.value)}
                    placeholder="-7.6686248"
                    className="w-full min-h-[42px] px-3.5 rounded-xl border text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--ks-accent)]/35"
                    style={{
                      backgroundColor: 'var(--ks-card)',
                      borderColor: 'var(--ks-line)',
                      color: 'var(--ks-ink)',
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--ks-ink)' }}>
                    Longitude (Bujur)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={lngInput}
                    onChange={(e) => setLngInput(e.target.value)}
                    placeholder="112.8381351"
                    className="w-full min-h-[42px] px-3.5 rounded-xl border text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--ks-accent)]/35"
                    style={{
                      backgroundColor: 'var(--ks-card)',
                      borderColor: 'var(--ks-line)',
                      color: 'var(--ks-ink)',
                    }}
                  />
                </div>
              </div>

              <LocationMapPicker
                lat={Number(latInput.replace(',', '.'))}
                lng={Number(lngInput.replace(',', '.'))}
                radiusMeters={Number(radiusInput)}
                otherPoints={activePoints.filter((p) => p.id !== editingId)}
                onChangeCoords={(nextLat, nextLng) => {
                  setLatInput(String(nextLat));
                  setLngInput(String(nextLng));
                }}
              />

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--ks-ink)' }}>
                  Radius (meter) — bebas ketik angka mandiri
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    step={1}
                    value={radiusInput}
                    onChange={(e) => setRadiusInput(e.target.value)}
                    placeholder="Contoh: 35, 125, 450"
                    className="w-32 min-h-[40px] px-3 rounded-xl border text-sm font-semibold tabular-nums"
                    style={{
                      backgroundColor: 'var(--ks-card)',
                      borderColor: 'var(--ks-line)',
                      color: 'var(--ks-ink)',
                    }}
                  />
                  <span className="text-[11px]" style={{ color: 'var(--ks-mut)' }}>
                    Pilihan cepat (opsional):
                  </span>
                  {RADIUS_PRESETS.map((preset) => {
                    const active = Number(radiusInput) === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setRadiusInput(String(preset))}
                        className="px-2.5 min-h-[32px] rounded-lg border text-xs font-semibold tabular-nums cursor-pointer"
                        style={{
                          borderColor: active ? 'var(--ks-accent)' : 'var(--ks-line)',
                          backgroundColor: active ? 'var(--ks-accent)' : 'var(--ks-card)',
                          color: active ? '#ffffff' : 'var(--ks-mut)',
                        }}
                      >
                        {preset >= 1000 ? `${preset / 1000} km` : `${preset} m`}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1 text-[11px]" style={{ color: 'var(--ks-mut)' }}>
                  Admin bebas mengatur angka radius sendiri (misal 15 m, 35 m, 125 m, 450 m) tanpa terikat tombol pilihan di atas.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={isSavingPoint}
                  className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                  style={{ backgroundColor: 'var(--ks-accent)' }}
                >
                  <Save className="h-3.5 w-3.5" />
                  {isSavingPoint ? 'Menyimpan…' : 'Simpan Titik'}
                </button>
                <button
                  type="button"
                  disabled={isLocating}
                  onClick={handleUseCurrentGps}
                  className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer disabled:opacity-60"
                  style={{
                    borderColor: 'var(--ks-gold)',
                    color: 'var(--ks-accent)',
                    backgroundColor: 'var(--ks-card)',
                  }}
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  {isLocating ? 'Membaca GPS…' : 'Ambil Lokasi Saya'}
                </button>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-3.5 min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer"
                  style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-mut)' }}
                >
                  Batal
                </button>
              </div>
            </form>
          )}

          {distanceResult && (
            <div
              role="status"
              className="rounded-xl p-3.5 text-xs sm:text-sm border"
              style={{
                backgroundColor: distanceResult.inside
                  ? 'color-mix(in srgb, var(--ks-ok) 12%, transparent)'
                  : 'color-mix(in srgb, var(--ks-warn) 14%, transparent)',
                borderColor: distanceResult.inside ? 'var(--ks-ok)' : 'var(--ks-warn)',
                color: distanceResult.inside ? 'var(--ks-ok)' : 'var(--ks-warn)',
              }}
            >
              <strong>
                {distanceResult.inside ? '✓ Di dalam radius' : '⚠ Di luar radius'} {distanceResult.pointName}.
              </strong>{' '}
              Jarak Anda: <strong className="tabular-nums">{distanceResult.distance} m</strong> (maks.{' '}
              {distanceResult.radiusMeters} m · akurasi ±{distanceResult.accuracy} m).
              {!distanceResult.inside && (
                <>
                  {' '}
                  Perlu mendekat sekitar{' '}
                  <strong className="tabular-nums">
                    {Math.max(1, distanceResult.distance - distanceResult.radiusMeters)} m
                  </strong>{' '}
                  lagi — silakan masuk ke gerbang klinik untuk bisa absen.
                </>
              )}
            </div>
          )}

          <div className="divide-y border rounded-xl overflow-hidden" style={{ borderColor: 'var(--ks-line)' }}>
            {activePoints.map((pt) => {
              const mapsUrl = `https://www.google.com/maps?q=${pt.lat},${pt.lng}`;
              const confirming = confirmDeleteId === pt.id;
              return (
                <div
                  key={pt.id}
                  className="p-4 flex flex-wrap items-start justify-between gap-3"
                  style={{ borderColor: 'var(--ks-line)', backgroundColor: 'var(--ks-card)' }}
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm sm:text-base flex items-center gap-2" style={{ color: 'var(--ks-ink)' }}>
                      <MapPin className="h-4 w-4 shrink-0" style={{ color: 'var(--ks-accent)' }} />
                      <span className="truncate">{pt.name}</span>
                    </div>
                    <div className="mt-1 text-xs tabular-nums" style={{ color: 'var(--ks-mut)' }}>
                      Lat {pt.lat} · Lng {pt.lng} · Radius <strong style={{ color: 'var(--ks-accent)' }}>{pt.radiusMeters} m</strong>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-lg border text-xs font-medium hover:bg-[var(--ks-bg)]"
                      style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-accent)' }}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Maps
                    </a>
                    <button
                      type="button"
                      disabled={testingPointId === pt.id}
                      onClick={() => handleTestPoint(pt)}
                      className="inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-lg border text-xs font-medium cursor-pointer disabled:opacity-60 hover:bg-[var(--ks-bg)]"
                      style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
                    >
                      <Crosshair className="h-3.5 w-3.5" />
                      {testingPointId === pt.id ? 'Uji…' : 'Uji Jarak'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditPointForm(pt)}
                      aria-label={`Edit ${pt.name}`}
                      className="h-[34px] w-[34px] rounded-lg border flex items-center justify-center cursor-pointer hover:bg-[var(--ks-bg)]"
                      style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-accent)' }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteClick(pt)}
                      aria-label={`Hapus ${pt.name}`}
                      className="inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-lg border text-xs font-semibold cursor-pointer"
                      style={{
                        borderColor: confirming ? 'var(--ks-err)' : 'var(--ks-line)',
                        color: confirming ? 'var(--ks-err)' : 'var(--ks-mut)',
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {confirming && 'Hapus?'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="relative">
            <Search
              className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--ks-mut)' }}
            />
            <input
              type="text"
              value={staffQuery}
              onChange={(e) => setStaffQuery(e.target.value)}
              placeholder="Cari nama, jabatan, atau ID staf…"
              className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ks-accent)]/35"
              style={{
                backgroundColor: 'var(--ks-bg)',
                borderColor: 'var(--ks-line)',
                color: 'var(--ks-ink)',
              }}
            />
          </div>

          <p className="text-xs leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
            Setiap staf bisa memilih <strong>1, 2, 3, atau lebih</strong> titik lokasi. Jika tidak dipilih khusus, staf otomatis diizinkan absen di <strong>semua titik lokasi aktif</strong>.
          </p>

          <div className="divide-y border rounded-xl overflow-hidden" style={{ borderColor: 'var(--ks-line)' }}>
            {filteredStaff.map((member) => {
              const assignedIds = (staffLocations[member.uid] ?? []).filter((id) =>
                activePoints.some((p) => p.id === id)
              );
              const assignedNames = assignedIds
                .map((id) => activePoints.find((p) => p.id === id)?.name)
                .filter((x): x is string => Boolean(x));
              const isEditing = editingStaffUid === member.uid;
              const isSaving = savingStaffUid === member.uid;
              const isExempt = attendancePolicy.exemptUids.includes(member.uid);

              return (
                <div
                  key={member.uid}
                  className="p-3.5 sm:p-4"
                  style={{ borderColor: 'var(--ks-line)', backgroundColor: 'var(--ks-card)' }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm flex flex-wrap items-center gap-2" style={{ color: 'var(--ks-ink)' }}>
                        <span>{member.n}</span>
                        {isExempt && (
                          <span
                            className="px-2 py-0.5 rounded-md text-[10px] font-semibold"
                            style={{ backgroundColor: '#dcfce7', color: '#15803d' }}
                          >
                            Bebas Radius GPS
                          </span>
                        )}
                      </div>
                      <div className="text-xs" style={{ color: 'var(--ks-mut)' }}>
                        {member.r} · ID {member.uid}
                      </div>
                      <div className="mt-1 text-xs font-medium" style={{ color: isExempt ? 'var(--ks-ok)' : assignedNames.length > 0 ? 'var(--ks-accent)' : 'var(--ks-ok)' }}>
                        {isExempt
                          ? 'Bebas absen Masuk & Pulang di luar klinik'
                          : assignedNames.length > 0
                            ? `Lokasi (${assignedNames.length}): ${assignedNames.join(' · ')}`
                            : `Semua lokasi aktif (${activePoints.length})`}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => startEditStaff(member)}
                      className="px-3 min-h-[34px] rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap"
                      style={{
                        borderColor: isEditing ? 'var(--ks-accent)' : 'var(--ks-line)',
                        backgroundColor: isEditing ? 'var(--ks-accent)' : 'var(--ks-bg)',
                        color: isEditing ? '#ffffff' : 'var(--ks-ink)',
                      }}
                    >
                      {isEditing ? 'Tutup' : 'Atur Lokasi'}
                    </button>
                  </div>

                  {isEditing && (
                    <div
                      className="mt-3 pt-3 border-t space-y-3"
                      style={{ borderColor: 'var(--ks-line)' }}
                    >
                      {onSavePolicy && (
                        <label
                          className="flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer select-none"
                          style={{
                            borderColor: isExempt ? 'var(--ks-ok)' : 'var(--ks-line)',
                            backgroundColor: isExempt
                              ? 'color-mix(in srgb, var(--ks-ok) 10%, transparent)'
                              : 'var(--ks-bg)',
                          }}
                        >
                          <input
                            type="checkbox"
                            disabled={isSaving}
                            checked={isExempt}
                            onChange={() => void handleToggleExemptUid(member)}
                            className="mt-0.5 h-4 w-4 accent-[var(--ks-ok)] cursor-pointer shrink-0"
                          />
                          <div>
                            <div className="text-xs font-semibold" style={{ color: 'var(--ks-ink)' }}>
                              Bebas Radius GPS (boleh absen Masuk &amp; Pulang di luar klinik)
                            </div>
                            <p className="text-[11px] mt-0.5" style={{ color: 'var(--ks-mut)' }}>
                              Cocok untuk sopir ambulance atau petugas tugas luar. Langsung tersimpan saat dicentang.
                            </p>
                          </div>
                        </label>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {activePoints.map((pt) => {
                          const checked = draftIds.includes(pt.id);
                          return (
                            <label
                              key={pt.id}
                              className="flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer select-none transition-colors"
                              style={{
                                borderColor: checked ? 'var(--ks-accent)' : 'var(--ks-line)',
                                backgroundColor: checked
                                  ? 'color-mix(in srgb, var(--ks-accent) 10%, transparent)'
                                  : 'var(--ks-bg)',
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleDraftLocation(pt.id)}
                                className="h-4 w-4 accent-[var(--ks-accent)] cursor-pointer shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold truncate" style={{ color: 'var(--ks-ink)' }}>
                                  {pt.name}
                                </div>
                                <div className="text-[11px] tabular-nums" style={{ color: 'var(--ks-mut)' }}>
                                  Radius {pt.radiusMeters} m
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => void handleSaveStaffAssign(member, draftIds)}
                          className="inline-flex items-center gap-1.5 px-3.5 min-h-[36px] rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                          style={{ backgroundColor: 'var(--ks-ok)' }}
                        >
                          <Check className="h-3.5 w-3.5" />
                          {isSaving ? 'Menyimpan…' : `Simpan (${draftIds.length === 0 ? 'Semua' : `${draftIds.length} Lokasi`})`}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDraftIds(activePoints.map((p) => p.id))}
                          className="px-3 min-h-[36px] rounded-xl border text-xs font-medium cursor-pointer"
                          style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
                        >
                          Pilih Semua
                        </button>
                        <button
                          type="button"
                          onClick={() => setDraftIds([])}
                          className="px-3 min-h-[36px] rounded-xl border text-xs font-medium cursor-pointer"
                          style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-mut)' }}
                        >
                          Bebas (Semua Lokasi)
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
