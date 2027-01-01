import {
  Ambulance,
  Banknote,
  Bell,
  BookOpen,
  Calendar,
  CalendarCheck,
  ChevronRight,
  Clock,
  Compass,
  FileText,
  Fingerprint,
  Images,
  MapPin,
  Megaphone,
  MessageSquarePlus,
  Moon,
  Settings,
  Sun,
  Users,
  UtensilsCrossed,
  ClipboardCheck,
} from 'lucide-react';
import { AnnouncementItem, formatShortDateTimeId } from '../data/communityData';
import { GeometricStarAccent, getAnnouncementThemeMeta } from './AnnouncementArt';
import { AvatarMap } from '../utils/mediaStorage';
import { StaffAvatar } from './StaffAvatar';
import {
  AttendanceLog,
  ClinicServiceInfo,
  StaffMember,
  formatClock,
  formatDateId,
  formatHijriDateId,
  formatIstiwakClock,
  isActiveOpenCheckIn,
  isAdmin,
  isIzinLog,
  isSameLocalDate,
} from '../data/clinicData';
import {
  PiketOverrideMap,
  evaluatePiketAttendanceForDate,
} from '../data/jadwalPiketData';

export type DashboardRoute =
  | 'home'
  | 'absen'
  | 'riwayat'
  | 'jadwal'
  | 'piket'
  | 'tarif'
  | 'bisyarah'
  | 'profil'
  | 'staff'
  | 'rekap'
  | 'lokasi'
  | 'pengaturan'
  | 'falak'
  | 'pengumuman'
  | 'bukber'
  | 'usulan'
  | 'galeri'
  | 'panduan';

interface MobileDashboardHomeProps {
  me: StaffMember;
  now: Date;
  myLogs: AttendanceLog[];
  allLogs?: AttendanceLog[];
  piketOverrides?: PiketOverrideMap;
  serviceInfo: ClinicServiceInfo;
  latestAnnouncement?: AnnouncementItem | null;
  unreadAnnouncementsCount?: number;
  unreadSuggestionsCount?: number;
  hijriOffset?: number;
  showMenuLabels?: boolean;
  avatars?: AvatarMap;
  isDark: boolean;
  onToggleTheme: () => void;
  onNavigate: (route: DashboardRoute) => void;
}

