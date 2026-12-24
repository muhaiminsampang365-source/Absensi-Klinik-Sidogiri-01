import { useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Search, Trash2 } from 'lucide-react';
import {
  AttendanceKind,
  AttendanceLog,
  exportLogsToCsv,
  exportLogsToExcel,
  formatLateMinutes,
  isWarningStatus,
  parseAttendanceMetrics,
} from '../data/clinicData';

interface RekapViewProps {
  logs: AttendanceLog[];
  onClearLogs: () => Promise<void>;
}

export function RekapView({ logs, onClearLogs }: RekapViewProps) {
  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<'Semua' | AttendanceKind>('Semua');
  const [confirmClear, setConfirmClear] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [downloadMsg, setDownloadMsg] = useState<string | null>(null);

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

  const summary = useMemo(() => {
    let masuk = 0;
    let pulang = 0;
    let potongCount = 0;
    let totalDeductibleMinutes = 0;
    for (const l of logs) {
      if (l.k === 'Masuk') masuk += 1;
      if (l.k === 'Pulang') pulang += 1;
      const metrics = parseAttendanceMetrics(l);
      if (metrics.potongBisyarah) {
        potongCount += 1;
        totalDeductibleMinutes += metrics.deductibleMinutes;
      }
    }
    return { total: logs.length, masuk, pulang, potongCount, totalDeductibleMinutes };
  }, [logs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...logs]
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
  }, [logs, query, kindFilter]);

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
        <h2
          className="font-display font-semibold text-2xl leading-tight tracking-[0.02em]"
          style={{ color: 'var(--ks-accent)' }}
        >
          Rekap Kehadiran
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              exportLogsToExcel(logs);
              setDownloadMsg(
                logs.length > 0
                  ? `File Excel berhasil diunduh (${logs.length} data).`
                  : 'File Excel template berhasil diunduh (belum ada data absensi).'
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
              exportLogsToCsv(logs);
              setDownloadMsg(
                logs.length > 0
                  ? `File CSV berhasil diunduh (${logs.length} data).`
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

      <div
        className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4 pb-4 border-b"
        style={{ borderColor: 'var(--ks-line)' }}
      >
        <div>
          <div className="text-xs" style={{ color: 'var(--ks-mut)' }}>
            Total Tercatat
          </div>
          <div className="text-2xl font-display font-semibold tabular-nums mt-0.5" style={{ color: 'var(--ks-ink)' }}>
            {summary.total}
          </div>
        </div>
        <div>
          <div className="text-xs" style={{ color: 'var(--ks-mut)' }}>
            Absen Masuk
          </div>
          <div className="text-2xl font-display font-semibold tabular-nums mt-0.5" style={{ color: 'var(--ks-accent)' }}>
            {summary.masuk}
          </div>
        </div>
        <div>
          <div className="text-xs" style={{ color: 'var(--ks-mut)' }}>
            Absen Pulang
          </div>
          <div className="text-2xl font-display font-semibold tabular-nums mt-0.5" style={{ color: 'var(--ks-ok)' }}>
            {summary.pulang}
          </div>
        </div>
        <div>
          <div className="text-xs" style={{ color: 'var(--ks-mut)' }}>
            Kena Potong (Shift)
          </div>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span
              className="text-2xl font-display font-semibold tabular-nums"
              style={{ color: 'var(--ks-warn)' }}
            >
              {summary.potongCount}
            </span>
            <span className="text-xs tabular-nums" style={{ color: 'var(--ks-mut)' }}>
              {summary.totalDeductibleMinutes > 0
                ? `${summary.totalDeductibleMinutes} menit`
                : '0 menit'}
            </span>
          </div>
        </div>
      </div>

      <p className="mb-4 text-xs leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
        Potongan bisyarah dihitung otomatis untuk seluruh staf shift wajib <strong>7 jam</strong>,{' '}
        <strong>8 jam</strong>, dan <strong>10 jam (Malam)</strong>. Keterlambatan staf non-shift tetap tercatat tanpa mengurangi bisyarah.
      </p>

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
            placeholder="Cari nama, jabatan, atau status…"
            aria-label="Cari rekap kehadiran"
            className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ks-accent)]/35"
            style={{
              backgroundColor: 'var(--ks-bg)',
              borderColor: 'var(--ks-line)',
              color: 'var(--ks-ink)',
            }}
          />
        </div>
        <div className="flex items-center gap-1 p-1 rounded-xl" style={{ backgroundColor: 'var(--ks-bg)' }}>
          {(['Semua', 'Masuk', 'Pulang'] as const).map((item) => {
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
      </div>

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
              <th className="text-left py-2.5 px-2 text-xs font-semibold tracking-wider uppercase" style={{ color: 'var(--ks-mut)' }}>
                Telat / Kurang
              </th>
              <th className="text-left py-2.5 px-2 text-xs font-semibold tracking-wider uppercase" style={{ color: 'var(--ks-mut)' }}>
                Status &amp; Bisyarah
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-sm" style={{ color: 'var(--ks-mut)' }}>
                  Belum ada data absensi.
                </td>
              </tr>
            ) : (
              filtered.map((log, idx) => {
                const warn = isWarningStatus(log.st);
                const metrics = parseAttendanceMetrics(log);
                const minuteLabel =
                  metrics.totalMinutes > 0 ? formatLateMinutes(metrics.totalMinutes) : '—';
                return (
                  <tr
                    key={log.id ?? `${log.w}-${log.n}-${log.k}-${idx}`}
                    className="border-b last:border-b-0"
                    style={{ borderColor: 'var(--ks-line)' }}
                  >
                    <td className="py-3 px-2 tabular-nums whitespace-nowrap" style={{ color: 'var(--ks-ink)' }}>
                      {log.w}
                    </td>
                    <td className="py-3 px-2">
                      <div className="font-medium" style={{ color: 'var(--ks-ink)' }}>
                        {log.n}
                      </div>
                      <div className="text-xs" style={{ color: 'var(--ks-mut)' }}>
                        {log.r}
                        {log.sh ? ` · ${log.sh}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-2 whitespace-nowrap" style={{ color: 'var(--ks-ink)' }}>
                      {log.k}
                    </td>
                    <td className="py-3 px-2 whitespace-nowrap" style={{ color: 'var(--ks-mut)' }}>
                      {log.m}
                    </td>
                    <td
                      className="py-3 px-2 whitespace-nowrap tabular-nums text-xs sm:text-sm font-medium"
                      style={{
                        color: metrics.potongBisyarah
                          ? 'var(--ks-warn)'
                          : metrics.totalMinutes > 0
                            ? 'var(--ks-mut)'
                            : 'var(--ks-mut)',
                      }}
                    >
                      {minuteLabel}
                    </td>
                    <td className="py-3 px-2 text-xs sm:text-sm">
                      <div
                        className="font-semibold"
                        style={{
                          color: metrics.potongBisyarah
                            ? 'var(--ks-warn)'
                            : warn
                              ? 'var(--ks-mut)'
                              : 'var(--ks-ok)',
                        }}
                      >
                        {log.st}
                      </div>
                      {metrics.totalMinutes > 0 && (
                        <div
                          className="text-[11px] mt-0.5 font-medium"
                          style={{
                            color: metrics.potongBisyarah ? 'var(--ks-warn)' : 'var(--ks-ok)',
                          }}
                        >
                          {metrics.potongBisyarah
                            ? 'Potong bisyarah (shift 7/8/10 jam)'
                            : 'Tidak mengurangi bisyarah'}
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
    </section>
  );
}
