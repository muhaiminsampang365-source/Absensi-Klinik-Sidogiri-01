import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Compass,
  MoonStar,
  Sun,
} from 'lucide-react';
import { CLINIC_LOCATION, formatIstiwakClock, isSameLocalDate } from '../data/clinicData';
import { COMMUNITY_STORAGE_KEYS } from '../data/communityData';
import { calculateFalakForDate, getNextPrayerCountdown } from '../utils/falak';

interface DigitalFalakViewProps {
  now: Date;
  hijriOffset?: number;
  onHijriOffsetChange?: (offset: number) => void;
  onBack: () => void;
}

export function DigitalFalakView({
  now,
  hijriOffset: controlledOffset,
  onHijriOffsetChange,
  onBack,
}: DigitalFalakViewProps) {
  const [dayOffset, setDayOffset] = useState(0);
  const [localOffset, setLocalOffset] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(COMMUNITY_STORAGE_KEYS.falakOffset));
      return Number.isFinite(saved) && saved >= -2 && saved <= 2 ? saved : 0;
    } catch {
      return 0;
    }
  });
  const hijriOffset = typeof controlledOffset === 'number' ? controlledOffset : localOffset;

  const targetDate = useMemo(() => {
    const d = new Date(now);
    d.setDate(d.getDate() + dayOffset);
    return d;
  }, [now, dayOffset]);

  const falak = useMemo(
    () => calculateFalakForDate(targetDate, hijriOffset),
    [targetDate, hijriOffset]
  );

  const todayFalak = useMemo(() => calculateFalakForDate(now, hijriOffset), [now, hijriOffset]);
  const nextPrayer = useMemo(() => getNextPrayerCountdown(todayFalak, now), [todayFalak, now]);
  const isToday = isSameLocalDate(targetDate, now);

  const updateHijriOffset = (next: number) => {
    const clamped = Math.max(-2, Math.min(2, next));
    setLocalOffset(clamped);
    onHijriOffsetChange?.(clamped);
    try {
      localStorage.setItem(COMMUNITY_STORAGE_KEYS.falakOffset, String(clamped));
    } catch {
      // ignore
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
            Digital Falak
          </h1>
          <p className="text-xs" style={{ color: 'var(--ks-mut)' }}>
            Hisab waktu salat, imsakiyah &amp; arah kiblat Sidogiri
          </p>
        </div>
      </div>

      {/* Hero Countdown Card */}
      <div
        className="rounded-2xl p-5 text-white shadow-md relative overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #163f4e 0%, #1b4e5f 60%, #246478 100%)' }}
      >
        <div
          className="absolute -right-6 -top-6 h-32 w-32 rounded-full"
          style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}
        />
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-white/80">
              Menuju Waktu {nextPrayer.label}
            </div>
            <div className="mt-1 text-3xl font-bold tabular-nums tracking-tight">
              {nextPrayer.countdown}
            </div>
            <div className="mt-1.5 text-xs text-white/90">
              Masuk {nextPrayer.timeStr} WIB · {todayFalak.hijriLabel}
            </div>
            <div className="mt-1 text-[11px] font-medium tabular-nums text-white/80">
              {formatIstiwakClock(now)} · Pergantian Hijriyah pukul 18:00 WIS
            </div>
          </div>
          <div
            className="h-14 w-14 rounded-full flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'rgba(255,255,255,0.14)' }}
          >
            <MoonStar className="h-7 w-7 text-white" />
          </div>
        </div>
      </div>

      {/* Date Stepper & Hijri Adjustment */}
      <div
        className="rounded-2xl border p-4 shadow-sm space-y-3"
        style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setDayOffset((d) => d - 1)}
            aria-label="Hari sebelumnya"
            className="h-9 w-9 rounded-xl border flex items-center justify-center cursor-pointer"
            style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="text-center min-w-0">
            <div className="text-sm font-bold truncate" style={{ color: 'var(--ks-ink)' }}>
              {falak.hijriLabel}
            </div>
            <div className="text-xs truncate" style={{ color: 'var(--ks-mut)' }}>
              {falak.gregorianLabel}
              {!isToday && (
                <button
                  type="button"
                  onClick={() => setDayOffset(0)}
                  className="ml-2 underline font-semibold cursor-pointer"
                  style={{ color: '#1b4e5f' }}
                >
                  Hari ini
                </button>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDayOffset((d) => d + 1)}
            aria-label="Hari berikutnya"
            className="h-9 w-9 rounded-xl border flex items-center justify-center cursor-pointer"
            style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t text-xs" style={{ borderColor: 'var(--ks-line)' }}>
          <span style={{ color: 'var(--ks-mut)' }}>Penyesuaian Hilal (Hijriah)</span>
          <div className="flex items-center gap-1.5">
            {[-1, 0, 1].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => updateHijriOffset(val)}
                className="px-2.5 py-1 rounded-lg border text-xs font-semibold tabular-nums cursor-pointer"
                style={{
                  backgroundColor: hijriOffset === val ? '#1b4e5f' : 'transparent',
                  borderColor: hijriOffset === val ? '#1b4e5f' : 'var(--ks-line)',
                  color: hijriOffset === val ? '#ffffff' : 'var(--ks-ink)',
                }}
              >
                {val > 0 ? `+${val}` : val} hr
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Prayer Times Grid */}
      <div
        className="rounded-2xl border p-4 shadow-sm"
        style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
      >
        <div className="flex items-center gap-2 mb-3">
          <Sun className="h-4 w-4" style={{ color: '#d97706' }} />
          <h2 className="text-sm font-bold" style={{ color: 'var(--ks-ink)' }}>
            Jadwal Waktu Salat &amp; Imsakiyah (WIB)
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {falak.prayers.map((p) => {
            const isNext = isToday && nextPrayer.label.startsWith(p.label);
            return (
              <div
                key={p.key}
                className="rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2"
                style={{
                  backgroundColor: isNext
                    ? 'rgba(27, 78, 95, 0.1)'
                    : p.isMain
                      ? 'var(--ks-bg)'
                      : 'transparent',
                  borderColor: isNext ? '#1b4e5f' : 'var(--ks-line)',
                }}
              >
                <span
                  className={`text-xs ${p.isMain || isNext ? 'font-bold' : 'font-medium'}`}
                  style={{ color: isNext ? '#1b4e5f' : 'var(--ks-ink)' }}
                >
                  {p.label}
                </span>
                <span
                  className="text-sm font-bold tabular-nums"
                  style={{ color: isNext ? '#1b4e5f' : 'var(--ks-ink)' }}
                >
                  {p.timeStr}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-3 pt-2.5 border-t flex flex-wrap justify-between gap-2 text-[11px] tabular-nums" style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-mut)' }}>
          <span>Koordinat: {CLINIC_LOCATION.lat.toFixed(4)}, {CLINIC_LOCATION.lng.toFixed(4)}</span>
          <span>Deklinasi: {falak.declinationDeg}° · EqT: {falak.eqTimeMinutes} mnt</span>
        </div>
      </div>

      {/* Qibla Compass Card */}
      <div
        className="rounded-2xl border p-4 shadow-sm flex items-center gap-4"
        style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
      >
        <div className="relative h-24 w-24 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 100 100" className="h-24 w-24">
            <circle cx="50" cy="50" r="45" fill="none" stroke="var(--ks-line)" strokeWidth="2.5" />
            <circle cx="50" cy="50" r="38" fill="none" stroke="var(--ks-line)" strokeWidth="1" strokeDasharray="3 3" />
            <text x="50" y="13" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--ks-ink)">U</text>
            <text x="50" y="95" textAnchor="middle" fontSize="8" fill="var(--ks-mut)">S</text>
            <text x="89" y="53" textAnchor="middle" fontSize="8" fill="var(--ks-mut)">T</text>
            <text x="11" y="53" textAnchor="middle" fontSize="8" fill="var(--ks-mut)">B</text>
            <g transform={`rotate(${falak.qiblaBearingDeg} 50 50)`}>
              <polygon points="50,15 55,50 45,50" fill="#1b4e5f" />
              <polygon points="50,82 54,50 46,50" fill="#cbd5e1" />
              <circle cx="50" cy="50" r="4.5" fill="#1b4e5f" />
            </g>
          </svg>
        </div>
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-1.5 font-bold text-sm" style={{ color: 'var(--ks-ink)' }}>
            <Compass className="h-4 w-4" style={{ color: '#1b4e5f' }} />
            Arah Kiblat
          </div>
          <div className="text-2xl font-bold tabular-nums" style={{ color: '#1b4e5f' }}>
            {falak.qiblaBearingDeg}°
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
            {falak.qiblaCompassLabel} dari Utara sejati · Jarak ke Ka&apos;bah{' '}
            <strong className="tabular-nums">{falak.distanceToKaabaKm.toLocaleString('id-ID')} km</strong>
          </p>
        </div>
      </div>
    </div>
  );
}
