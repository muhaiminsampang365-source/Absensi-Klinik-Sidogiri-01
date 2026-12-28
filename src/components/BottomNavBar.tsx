import { Calendar, FileText, Home, Inbox, ScanLine, User } from 'lucide-react';
import { DashboardRoute } from './MobileDashboardHome';

interface BottomNavBarProps {
  activeRoute: DashboardRoute;
  isAdminUser: boolean;
  showMenuLabels?: boolean;
  onNavigate: (route: DashboardRoute) => void;
}

export function BottomNavBar({
  activeRoute,
  isAdminUser,
  showMenuLabels = true,
  onNavigate,
}: BottomNavBarProps) {
  const isHome = activeRoute === 'home';
  const isRiwayat = activeRoute === 'riwayat';
  const isRightMid = isAdminUser ? activeRoute === 'rekap' : activeRoute === 'jadwal';
  const isProfil = activeRoute === 'profil';

  const navItemClass = (active: boolean) =>
    `flex flex-col items-center justify-center gap-1 min-h-[52px] text-[11px] font-medium transition-colors cursor-pointer ${
      active ? 'font-bold' : ''
    }`;

  return (
    <nav
      aria-label="Navigasi bawah"
      className="fixed bottom-0 inset-x-0 z-40 border-t"
      style={{
        backgroundColor: 'var(--ks-card)',
        borderColor: 'var(--ks-line)',
        boxShadow: '0 -6px 24px rgba(15, 31, 22, 0.08)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      <div className="relative max-w-lg mx-auto grid grid-cols-5 items-end px-2 pt-1.5 pb-1.5">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className={navItemClass(isHome)}
          style={{ color: isHome ? '#1b4e5f' : 'var(--ks-mut)' }}
        >
          <span
            className="h-8 w-11 rounded-xl flex items-center justify-center transition-colors"
            style={{
              backgroundColor: isHome ? 'rgba(27, 78, 95, 0.12)' : 'transparent',
            }}
          >
            <Home className="h-5 w-5" />
          </span>
          {showMenuLabels && <span>Beranda</span>}
        </button>

        <button
          type="button"
          onClick={() => onNavigate('riwayat')}
          aria-label="Riwayat"
          className={navItemClass(isRiwayat)}
          style={{ color: isRiwayat ? '#1b4e5f' : 'var(--ks-mut)' }}
        >
          <span
            className="h-8 w-11 rounded-xl flex items-center justify-center transition-colors"
            style={{
              backgroundColor: isRiwayat ? 'rgba(27, 78, 95, 0.12)' : 'transparent',
            }}
          >
            <FileText className="h-5 w-5" />
          </span>
          {showMenuLabels && <span>Riwayat</span>}
        </button>

        {/* Center Floating Absen / Scan Button */}
        <div className="flex flex-col items-center justify-center relative">
          <button
            type="button"
            onClick={() => onNavigate('absen')}
            aria-label="Buka Presensi"
            title="Presensi Masuk / Pulang / Izin"
            className="h-[62px] w-[62px] -mt-8 rounded-full flex items-center justify-center text-white shadow-xl border-4 transition-transform active:scale-95 cursor-pointer"
            style={{
              backgroundColor: '#1b4e5f',
              borderColor: 'var(--ks-bg)',
              boxShadow: '0 8px 20px rgba(27, 78, 95, 0.38)',
            }}
          >
            <ScanLine className="h-7 w-7" strokeWidth={2.2} />
          </button>
        </div>

        {isAdminUser ? (
          <button
            type="button"
            onClick={() => onNavigate('rekap')}
            aria-label="Rekap"
            className={navItemClass(isRightMid)}
            style={{ color: isRightMid ? '#1b4e5f' : 'var(--ks-mut)' }}
          >
            <span
              className="h-8 w-11 rounded-xl flex items-center justify-center transition-colors"
              style={{
                backgroundColor: isRightMid ? 'rgba(27, 78, 95, 0.12)' : 'transparent',
              }}
            >
              <Inbox className="h-5 w-5" />
            </span>
            {showMenuLabels && <span>Rekap</span>}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onNavigate('jadwal')}
            aria-label="Jadwal"
            className={navItemClass(isRightMid)}
            style={{ color: isRightMid ? '#1b4e5f' : 'var(--ks-mut)' }}
          >
            <span
              className="h-8 w-11 rounded-xl flex items-center justify-center transition-colors"
              style={{
                backgroundColor: isRightMid ? 'rgba(27, 78, 95, 0.12)' : 'transparent',
              }}
            >
              <Calendar className="h-5 w-5" />
            </span>
            {showMenuLabels && <span>Jadwal</span>}
          </button>
        )}

        <button
          type="button"
          onClick={() => onNavigate('profil')}
          aria-label="Profil"
          className={navItemClass(isProfil)}
          style={{ color: isProfil ? '#1b4e5f' : 'var(--ks-mut)' }}
        >
          <span
            className="h-8 w-11 rounded-xl flex items-center justify-center transition-colors"
            style={{
              backgroundColor: isProfil ? 'rgba(27, 78, 95, 0.12)' : 'transparent',
            }}
          >
            <User className="h-5 w-5" />
          </span>
          {showMenuLabels && <span>Profil</span>}
        </button>
      </div>
    </nav>
  );
}
