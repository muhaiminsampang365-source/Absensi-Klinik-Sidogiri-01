import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  MessageCircle,
  Phone,
  RotateCcw,
  Search,
  Save,
} from 'lucide-react';
import {
  AttendanceLog,
  FULL_MONTH_NAMES_ID,
  StaffMember,
  getCustomPiketSummaryText,
  isAdmin,
} from '../data/clinicData';
import {
  JAN_2027_PIKET_SCHEDULES,
  PIKET_MONTH,
  PIKET_MONTH_LABEL,
  PIKET_SHIFT_INFO,
  PIKET_SPECIAL_GREEN_DAYS,
  PIKET_SPECIAL_RED_DAYS,
  PIKET_YEAR,
  PiketCode,
  PiketOverrideMap,
  StaffPhoneMap,
  buildMergedPiketSchedules,
  buildWaWarningMessage,
  countScheduleDays,
  evaluatePiketAttendanceForDate,
  formatWaDisplay,
  getPiketForStaff,
  normalizeWaPhone,
} from '../data/jadwalPiketData';

interface JadwalPiketViewProps {
  me: StaffMember;
  now: Date;
  logs: AttendanceLog[];
  staff: StaffMember[];
  staffPhones: StaffPhoneMap;
  piketOverrides: PiketOverrideMap;
  onSavePhone: (member: StaffMember, rawPhone: string) => Promise<void>;
  onSavePiketOverride: (
    uid: string,
    staffName: string,
    days: Partial<Record<number, PiketCode>>
  ) => Promise<void>;
  onResetPiketOverride: (uid: string, staffName: string) => Promise<void>;
  onBack: () => void;
}

type PiketAdminTab = 'monitor' | 'table' | 'rotate' | 'wa';

const CYCLE_ORDER: ReadonlyArray<PiketCode | undefined> = [undefined, 'P', 'S', 'M'];
function nextShiftCode(current?: PiketCode): PiketCode | undefined {
  const idx = CYCLE_ORDER.indexOf(current);
  return CYCLE_ORDER[(idx + 1) % CYCLE_ORDER.length];
}

