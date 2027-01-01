import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CalendarCheck,
  ChevronDown,
  Clock,
  Compass,
  Fingerprint,
  HelpCircle,
  Images,
  Megaphone,
  MessageSquarePlus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { StaffMember, isAdmin } from '../data/clinicData';
import type { DashboardRoute } from './MobileDashboardHome';

interface PanduanViewProps {
  me: StaffMember;
  onNavigate: (route: DashboardRoute) => void;
  onBack: () => void;
}

interface GuideSection {
  id: string;
  title: string;
  subtitle: string;
  icon: typeof BookOpen;
  iconBg: string;
  iconColor: string;
  adminOnly?: boolean;
  steps: Array<{
    heading: string;
    detail: string;
  }>;
  ctaLabel?: string;
  ctaRoute?: DashboardRoute;
}

const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: 'absen',
    title: 'Cara Absen Masuk, Pulang & Izin',
    subtitle: 'Alur presensi harian, shift, dan radius lokasi',
    icon: Clock,
    iconBg: '#dcfce7',
    iconColor: '#15803d',
    steps: [
      {
        heading: '1. Buka menu Presensi / kartu Status Absensi',
        detail:
          'Di halaman Beranda, ketuk kartu Status Absensi di bagian atas atau ikon Presensi untuk masuk ke layar absensi.',
      },
      {
        heading: '2. Pilih jenis absensi (Masuk, Pulang, atau Izin)',
        detail:
          'Anda tidak bisa melakukan absen Pulang sebelum tercatat absen Masuk. Selama masih tercatat Masuk, hanya tombol Pulang yang aktif sampai Anda menyelesaikan jam piket.',
      },
      {
        heading: '3. Pilih shift & pastikan berada di radius lokasi',
        detail:
          'Aktifkan GPS pada HP agar posisi terbaca dalam radius Klinik Pratama Sidogiri. Untuk petugas Piket Banat (dr. Ery & Bu Indah), radius absensi diperluas hingga 300 meter.',
      },
      {
        heading: '4. Pengajuan Izin (tanpa jam)',
        detail:
          'Jika berhalangan hadir karena udzur, pilih opsi Izin pada layar Presensi. Izin dicatat tanpa jam kerja.',
      },
    ],
    ctaLabel: 'Buka Presensi',
    ctaRoute: 'absen',
  },
  {
    id: 'login',
    title: 'Login Cepat: Sidik Jari, PIN & Kata Sandi',
    subtitle: 'Masuk lebih aman tanpa mengetik ulang ID',
    icon: Fingerprint,
    iconBg: '#fce7f3',
    iconColor: '#be185d',
    steps: [
      {
        heading: 'Daftarkan Sidik Jari / Biometrik',
        detail:
          'Buka menu Sidik Jari (Profil) atau Pengaturan, lalu pilih aktifkan Sidik Jari / Biometrik perangkat Anda untuk login sekali sentuh.',
      },
      {
        heading: 'Ubah Kata Sandi & Foto Profil',
        detail:
          'Di menu Pengaturan Anda dapat mengubah kata sandi akun kapan saja. Di menu Profil Anda dapat mengganti atau menghapus foto profil sendiri sesuai keinginan.',
      },
    ],
    ctaLabel: 'Buka Profil & Sidik Jari',
    ctaRoute: 'profil',
  },
  {
    id: 'piket',
    title: 'Jadwal Piket & Jam Shift',
    subtitle: 'Cek piket hari ini dan durasi shift',
    icon: CalendarCheck,
    iconBg: '#e0e7ff',
    iconColor: '#4338ca',
    steps: [
      {
        heading: 'Pantau Kartu Piket Hari Ini di Beranda',
        detail:
          'Beranda menampilkan seluruh dokter, perawat, sopir, dan petugas yang terjadwal piket pada hari berjalan beserta jam shift-nya.',
      },
      {
        heading: 'Ketentuan Jam Piket & Shift',
        detail:
          'Shift Pagi (07:00–15:00) dan Sore (15:00–23:00) dihitung 8 jam, sedangkan Shift Malam (23:00–07:00) dihitung 10 jam. Sopir: Bpk. Solihan (07:00–15:00) & Misnawar (15:00–23:00). Dokter & perawat mengikuti jam tugas masing-masing (mis. dr. Taufik 10:00–12:00 / 20:30–22:00, dr. Gatot 20:00–22:00, dr. Ery & Bu Indah 19:00–21:00, Pak Ahyan & Pak Romly 20:30–22:00, Walid Senin 14:00–16:00, Darmawan Jumat 14:00–16:00).',
      },
    ],
    ctaLabel: 'Lihat Jadwal Piket',
    ctaRoute: 'piket',
  },
  {
    id: 'hijriyah',
    title: 'Riwayat Absensi & Tanggal Hijriyah (WIS)',
    subtitle: 'Pergantian otomatis setiap pukul 18:00 Waktu Istiwak',
    icon: Compass,
    iconBg: '#e0f2fe',
    iconColor: '#0369a1',
    steps: [
      {
        heading: 'Tanggal Hijriyah Otomatis di Semua Halaman',
        detail:
          'Seluruh tanggal Hijriyah di Beranda, Presensi, Riwayat, Slip, Rekap, dan Digital Falak memakai nama bulan resmi Muharram sampai Dzulhijjah.',
      },
      {
        heading: 'Pergantian Pukul 18:00 WIS',
        detail:
          'Tanggal Hijriyah mengikuti Waktu Istiwak Sidogiri (WIS) dan otomatis berganti ke hari berikutnya setiap tepat pukul 18:00 WIS. Bila perlu penyesuaian rukyat/hilal (±1 hari), atur melalui menu Digital Falak dan seluruh aplikasi akan langsung mengikuti.',
      },
      {
        heading: 'Melihat Riwayat Bulanan',
        detail:
          'Buka menu Riwayat untuk memfilter catatan Masuk, Pulang, dan Izin per bulan Masehi sekaligus Hijriyah.',
      },
    ],
    ctaLabel: 'Buka Digital Falak',
    ctaRoute: 'falak',
  },
  {
    id: 'komunitas',
    title: 'Pengumuman, Galeri & Bukber Ramadhan',
    subtitle: 'Informasi resmi klinik, unduhan kartu, dan RSVP kegiatan',
    icon: Megaphone,
    iconBg: '#fef3c7',
    iconColor: '#b45309',
    steps: [
      {
        heading: 'Notifikasi & Unduh Pengumuman',
        detail:
          'Setiap pengumuman baru dari Admin atau Kabag akan memunculkan notifikasi berbunyi dan tanda angka merah pada ikon lonceng. Anda dapat mengetuk Simpan / Unduh untuk menyimpan kartu pengumuman ke galeri HP.',
      },
      {
        heading: 'Galeri Klinik',
        detail:
          'Seluruh staf dapat melihat dokumentasi kegiatan di menu Galeri Klinik. Unggahan dan penghapusan foto galeri khusus dilakukan oleh Admin dan Kabag.',
      },
      {
        heading: 'Bukber Ramadhan',
        detail:
          'Gunakan menu Bukber Ramadhan untuk melihat jadwal kegiatan serta mengisi konfirmasi kehadiran (RSVP).',
      },
    ],
    ctaLabel: 'Buka Pengumuman',
    ctaRoute: 'pengumuman',
  },
  {
    id: 'usulan',
    title: 'Usulan & Kritikan',
    subtitle: 'Sampaikan masukan membangun secara bernama atau anonim',
    icon: MessageSquarePlus,
    iconBg: '#ede9fe',
    iconColor: '#6d28d9',
    steps: [
      {
        heading: 'Kirim Masukan dengan Mudah',
        detail:
          'Pilih kategori Usulan, Kritikan, atau Apresiasi, tulis pesan Anda, lalu aktifkan opsi Anonim jika tidak ingin menampilkan nama.',
      },
      {
        heading: 'Terkirim Langsung ke Admin & Kabag',
        detail:
          'Setiap masukan baru otomatis memunculkan notifikasi dan tanda angka merah pada dashboard Admin serta Kabag agar segera ditindaklanjuti.',
      },
    ],
    ctaLabel: 'Kirim Usulan',
    ctaRoute: 'usulan',
  },
  {
    id: 'pengaturan',
    title: 'Pengaturan Tampilan & Notifikasi',
    subtitle: 'Atur ukuran teks, font, label menu, dan tema gelap',
    icon: Settings,
    iconBg: '#f1f5f9',
    iconColor: '#334155',
    steps: [
      {
        heading: 'Perbesar / Perkecil Tampilan & Jenis Font',
        detail:
          'Di menu Pengaturan Anda dapat menyesuaikan skala tampilan aplikasi agar lebih nyaman dibaca serta memilih jenis huruf (font) favorit.',
      },
      {
        heading: 'Label Menu, Mode Gelap & Suara Notifikasi',
        detail:
          'Anda bisa menampilkan atau menyembunyikan teks label di bawah ikon menu Beranda, beralih antara mode terang/gelap, serta mengaktifkan atau mematikan suara notifikasi.',
      },
    ],
    ctaLabel: 'Buka Pengaturan',
    ctaRoute: 'pengaturan',
  },
  {
    id: 'admin',
    title: 'Panduan Khusus Admin & Kabag',
    subtitle: 'Rekap bisyarah, cetak slip otomatis, rolingan piket & moderasi',
    icon: ShieldCheck,
    iconBg: '#dcfce7',
    iconColor: '#0f766e',
    adminOnly: true,
    steps: [
      {
        heading: 'Rekap Kehadiran, Wajib Jam & Cetak Slip Otomatis',
        detail:
          'Buka menu Rekap untuk melihat total Hadir, Izin, Wajib/Hari, Wajib/Bulan, Jam Piket aktual, Kotor, Potongan, dan Bersih. Ketuk tombol Slip pada tiap baris untuk mencetak atau mengunduh PNG slip per staf, atau tombol Cetak Slip / Rekap untuk mencetak seluruh rekap/slip ukuran A4. Tersedia juga ekspor Excel & CSV.',
      },
      {
        heading: 'Edit Pengumuman & Batas Waktu Tayang',
        detail:
          'Saat membuat atau mengedit pengumuman, Admin/Kabag dapat menetapkan batas waktu tayang otomatis (1, 3, 7, 30 hari, atau tanggal tertentu). Pengumuman yang sudah berakhir otomatis disembunyikan dari staf biasa namun tetap bisa diedit atau dihapus oleh Admin/Kabag.',
      },
      {
        heading: 'Rolingan Jadwal Piket',
        detail:
          'Di menu Jadwal Piket, Admin/Kabag dapat mengubah atau meroling shift staf pada tanggal tertentu.',
      },
      {
        heading: 'Unggah Galeri Klinik & Tindak Lanjut Usulan',
        detail:
          'Hanya Admin/Kabag yang dapat mengunggah atau menghapus foto Galeri Klinik serta menandai status dan membalas pesan Usulan & Kritikan masuk.',
      },
    ],
    ctaLabel: 'Buka Rekap & Slip',
    ctaRoute: 'rekap',
  },
  {
    id: 'faq',
    title: 'Tips & Pemecahan Masalah',
    subtitle: 'Solusi cepat kendala GPS, notifikasi, dan absen pulang',
    icon: HelpCircle,
    iconBg: '#ccfbf1',
    iconColor: '#0f766e',
    steps: [
      {
        heading: 'Lokasi GPS tidak terbaca / di luar radius',
        detail:
          'Pastikan izin Lokasi (GPS) aktif pada browser/HP dan berada di area terbuka sekitar klinik. Jika sinyal meleset, tunggu beberapa detik lalu tekan absen kembali.',
      },
      {
        heading: 'Lupa absen pulang pada shift sebelumnya',
        detail:
          'Jika lupa menekan Pulang, sistem akan menutup sesi secara otomatis sesuai batas kebijakan klinik atau segera hubungi Admin/Kabag untuk konfirmasi jam kerja.',
      },
      {
        heading: 'Tampilan aplikasi terasa lama / belum terbaru',
        detail:
          'Tutup lalu buka kembali aplikasi atau muat ulang halaman agar data jadwal, pengumuman, dan tanggal Hijriyah terbaru langsung tersinkronisasi.',
      },
    ],
    ctaLabel: 'Buka Galeri Klinik',
    ctaRoute: 'galeri',
  },
];