export function MobileDashboardHome({
  me,
  now,
  myLogs,
  allLogs,
  piketOverrides = {},
  serviceInfo,
  latestAnnouncement,
  unreadAnnouncementsCount = 0,
  unreadSuggestionsCount = 0,
  hijriOffset = 0,
  showMenuLabels = true,
  avatars,
  isDark,
  onToggleTheme,
  onNavigate,
}: MobileDashboardHomeProps) {
  const admin = isAdmin(me);
  const todayPiketEntries = evaluatePiketAttendanceForDate(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    allLogs ?? myLogs,
    {},
    now.getTime(),
    piketOverrides
  );
  const hijriToday = formatHijriDateId(now, hijriOffset);
  const lastLog = myLogs.length > 0 ? myLogs[myLogs.length - 1] : null;
  const openCheckIn = isActiveOpenCheckIn(lastLog, now.getTime());
  const isIzinToday = Boolean(
    lastLog &&
      isIzinLog(lastLog) &&
      lastLog.ts &&
      isSameLocalDate(new Date(lastLog.ts), now)
  );
  const isCheckedOutToday = Boolean(
    !openCheckIn &&
      !isIzinToday &&
      lastLog &&
      lastLog.k === 'Pulang' &&
      lastLog.ts &&
      isSameLocalDate(new Date(lastLog.ts), now)
  );

  let statusHeading = 'Belum Masuk';
  let statusAction = 'Ketuk absen masuk';
  if (openCheckIn) {
    statusHeading = 'Sudah Masuk';
    statusAction = 'Ketuk absen pulang';
  } else if (isIzinToday) {
    statusHeading = 'Sedang Izin';
    statusAction = 'Lihat status absensi';
  } else if (isCheckedOutToday) {
    statusHeading = 'Sudah Pulang';
    statusAction = 'Lihat riwayat hari ini';
  }

  const menuItems: Array<{
    key: string;
    label: string;
    bg: string;
    color: string;
    icon: typeof Clock;
    onClick: () => void;
  }> = admin
    ? [
        {
          key: 'riwayat',
          label: 'Riwayat',
          bg: '#f3e8ff',
          color: '#7e22ce',
          icon: Clock,
          onClick: () => onNavigate('riwayat'),
        },
        {
          key: 'staff',
          label: 'Staf',
          bg: '#cffafe',
          color: '#0e7490',
          icon: Users,
          onClick: () => onNavigate('staff'),
        },
        {
          key: 'rekap',
          label: 'Rekap',
          bg: '#dcfce7',
          color: '#0f766e',
          icon: FileText,
          onClick: () => onNavigate('rekap'),
        },
        {
          key: 'lokasi',
          label: 'Lokasi',
          bg: '#dbeafe',
          color: '#1d4ed8',
          icon: MapPin,
          onClick: () => onNavigate('lokasi'),
        },
        {
          key: 'jadwal',
          label: 'Jadwal Poli',
          bg: '#dcfce7',
          color: '#16a34a',
          icon: Calendar,
          onClick: () => onNavigate('jadwal'),
        },
        {
          key: 'piket',
          label: 'Jadwal Piket',
          bg: '#e0e7ff',
          color: '#4338ca',
          icon: CalendarCheck,
          onClick: () => onNavigate('piket'),
        },
        {
          key: 'bisyarah',
          label: 'Slip Bisyarah',
          bg: '#dcfce7',
          color: '#15803d',
          icon: Banknote,
          onClick: () => onNavigate('rekap'),
        },
        {
          key: 'tarif',
          label: 'Tarif Ambulance',
          bg: '#fee2e2',
          color: '#dc2626',
          icon: Ambulance,
          onClick: () => onNavigate('tarif'),
        },
        {
          key: 'pengumuman',
          label: 'Pengumuman',
          bg: '#fef3c7',
          color: '#b45309',
          icon: Megaphone,
          onClick: () => onNavigate('pengumuman'),
        },
        {
          key: 'falak',
          label: 'Digital Falak',
          bg: '#e0f2fe',
          color: '#0369a1',
          icon: Compass,
          onClick: () => onNavigate('falak'),
        },
        {
          key: 'bukber',
          label: 'Bukber Ramadhan',
          bg: '#dcfce7',
          color: '#15803d',
          icon: UtensilsCrossed,
          onClick: () => onNavigate('bukber'),
        },
        {
          key: 'usulan',
          label: 'Usulan & Kritikan',
          bg: '#ede9fe',
          color: '#6d28d9',
          icon: MessageSquarePlus,
          onClick: () => onNavigate('usulan'),
        },
        {
          key: 'galeri',
          label: 'Galeri Klinik',
          bg: '#ccfbf1',
          color: '#0f766e',
          icon: Images,
          onClick: () => onNavigate('galeri'),
        },
        {
          key: 'pengaturan',
          label: 'Pengaturan',
          bg: '#f1f5f9',
          color: '#334155',
          icon: Settings,
          onClick: () => onNavigate('pengaturan'),
        },
        {
          key: 'profil',
          label: 'Sidik Jari',
          bg: '#fce7f3',
          color: '#be185d',
          icon: Fingerprint,
          onClick: () => onNavigate('profil'),
        },
        {
          key: 'panduan',
          label: 'Panduan',
          bg: '#fef9c3',
          color: '#a16207',
          icon: BookOpen,
          onClick: () => onNavigate('panduan'),
        },
      ]
    : [
        {
          key: 'riwayat',
          label: 'Riwayat',
          bg: '#f3e8ff',
          color: '#7e22ce',
          icon: Clock,
          onClick: () => onNavigate('riwayat'),
        },
        {
          key: 'izin',
          label: 'Izin',
          bg: '#dcfce7',
          color: '#0f766e',
          icon: FileText,
          onClick: () => onNavigate('absen'),
        },
        {
          key: 'jadwal',
          label: 'Jadwal Poli',
          bg: '#dcfce7',
          color: '#16a34a',
          icon: Calendar,
          onClick: () => onNavigate('jadwal'),
        },
        {
          key: 'piket',
          label: 'Jadwal Piket',
          bg: '#e0e7ff',
          color: '#4338ca',
          icon: CalendarCheck,
          onClick: () => onNavigate('piket'),
        },
        {
          key: 'pengumuman',
          label: 'Pengumuman',
          bg: '#fef3c7',
          color: '#b45309',
          icon: Megaphone,
          onClick: () => onNavigate('pengumuman'),
        },
        {
          key: 'falak',
          label: 'Digital Falak',
          bg: '#e0f2fe',
          color: '#0369a1',
          icon: Compass,
          onClick: () => onNavigate('falak'),
        },
        {
          key: 'bukber',
          label: 'Bukber Ramadhan',
          bg: '#dcfce7',
          color: '#15803d',
          icon: UtensilsCrossed,
          onClick: () => onNavigate('bukber'),
        },
        {
          key: 'usulan',
          label: 'Usulan & Kritikan',
          bg: '#ede9fe',
          color: '#6d28d9',
          icon: MessageSquarePlus,
          onClick: () => onNavigate('usulan'),
        },
        {
          key: 'tarif',
          label: 'Tarif Ambulance',
          bg: '#fee2e2',
          color: '#dc2626',
          icon: Ambulance,
          onClick: () => onNavigate('tarif'),
        },
        {
          key: 'galeri',
          label: 'Galeri Klinik',
          bg: '#ccfbf1',
          color: '#0f766e',
          icon: Images,
          onClick: () => onNavigate('galeri'),
        },
        {
          key: 'pengaturan',
          label: 'Pengaturan',
          bg: '#f1f5f9',
          color: '#334155',
          icon: Settings,
          onClick: () => onNavigate('pengaturan'),
        },
        {
          key: 'profil',
          label: 'Sidik Jari',
          bg: '#fce7f3',
          color: '#be185d',
          icon: Fingerprint,
          onClick: () => onNavigate('profil'),
        },
        {
          key: 'absen',
          label: 'Presensi',
          bg: '#ede9fe',
          color: '#6d28d9',
          icon: ClipboardCheck,
          onClick: () => onNavigate('absen'),
        },
        {
          key: 'panduan',
          label: 'Panduan',
          bg: '#fef9c3',
          color: '#a16207',
          icon: BookOpen,
          onClick: () => onNavigate('panduan'),
        },
      ];

  return (
    <div className="space-y-6 pb-6">
      {/* Top Profile Header */}
      <header className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={() => onNavigate('profil')}
          className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
        >
          <StaffAvatar
            name={me.n}
            photoUrl={avatars?.[me.uid]}
            sizeClass="h-12 w-12"
            textClass="text-base"
          />
          <div className="min-w-0">
            <div
              className="font-bold text-base leading-tight truncate"
              style={{ color: 'var(--ks-ink)' }}
            >
              {me.n}
            </div>
            <div className="text-xs mt-0.5 truncate" style={{ color: 'var(--ks-mut)' }}>
              {me.r}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Mode terang' : 'Mode gelap'}
            className="h-10 w-10 rounded-full border flex items-center justify-center cursor-pointer shadow-sm"
            style={{
              backgroundColor: 'var(--ks-card)',
              borderColor: 'var(--ks-line)',
              color: 'var(--ks-ink)',
            }}
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('pengumuman')}
            aria-label="Pengumuman"
            className="relative h-10 w-10 rounded-full border flex items-center justify-center cursor-pointer shadow-sm"
            style={{
              backgroundColor: 'var(--ks-card)',
              borderColor: 'var(--ks-line)',
              color: 'var(--ks-ink)',
            }}
          >
            <Bell className="h-4 w-4" />
            {unreadAnnouncementsCount > 0 ? (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#ef4444] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadAnnouncementsCount > 9 ? '9+' : unreadAnnouncementsCount}
              </span>
            ) : (
              <span className="absolute top-2 right-2.5 h-2 w-2 rounded-full bg-[#ef4444]" />
            )}
          </button>
        </div>
      </header>

      {/* Hero Status Absensi Card */}
      <button
        type="button"
        onClick={() => onNavigate(isCheckedOutToday ? 'riwayat' : 'absen')}
        className="w-full rounded-[22px] p-5 sm:p-6 text-left text-white relative overflow-hidden shadow-lg transition-transform active:scale-[0.99] cursor-pointer"
        style={{
          background: 'linear-gradient(135deg, #1b4e5f 0%, #245b6c 65%, #2a6576 100%)',
          boxShadow: '0 10px 24px rgba(27, 78, 95, 0.28)',
        }}
      >
        <div
          className="absolute -right-6 -top-6 h-36 w-36 rounded-full"
          style={{ backgroundColor: 'rgba(255,255,255,0.06)' }}
        />
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold tracking-[0.08em] uppercase text-white/80">
              Status Absensi
            </div>
            <div className="mt-1.5 text-2xl sm:text-[1.75rem] font-bold tracking-tight leading-tight">
              {statusHeading}
            </div>
            <div className="mt-1 text-[11px] font-medium text-white/80 truncate">
              {hijriToday} · {formatDateId(now)}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold tabular-nums text-white/95">
              <span>{formatClock(now)} WIB</span>
              <span aria-hidden="true" className="text-white/50">·</span>
              <span>{formatIstiwakClock(now)}</span>
            </div>
            <div className="mt-2.5 inline-flex items-center gap-1 text-sm font-medium text-white/95">
              <span>{statusAction}</span>
              <ChevronRight className="h-4 w-4" />
            </div>
          </div>

          <div
            className="h-14 w-14 sm:h-16 sm:w-16 rounded-full flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'rgba(255,255,255,0.14)' }}
          >
            <Clock className="h-7 w-7 sm:h-8 sm:w-8 text-white" />
          </div>
        </div>
      </button>

      {/* Pastel 4-Column Menu Grid */}
      <div className="grid grid-cols-4 gap-x-2.5 gap-y-4">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const badgeCount =
            item.key === 'usulan' && admin
              ? unreadSuggestionsCount
              : item.key === 'pengumuman'
                ? unreadAnnouncementsCount
                : 0;
          return (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              aria-label={item.label}
              title={item.label}
              className="flex flex-col items-center gap-2 group cursor-pointer focus-visible:outline-none"
            >
              <div
                className="relative h-14 w-14 sm:h-16 sm:w-16 rounded-2xl flex items-center justify-center shadow-sm transition-transform group-active:scale-95"
                style={{ backgroundColor: item.bg, color: item.color }}
              >
                <Icon className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={2} />
                {badgeCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-[20px] px-1 rounded-full bg-[#ef4444] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-sm ring-2 ring-white">
                    {badgeCount > 9 ? '9+' : badgeCount}
                  </span>
                )}
              </div>
              {showMenuLabels && (
                <span
                  className="text-[11px] sm:text-xs font-medium text-center leading-tight"
                  style={{ color: 'var(--ks-ink)' }}
                >
                  {item.label}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Piket Hari Ini */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-base font-bold leading-tight" style={{ color: 'var(--ks-ink)' }}>
              Piket Hari Ini
            </h2>
            <p className="text-[11px] truncate" style={{ color: 'var(--ks-mut)' }}>
              {formatDateId(now)} · {todayPiketEntries.length} terjadwal
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('piket')}
            className="text-xs font-semibold cursor-pointer shrink-0"
            style={{ color: isDark ? 'var(--ks-gold-soft)' : '#1b4e5f' }}
          >
            Lihat Jadwal
          </button>
        </div>

        <div
          className="rounded-3xl border overflow-hidden shadow-sm"
          style={{
            backgroundColor: 'var(--ks-card)',
            borderColor: 'var(--ks-line)',
            boxShadow: '0 8px 24px rgba(15, 31, 22, 0.05)',
          }}
        >
          {todayPiketEntries.length === 0 ? (
            <div className="p-5 text-center space-y-1.5">
              <div className="text-xs font-semibold" style={{ color: 'var(--ks-ink)' }}>
                Tidak ada jadwal piket khusus hari ini
              </div>
              <div className="text-[11px]" style={{ color: 'var(--ks-mut)' }}>
                Ketuk Lihat Jadwal untuk memeriksa rolingan lengkap.
              </div>
            </div>
          ) : (
            <ul className="divide-y max-h-[340px] overflow-y-auto" style={{ borderColor: 'var(--ks-line)' }}>
              {todayPiketEntries.map((entry) => {
                const statusMeta =
                  entry.status === 'hadir'
                    ? { label: `Hadir ${entry.checkInTimeLabel ?? ''}`.trim(), bg: '#dcfce7', color: '#15803d' }
                    : entry.status === 'izin'
                      ? { label: 'Izin', bg: '#fef3c7', color: '#b45309' }
                      : entry.status === 'telat_10'
                        ? { label: `Telat ${entry.lateMinutes}m`, bg: '#fee2e2', color: '#b91c1c' }
                        : entry.status === 'belum_absen'
                          ? { label: 'Belum absen', bg: '#fee2e2', color: '#b91c1c' }
                          : { label: 'Terjadwal', bg: '#f1f5f9', color: '#475569' };
                const isMe = entry.uid === me.uid;
                return (
                  <li
                    key={`${entry.uid}-${entry.code}`}
                    className="px-4 py-3 flex items-center justify-between gap-2.5"
                    style={{
                      borderColor: 'var(--ks-line)',
                      backgroundColor: isMe
                        ? 'color-mix(in srgb, #1b4e5f 7%, transparent)'
                        : undefined,
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <StaffAvatar
                        name={entry.name}
                        photoUrl={avatars?.[entry.uid]}
                        sizeClass="h-9 w-9"
                        textClass="text-xs"
                      />
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-semibold truncate" style={{ color: 'var(--ks-ink)' }}>
                          {entry.name}
                          {isMe && (
                            <span className="ml-1.5 text-[10px] font-bold" style={{ color: '#1b4e5f' }}>
                              (Anda)
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px]" style={{ color: 'var(--ks-mut)' }}>
                          <span
                            className="px-1.5 py-0.5 rounded font-semibold text-[10px]"
                            style={{ backgroundColor: entry.shift.bg, color: entry.shift.color }}
                          >
                            {entry.shift.label}
                          </span>
                          <span className="tabular-nums truncate">{entry.shift.range}</span>
                        </div>
                      </div>
                    </div>

                    {admin || isMe ? (
                      <span
                        className="px-2 py-0.5 rounded-lg text-[10px] font-bold shrink-0 whitespace-nowrap tabular-nums"
                        style={{ backgroundColor: statusMeta.bg, color: statusMeta.color }}
                      >
                        {statusMeta.label}
                      </span>
                    ) : (
                      <span
                        className="px-2 py-0.5 rounded-lg text-[10px] font-semibold shrink-0 whitespace-nowrap"
                        style={{ backgroundColor: entry.shift.bg, color: entry.shift.color }}
                      >
                        {entry.code}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Info Terbaru */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold" style={{ color: 'var(--ks-ink)' }}>
            Info Terbaru
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('pengumuman')}
            className="text-xs font-semibold cursor-pointer"
            style={{ color: isDark ? 'var(--ks-gold-soft)' : '#1b4e5f' }}
          >
            Lihat Semua
          </button>
        </div>

        <button
          type="button"
          onClick={() => onNavigate(latestAnnouncement ? 'pengumuman' : 'jadwal')}
          className="w-full text-left rounded-3xl border overflow-hidden shadow-sm transition-transform active:scale-[0.99] cursor-pointer"
          style={{
            backgroundColor: 'var(--ks-card)',
            borderColor: 'var(--ks-line)',
            boxShadow: '0 8px 24px rgba(15, 31, 22, 0.06)',
          }}
        >
          {latestAnnouncement ? (
            <>
              <div
                className="relative px-4 py-3 text-white overflow-hidden flex items-center justify-between gap-2"
                style={{
                  background: getAnnouncementThemeMeta(latestAnnouncement).gradient,
                }}
              >
                <GeometricStarAccent className="pointer-events-none absolute -right-4 -top-6 h-24 w-24 text-white" />
                <div className="relative z-10 min-w-0 flex items-center gap-2 text-[11px] font-semibold text-white/95">
                  <Megaphone className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {latestAnnouncement.priority === 'penting'
                      ? 'Surat Edaran Penting'
                      : 'Pengumuman Terbaru'}
                  </span>
                  {unreadAnnouncementsCount > 0 && (
                    <>
                      <span aria-hidden="true" className="opacity-60">
                        ·
                      </span>
                      <span
                        className="shrink-0"
                        style={{ color: getAnnouncementThemeMeta(latestAnnouncement).gold }}
                      >
                        Baru
                      </span>
                    </>
                  )}
                </div>
                <ChevronRight className="relative z-10 h-4 w-4 text-white/85 shrink-0" />
              </div>

              <div className="p-4">
                <div
                  className="text-sm sm:text-base font-bold leading-snug"
                  style={{ color: 'var(--ks-ink)', textWrap: 'balance' }}
                >
                  {latestAnnouncement.title}
                </div>
                <p
                  className="mt-1.5 text-xs sm:text-sm leading-relaxed line-clamp-2"
                  style={{ color: 'var(--ks-mut)' }}
                >
                  {latestAnnouncement.body}
                </p>
                <div
                  className="mt-3 pt-2.5 border-t flex flex-wrap items-center gap-x-2 text-[11px] tabular-nums"
                  style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-mut)' }}
                >
                  <span>{latestAnnouncement.authorName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatShortDateTimeId(latestAnnouncement.createdAt)}</span>
                </div>
              </div>
            </>
          ) : (
            <div className="p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-bold" style={{ color: 'var(--ks-ink)' }}>
                  {serviceInfo.judul}
                </div>
                <p className="mt-1 text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
                  {serviceInfo.layanan}
                  {serviceInfo.catatan ? ` · ${serviceInfo.catatan}` : ''}
                </p>
                <div className="mt-2.5 text-[11px] tabular-nums" style={{ color: 'var(--ks-mut)' }}>
                  {formatDateId(now)}
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0" style={{ color: 'var(--ks-mut)' }} />
            </div>
          )}
        </button>
      </div>
    </div>
  );
}
