import { useMemo, useState } from 'react';
import { Clock, Filter, ArrowLeft } from 'lucide-react';
import {
  AttendanceLog,
  AttendancePolicy,
  FULL_MONTH_NAMES_ID,
  INITIAL_ATTENDANCE_POLICY,
  formatHijriMonthId,
  formatHijriShortId,
  formatStatusDisplay,
  isIzinLog,
  pad2,
  parseAttendanceMetrics,
  withVirtualAutoCheckouts,
} from '../data/clinicData';

interface RiwayatCardsViewProps {
  logs: AttendanceLog[];
  attendancePolicy?: AttendancePolicy;
  hijriOffset?: number;
  title?: string;
  subtitle?: string;
  onBack?: () => void;
}

const SHORT_DAY_ID = ['MIN', 'SEN', 'SEL', 'RAB', 'KAM', 'JUM', 'SAB'] as const;
const SHORT_MONTH_ID = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MEI',
  'JUN',
  'JUL',
  'AGU',
  'SEP',
  'OKT',
  'NOV',
  'DES',
] as const;

interface HistoryCardItem {
  id: string;
  dateTs: number;
  dateLabel: string;
  status: 'Hadir' | 'Terlambat' | 'Izin' | 'Otomatis Pulang';
  masukTime: string;
  pulangTime: string;
  durationMinutes: number;
  note?: string;
  shift?: string;
  autoPulang?: boolean;
}

function formatDotTime(ts: number): string {
  const d = new Date(ts);
  return `${pad2(d.getHours())}.${pad2(d.getMinutes())}`;
}