export function PanduanView({ me, onNavigate, onBack }: PanduanViewProps) {
  const admin = isAdmin(me);
  const [query, setQuery] = useState('');
  const [openIds, setOpenIds] = useState<string[]>(['absen', 'piket']);

  const visibleSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GUIDE_SECTIONS.filter((sec) => {
      if (sec.adminOnly && !admin) return false;
      if (!q) return true;
      if (sec.title.toLowerCase().includes(q) || sec.subtitle.toLowerCase().includes(q)) {
        return true;
      }
      return sec.steps.some(
        (s) => s.heading.toLowerCase().includes(q) || s.detail.toLowerCase().includes(q)
      );
    });
  }, [admin, query]);

  const toggleSection = (id: string) => {
    setOpenIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali ke Beranda"
          className="h-10 w-10 rounded-full flex items-center justify-center border cursor-pointer shrink-0"
          style={{
            backgroundColor: 'var(--ks-card)',
            borderColor: 'var(--ks-line)',
            color: 'var(--ks-ink)',
          }}
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight" style={{ color: 'var(--ks-ink)' }}>
            Panduan Aplikasi
          </h1>
          <p className="text-xs truncate" style={{ color: 'var(--ks-mut)' }}>
            Petunjuk lengkap Absensi Klinik Pratama Sidogiri
          </p>
        </div>
      </div>

      {/* Welcome Banner */}
      <div
        className="rounded-3xl p-5 text-white shadow-md relative overflow-hidden"
        style={{
          background: 'linear-gradient(135deg, #072e1c 0%, #0f6b3e 65%, #1c9658 100%)',
        }}
      >
        <div
          className="absolute -right-8 -top-8 h-32 w-32 rounded-full"
          style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}
        />
        <div className="relative z-10 flex items-start gap-3">
          <div
            className="h-12 w-12 rounded-2xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'rgba(255,255,255,0.16)' }}
          >
            <BookOpen className="h-6 w-6 text-white" />
          </div>
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-white/85">
              <Sparkles className="h-3 w-3" />
              Assalamu&apos;alaikum, {me.n}
            </div>
            <p className="mt-1 text-sm font-medium leading-relaxed text-white/95">
              Panduan ini membantu seluruh staf{admin ? ' serta Admin/Kabag' : ''} menggunakan
              absensi, jadwal piket, tanggal Hijriyah (WIS), pengumuman, dan fitur lainnya dengan
              mudah.
            </p>
          </div>
        </div>
      </div>

      {/* Quick Search */}
      <div className="relative">
        <Search
          className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          style={{ color: 'var(--ks-mut)' }}
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari topik panduan (mis. absen, hijriyah, slip)…"
          aria-label="Cari panduan aplikasi"
          className="w-full min-h-[44px] pl-10 pr-4 rounded-2xl border text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ks-accent)]/35"
          style={{
            backgroundColor: 'var(--ks-card)',
            borderColor: 'var(--ks-line)',
            color: 'var(--ks-ink)',
          }}
        />
      </div>

      {/* Quick Expand / Collapse Controls */}
      <div className="flex items-center justify-between text-xs px-1">
        <span style={{ color: 'var(--ks-mut)' }}>
          Menampilkan <strong style={{ color: 'var(--ks-ink)' }}>{visibleSections.length}</strong> topik
        </span>
        <button
          type="button"
          onClick={() =>
            setOpenIds(
              openIds.length === visibleSections.length ? [] : visibleSections.map((s) => s.id)
            )
          }
          className="font-semibold cursor-pointer"
          style={{ color: 'var(--ks-accent)' }}
        >
          {openIds.length === visibleSections.length ? 'Tutup semua' : 'Buka semua'}
        </button>
      </div>

      {/* Guide Accordions */}
      <div className="space-y-3">
        {visibleSections.length === 0 ? (
          <div
            className="rounded-2xl border p-6 text-center text-sm"
            style={{
              backgroundColor: 'var(--ks-card)',
              borderColor: 'var(--ks-line)',
              color: 'var(--ks-mut)',
            }}
          >
            Topik panduan &ldquo;{query}&rdquo; tidak ditemukan. Coba kata kunci lain seperti{' '}
            <strong>absen</strong>, <strong>piket</strong>, atau <strong>sidik jari</strong>.
          </div>
        ) : (
          visibleSections.map((sec) => {
            const Icon = sec.icon;
            const expanded = query.trim().length > 0 || openIds.includes(sec.id);
            return (
              <section
                key={sec.id}
                className="rounded-2xl border overflow-hidden shadow-sm"
                style={{
                  backgroundColor: 'var(--ks-card)',
                  borderColor: 'var(--ks-line)',
                }}
              >
                <button
                  type="button"
                  onClick={() => toggleSection(sec.id)}
                  aria-expanded={expanded}
                  className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="h-11 w-11 rounded-2xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: sec.iconBg, color: sec.iconColor }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div
                        className="text-sm font-bold leading-snug"
                        style={{ color: 'var(--ks-ink)' }}
                      >
                        {sec.title}
                      </div>
                      <div className="text-xs mt-0.5 truncate" style={{ color: 'var(--ks-mut)' }}>
                        {sec.subtitle}
                      </div>
                    </div>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                      expanded ? 'rotate-180' : ''
                    }`}
                    style={{ color: 'var(--ks-mut)' }}
                  />
                </button>

                {expanded && (
                  <div
                    className="px-4 pb-4 pt-3 border-t space-y-3"
                    style={{ borderColor: 'var(--ks-line)' }}
                  >
                    {sec.steps.map((step) => (
                      <div key={step.heading} className="space-y-0.5">
                        <div
                          className="text-xs sm:text-sm font-semibold"
                          style={{ color: 'var(--ks-ink)' }}
                        >
                          {step.heading}
                        </div>
                        <p
                          className="text-xs sm:text-[13px] leading-relaxed"
                          style={{ color: 'var(--ks-mut)' }}
                        >
                          {step.detail}
                        </p>
                      </div>
                    ))}

                    {sec.ctaLabel && sec.ctaRoute && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => onNavigate(sec.ctaRoute!)}
                          className="inline-flex items-center gap-1.5 px-3.5 min-h-[36px] rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-95 active:scale-[0.98]"
                          style={{ backgroundColor: 'var(--ks-accent)' }}
                        >
                          {sec.id === 'faq' && <Images className="h-3.5 w-3.5" />}
                          {sec.ctaLabel}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </section>
            );
          })
        )}
      </div>
    </div>
  );
}
