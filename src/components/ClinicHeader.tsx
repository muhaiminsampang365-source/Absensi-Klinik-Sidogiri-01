import { Moon, RefreshCw, Sun } from 'lucide-react';
import { LOGO_SRC, formatClock, formatDateId } from '../data/clinicData';
import { PWAInstallButton, clearCachesAndReload } from './AppUpdateManager';

interface ClinicHeaderProps {
  now: Date;
  isDark: boolean;
  onToggleTheme: () => void;
}

export function ClinicHeader({ now, isDark, onToggleTheme }: ClinicHeaderProps) {
  return (
    <header className="ks-header-bg text-white pt-5 pb-14 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="h-14 w-14 sm:h-16 sm:w-16 shrink-0 rounded-xl bg-white p-1 shadow-md overflow-hidden flex items-center justify-center">
            <img
              src={LOGO_SRC}
              alt="Logo Klinik Sidogiri"
              className="h-full w-full object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="min-w-0">
            <h1
              className="font-display ks-brand-rule font-semibold leading-[1.05] tracking-[0.04em] text-white"
              style={{
                fontSize: 'clamp(1.45rem, 4.2vw, 2.15rem)',
                textShadow: '0 2px 12px rgba(0,0,0,0.35)',
              }}
            >
              Klinik Pratama Sidogiri
            </h1>
            <p className="mt-1.5 text-[0.65rem] sm:text-[0.68rem] font-medium tracking-[0.18em] uppercase text-[#a8e2c2]">
              Sistem Absensi Dokter &amp; Tenaga Paramedis
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3 ml-auto">
          <div className="text-right mr-1">
            <div className="font-display font-semibold text-2xl sm:text-3xl leading-none tracking-[0.04em] tabular-nums text-white">
              {formatClock(now)}
            </div>
            <div className="mt-1 text-xs text-white/85 tabular-nums whitespace-nowrap">
              {formatDateId(now)}
            </div>
          </div>

          <PWAInstallButton compact />

          <button
            type="button"
            onClick={() => void clearCachesAndReload()}
            aria-label="Refresh versi terbaru"
            title="Refresh versi terbaru"
            className="h-11 w-11 shrink-0 rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8bdcb0]"
          >
            <RefreshCw className="h-4.5 w-4.5" />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            title={isDark ? 'Mode terang' : 'Mode gelap'}
            className="h-11 w-11 shrink-0 rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8bdcb0]"
          >
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
        </div>
      </div>
    </header>
  );
}
