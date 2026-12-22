import { useEffect, useState } from 'react';
import { Ambulance, Car, Bike, Image as ImageIcon, X } from 'lucide-react';

export const TARIF_POSTER_SRC = '/assets/aistudio/Ketentuan_Tarif_Kendaraan_1x_3516d350.png';

const CATATAN_KETENTUAN: readonly string[] = [
  'Perhitungan biaya perjalanan luar kota untuk mobil berlaku satu arah (pergi) saja, belum termasuk perjalanan pulang.',
  'Biaya perjalanan pulang dihitung secara terpisah dengan ketentuan tarif yang sama.',
  'Biaya tol sebesar Rp100.000 – Rp150.000 untuk setiap perjalanan luar kota, disesuaikan dengan alamat tujuan.',
  'Biaya jasa sopir sebesar Rp50.000 sesuai ketentuan perjalanan.',
  'Tarif perjalanan dalam kota dan penggunaan motor disesuaikan dengan jarak serta kondisi perjalanan.',
  'Setiap penggunaan kendaraan wajib mendapatkan persetujuan dari pihak yang berwenang di Klinik Sidogiri.',
];

interface TarifKendaraanCardProps {
  compact?: boolean;
}

export function TarifKendaraanCard({ compact = false }: TarifKendaraanCardProps) {
  const [showPoster, setShowPoster] = useState(false);

  useEffect(() => {
    if (!showPoster) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowPoster(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showPoster]);

  return (
    <>
      <div
        className={compact ? 'rounded-2xl border p-5 shadow-sm' : 'rounded-xl border p-4 sm:p-5 md:col-span-2'}
        style={{
          backgroundColor: compact ? 'var(--ks-card)' : 'var(--ks-bg)',
          borderColor: 'var(--ks-line)',
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <h3
              className="font-display font-semibold text-xl leading-tight tracking-[0.02em]"
              style={{ color: 'var(--ks-accent)' }}
            >
              Ketentuan Tarif Penggunaan Kendaraan
            </h3>
            <p className="text-xs mt-1" style={{ color: 'var(--ks-mut)' }}>
              Tambahan informasi pelayanan ambulance &amp; kendaraan Klinik Pratama Sidogiri
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowPoster(true)}
            className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors hover:opacity-90"
            style={{
              backgroundColor: 'var(--ks-card)',
              borderColor: 'var(--ks-gold)',
              color: 'var(--ks-accent)',
            }}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            Lihat Poster Tarif
          </button>
        </div>

        <div className="space-y-3">
          {/* A. Mobil Luxio Hitam */}
          <div
            className="rounded-xl border overflow-hidden"
            style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
          >
            <div
              className="flex items-center gap-2.5 px-4 py-2.5 border-b"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--ks-gold) 12%, transparent)',
                borderColor: 'var(--ks-line)',
              }}
            >
              <Car className="h-4 w-4 shrink-0" style={{ color: 'var(--ks-accent)' }} />
              <span className="font-display font-semibold text-base tracking-[0.02em]" style={{ color: 'var(--ks-ink)' }}>
                A. Mobil Luxio Hitam
              </span>
            </div>
            <div className={`grid grid-cols-1 ${compact ? '' : 'sm:grid-cols-12'} divide-y divide-[var(--ks-line)] ${compact ? '' : 'sm:divide-y-0 sm:divide-x'}`}>
              <div className={`${compact ? '' : 'sm:col-span-7'} p-3.5 space-y-2`}>
                <div className="text-[11px] font-semibold tracking-[0.08em] uppercase" style={{ color: 'var(--ks-accent)' }}>
                  Perjalanan Luar Kota
                </div>
                <div className="flex justify-between gap-2 text-xs">
                  <span style={{ color: 'var(--ks-mut)' }}>BBM</span>
                  <span className="font-semibold tabular-nums text-right" style={{ color: 'var(--ks-ink)' }}>
                    1 liter / 11 KM
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-xs border-t border-dashed pt-2" style={{ borderColor: 'var(--ks-line)' }}>
                  <span style={{ color: 'var(--ks-mut)' }}>Jasa sopir</span>
                  <span className="font-semibold tabular-nums text-right" style={{ color: 'var(--ks-ink)' }}>
                    Rp50.000
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-xs border-t border-dashed pt-2" style={{ borderColor: 'var(--ks-line)' }}>
                  <span style={{ color: 'var(--ks-mut)' }}>Biaya tol</span>
                  <span className="text-right">
                    <span className="font-semibold tabular-nums block" style={{ color: 'var(--ks-ink)' }}>
                      Rp100.000 – Rp150.000
                    </span>
                    <span className="text-[11px]" style={{ color: 'var(--ks-mut)' }}>
                      sesuai alamat tujuan
                    </span>
                  </span>
                </div>
              </div>
              <div className={`${compact ? '' : 'sm:col-span-5'} p-3.5 flex flex-col justify-center`}>
                <div className="text-[11px] font-semibold tracking-[0.08em] uppercase" style={{ color: 'var(--ks-accent)' }}>
                  Perjalanan Dalam Kota
                </div>
                <div className="text-[11px] mt-1" style={{ color: 'var(--ks-mut)' }}>
                  Tarif
                </div>
                <div className="font-display font-semibold text-xl tabular-nums mt-0.5" style={{ color: 'var(--ks-accent)' }}>
                  Rp75.000 – Rp100.000
                </div>
              </div>
            </div>
          </div>

          {/* B. Mobil Ambulance */}
          <div
            className="rounded-xl border overflow-hidden"
            style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
          >
            <div
              className="flex items-center gap-2.5 px-4 py-2.5 border-b"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--ks-gold) 12%, transparent)',
                borderColor: 'var(--ks-line)',
              }}
            >
              <Ambulance className="h-4 w-4 shrink-0" style={{ color: 'var(--ks-accent)' }} />
              <span className="font-display font-semibold text-base tracking-[0.02em]" style={{ color: 'var(--ks-ink)' }}>
                B. Mobil Ambulance
              </span>
            </div>
            <div className={`grid grid-cols-1 ${compact ? '' : 'sm:grid-cols-12'} divide-y divide-[var(--ks-line)] ${compact ? '' : 'sm:divide-y-0 sm:divide-x'}`}>
              <div className={`${compact ? '' : 'sm:col-span-7'} p-3.5 space-y-2`}>
                <div className="text-[11px] font-semibold tracking-[0.08em] uppercase" style={{ color: 'var(--ks-accent)' }}>
                  Perjalanan Luar Kota
                </div>
                <div className="flex justify-between gap-2 text-xs">
                  <span style={{ color: 'var(--ks-mut)' }}>BBM</span>
                  <span className="font-semibold tabular-nums text-right" style={{ color: 'var(--ks-ink)' }}>
                    Rp4.000 / KM
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-xs border-t border-dashed pt-2" style={{ borderColor: 'var(--ks-line)' }}>
                  <span style={{ color: 'var(--ks-mut)' }}>Jasa sopir</span>
                  <span className="font-semibold tabular-nums text-right" style={{ color: 'var(--ks-ink)' }}>
                    Rp50.000
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-xs border-t border-dashed pt-2" style={{ borderColor: 'var(--ks-line)' }}>
                  <span style={{ color: 'var(--ks-mut)' }}>Biaya tol</span>
                  <span className="text-right">
                    <span className="font-semibold tabular-nums block" style={{ color: 'var(--ks-ink)' }}>
                      Rp100.000 – Rp150.000
                    </span>
                    <span className="text-[11px]" style={{ color: 'var(--ks-mut)' }}>
                      sesuai alamat tujuan
                    </span>
                  </span>
                </div>
              </div>
              <div className={`${compact ? '' : 'sm:col-span-5'} p-3.5 flex flex-col justify-center`}>
                <div className="text-[11px] font-semibold tracking-[0.08em] uppercase" style={{ color: 'var(--ks-accent)' }}>
                  Perjalanan Dalam Kota
                </div>
                <div className="text-[11px] mt-1" style={{ color: 'var(--ks-mut)' }}>
                  Tarif
                </div>
                <div className="font-display font-semibold text-xl tabular-nums mt-0.5" style={{ color: 'var(--ks-accent)' }}>
                  Rp75.000 – Rp100.000
                </div>
              </div>
            </div>
          </div>

          {/* C. Kendaraan Motor */}
          <div
            className="rounded-xl border overflow-hidden"
            style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
          >
            <div
              className="flex items-center justify-between gap-2 px-4 py-2.5 border-b"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--ks-gold) 12%, transparent)',
                borderColor: 'var(--ks-line)',
              }}
            >
              <div className="flex items-center gap-2.5">
                <Bike className="h-4 w-4 shrink-0" style={{ color: 'var(--ks-accent)' }} />
                <span className="font-display font-semibold text-base tracking-[0.02em]" style={{ color: 'var(--ks-ink)' }}>
                  C. Kendaraan Motor
                </span>
              </div>
              <span className="text-xs font-medium" style={{ color: 'var(--ks-accent)' }}>
                Vario 150
              </span>
            </div>
            <div className={`grid grid-cols-1 ${compact ? '' : 'sm:grid-cols-2'} divide-y divide-[var(--ks-line)] ${compact ? '' : 'sm:divide-y-0 sm:divide-x'}`}>
              <div className="p-3.5">
                <div className="text-[11px] font-semibold tracking-[0.08em] uppercase" style={{ color: 'var(--ks-accent)' }}>
                  Area Sidogiri
                </div>
                <div className="text-[11px] mt-1" style={{ color: 'var(--ks-mut)' }}>
                  Tarif
                </div>
                <div className="font-display font-semibold text-xl tabular-nums mt-0.5" style={{ color: 'var(--ks-accent)' }}>
                  Rp10.000 – Rp15.000
                </div>
              </div>
              <div className="p-3.5">
                <div className="text-[11px] font-semibold tracking-[0.08em] uppercase" style={{ color: 'var(--ks-accent)' }}>
                  Luar Area Sidogiri
                </div>
                <div className="text-[11px] mt-1" style={{ color: 'var(--ks-mut)' }}>
                  Tarif
                </div>
                <div className="font-display font-semibold text-xl tabular-nums mt-0.5" style={{ color: 'var(--ks-accent)' }}>
                  Rp25.000 – Rp30.000
                </div>
              </div>
            </div>
          </div>

          {/* D. Catatan dan Ketentuan */}
          <div
            className="rounded-xl border p-4"
            style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
          >
            <h4
              className="font-display font-semibold text-base tracking-[0.02em] mb-2.5"
              style={{ color: 'var(--ks-accent)' }}
            >
              D. Catatan dan Ketentuan
            </h4>
            <ol className={`grid grid-cols-1 ${compact ? '' : 'sm:grid-cols-2'} gap-x-5 gap-y-2 list-decimal list-inside text-xs leading-relaxed`} style={{ color: 'var(--ks-mut)' }}>
              {CATATAN_KETENTUAN.map((text, idx) => (
                <li key={idx}>{text}</li>
              ))}
            </ol>
          </div>
        </div>
      </div>

      {showPoster && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(12, 8, 20, 0.82)' }}
          onClick={() => setShowPoster(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Poster Ketentuan Tarif Penggunaan Kendaraan"
        >
          <div
            className="relative w-full max-w-2xl max-h-[90vh] rounded-2xl overflow-hidden border shadow-2xl flex flex-col"
            style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex items-center justify-between gap-3 px-4 py-3 border-b"
              style={{ borderColor: 'var(--ks-line)' }}
            >
              <span className="font-display font-semibold text-lg" style={{ color: 'var(--ks-accent)' }}>
                Ketentuan Tarif Penggunaan Kendaraan
              </span>
              <button
                type="button"
                onClick={() => setShowPoster(false)}
                aria-label="Tutup poster"
                className="h-9 w-9 rounded-lg border flex items-center justify-center cursor-pointer"
                style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-mut)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-y-auto p-3 flex justify-center bg-[var(--ks-bg)]">
              <img
                src={TARIF_POSTER_SRC}
                alt="Poster Ketentuan Tarif Penggunaan Kendaraan Klinik Pratama Sidogiri"
                className="w-full h-auto max-w-[680px] rounded-lg"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