function formatShortDuration(minutes: number): string {
  const safe = Math.max(0, Math.floor(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${h}j ${m}m`;
}

function formatCardDateLabel(ts: number): string {
  const d = new Date(ts);
  return `${SHORT_DAY_ID[d.getDay()]}, ${d.getDate()} ${SHORT_MONTH_ID[d.getMonth()]}`;
}

function buildGroupedCards(logs: AttendanceLog[]): HistoryCardItem[] {
  const sorted = [...logs].sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0));
  const items: HistoryCardItem[] = [];
  const openByDay = new Map<string, HistoryCardItem>();

  for (let i = 0; i < sorted.length; i += 1) {
    const log = sorted[i];
    const ts = log.ts ?? 0;
    if (!ts) continue;
    const d = new Date(ts);
    const dayKey = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

    if (isIzinLog(log)) {
      items.push({
        id: log.id ?? `izin-${ts}-${i}`,
        dateTs: ts,
        dateLabel: formatCardDateLabel(ts),
        status: 'Izin',
        masukTime: '—',
        pulangTime: '—',
        durationMinutes: 0,
        note: formatStatusDisplay(log.st) || 'Izin (tanpa jam)',
      });
      continue;
    }

    if (log.k === 'Masuk') {
      const metrics = parseAttendanceMetrics(log);
      const isLate = metrics.lateMinutes > 0 || /Telat|Terlambat/i.test(log.st || '');
      const card: HistoryCardItem = {
        id: log.id ?? `masuk-${ts}-${i}`,
        dateTs: ts,
        dateLabel: formatCardDateLabel(ts),
        status: isLate ? 'Terlambat' : 'Hadir',
        masukTime: formatDotTime(ts),
        pulangTime: '--:--',
        durationMinutes: 0,
        shift: log.sh,
        note: formatStatusDisplay(log.st),
      };
      items.push(card);
      openByDay.set(dayKey, card);
    } else if (log.k === 'Pulang') {
      const isAuto = log.m === 'Otomatis' || /Otomatis pulang/i.test(log.st || '');
      const openCard = openByDay.get(dayKey);
      if (openCard && openCard.pulangTime === '--:--') {
        openCard.pulangTime = formatDotTime(ts);
        openCard.durationMinutes = Math.max(0, Math.floor((ts - openCard.dateTs) / 60000));
        if (isAuto) {
          openCard.autoPulang = true;
          openCard.status = 'Otomatis Pulang';
          openCard.note = formatStatusDisplay(log.st);
        }
        openByDay.delete(dayKey);
      } else {
        // Also check the immediately previous open card from yesterday (night shift)
        const openEntries = Array.from(openByDay.entries());
        const latestOpen = openEntries[openEntries.length - 1];
        if (latestOpen && (isAuto || ts - latestOpen[1].dateTs < 20 * 60 * 60 * 1000)) {
          latestOpen[1].pulangTime = formatDotTime(ts);
          latestOpen[1].durationMinutes = Math.max(
            0,
            Math.floor((ts - latestOpen[1].dateTs) / 60000)
          );
          if (isAuto) {
            latestOpen[1].autoPulang = true;
            latestOpen[1].status = 'Otomatis Pulang';
            latestOpen[1].note = formatStatusDisplay(log.st);
          }
          openByDay.delete(latestOpen[0]);
        } else {
          items.push({
            id: log.id ?? `pulang-${ts}-${i}`,
            dateTs: ts,
            dateLabel: formatCardDateLabel(ts),
            status: 'Hadir',
            masukTime: '--:--',
            pulangTime: formatDotTime(ts),
            durationMinutes: 0,
            shift: log.sh,
            note: formatStatusDisplay(log.st),
          });
        }
      }
    }
  }

  return items.sort((a, b) => b.dateTs - a.dateTs);
}

export function RiwayatCardsView({
  logs,
  attendancePolicy = INITIAL_ATTENDANCE_POLICY,
  hijriOffset = 0,
  title = 'Riwayat Absensi',
  subtitle,
  onBack,
}: RiwayatCardsViewProps) {
  const now = new Date();
  const [draftMonth, setDraftMonth] = useState<number>(now.getMonth());
  const [draftYear, setDraftYear] = useState<number>(now.getFullYear());
  const [appliedMonth, setAppliedMonth] = useState<number>(now.getMonth());
  const [appliedYear, setAppliedYear] = useState<number>(now.getFullYear());

  const effectiveLogs = useMemo(
    () =>
      attendancePolicy.autoCheckoutEnabled
        ? withVirtualAutoCheckouts(logs, attendancePolicy)
        : logs,
    [logs, attendancePolicy]
  );

  const yearOptions = useMemo(() => {
    const years = new Set<number>([now.getFullYear(), now.getFullYear() - 1]);
    for (const log of effectiveLogs) {
      if (log.ts) {
        years.add(new Date(log.ts).getFullYear());
      }
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [effectiveLogs, now]);

  const filteredCards = useMemo(() => {
    const matchingLogs = effectiveLogs.filter((log) => {
      if (!log.ts) return false;
      const d = new Date(log.ts);
      return d.getMonth() === appliedMonth && d.getFullYear() === appliedYear;
    });
    return buildGroupedCards(matchingLogs);
  }, [effectiveLogs, appliedMonth, appliedYear]);

  const handleApplyFilter = () => {
    setAppliedMonth(draftMonth);
    setAppliedYear(draftYear);
  };

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center gap-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali"
            className="h-10 w-10 rounded-full flex items-center justify-center border cursor-pointer shrink-0 transition-colors"
            style={{
              backgroundColor: 'var(--ks-card)',
              borderColor: 'var(--ks-line)',
              color: 'var(--ks-ink)',
            }}
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
        )}
        <div className="min-w-0">
          <h1
            className="text-2xl font-bold tracking-tight truncate"
            style={{ color: '#143f4d' }}
          >
            <span className="dark:text-[#eef7f1]">{title}</span>
          </h1>
          {subtitle && (
            <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--ks-mut)' }}>
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {/* Filter Card */}
      <div
        className="rounded-2xl border p-4 shadow-sm space-y-3.5"
        style={{
          backgroundColor: 'var(--ks-card)',
          borderColor: 'var(--ks-line)',
          boxShadow: '0 4px 16px rgba(15, 31, 22, 0.05)',
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="riwayat-bulan"
              className="block text-xs font-medium mb-1"
              style={{ color: 'var(--ks-mut)' }}
            >
              Bulan
            </label>
            <select
              id="riwayat-bulan"
              value={draftMonth}
              onChange={(e) => setDraftMonth(Number(e.target.value))}
              className="w-full min-h-[42px] px-2.5 rounded-xl border text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#1e4e5f]/30"
              style={{
                backgroundColor: 'var(--ks-card)',
                borderColor: 'var(--ks-line)',
                color: 'var(--ks-ink)',
              }}
            >
              {FULL_MONTH_NAMES_ID.map((name, idx) => {
                const mk = `${draftYear}-${pad2(idx + 1)}`;
                const hj = formatHijriMonthId(mk, hijriOffset);
                return (
                  <option key={name} value={idx}>
                    {name}{hj ? ` (${hj})` : ''}
                  </option>
                );
              })}
            </select>
          </div>
          <div>
            <label
              htmlFor="riwayat-tahun"
              className="block text-xs font-medium mb-1"
              style={{ color: 'var(--ks-mut)' }}
            >
              Tahun
            </label>
            <select
              id="riwayat-tahun"
              value={draftYear}
              onChange={(e) => setDraftYear(Number(e.target.value))}
              className="w-full min-h-[42px] px-2.5 rounded-xl border text-sm font-medium tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1e4e5f]/30"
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
        </div>

        <button
          type="button"
          onClick={handleApplyFilter}
          className="w-full min-h-[46px] rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2 transition-opacity hover:opacity-95 active:scale-[0.99] cursor-pointer"
          style={{ backgroundColor: '#255264' }}
        >
          <Filter className="h-4 w-4" />
          <span>Terapkan Filter</span>
        </button>
      </div>

      {/* Daily Grouped Cards */}
      {filteredCards.length === 0 ? (
        <div
          className="rounded-2xl border p-8 text-center text-sm"
          style={{
            backgroundColor: 'var(--ks-card)',
            borderColor: 'var(--ks-line)',
            color: 'var(--ks-mut)',
          }}
        >
          Belum ada catatan absensi untuk{' '}
          <strong style={{ color: 'var(--ks-ink)' }}>
            {FULL_MONTH_NAMES_ID[appliedMonth]} {appliedYear}
          </strong>
          .
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredCards.map((item) => {
            const accentBorder =
              item.status === 'Terlambat' || item.status === 'Otomatis Pulang'
                ? '#ef4444'
                : item.status === 'Izin'
                  ? '#d97706'
                  : '#1b4e5f';
            const pillBg =
              item.status === 'Terlambat'
                ? '#ffedd5'
                : item.status === 'Otomatis Pulang'
                  ? '#fee2e2'
                  : item.status === 'Izin'
                    ? '#fef3c7'
                    : '#dcfce7';
            const pillText =
              item.status === 'Terlambat'
                ? '#c2410c'
                : item.status === 'Otomatis Pulang'
                  ? '#b91c1c'
                  : item.status === 'Izin'
                    ? '#92400e'
                    : '#15803d';

            return (
              <article
                key={item.id}
                className="rounded-2xl border overflow-hidden shadow-sm"
                style={{
                  backgroundColor: 'var(--ks-card)',
                  borderColor: 'var(--ks-line)',
                  borderLeftWidth: '5px',
                  borderLeftColor: accentBorder,
                  boxShadow: '0 4px 14px rgba(15, 31, 22, 0.05)',
                }}
              >
                <div className="p-4 space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div
                        className="text-xs font-bold tracking-wider uppercase"
                        style={{ color: 'var(--ks-mut)' }}
                      >
                        {item.dateLabel}
                        {item.shift ? ` · ${item.shift}` : ''}
                      </div>
                      <div
                        className="text-[11px] font-medium mt-0.5"
                        style={{ color: 'var(--ks-accent)' }}
                      >
                        {formatHijriShortId(new Date(item.dateTs), hijriOffset)}
                      </div>
                      <span
                        className="inline-block mt-1.5 px-2.5 py-0.5 rounded-lg text-xs font-semibold"
                        style={{ backgroundColor: pillBg, color: pillText }}
                      >
                        {item.status}
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs" style={{ color: 'var(--ks-mut)' }}>
                        Durasi
                      </div>
                      <div
                        className="mt-0.5 text-lg font-bold tabular-nums leading-tight"
                        style={{ color: 'var(--ks-ink)' }}
                      >
                        {formatShortDuration(item.durationMinutes)}
                      </div>
                    </div>
                  </div>

                  <div
                    className="pt-3 border-t grid grid-cols-2 gap-3"
                    style={{ borderColor: 'var(--ks-line)' }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-7 w-7 rounded-full flex items-center justify-center shrink-0 bg-[#dcfce7] text-[#16a34a]">
                        <Clock className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs" style={{ color: 'var(--ks-mut)' }}>
                          Masuk
                        </div>
                        <div
                          className="text-base font-bold tabular-nums leading-tight"
                          style={{ color: 'var(--ks-ink)' }}
                        >
                          {item.masukTime}
                        </div>
                      </div>
                    </div>

                    <div
                      className="flex items-center justify-end gap-2.5 min-w-0 border-l pl-3"
                      style={{ borderColor: 'var(--ks-line)' }}
                    >
                      <div className="text-right min-w-0">
                        <div className="text-xs" style={{ color: 'var(--ks-mut)' }}>
                          Pulang
                        </div>
                        <div
                          className="text-base font-bold tabular-nums leading-tight"
                          style={{ color: 'var(--ks-ink)' }}
                        >
                          {item.pulangTime}
                        </div>
                      </div>
                      <div className="h-7 w-7 rounded-full flex items-center justify-center shrink-0 bg-[#fee2e2] text-[#ef4444]">
                        <Clock className="h-4 w-4" />
                      </div>
                    </div>
                  </div>
                  {item.autoPulang && item.note && (
                    <div
                      className="text-[11px] leading-relaxed px-2.5 py-1.5 rounded-lg"
                      style={{ backgroundColor: '#fef2f2', color: '#991b1b' }}
                    >
                      {item.note}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