const DAYS_IN_JAN_2027 = Array.from({ length: 31 }, (_, i) => i + 1);
const PIKET_DAY_FULL = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const;
const PIKET_DAY_SHORT = ['Aha', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;

function getPiketDayFull(day: number): string {
  return PIKET_DAY_FULL[new Date(PIKET_YEAR, PIKET_MONTH, day).getDay()];
}

function getPiketDayShort(day: number): string {
  return PIKET_DAY_SHORT[new Date(PIKET_YEAR, PIKET_MONTH, day).getDay()];
}

export function JadwalPiketView({
  me,
  now,
  logs,
  staff,
  staffPhones,
  piketOverrides,
  onSavePhone,
  onSavePiketOverride,
  onResetPiketOverride,
  onBack,
}: JadwalPiketViewProps) {
  const userIsAdmin = isAdmin(me);

  // Default selected day: today if Jan 2027, else day 1 (so admin immediately sees the Jan 2027 roster)
  const initialDay =
    now.getFullYear() === PIKET_YEAR && now.getMonth() === PIKET_MONTH
      ? now.getDate()
      : 1;

  const [adminTab, setAdminTab] = useState<PiketAdminTab>('monitor');
  const [selectedDay, setSelectedDay] = useState<number>(initialDay);
  const [query, setQuery] = useState('');
  const [editingPhoneUid, setEditingPhoneUid] = useState<string | null>(null);
  const [phoneDraft, setPhoneDraft] = useState('');
  const [savingUid, setSavingUid] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  // Rotation & manual edit state
  const [rotateDay, setRotateDay] = useState<number>(initialDay);
  const [swapUidA, setSwapUidA] = useState<string>(JAN_2027_PIKET_SCHEDULES[12]?.uid ?? JAN_2027_PIKET_SCHEDULES[0].uid);
  const [swapUidB, setSwapUidB] = useState<string>(JAN_2027_PIKET_SCHEDULES[13]?.uid ?? JAN_2027_PIKET_SCHEDULES[1].uid);
  const [editSchedUid, setEditSchedUid] = useState<string>(JAN_2027_PIKET_SCHEDULES[12]?.uid ?? JAN_2027_PIKET_SCHEDULES[0].uid);
  const [rotateBusy, setRotateBusy] = useState(false);

  const mergedSchedules = useMemo(
    () => buildMergedPiketSchedules(piketOverrides),
    [piketOverrides]
  );

  const monitorEntries = useMemo(
    () =>
      evaluatePiketAttendanceForDate(
        PIKET_YEAR,
        PIKET_MONTH,
        selectedDay,
        logs,
        staffPhones,
        now.getTime(),
        piketOverrides
      ),
    [selectedDay, logs, staffPhones, now, piketOverrides]
  );

  const stats = useMemo(() => {
    let hadir = 0;
    let telat10 = 0;
    let belumAbsen = 0;
    let izin = 0;
    for (const item of monitorEntries) {
      if (item.status === 'hadir') hadir += 1;
      else if (item.status === 'telat_10') telat10 += 1;
      else if (item.status === 'belum_absen') belumAbsen += 1;
      else if (item.status === 'izin') izin += 1;
    }
    return {
      total: monitorEntries.length,
      hadir,
      telat10,
      belumAbsen,
      izin,
    };
  }, [monitorEntries]);

  const filteredStaff = useMemo(() => {
    const q = query.trim().toLowerCase();
    return staff.filter((s) => {
      if (!q) return true;
      return (
        s.n.toLowerCase().includes(q) ||
        s.r.toLowerCase().includes(q) ||
        s.uid.includes(q)
      );
    });
  }, [staff, query]);

  const startEditPhone = (uid: string) => {
    setEditingPhoneUid(uid);
    setPhoneDraft(formatWaDisplay(staffPhones[uid] ?? ''));
    setFeedback(null);
  };

  const handleSavePhoneForUid = async (uid: string, name: string) => {
    const member = staff.find((s) => s.uid === uid) ?? {
      id: 0,
      uid,
      n: name,
      r: '',
    };
    const cleaned = normalizeWaPhone(phoneDraft);
    if (phoneDraft.trim() && cleaned.length < 9) {
      setFeedback({
        text: 'Nomor WhatsApp tidak valid. Masukkan minimal 9 digit (contoh: 081234567890).',
        isError: true,
      });
      return;
    }
    setSavingUid(uid);
    setFeedback(null);
    try {
      await onSavePhone(member, phoneDraft.trim());
      setEditingPhoneUid(null);
      setFeedback({
        text: cleaned
          ? `Nomor WA ${member.n} berhasil disimpan (${formatWaDisplay(cleaned)}).`
          : `Nomor WA ${member.n} dikosongkan.`,
        isError: false,
      });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal menyimpan nomor WA.',
        isError: true,
      });
    } finally {
      setSavingUid(null);
    }
  };

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setFeedback({ text: `Pesan peringatan untuk ${label} disalin.`, isError: false });
    } catch {
      setFeedback({ text: `Salin manual: ${text}`, isError: false });
    }
  };

  const handleCycleCell = async (uid: string, name: string, day: number) => {
    if (rotateBusy) return;
    const sched = mergedSchedules.find((r) => r.uid === uid);
    if (!sched) return;
    const current = sched.days[day];
    const next = nextShiftCode(current);
    const updatedDays: Partial<Record<number, PiketCode>> = { ...sched.days };
    if (next) updatedDays[day] = next;
    else delete updatedDays[day];

    setRotateBusy(true);
    setFeedback(null);
    try {
      await onSavePiketOverride(uid, name, updatedDays);
      setFeedback({
        text: `Jadwal ${name} (${getPiketDayFull(day)}, ${day} Jan 2027) diubah menjadi ${next ? PIKET_SHIFT_INFO[next].label : 'Libur'}.`,
        isError: false,
      });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal mengubah jadwal piket.',
        isError: true,
      });
    } finally {
      setRotateBusy(false);
    }
  };

  const handleSwapShifts = async () => {
    if (rotateBusy) return;
    if (swapUidA === swapUidB) {
      setFeedback({ text: 'Pilih dua staf yang berbeda untuk rolingan/tukar shift.', isError: true });
      return;
    }
    const rowA = mergedSchedules.find((r) => r.uid === swapUidA);
    const rowB = mergedSchedules.find((r) => r.uid === swapUidB);
    if (!rowA || !rowB) return;

    const codeA = rowA.days[rotateDay];
    const codeB = rowB.days[rotateDay];
    const nextDaysA: Partial<Record<number, PiketCode>> = { ...rowA.days };
    const nextDaysB: Partial<Record<number, PiketCode>> = { ...rowB.days };
    if (codeB) nextDaysA[rotateDay] = codeB;
    else delete nextDaysA[rotateDay];
    if (codeA) nextDaysB[rotateDay] = codeA;
    else delete nextDaysB[rotateDay];

    setRotateBusy(true);
    setFeedback(null);
    try {
      await Promise.all([
        onSavePiketOverride(rowA.uid, rowA.name, nextDaysA),
        onSavePiketOverride(rowB.uid, rowB.name, nextDaysB),
      ]);
      setFeedback({
        text: `Rolingan berhasil ${getPiketDayFull(rotateDay)}, ${rotateDay} Jan 2027: ${rowA.name} (${codeB ?? 'Libur'}) ⇄ ${rowB.name} (${codeA ?? 'Libur'}).`,
        isError: false,
      });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal menukar jadwal piket.',
        isError: true,
      });
    } finally {
      setRotateBusy(false);
    }
  };

  const handleResetStaffSchedule = async (uid: string, name: string) => {
    if (rotateBusy) return;
    setRotateBusy(true);
    setFeedback(null);
    try {
      await onResetPiketOverride(uid, name);
      setFeedback({
        text: `Jadwal ${name} dikembalikan ke jadwal bawaan Januari 2027.`,
        isError: false,
      });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal mereset jadwal.',
        isError: true,
      });
    } finally {
      setRotateBusy(false);
    }
  };

  // ============================================================
  // REGULAR STAFF VIEW (strictly scoped to logged-in staff only)
  // ============================================================
  if (!userIsAdmin) {
    const mySchedule = getPiketForStaff(me.uid, piketOverrides);
    const totalDays = mySchedule ? countScheduleDays(mySchedule) : 0;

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
              Jadwal Piket Saya
            </h1>
            <p className="text-xs" style={{ color: 'var(--ks-mut)' }}>
              {PIKET_MONTH_LABEL} · {me.n}
            </p>
          </div>
        </div>

        <div
          className="rounded-2xl p-5 text-white shadow-md"
          style={{ background: 'linear-gradient(135deg, #1b4e5f 0%, #245b6c 100%)' }}
        >
          <div className="text-xs uppercase tracking-wider text-white/80">
            Total Jadwal Piket
          </div>
          <div className="mt-1 text-3xl font-bold tabular-nums">{totalDays} hari</div>
          {getCustomPiketSummaryText(me.uid) ? (
            <div className="mt-2 text-xs text-white/95 leading-relaxed">
              {getCustomPiketSummaryText(me.uid)}
            </div>
          ) : (
            <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-white/90">
              <span>Pagi: 07.00–14.00</span>
              <span>·</span>
              <span>Sore: 14.00–21.00</span>
              <span>·</span>
              <span>Malam: 21.00–07.00</span>
            </div>
          )}
        </div>

        {!mySchedule ? (
          <div
            className="rounded-2xl border p-6 text-center text-sm"
            style={{
              backgroundColor: 'var(--ks-card)',
              borderColor: 'var(--ks-line)',
              color: 'var(--ks-mut)',
            }}
          >
            Belum ada jadwal piket bulanan atas nama <strong>{me.n}</strong> untuk {PIKET_MONTH_LABEL}.
          </div>
        ) : (
          <div
            className="rounded-2xl border p-4 shadow-sm space-y-3"
            style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
          >
            <div className="grid grid-cols-5 sm:grid-cols-7 gap-2">
              {DAYS_IN_JAN_2027.map((day) => {
                const code = mySchedule.days[day] as PiketCode | undefined;
                const meta = code ? PIKET_SHIFT_INFO[code] : null;
                const isRed = PIKET_SPECIAL_RED_DAYS.has(day);
                const isToday =
                  now.getFullYear() === PIKET_YEAR &&
                  now.getMonth() === PIKET_MONTH &&
                  now.getDate() === day;

                return (
                  <div
                    key={day}
                    className="rounded-xl border p-2 text-center"
                    style={{
                      borderColor: isToday ? '#1b4e5f' : isRed ? '#fca5a5' : 'var(--ks-line)',
                      borderWidth: isToday ? '2px' : '1px',
                      backgroundColor: meta ? meta.bg : isRed ? '#fef2f2' : 'var(--ks-bg)',
                    }}
                  >
                    <div
                      className="text-[11px] font-bold tabular-nums leading-tight"
                      style={{ color: isRed ? '#b91c1c' : 'var(--ks-mut)' }}
                    >
                      {day}
                    </div>
                    <div
                      className="text-[9px] font-medium leading-tight"
                      style={{ color: isRed ? '#b91c1c' : 'var(--ks-mut)' }}
                    >
                      {getPiketDayShort(day)}
                    </div>
                    <div
                      className="mt-0.5 text-sm font-bold"
                      style={{ color: meta ? meta.color : 'var(--ks-mut)' }}
                    >
                      {code ?? '—'}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="pt-2 border-t flex flex-wrap gap-3 text-[11px]" style={{ borderColor: 'var(--ks-line)' }}>
              {(['P', 'S', 'M'] as const).map((code) => (
                <span key={code} className="inline-flex items-center gap-1.5" style={{ color: 'var(--ks-mut)' }}>
                  <span
                    className="inline-flex h-5 w-5 items-center justify-center rounded font-bold text-[10px]"
                    style={{
                      backgroundColor: PIKET_SHIFT_INFO[code].bg,
                      color: PIKET_SHIFT_INFO[code].color,
                    }}
                  >
                    {code}
                  </span>
                  {PIKET_SHIFT_INFO[code].label} ({PIKET_SHIFT_INFO[code].range})
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ============================================================
  // ADMIN / KABAG VIEW (Monitoring + WA Warning + Full Matrix)
  // ============================================================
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
            Jadwal Piket &amp; Peringatan WA
          </h1>
          <p className="text-xs" style={{ color: 'var(--ks-mut)' }}>
            {PIKET_MONTH_LABEL} · 26 staf terjadwal · Peringatan otomatis jika belum absen / telat ≥10 menit
          </p>
        </div>
      </div>

      {/* Sub-tabs */}
      <div
        className="inline-flex flex-wrap gap-1 p-1 rounded-xl border"
        style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
      >
        {(
          [
            { id: 'monitor', label: 'Monitoring & WA', icon: MessageCircle },
            { id: 'table', label: 'Tabel Jan 2027', icon: CalendarDays },
            { id: 'rotate', label: 'Atur & Rolingan', icon: ArrowLeftRight },
            { id: 'wa', label: `Nomor WA (${Object.values(staffPhones).filter(Boolean).length})`, icon: Phone },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = adminTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setAdminTab(tab.id)}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: active ? '#1b4e5f' : 'transparent',
                color: active ? '#ffffff' : 'var(--ks-mut)',
              }}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          role={feedback.isError ? 'alert' : 'status'}
          className="flex items-start gap-2 rounded-xl p-3 text-xs leading-relaxed"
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

      {adminTab === 'monitor' && (
        <div className="space-y-4">
          {/* Date Stepper */}
          <div
            className="rounded-2xl border p-4 shadow-sm flex flex-wrap items-center justify-between gap-3"
            style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Tanggal sebelumnya"
                onClick={() => setSelectedDay((d) => Math.max(1, d - 1))}
                className="h-9 w-9 rounded-xl border flex items-center justify-center cursor-pointer"
                style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="text-center min-w-[180px]">
                <div className="font-bold text-sm tabular-nums" style={{ color: 'var(--ks-ink)' }}>
                  {getPiketDayFull(selectedDay)}, {selectedDay} {FULL_MONTH_NAMES_ID[PIKET_MONTH]} {PIKET_YEAR}
                </div>
                <div className="text-[11px]" style={{ color: 'var(--ks-mut)' }}>
                  {PIKET_SPECIAL_RED_DAYS.has(selectedDay) ? 'Tanggal merah' : 'Jadwal normal'}
                </div>
              </div>
              <button
                type="button"
                aria-label="Tanggal berikutnya"
                onClick={() => setSelectedDay((d) => Math.min(31, d + 1))}
                className="h-9 w-9 rounded-xl border flex items-center justify-center cursor-pointer"
                style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2 text-center">
              <div className="px-2.5 py-1.5 rounded-xl bg-[#f1f5f9]">
                <div className="text-[10px] text-[#475569]">Jadwal</div>
                <div className="text-sm font-bold text-[#0f172a] tabular-nums">{stats.total}</div>
              </div>
              <div className="px-2.5 py-1.5 rounded-xl bg-[#dcfce7]">
                <div className="text-[10px] text-[#166534]">Hadir</div>
                <div className="text-sm font-bold text-[#15803d] tabular-nums">{stats.hadir}</div>
              </div>
              <div className="px-2.5 py-1.5 rounded-xl bg-[#fef3c7]">
                <div className="text-[10px] text-[#92400e]">Telat ≥10</div>
                <div className="text-sm font-bold text-[#b45309] tabular-nums">{stats.telat10}</div>
              </div>
              <div className="px-2.5 py-1.5 rounded-xl bg-[#fee2e2]">
                <div className="text-[10px] text-[#991b1b]">Belum</div>
                <div className="text-sm font-bold text-[#dc2626] tabular-nums">{stats.belumAbsen}</div>
              </div>
            </div>
          </div>

          {/* Automatic WA Message Preview */}
          <div
            className="rounded-xl border p-3.5 text-[11px] space-y-1.5"
            style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
          >
            <div className="font-semibold" style={{ color: 'var(--ks-ink)' }}>
              Teks Peringatan WA Otomatis:
            </div>
            <p className="italic" style={{ color: 'var(--ks-mut)' }}>
              • Belum absen: “{buildWaWarningMessage('belum_absen')}”
            </p>
            <p className="italic" style={{ color: 'var(--ks-mut)' }}>
              • Telat ≥10 menit: “{buildWaWarningMessage('telat_10')}”
            </p>
          </div>

          {monitorEntries.length === 0 ? (
            <div
              className="rounded-2xl border p-8 text-center text-sm"
              style={{
                backgroundColor: 'var(--ks-card)',
                borderColor: 'var(--ks-line)',
                color: 'var(--ks-mut)',
              }}
            >
              Tidak ada staf terjadwal pada {getPiketDayFull(selectedDay)}, {selectedDay} {FULL_MONTH_NAMES_ID[PIKET_MONTH]} {PIKET_YEAR}.
            </div>
          ) : (
            <div className="space-y-2.5">
              {monitorEntries.map((entry) => {
                const isEditingPhone = editingPhoneUid === entry.uid;
                const statusBadge =
                  entry.status === 'hadir'
                    ? { bg: '#dcfce7', color: '#15803d', label: `Hadir ${entry.checkInTimeLabel ?? ''}` }
                    : entry.status === 'izin'
                      ? { bg: '#fef3c7', color: '#92400e', label: 'Izin' }
                      : entry.status === 'telat_10'
                        ? { bg: '#ffedd5', color: '#c2410c', label: `Telat ${entry.lateMinutes} mnt (${entry.checkInTimeLabel})` }
                        : entry.status === 'belum_absen'
                          ? { bg: '#fee2e2', color: '#b91c1c', label: 'Belum Absen' }
                          : { bg: '#e2e8f0', color: '#475569', label: 'Belum Mulai' };

                return (
                  <div
                    key={`${entry.uid}-${entry.code}`}
                    className="rounded-2xl border p-3.5 shadow-sm space-y-2.5"
                    style={{
                      backgroundColor: 'var(--ks-card)',
                      borderColor: entry.needsWarning ? '#fca5a5' : 'var(--ks-line)',
                      borderLeftWidth: '5px',
                      borderLeftColor: entry.needsWarning
                        ? '#ef4444'
                        : entry.status === 'hadir'
                          ? '#16a34a'
                          : '#1b4e5f',
                    }}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-sm" style={{ color: 'var(--ks-ink)' }}>
                          {entry.name}
                        </div>
                        <div className="text-xs flex flex-wrap items-center gap-1.5 mt-0.5" style={{ color: 'var(--ks-mut)' }}>
                          <span>{entry.role}</span>
                          <span>·</span>
                          <span
                            className="px-1.5 py-0.5 rounded font-semibold text-[10px]"
                            style={{ backgroundColor: entry.shift.bg, color: entry.shift.color }}
                          >
                            {entry.shift.label} ({entry.shift.range})
                          </span>
                          {getCustomPiketSummaryText(entry.uid) && (
                            <span className="text-[10px] font-medium" style={{ color: 'var(--ks-ok)' }}>
                              · Tanpa potong bisyarah
                            </span>
                          )}
                        </div>
                      </div>

                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0"
                        style={{ backgroundColor: statusBadge.bg, color: statusBadge.color }}
                      >
                        <Clock className="h-3 w-3" />
                        {statusBadge.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1 border-t" style={{ borderColor: 'var(--ks-line)' }}>
                      {entry.needsWarning && entry.waUrl && (
                        <a
                          href={entry.waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl text-xs font-semibold text-white whitespace-nowrap"
                          style={{ backgroundColor: '#16a34a' }}
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          Kirim Peringatan WA
                        </a>
                      )}

                      {entry.needsWarning && !entry.waUrl && (
                        <button
                          type="button"
                          onClick={() => startEditPhone(entry.uid)}
                          className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                          style={{ backgroundColor: '#dc2626' }}
                        >
                          <Phone className="h-3.5 w-3.5" />
                          Isi No. WA untuk Peringatan
                        </button>
                      )}

                      {entry.needsWarning && (
                        <button
                          type="button"
                          onClick={() => void handleCopyText(entry.waMessage, entry.name)}
                          className="inline-flex items-center gap-1 px-2.5 min-h-[36px] rounded-xl border text-xs font-medium cursor-pointer"
                          style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Salin Pesan
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          isEditingPhone ? setEditingPhoneUid(null) : startEditPhone(entry.uid)
                        }
                        className="ml-auto inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-lg border text-[11px] font-medium cursor-pointer tabular-nums"
                        style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-mut)' }}
                      >
                        <Phone className="h-3 w-3" />
                        {entry.waPhone ? formatWaDisplay(entry.waPhone) : 'Tambah WA'}
                      </button>
                    </div>

                    {isEditingPhone && (
                      <div className="flex items-stretch gap-2 pt-2">
                        <input
                          type="tel"
                          inputMode="tel"
                          value={phoneDraft}
                          onChange={(e) => setPhoneDraft(e.target.value)}
                          placeholder="081234567890"
                          className="flex-1 min-w-0 min-h-[38px] px-3 rounded-xl border text-xs font-semibold tabular-nums"
                          style={{
                            backgroundColor: 'var(--ks-bg)',
                            borderColor: 'var(--ks-line)',
                            color: 'var(--ks-ink)',
                          }}
                        />
                        <button
                          type="button"
                          disabled={savingUid === entry.uid}
                          onClick={() => void handleSavePhoneForUid(entry.uid, entry.name)}
                          className="inline-flex items-center gap-1 px-3.5 min-h-[38px] rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                          style={{ backgroundColor: '#1b4e5f' }}
                        >
                          <Save className="h-3.5 w-3.5" />
                          Simpan
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {adminTab === 'table' && (
        <div
          className="rounded-2xl border shadow-sm overflow-hidden"
          style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
        >
          <div
            className="px-3.5 py-2.5 border-b text-[11px]"
            style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-mut)' }}
          >
            Ketuk sel tanggal mana saja untuk mengubah shift langsung (Kosong → P → S → M → Kosong). Gunakan tab <strong>Atur &amp; Rolingan</strong> untuk tukar shift antar staf.
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[11px] border-collapse min-w-[980px]">
              <thead>
                <tr style={{ backgroundColor: '#1b4e5f', color: '#ffffff' }}>
                  <th className="sticky left-0 z-10 text-left px-3 py-2.5 font-semibold min-w-[180px]" style={{ backgroundColor: '#1b4e5f' }}>
                    Nama Staf
                  </th>
                  {DAYS_IN_JAN_2027.map((d) => {
                    const isRed = PIKET_SPECIAL_RED_DAYS.has(d);
                    const isGreen = PIKET_SPECIAL_GREEN_DAYS.has(d);
                    return (
                      <th
                        key={d}
                        className="px-1 py-1.5 text-center font-bold tabular-nums min-w-[30px] leading-tight"
                        style={{
                          backgroundColor: isRed ? '#dc2626' : isGreen ? '#65a30d' : '#1b4e5f',
                          color: '#ffffff',
                        }}
                      >
                        <div>{d}</div>
                        <div className="text-[9px] font-medium opacity-90">{getPiketDayShort(d)}</div>
                      </th>
                    );
                  })}
                  <th className="px-2.5 py-2 text-center font-bold">Total</th>
                </tr>
              </thead>
              <tbody>
                {mergedSchedules.map((row, idx) => (
                  <tr
                    key={row.uid}
                    className="border-t"
                    style={{
                      borderColor: 'var(--ks-line)',
                      backgroundColor: idx % 2 === 0 ? 'var(--ks-card)' : 'var(--ks-bg)',
                    }}
                  >
                    <td
                      className="sticky left-0 z-10 px-3 py-2 font-semibold whitespace-nowrap border-r"
                      style={{
                        backgroundColor: idx % 2 === 0 ? 'var(--ks-card)' : 'var(--ks-bg)',
                        borderColor: 'var(--ks-line)',
                        color: 'var(--ks-ink)',
                      }}
                    >
                      <div className="flex items-center gap-1.5">
                        <span>{row.name}</span>
                        {piketOverrides[row.uid] && (
                          <span className="h-1.5 w-1.5 rounded-full bg-[#d97706] shrink-0" title="Jadwal telah diubah" />
                        )}
                      </div>
                      <div className="text-[10px] font-normal" style={{ color: 'var(--ks-mut)' }}>
                        {row.role}
                        {getCustomPiketSummaryText(row.uid) ? ' · 1–2 jam' : ''}
                      </div>
                    </td>
                    {DAYS_IN_JAN_2027.map((d) => {
                      const code = row.days[d];
                      const meta = code ? PIKET_SHIFT_INFO[code] : null;
                      const isRed = PIKET_SPECIAL_RED_DAYS.has(d);
                      const isEndGreen = d >= 28 && !code;
                      return (
                        <td
                          key={d}
                          className="p-0 text-center font-bold border-r"
                          style={{
                            borderColor: 'var(--ks-line)',
                            backgroundColor: meta
                              ? meta.bg
                              : isEndGreen
                                ? '#dcfce7'
                                : isRed
                                  ? '#fee2e2'
                                  : undefined,
                          }}
                        >
                          <button
                            type="button"
                            disabled={rotateBusy}
                            onClick={() => void handleCycleCell(row.uid, row.name, d)}
                            title={`Ubah shift ${row.name} (${getPiketDayFull(d)}, ${d} Jan 2027)`}
                            className="w-full h-full min-h-[34px] px-1 font-bold cursor-pointer hover:opacity-75 disabled:opacity-50"
                            style={{ color: meta ? meta.color : 'transparent' }}
                          >
                            {code ?? '·'}
                          </button>
                        </td>
                      );
                    })}
                    <td
                      className="px-2 py-2 text-center font-bold tabular-nums"
                      style={{ color: 'var(--ks-ink)' }}
                    >
                      {countScheduleDays(row)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div
            className="p-3 border-t flex flex-wrap gap-3 text-[11px]"
            style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-mut)' }}
          >
            {(['P', 'S', 'M'] as const).map((code) => (
              <span key={code} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-flex h-5 w-5 items-center justify-center rounded font-bold text-[10px]"
                  style={{
                    backgroundColor: PIKET_SHIFT_INFO[code].bg,
                    color: PIKET_SHIFT_INFO[code].color,
                  }}
                >
                  {code}
                </span>
                {PIKET_SHIFT_INFO[code].label}: {PIKET_SHIFT_INFO[code].range}
              </span>
            ))}
          </div>
        </div>
      )}

      {adminTab === 'rotate' && (() => {
        const rowA = mergedSchedules.find((r) => r.uid === swapUidA);
        const rowB = mergedSchedules.find((r) => r.uid === swapUidB);
        const editRow = mergedSchedules.find((r) => r.uid === editSchedUid);
        const codeA = rowA?.days[rotateDay];
        const codeB = rowB?.days[rotateDay];

        return (
          <div className="space-y-4">
            {/* Tukar / Rolingan Shift Antar Staf */}
            <div
              className="rounded-2xl border p-4 shadow-sm space-y-3"
              style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
            >
              <div className="flex items-center gap-2 font-bold text-sm" style={{ color: 'var(--ks-ink)' }}>
                <ArrowLeftRight className="h-4 w-4" style={{ color: '#1b4e5f' }} />
                Rolingan / Tukar Shift Antar Staf
              </div>

              <div className="grid sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--ks-mut)' }}>
                    Tanggal (Jan 2027)
                  </label>
                  <select
                    value={rotateDay}
                    onChange={(e) => setRotateDay(Number(e.target.value))}
                    className="w-full min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold"
                    style={{ backgroundColor: 'var(--ks-bg)', borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
                  >
                    {DAYS_IN_JAN_2027.map((d) => (
                      <option key={d} value={d}>
                        {getPiketDayFull(d)}, {d} Januari 2027
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--ks-mut)' }}>
                    Staf A ({codeA ? PIKET_SHIFT_INFO[codeA].label : 'Libur'})
                  </label>
                  <select
                    value={swapUidA}
                    onChange={(e) => setSwapUidA(e.target.value)}
                    className="w-full min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold"
                    style={{ backgroundColor: 'var(--ks-bg)', borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
                  >
                    {mergedSchedules.map((r) => (
                      <option key={r.uid} value={r.uid}>
                        {r.name} ({r.days[rotateDay] ?? 'Libur'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--ks-mut)' }}>
                    Staf B ({codeB ? PIKET_SHIFT_INFO[codeB].label : 'Libur'})
                  </label>
                  <select
                    value={swapUidB}
                    onChange={(e) => setSwapUidB(e.target.value)}
                    className="w-full min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold"
                    style={{ backgroundColor: 'var(--ks-bg)', borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
                  >
                    {mergedSchedules.map((r) => (
                      <option key={r.uid} value={r.uid}>
                        {r.name} ({r.days[rotateDay] ?? 'Libur'})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="button"
                disabled={rotateBusy}
                onClick={() => void handleSwapShifts()}
                className="w-full min-h-[42px] rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                style={{ backgroundColor: '#1b4e5f' }}
              >
                <ArrowLeftRight className="h-4 w-4" />
                {rotateBusy ? 'Menyimpan rolingan…' : 'Tukar Shift Sekarang'}
              </button>
            </div>

            {/* Edit Manual Jadwal Per Staf */}
            <div
              className="rounded-2xl border p-4 shadow-sm space-y-3"
              style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-sm" style={{ color: 'var(--ks-ink)' }}>
                  Edit Manual Jadwal Staf
                </div>
                {editRow && piketOverrides[editRow.uid] && (
                  <button
                    type="button"
                    disabled={rotateBusy}
                    onClick={() => void handleResetStaffSchedule(editRow.uid, editRow.name)}
                    className="inline-flex items-center gap-1 px-2.5 min-h-[32px] rounded-lg border text-[11px] font-semibold cursor-pointer"
                    style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-err)' }}
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset Bawaan
                  </button>
                )}
              </div>

              <select
                value={editSchedUid}
                onChange={(e) => setEditSchedUid(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border text-xs font-semibold"
                style={{ backgroundColor: 'var(--ks-bg)', borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
              >
                {mergedSchedules.map((r) => (
                  <option key={r.uid} value={r.uid}>
                    {r.name} · {countScheduleDays(r)} hari
                    {piketOverrides[r.uid] ? ' (diubah)' : ''}
                  </option>
                ))}
              </select>

              {editRow && (
                <div className="grid grid-cols-5 sm:grid-cols-7 gap-2">
                  {DAYS_IN_JAN_2027.map((d) => {
                    const code = editRow.days[d];
                    const meta = code ? PIKET_SHIFT_INFO[code] : null;
                    return (
                      <button
                        key={d}
                        type="button"
                        disabled={rotateBusy}
                        onClick={() => void handleCycleCell(editRow.uid, editRow.name, d)}
                        className="rounded-xl border p-2 text-center cursor-pointer transition-transform active:scale-95 disabled:opacity-50"
                        style={{
                          borderColor: meta ? meta.color : 'var(--ks-line)',
                          backgroundColor: meta ? meta.bg : 'var(--ks-bg)',
                        }}
                      >
                        <div className="text-[11px] font-bold tabular-nums leading-tight" style={{ color: 'var(--ks-mut)' }}>
                          {d}
                        </div>
                        <div className="text-[9px] font-medium leading-tight" style={{ color: 'var(--ks-mut)' }}>
                          {getPiketDayShort(d)}
                        </div>
                        <div className="mt-0.5 text-sm font-bold" style={{ color: meta ? meta.color : 'var(--ks-mut)' }}>
                          {code ?? '—'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
              <p className="text-[11px]" style={{ color: 'var(--ks-mut)' }}>
                Ketuk tanggal untuk berganti: Kosong (Libur) → Pagi (P) → Sore (S) → Malam (M). Perubahan langsung tersimpan ke Firebase dan otomatis memperbarui jadwal staf &amp; Monitoring WA.
              </p>
            </div>
          </div>
        );
      })()}

      {adminTab === 'wa' && (
        <div className="space-y-3">
          <div className="relative">
            <Search
              className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--ks-mut)' }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama, jabatan, atau ID staf…"
              className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl border text-sm"
              style={{
                backgroundColor: 'var(--ks-card)',
                borderColor: 'var(--ks-line)',
                color: 'var(--ks-ink)',
              }}
            />
          </div>

          <div
            className="divide-y border rounded-2xl overflow-hidden"
            style={{ borderColor: 'var(--ks-line)', backgroundColor: 'var(--ks-card)' }}
          >
            {filteredStaff.map((member) => {
              const savedPhone = formatWaDisplay(staffPhones[member.uid]);
              const isEditing = editingPhoneUid === member.uid;
              return (
                <div
                  key={member.uid}
                  className="p-3.5 flex flex-wrap items-center justify-between gap-2"
                  style={{ borderColor: 'var(--ks-line)' }}
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm" style={{ color: 'var(--ks-ink)' }}>
                      {member.n}
                    </div>
                    <div className="text-xs" style={{ color: 'var(--ks-mut)' }}>
                      {member.r} · ID {member.uid}
                    </div>
                    {savedPhone && !isEditing && (
                      <div className="text-xs font-semibold tabular-nums mt-0.5" style={{ color: '#15803d' }}>
                        WA: {savedPhone}
                      </div>
                    )}
                  </div>

                  {!isEditing ? (
                    <button
                      type="button"
                      onClick={() => startEditPhone(member.uid)}
                      className="px-3 min-h-[34px] rounded-lg border text-xs font-semibold cursor-pointer"
                      style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
                    >
                      {savedPhone ? 'Ubah WA' : 'Tambah WA'}
                    </button>
                  ) : (
                    <div className="flex items-stretch gap-2 w-full sm:w-auto">
                      <input
                        type="tel"
                        inputMode="tel"
                        value={phoneDraft}
                        onChange={(e) => setPhoneDraft(e.target.value)}
                        placeholder="081234567890"
                        className="flex-1 sm:w-44 min-h-[36px] px-3 rounded-xl border text-xs font-semibold tabular-nums"
                        style={{
                          backgroundColor: 'var(--ks-bg)',
                          borderColor: 'var(--ks-line)',
                          color: 'var(--ks-ink)',
                        }}
                      />
                      <button
                        type="button"
                        disabled={savingUid === member.uid}
                        onClick={() => void handleSavePhoneForUid(member.uid, member.n)}
                        className="inline-flex items-center gap-1 px-3 min-h-[36px] rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                        style={{ backgroundColor: '#1b4e5f' }}
                      >
                        <Check className="h-3.5 w-3.5" />
                        Simpan
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
