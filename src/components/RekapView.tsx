import { useEffect, useMemo, useState } from 'react';
import { Calendar, Download, FileSpreadsheet, Printer, Search, Trash2 } from 'lucide-react';
import {
  AttendanceKind,
  AttendanceLog,
  AttendancePolicy,
  BisyarahStaffSummary,
  INITIAL_ATTENDANCE_POLICY,
  StaffMember,
  buildBisyarahSummary,
  calculateLogDeduction,
  exportLogsToCsv,
  exportLogsToExcel,
  formatHijriMonthId,
  formatHijriShortId,
  formatHoursMinutes,
  formatLateMinutes,
  formatMonthKeyId,
  formatRupiah,
  formatStatusDisplay,
  getBisyarahRate,
  getLogMonthKey,
  isIzinLog,
  isWarningStatus,
  parseAttendanceMetrics,
  withVirtualAutoCheckouts,
} from '../data/clinicData';
import { PiketOverrideMap, buildScheduleQuotaMap } from '../data/jadwalPiketData';
import { BisyarahSlipModal, SlipPrintMode } from './BisyarahSlipModal';

interface RekapViewProps {
  logs: AttendanceLog[];
  staff: StaffMember[];
  attendancePolicy?: AttendancePolicy;
  piketOverrides?: PiketOverrideMap;
  hijriOffset?: number;
  onClearLogs: () => Promise<void>;
}

type RekapTab = 'bisyarah' | 'log';

