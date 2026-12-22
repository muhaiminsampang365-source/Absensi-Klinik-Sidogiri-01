import { JADWAL_POLI } from '../data/clinicData';

export function JadwalPoliView() {
  const todayIndex = (new Date().getDay() + 6) % 7;

  return (
    <section
      className="rounded-2xl border p-5 sm:p-6 shadow-sm"
      style={{
        backgroundColor: 'var(--ks-card)',
        borderColor: 'var(--ks-line)',
      }}
    >
      <h2
        className="font-display font-semibold text-2xl leading-tight tracking-[0.02em] mb-4"
        style={{ color: 'var(--ks-accent)' }}
      >
        Jadwal Poli Klinik Pratama Sidogiri
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {JADWAL_POLI.map((day, idx) => {
          const isToday = idx === todayIndex;
          return (
            <div
              key={day.hari}
              className="rounded-xl border p-4 transition-colors"
              style={{
                backgroundColor: 'var(--ks-bg)',
                borderColor: isToday ? 'var(--ks-gold)' : 'var(--ks-line)',
                boxShadow: isToday ? '0 0 0 1px var(--ks-gold)' : undefined,
              }}
            >
              <div className="flex items-baseline justify-between gap-2 mb-2">
                <h3
                  className="font-display font-semibold text-lg"
                  style={{ color: 'var(--ks-accent)' }}
                >
                  {day.hari}
                </h3>
                {isToday && (
                  <span
                    className="text-xs font-semibold"
                    style={{ color: 'var(--ks-ok)' }}
                  >
                    Hari ini
                  </span>
                )}
              </div>

              {day.items.length > 0 && (
                <div>
                  {day.items.map((item) => (
                    <div
                      key={`${day.hari}-${item.poli}`}
                      className="flex items-center justify-between gap-3 py-2 border-t border-dashed"
                      style={{ borderColor: 'var(--ks-line)' }}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold" style={{ color: 'var(--ks-ink)' }}>
                          {item.poli}
                        </div>
                        {item.dokter && (
                          <div className="text-xs mt-0.5" style={{ color: 'var(--ks-mut)' }}>
                            {item.dokter}
                          </div>
                        )}
                      </div>
                      <span
                        className="text-xs sm:text-sm font-semibold text-right tabular-nums whitespace-nowrap shrink-0"
                        style={{ color: 'var(--ks-accent)' }}
                      >
                        {item.jam}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {day.catatan && (
                <p className="text-xs leading-relaxed mt-1" style={{ color: 'var(--ks-mut)' }}>
                  {day.catatan}
                </p>
              )}
            </div>
          );
        })}

        <div
          className="rounded-xl border border-dashed p-4 md:col-span-2"
          style={{
            backgroundColor: 'var(--ks-bg)',
            borderColor: 'var(--ks-line)',
          }}
        >
          <h3
            className="font-display font-semibold text-lg mb-1.5"
            style={{ color: 'var(--ks-accent)' }}
          >
            Informasi Pelayanan
          </h3>
          <p className="text-sm font-semibold" style={{ color: 'var(--ks-ink)' }}>
            Ambulance 24 Jam
          </p>
          <p className="text-xs leading-relaxed mt-1.5" style={{ color: 'var(--ks-mut)' }}>
            Alamat: Jalan Asrama Putra Pondok Pesantren Sidogiri RT 2 RW 2 Kraton Pasuruan.
          </p>
          <p className="text-xs leading-relaxed mt-1" style={{ color: 'var(--ks-mut)' }}>
            Catatan: Pelayanan Spesialis Kulit menyesuaikan ketersediaan dokter spesialis. Harap konfirmasi terlebih dahulu.
          </p>
        </div>
      </div>
    </section>
  );
}