export function RekapView({
  logs,
  staff,
  attendancePolicy = INITIAL_ATTENDANCE_POLICY,
  piketOverrides = {},
  hijriOffset = 0,
  onClearLogs,
}: RekapViewProps) {
  const [subTab, setSubTab] = useState<RekapTab>('bisyarah');
  const [query, setQuery] = useState('');
  const [monthFilter, setMonthFilter] = useState<string>('Semua');
  const [kindFilter, setKindFilter] = useState<'Semua' | AttendanceKind>('Semua');
  const [onlyActivePayroll, setOnlyActivePayroll] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [downloadMsg, setDownloadMsg] = useState<string | null>(null);
  const [slipModal, setSlipModal] = useState<{
    mode: SlipPrintMode;
    row: BisyarahStaffSummary | null;
  } | null>(null);

  useEffect(() => {
    if (!confirmClear) return;
    const timer = window.setTimeout(() => setConfirmClear(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmClear]);

  useEffect(() => {
    if (!downloadMsg) return;
    const timer = window.setTimeout(() => setDownloadMsg(null), 5000);
    return () => window.clearTimeout(timer);
  }, [downloadMsg]);

  const effectiveLogs = useMemo(
    () =>
      attendancePolicy.autoCheckoutEnabled
        ? withVirtualAutoCheckouts(logs, attendancePolicy)
        : logs,
    [logs, attendancePolicy]
  );

  const monthOptions = useMemo(() => {
    const keys = new Set<string>();
    for (const l of effectiveLogs) {
      const k = getLogMonthKey(l);
      if (k) keys.add(k);
    }
    return Array.from(keys).sort().reverse();
  }, [effectiveLogs]);

  const periodLogs = useMemo(() => {
    if (monthFilter === 'Semua') return effectiveLogs;
    return effectiveLogs.filter((l) => getLogMonthKey(l) === monthFilter);
  }, [effectiveLogs, monthFilter]);

  const periodLabel = monthFilter === 'Semua' ? 'Semua Periode' : formatMonthKeyId(monthFilter);
  const periodHijriLabel = useMemo(() => {
    if (monthFilter === 'Semua') return formatHijriShortId(new Date(), hijriOffset);
    return formatHijriMonthId(monthFilter, hijriOffset);
  }, [monthFilter, hijriOffset]);

  const scheduleQuotaMap = useMemo(
    () => buildScheduleQuotaMap(piketOverrides, new Date().getDate()),
    [piketOverrides]
  );

  const payrollAll = useMemo(
    () => buildBisyarahSummary(periodLogs, staff, attendancePolicy),
    [periodLogs, staff, attendancePolicy]
  );

  const payrollTotals = useMemo(() => {
    let hadir = 0;
    let izin = 0;
    let kotor = 0;
    let potongan = 0;
    let bersih = 0;
    let deductibleMinutes = 0;
    let requiredMinutes = 0;
    let monthlySchedMinutes = 0;
    let actualMinutes = 0;
    for (const row of payrollAll) {
      const q = (row.uid ? scheduleQuotaMap[row.uid] : undefined) ?? scheduleQuotaMap[row.key];
      hadir += row.hadirCount;
      izin += row.izinCount;
      kotor += row.bisyarahKotor;
      potongan += row.potongan;
      bersih += row.bisyarahBersih;
      deductibleMinutes += row.deductibleMinutes;
      requiredMinutes += row.requiredMinutes;
      monthlySchedMinutes += q?.monthlyMinutes ?? 0;
      actualMinutes += row.actualMinutes;
    }
    return {
      hadir,
      izin,
      kotor,
      potongan,
      bersih,
      deductibleMinutes,
      requiredMinutes,
      monthlySchedMinutes,
      actualMinutes,
    };
  }, [payrollAll, scheduleQuotaMap]);

  const filteredPayroll = useMemo(() => {
    const q = query.trim().toLowerCase();
    return payrollAll.filter((row) => {
      if (onlyActivePayroll && row.hadirCount === 0 && row.izinCount === 0) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.role.toLowerCase().includes(q) ||
        (row.uid ? row.uid.includes(q) : false)
      );
    });
  }, [payrollAll, query, onlyActivePayroll]);

  const visiblePayrollTotals = useMemo(() => {
    let hadir = 0;
    let izin = 0;
    let kotor = 0;
    let potongan = 0;
    let bersih = 0;
    let requiredMinutes = 0;
    let monthlySchedMinutes = 0;
    let actualMinutes = 0;
    for (const row of filteredPayroll) {
      const q = (row.uid ? scheduleQuotaMap[row.uid] : undefined) ?? scheduleQuotaMap[row.key];
      hadir += row.hadirCount;
      izin += row.izinCount;
      kotor += row.bisyarahKotor;
      potongan += row.potongan;
      bersih += row.bisyarahBersih;
      requiredMinutes += row.requiredMinutes;
      monthlySchedMinutes += q?.monthlyMinutes ?? 0;
      actualMinutes += row.actualMinutes;
    }
    return { hadir, izin, kotor, potongan, bersih, requiredMinutes, monthlySchedMinutes, actualMinutes };
  }, [filteredPayroll, scheduleQuotaMap]);

  const summary = useMemo(() => {
    let masuk = 0;
    let pulang = 0;
    let izin = 0;
    let potongCount = 0;
    let totalDeductibleMinutes = 0;
    for (const l of periodLogs) {
      if (isIzinLog(l)) {
        izin += 1;
      } else if (l.k === 'Masuk') {
        masuk += 1;
      } else if (l.k === 'Pulang') {
        pulang += 1;
      }
      const metrics = parseAttendanceMetrics(l);
      if (metrics.potongBisyarah) {
        potongCount += 1;
        totalDeductibleMinutes += metrics.deductibleMinutes;
      }
    }
    return { total: periodLogs.length, masuk, pulang, izin, potongCount, totalDeductibleMinutes };
  }, [periodLogs]);

  const filteredLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...periodLogs]
      .reverse()
      .slice(0, 200)
      .filter((l) => {
        const matchKind = kindFilter === 'Semua' || l.k === kindFilter;
        const matchQuery =
          !q ||
          l.n.toLowerCase().includes(q) ||
          l.r.toLowerCase().includes(q) ||
          l.st.toLowerCase().includes(q);
        return matchKind && matchQuery;
      });
  }, [periodLogs, query, kindFilter]);

  const handleClearClick = async () => {
    if (!confirmClear) {
      setConfirmClear(true);
    } else {
      setIsClearing(true);
      try {
        await onClearLogs();
      } finally {
        setIsClearing(false);
        setConfirmClear(false);
      }
    }
  };

  return (
    <section
      className="rounded-2xl border p-5 sm:p-6 shadow-sm"
      style={{
        backgroundColor: 'var(--ks-card)',
        borderColor: 'var(--ks-line)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2
            className="font-display font-semibold text-2xl leading-tight tracking-[0.02em]"
            style={{ color: 'var(--ks-accent)' }}
          >
            Rekap Kehadiran &amp; Bisyarah
          </h2>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--ks-mut)' }}>
            Nominal gaji/bisyarah otomatis dihitung dari kehadiran Hadir (Masuk) dikurangi potongan shift.
            {periodHijriLabel && (
              <span className="ml-1 font-semibold" style={{ color: 'var(--ks-accent)' }}>
                · {periodHijriLabel}
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSlipModal({ mode: 'rekap', row: null })}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl text-xs font-semibold text-white transition-opacity hover:opacity-95 active:scale-[0.98] cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'var(--ks-accent)' }}
          >
            <Printer className="h-3.5 w-3.5" />
            Cetak Slip / Rekap
          </button>
          <button
            type="button"
            onClick={() => {
              exportLogsToExcel(
                periodLogs,
                staff,
                periodHijriLabel ? `${periodLabel} (${periodHijriLabel})` : periodLabel,
                attendancePolicy,
                scheduleQuotaMap,
                hijriOffset
              );
              setDownloadMsg(
                periodLogs.length > 0
                  ? `File Excel rekap bisyarah berhasil diunduh (${periodLabel}).`
                  : 'File Excel template daftar bisyarah berhasil diunduh.'
              );
            }}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl text-xs font-semibold text-white transition-opacity hover:opacity-95 active:scale-[0.98] cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'var(--ks-ok)' }}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Unduh Excel
          </button>
          <button
            type="button"
            onClick={() => {
              exportLogsToCsv(
                periodLogs,
                monthFilter === 'Semua' ? undefined : monthFilter,
                hijriOffset
              );
              setDownloadMsg(
                periodLogs.length > 0
                  ? `File CSV berhasil diunduh (${periodLogs.length} data).`
                  : 'File CSV template berhasil diunduh (belum ada data absensi).'
              );
            }}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl border text-xs font-semibold transition-colors active:scale-[0.98] cursor-pointer whitespace-nowrap"
            style={{
              borderColor: 'var(--ks-line)',
              color: 'var(--ks-ink)',
              backgroundColor: 'var(--ks-bg)',
            }}
          >
            <Download className="h-3.5 w-3.5" />
            Unduh CSV
          </button>
        </div>
      </div>

      {downloadMsg && (
        <div
          role="status"
          className="mb-4 rounded-xl px-3.5 py-2.5 text-xs font-medium"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--ks-ok) 14%, transparent)',
            color: 'var(--ks-ok)',
          }}
        >
          {downloadMsg}
        </div>
      )}

      {/* KPI Summary */}
      <div
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4 pb-4 border-b"
        style={{ borderColor: 'var(--ks-line)' }}
      >
        <div>
          <div className="text-xs" style={{ color: 'var(--ks-mut)' }}>
            Total Hadir (Masuk)
          </div>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="text-2xl font-display font-semibold tabular-nums" style={{ color: 'var(--ks-accent)' }}>
              {payrollTotals.hadir}
            </span>
            <span className="text-xs tabular-nums" style={{ color: 'var(--ks-mut)' }}>
              {payrollTotals.izin} izin
            </span>
          </div>
          <div className="text-[11px] mt-0.5 tabular-nums" style={{ color: 'var(--ks-mut)' }}>
            Piket: <strong style={{ color: 'var(--ks-ink)' }}>{formatHoursMinutes(payrollTotals.actualMinutes)}</strong> / jadwal {formatHoursMinutes(payrollTotals.monthlySchedMinutes)} bln
          </div>
        </div>
        <div>
          <div className="text-xs" style={{ color: 'var(--ks-mut)' }}>
            Bisyarah Kotor
          </div>
          <div className="text-xl sm:text-2xl font-display font-semibold tabular-nums mt-0.5" style={{ color: 'var(--ks-ink)' }}>
            {formatRupiah(payrollTotals.kotor)}
          </div>
        </div>
        <div>
          <div className="text-xs" style={{ color: 'var(--ks-mut)' }}>
            Total Potongan Shift
          </div>
          <div className="flex items-baseline gap-1.5 flex-wrap mt-0.5">
            <span className="text-xl sm:text-2xl font-display font-semibold tabular-nums" style={{ color: 'var(--ks-warn)' }}>
              {formatRupiah(payrollTotals.potongan)}
            </span>
            {payrollTotals.deductibleMinutes > 0 && (
              <span className="text-[11px] tabular-nums" style={{ color: 'var(--ks-mut)' }}>
                ({payrollTotals.deductibleMinutes} mnt)
              </span>
            )}
          </div>
        </div>
        <div>
          <div className="text-xs" style={{ color: 'var(--ks-mut)' }}>
            Total Bisyarah Bersih
          </div>
          <div className="text-xl sm:text-2xl font-display font-semibold tabular-nums mt-0.5" style={{ color: 'var(--ks-ok)' }}>
            {formatRupiah(payrollTotals.bersih)}
          </div>
        </div>
      </div>

      {/* View Switcher + Month Filter */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl"
          style={{ backgroundColor: 'var(--ks-bg)' }}
        >
          <button
            type="button"
            onClick={() => setSubTab('bisyarah')}
            className="px-3.5 min-h-[36px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: subTab === 'bisyarah' ? 'var(--ks-card)' : 'transparent',
              color: subTab === 'bisyarah' ? 'var(--ks-accent)' : 'var(--ks-mut)',
            }}
          >
            Rekap Bisyarah
          </button>
          <button
            type="button"
            onClick={() => setSubTab('log')}
            className="px-3.5 min-h-[36px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: subTab === 'log' ? 'var(--ks-card)' : 'transparent',
              color: subTab === 'log' ? 'var(--ks-accent)' : 'var(--ks-mut)',
            }}
          >
            Log Absensi ({summary.total})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 shrink-0" style={{ color: 'var(--ks-mut)' }} />
          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            aria-label="Filter bulan rekap"
            className="min-h-[38px] px-3 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[var(--ks-accent)]/35"
            style={{
              backgroundColor: 'var(--ks-bg)',
              borderColor: 'var(--ks-line)',
              color: 'var(--ks-ink)',
            }}
          >
            <option value="Semua">Semua Bulan</option>
            {monthOptions.map((mk) => {
              const hj = formatHijriMonthId(mk, hijriOffset);
              return (
                <option key={mk} value={mk}>
                  {formatMonthKeyId(mk)}{hj ? ` (${hj})` : ''}
                </option>
              );
            })}
          </select>
        </div>
      </div>

      {/* Search + Contextual Filter */}
      <div className="flex flex-col sm:flex-row gap-2.5 mb-4">
        <div className="relative flex-1">
          <Search
            className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--ks-mut)' }}
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              subTab === 'bisyarah'
                ? 'Cari nama, jabatan, atau ID staf…'
                : 'Cari nama, jabatan, atau status…'
            }
            aria-label="Cari rekap"
            className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ks-accent)]/35"
            style={{
              backgroundColor: 'var(--ks-bg)',
              borderColor: 'var(--ks-line)',
              color: 'var(--ks-ink)',
            }}
          />
        </div>

        {subTab === 'bisyarah' ? (
          <label
            className="inline-flex items-center gap-2 px-3.5 min-h-[42px] rounded-xl border text-xs font-medium cursor-pointer select-none whitespace-nowrap"
            style={{
              backgroundColor: 'var(--ks-bg)',
              borderColor: 'var(--ks-line)',
              color: 'var(--ks-ink)',
            }}
          >
            <input
              type="checkbox"
              checked={onlyActivePayroll}
              onChange={(e) => setOnlyActivePayroll(e.target.checked)}
              className="h-4 w-4 accent-[var(--ks-accent)]"
            />
            Hanya yang ada kehadiran
          </label>
        ) : (
          <div className="flex items-center gap-1 p-1 rounded-xl" style={{ backgroundColor: 'var(--ks-bg)' }}>
            {(['Semua', 'Masuk', 'Pulang', 'Izin'] as const).map((item) => {
              const active = kindFilter === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setKindFilter(item)}
                  className="px-3 min-h-[34px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--ks-card)' : 'transparent',
                    color: active ? 'var(--ks-accent)' : 'var(--ks-mut)',
                  }}
                >
                  {item}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {subTab === 'bisyarah' ? (
        <>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--ks-line)' }}>
                  <th className="text-left py-2.5 px-2 text-xs font-semibold tracking-wider uppercase" style={{ color: 'var(--ks-mut)' }}>
                    Nama
                  </th>
                  <th className="text-right py-2.5 px-2 text-xs font-semibold tracking-wider uppercase whitespace-nowrap" style={{ color: 'var(--ks-mut)' }}>
                    Tarif / Hadir
                  </th>
                  <th className="text-center py-2.5 px-2 text-xs font-semibold tracking-wider uppercase whitespace-nowrap" style={{ color: 'var(--ks-mut)' }}>
                    Hadir
                  </th>
                  <th className="text-center py-2.5 px-2 text-xs font-semibold tracking-wider uppercase whitespace-nowrap" style={{ color: 'var(--ks-mut)' }}>
                    Izin
                  </th>
                  <th className="text-right py-2.5 px-2 text-xs font-semibold tracking-wider uppercase whitespace-nowrap" style={{ color: 'var(--ks-mut)' }}>
                    Wajib / Hari
                  </th>
                  <th className="text-right py-2.5 px-2 text-xs font-semibold tracking-wider uppercase whitespace-nowrap" style={{ color: 'var(--ks-mut)' }}>
                    Wajib / Bulan
                  </th>
                  <th className="text-right py-2.5 px-2 text-xs font-semibold tracking-wider uppercase whitespace-nowrap" style={{ color: 'var(--ks-mut)' }}>
                    Jam Piket
                  </th>
                  <th className="text-right py-2.5 px-2 text-xs font-semibold tracking-wider uppercase whitespace-nowrap" style={{ color: 'var(--ks-mut)' }}>
                    Kotor
                  </th>
                  <th className="text-right py-2.5 px-2 text-xs font-semibold tracking-wider uppercase whitespace-nowrap" style={{ color: 'var(--ks-mut)' }}>
                    Potongan
                  </th>
                  <th className="text-right py-2.5 px-2 text-xs font-semibold tracking-wider uppercase whitespace-nowrap" style={{ color: 'var(--ks-mut)' }}>
                    Bersih
                  </th>
                  <th className="text-center py-2.5 px-2 text-xs font-semibold tracking-wider uppercase whitespace-nowrap" style={{ color: 'var(--ks-mut)' }}>
                    Slip
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredPayroll.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-8 text-center text-sm" style={{ color: 'var(--ks-mut)' }}>
                      Tidak ada data bisyarah untuk filter saat ini.
                    </td>
                  </tr>
                ) : (
                  filteredPayroll.map((row) => {
                    const quota =
                      (row.uid ? scheduleQuotaMap[row.uid] : undefined) ??
                      scheduleQuotaMap[row.key];
                    return (
                    <tr
                      key={row.key}
                      className="border-b last:border-b-0"
                      style={{ borderColor: 'var(--ks-line)' }}
                    >
                      <td className="py-3 px-2">
                        <div className="font-medium" style={{ color: 'var(--ks-ink)' }}>
                          {row.name}
                        </div>
                        <div className="text-xs" style={{ color: 'var(--ks-mut)' }}>
                          {row.role}
                        </div>
                      </td>
                      <td className="py-3 px-2 text-right tabular-nums whitespace-nowrap text-xs sm:text-sm" style={{ color: 'var(--ks-mut)' }}>
                        {row.ratePerHadir > 0 ? formatRupiah(row.ratePerHadir) : 'Belum diatur'}
                      </td>
                      <td className="py-3 px-2 text-center tabular-nums font-semibold" style={{ color: row.hadirCount > 0 ? 'var(--ks-accent)' : 'var(--ks-mut)' }}>
                        {row.hadirCount}
                      </td>
                      <td className="py-3 px-2 text-center tabular-nums font-medium" style={{ color: row.izinCount > 0 ? 'var(--ks-gold)' : 'var(--ks-mut)' }}>
                        {row.izinCount}
                      </td>
                      <td className="py-3 px-2 text-right tabular-nums whitespace-nowrap text-xs sm:text-sm" style={{ color: 'var(--ks-ink)' }}>
                        {quota && quota.monthlyDays > 0 ? (
                          <div>
                            <div className="font-semibold">{quota.dailyLabel}</div>
                            {quota.todayCode && (
                              <div className="text-[10px]" style={{ color: 'var(--ks-accent)' }}>
                                Hari ini: {formatHoursMinutes(quota.todayMinutes)}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span style={{ color: 'var(--ks-mut)' }}>—</span>
                        )}
                      </td>
                      <td className="py-3 px-2 text-right tabular-nums whitespace-nowrap text-xs sm:text-sm" style={{ color: 'var(--ks-ink)' }}>
                        {quota && quota.monthlyDays > 0 ? (
                          <div>
                            <div className="font-semibold">{formatHoursMinutes(quota.monthlyMinutes)}</div>
                            <div className="text-[10px]" style={{ color: 'var(--ks-mut)' }}>
                              {quota.monthlyDays} hr jadwal
                            </div>
                          </div>
                        ) : (
                          <span style={{ color: 'var(--ks-mut)' }}>—</span>
                        )}
                      </td>
                      <td
                        className="py-3 px-2 text-right tabular-nums whitespace-nowrap font-semibold text-xs sm:text-sm"
                        style={{
                          color:
                            row.actualMinutes === 0
                              ? 'var(--ks-mut)'
                              : row.actualMinutes < row.requiredMinutes
                                ? 'var(--ks-warn)'
                                : 'var(--ks-ok)',
                        }}
                      >
                        <div>{row.actualMinutes > 0 ? formatHoursMinutes(row.actualMinutes) : '—'}</div>
                        {row.requiredMinutes > 0 && (
                          <div className="text-[10px] font-normal" style={{ color: 'var(--ks-mut)' }}>
                            wajib hadir {formatHoursMinutes(row.requiredMinutes)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-2 text-right tabular-nums whitespace-nowrap text-xs sm:text-sm" style={{ color: 'var(--ks-ink)' }}>
                        {formatRupiah(row.bisyarahKotor)}
                      </td>
                      <td className="py-3 px-2 text-right tabular-nums whitespace-nowrap text-xs sm:text-sm" style={{ color: row.potongan > 0 ? 'var(--ks-warn)' : 'var(--ks-mut)' }}>
                        {row.potongan > 0 ? (
                          <div>
                            <div className="font-semibold">-{formatRupiah(row.potongan)}</div>
                            <div className="text-[11px]">{row.deductibleMinutes} menit</div>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3 px-2 text-right tabular-nums whitespace-nowrap font-bold text-xs sm:text-sm" style={{ color: row.bisyarahBersih > 0 ? 'var(--ks-ok)' : 'var(--ks-mut)' }}>
                        {formatRupiah(row.bisyarahBersih)}
                      </td>
                      <td className="py-3 px-2 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSlipModal({ mode: 'single', row })}
                          title={`Cetak slip bisyarah ${row.name}`}
                          className="inline-flex items-center gap-1 px-2.5 min-h-[32px] rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer hover:opacity-90 active:scale-[0.97]"
                          style={{
                            borderColor: 'color-mix(in srgb, var(--ks-accent) 40%, var(--ks-line))',
                            backgroundColor: 'color-mix(in srgb, var(--ks-accent) 8%, transparent)',
                            color: 'var(--ks-accent)',
                          }}
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Slip
                        </button>
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
              {filteredPayroll.length > 0 && (
                <tfoot>
                  <tr
                    className="border-t-2 font-bold text-xs sm:text-sm"
                    style={{
                      borderColor: 'var(--ks-line)',
                      backgroundColor: 'color-mix(in srgb, var(--ks-bg) 70%, transparent)',
                    }}
                  >
                    <td className="py-3 px-2 uppercase tracking-wide" style={{ color: 'var(--ks-ink)' }}>
                      Total Keseluruhan
                    </td>
                    <td className="py-3 px-2 text-right" style={{ color: 'var(--ks-mut)' }}>
                      —
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums" style={{ color: 'var(--ks-accent)' }}>
                      {visiblePayrollTotals.hadir}
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums" style={{ color: 'var(--ks-gold)' }}>
                      {visiblePayrollTotals.izin}
                    </td>
                    <td className="py-3 px-2 text-right" style={{ color: 'var(--ks-mut)' }}>
                      —
                    </td>
                    <td className="py-3 px-2 text-right tabular-nums whitespace-nowrap" style={{ color: 'var(--ks-ink)' }}>
                      {visiblePayrollTotals.monthlySchedMinutes > 0
                        ? formatHoursMinutes(visiblePayrollTotals.monthlySchedMinutes)
                        : '—'}
                    </td>
                    <td className="py-3 px-2 text-right tabular-nums whitespace-nowrap" style={{ color: 'var(--ks-accent)' }}>
                      {visiblePayrollTotals.actualMinutes > 0
                        ? formatHoursMinutes(visiblePayrollTotals.actualMinutes)
                        : '—'}
                    </td>
                    <td className="py-3 px-2 text-right tabular-nums whitespace-nowrap" style={{ color: 'var(--ks-ink)' }}>
                      {formatRupiah(visiblePayrollTotals.kotor)}
                    </td>
                    <td className="py-3 px-2 text-right tabular-nums whitespace-nowrap" style={{ color: 'var(--ks-warn)' }}>
                      {visiblePayrollTotals.potongan > 0 ? `-${formatRupiah(visiblePayrollTotals.potongan)}` : '—'}
                    </td>
                    <td className="py-3 px-2 text-right tabular-nums whitespace-nowrap" style={{ color: 'var(--ks-ok)' }}>
                      {formatRupiah(visiblePayrollTotals.bersih)}
                    </td>
                    <td className="py-3 px-2 text-center">
                      <button
                        type="button"
                        onClick={() => setSlipModal({ mode: 'rekap', row: null })}
                        title="Cetak rekap keseluruhan"
                        className="inline-flex items-center gap-1 px-2.5 min-h-[30px] rounded-lg text-[11px] font-semibold text-white cursor-pointer hover:opacity-95"
                        style={{ backgroundColor: 'var(--ks-accent)' }}
                      >
                        <Printer className="h-3 w-3" />
                        Cetak
                      </button>
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          <p className="mt-3 text-xs leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
            Rumus potongan shift (7/8/10 jam, termasuk Sopir &amp; Petugas Shift): proporsional per menit keterlambatan atau kurang jam terhadap nominal bisyarah per hadir. Staf non-shift dan <strong>Izin</strong> tidak dikenai potongan.
          </p>
        </>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--ks-line)' }}>
                <th className="text-left py-2.5 px-2 text-xs font-semibold tracking-wider uppercase" style={{ color: 'var(--ks-mut)' }}>
                  Waktu
                </th>
                <th className="text-left py-2.5 px-2 text-xs font-semibold tracking-wider uppercase" style={{ color: 'var(--ks-mut)' }}>
                  Nama
                </th>
                <th className="text-left py-2.5 px-2 text-xs font-semibold tracking-wider uppercase" style={{ color: 'var(--ks-mut)' }}>
                  Jenis
                </th>
                <th className="text-left py-2.5 px-2 text-xs font-semibold tracking-wider uppercase" style={{ color: 'var(--ks-mut)' }}>
                  Metode
                </th>
                <th className="text-left py-2.5 px-2 text-xs font-semibold tracking-wider uppercase whitespace-nowrap" style={{ color: 'var(--ks-mut)' }}>
                  Telat / Kurang
                </th>
                <th className="text-left py-2.5 px-2 text-xs font-semibold tracking-wider uppercase" style={{ color: 'var(--ks-mut)' }}>
                  Status &amp; Potongan
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-sm" style={{ color: 'var(--ks-mut)' }}>
                    Belum ada data absensi.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log, idx) => {
                  const izin = isIzinLog(log);
                  const warn = !izin && isWarningStatus(log.st);
                  const metrics = parseAttendanceMetrics(log);
                  const rate = getBisyarahRate(log.uid, log.n);
                  const nominalPotong = calculateLogDeduction(log, rate);
                  const minuteLabel =
                    !izin && metrics.totalMinutes > 0
                      ? formatLateMinutes(metrics.totalMinutes)
                      : '—';
                  return (
                    <tr
                      key={log.id ?? `${log.w}-${log.n}-${log.k}-${idx}`}
                      className="border-b last:border-b-0"
                      style={{ borderColor: 'var(--ks-line)' }}
                    >
                      <td className="py-3 px-2 tabular-nums whitespace-nowrap" style={{ color: 'var(--ks-ink)' }}>
                        <div>{log.w}</div>
                        {log.ts ? (
                          <div className="text-[11px] mt-0.5" style={{ color: 'var(--ks-accent)' }}>
                            {formatHijriShortId(new Date(log.ts), hijriOffset)}
                          </div>
                        ) : null}
                      </td>
                      <td className="py-3 px-2">
                        <div className="font-medium" style={{ color: 'var(--ks-ink)' }}>
                          {log.n}
                        </div>
                        <div className="text-xs" style={{ color: 'var(--ks-mut)' }}>
                          {log.r}
                          {!izin && log.sh ? ` · ${log.sh}` : ''}
                        </div>
                      </td>
                      <td
                        className="py-3 px-2 whitespace-nowrap font-medium"
                        style={{ color: izin ? 'var(--ks-gold)' : 'var(--ks-ink)' }}
                      >
                        {izin ? 'Izin' : log.k}
                      </td>
                      <td className="py-3 px-2 whitespace-nowrap" style={{ color: 'var(--ks-mut)' }}>
                        {izin ? 'Tanpa jam' : log.m}
                      </td>
                      <td
                        className="py-3 px-2 whitespace-nowrap tabular-nums text-xs sm:text-sm font-medium"
                        style={{
                          color: metrics.potongBisyarah ? 'var(--ks-warn)' : 'var(--ks-mut)',
                        }}
                      >
                        {minuteLabel}
                      </td>
                      <td className="py-3 px-2 text-xs sm:text-sm">
                        <div
                          className="font-semibold"
                          style={{
                            color: izin
                              ? 'var(--ks-gold)'
                              : metrics.potongBisyarah
                                ? 'var(--ks-warn)'
                                : warn
                                  ? 'var(--ks-mut)'
                                  : 'var(--ks-ok)',
                          }}
                        >
                          {formatStatusDisplay(log.st)}
                        </div>
                        {metrics.totalMinutes > 0 && metrics.potongBisyarah && (
                          <div
                            className="text-[11px] mt-0.5 font-medium tabular-nums"
                            style={{ color: 'var(--ks-warn)' }}
                          >
                            {nominalPotong > 0
                              ? `Potong ${formatRupiah(nominalPotong)}`
                              : 'Potong bisyarah (shift 7/8/10 jam)'}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-5 pt-4 border-t flex flex-wrap items-center gap-3" style={{ borderColor: 'var(--ks-line)' }}>
        <button
          type="button"
          onClick={handleClearClick}
          disabled={logs.length === 0 || isClearing}
          className="inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-xl border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap"
          style={{
            borderColor: confirmClear ? 'var(--ks-err)' : 'var(--ks-line)',
            color: confirmClear ? 'var(--ks-err)' : 'var(--ks-mut)',
          }}
        >
          <Trash2 className="h-3.5 w-3.5" />
          {isClearing ? 'Menghapus…' : 'Hapus semua rekap'}
        </button>
        {confirmClear && !isClearing && (
          <span className="text-xs font-medium" style={{ color: 'var(--ks-err)' }}>
            Klik sekali lagi untuk menghapus.
          </span>
        )}
      </div>

      {slipModal && (
        <BisyarahSlipModal
          key={`${slipModal.mode}-${slipModal.row?.key ?? 'all'}`}
          open
          initialMode={slipModal.mode}
          allowModeSwitch={slipModal.mode !== 'single'}
          singleRow={slipModal.row}
          rows={filteredPayroll}
          logs={periodLogs}
          staff={staff}
          scheduleQuotaMap={scheduleQuotaMap}
          periodLabel={periodLabel}
          periodHijriLabel={periodHijriLabel}
          hijriOffset={hijriOffset}
          onClose={() => setSlipModal(null)}
        />
      )}
    </section>
  );
}
