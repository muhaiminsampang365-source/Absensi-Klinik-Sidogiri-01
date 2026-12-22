import { FormEvent, useState } from 'react';
import { Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { ClinicServiceInfo, DaySchedule, PoliItem } from '../data/clinicData';
import { TarifKendaraanCard } from './TarifKendaraanCard';

interface JadwalPoliViewProps {
  schedule: DaySchedule[];
  serviceInfo: ClinicServiceInfo;
  scheduleRemoteEmpty: boolean;
  onSaveDay: (day: DaySchedule) => Promise<void>;
  onSaveServiceInfo: (info: ClinicServiceInfo) => Promise<void>;
  onSeedSchedule: () => Promise<void>;
}

export function JadwalPoliView({
  schedule,
  serviceInfo,
  scheduleRemoteEmpty,
  onSaveDay,
  onSaveServiceInfo,
  onSeedSchedule,
}: JadwalPoliViewProps) {
  const todayIndex = (new Date().getDay() + 6) % 7;

  const [isSeeding, setIsSeeding] = useState(false);

  const [editingDayId, setEditingDayId] = useState<string | null>(null);
  const [draftItems, setDraftItems] = useState<PoliItem[]>([]);
  const [draftCatatan, setDraftCatatan] = useState('');
  const [isSavingDay, setIsSavingDay] = useState(false);

  const [editingInfo, setEditingInfo] = useState(false);
  const [draftInfo, setDraftInfo] = useState<ClinicServiceInfo>(serviceInfo);
  const [isSavingInfo, setIsSavingInfo] = useState(false);

  const openEditDay = (day: DaySchedule) => {
    setEditingDayId(day.id);
    setDraftItems(day.items.map((it) => ({ ...it })));
    setDraftCatatan(day.catatan ?? '');
  };

  const closeEditDay = () => {
    setEditingDayId(null);
    setDraftItems([]);
    setDraftCatatan('');
  };

  const handleAddDraftItem = () => {
    setDraftItems((prev) => [...prev, { poli: '', dokter: '', jam: '' }]);
  };

  const handleUpdateDraftItem = (
    idx: number,
    field: keyof PoliItem,
    value: string
  ) => {
    setDraftItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  };

  const handleRemoveDraftItem = (idx: number) => {
    setDraftItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveDaySubmit = async (e: FormEvent, day: DaySchedule) => {
    e.preventDefault();
    const cleanedItems = draftItems
      .map((it) => ({
        poli: it.poli.trim(),
        dokter: it.dokter.trim(),
        jam: it.jam.trim(),
      }))
      .filter((it) => it.poli.length > 0);

    setIsSavingDay(true);
    try {
      await onSaveDay({
        id: day.id,
        hari: day.hari,
        order: day.order,
        items: cleanedItems,
        ...(draftCatatan.trim() ? { catatan: draftCatatan.trim() } : {}),
      });
      closeEditDay();
    } finally {
      setIsSavingDay(false);
    }
  };

  const openEditInfo = () => {
    setDraftInfo({ ...serviceInfo });
    setEditingInfo(true);
  };

  const handleSaveInfoSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsSavingInfo(true);
    try {
      await onSaveServiceInfo({
        judul: draftInfo.judul.trim() || 'Informasi Pelayanan',
        layanan: draftInfo.layanan.trim(),
        alamat: draftInfo.alamat.trim(),
        catatan: draftInfo.catatan.trim(),
      });
      setEditingInfo(false);
    } finally {
      setIsSavingInfo(false);
    }
  };

  const handleSeed = async () => {
    setIsSeeding(true);
    try {
      await onSeedSchedule();
    } finally {
      setIsSeeding(false);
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
          Jadwal Poli Klinik Pratama Sidogiri
        </h2>

        {scheduleRemoteEmpty && (
          <button
            type="button"
            onClick={handleSeed}
            disabled={isSeeding}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            style={{
              borderColor: 'var(--ks-gold)',
              color: 'var(--ks-accent)',
              backgroundColor: 'color-mix(in srgb, var(--ks-gold) 12%, transparent)',
            }}
          >
            <Upload className="h-3.5 w-3.5" />
            {isSeeding ? 'Menyimpan…' : 'Simpan Jadwal Awal ke Firebase'}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {schedule.map((day) => {
          const isToday = day.order === todayIndex;
          const isEditing = editingDayId === day.id;

          return (
            <div
              key={day.id}
              className="rounded-xl border p-4 transition-colors"
              style={{
                backgroundColor: 'var(--ks-bg)',
                borderColor: isToday || isEditing ? 'var(--ks-gold)' : 'var(--ks-line)',
                boxShadow: isToday ? '0 0 0 1px var(--ks-gold)' : undefined,
              }}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-baseline gap-2">
                  <h3
                    className="font-display font-semibold text-lg"
                    style={{ color: 'var(--ks-accent)' }}
                  >
                    {day.hari}
                  </h3>
                  {isToday && (
                    <span className="text-xs font-semibold" style={{ color: 'var(--ks-ok)' }}>
                      Hari ini
                    </span>
                  )}
                </div>

                {!isEditing ? (
                  <button
                    type="button"
                    onClick={() => openEditDay(day)}
                    aria-label={`Edit jadwal ${day.hari}`}
                    className="h-8 px-2.5 rounded-lg border inline-flex items-center gap-1 text-xs font-medium cursor-pointer"
                    style={{
                      borderColor: 'var(--ks-line)',
                      color: 'var(--ks-mut)',
                      backgroundColor: 'var(--ks-card)',
                    }}
                  >
                    <Pencil className="h-3 w-3" />
                    Edit
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={closeEditDay}
                    aria-label="Tutup editor jadwal"
                    className="h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer"
                    style={{ color: 'var(--ks-mut)' }}
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {isEditing ? (
                <form
                  onSubmit={(e) => void handleSaveDaySubmit(e, day)}
                  className="space-y-2.5 pt-1"
                >
                  {draftItems.map((it, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border p-2.5 space-y-2"
                      style={{
                        backgroundColor: 'var(--ks-card)',
                        borderColor: 'var(--ks-line)',
                      }}
                    >
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={it.poli}
                          onChange={(e) => handleUpdateDraftItem(idx, 'poli', e.target.value)}
                          placeholder="Nama poli (mis. Poli Gigi)"
                          className="flex-1 min-h-[38px] px-2.5 rounded-lg border text-xs"
                          style={{
                            backgroundColor: 'var(--ks-bg)',
                            borderColor: 'var(--ks-line)',
                            color: 'var(--ks-ink)',
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveDraftItem(idx)}
                          aria-label="Hapus poli"
                          className="h-[38px] w-[38px] shrink-0 rounded-lg border flex items-center justify-center cursor-pointer"
                          style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-err)' }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={it.dokter}
                          onChange={(e) => handleUpdateDraftItem(idx, 'dokter', e.target.value)}
                          placeholder="Nama dokter (opsional)"
                          className="min-h-[36px] px-2.5 rounded-lg border text-xs"
                          style={{
                            backgroundColor: 'var(--ks-bg)',
                            borderColor: 'var(--ks-line)',
                            color: 'var(--ks-ink)',
                          }}
                        />
                        <input
                          type="text"
                          value={it.jam}
                          onChange={(e) => handleUpdateDraftItem(idx, 'jam', e.target.value)}
                          placeholder="mis. 09.00–11.00 WIB"
                          className="min-h-[36px] px-2.5 rounded-lg border text-xs"
                          style={{
                            backgroundColor: 'var(--ks-bg)',
                            borderColor: 'var(--ks-line)',
                            color: 'var(--ks-ink)',
                          }}
                        />
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={handleAddDraftItem}
                    className="w-full min-h-[36px] rounded-lg border border-dashed text-xs font-medium flex items-center justify-center gap-1 cursor-pointer"
                    style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-accent)' }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah Poli
                  </button>

                  <div>
                    <label
                      className="block text-[11px] font-medium mb-1"
                      style={{ color: 'var(--ks-mut)' }}
                    >
                      Catatan hari (opsional)
                    </label>
                    <input
                      type="text"
                      value={draftCatatan}
                      onChange={(e) => setDraftCatatan(e.target.value)}
                      placeholder="mis. Semua poli libur kecuali UGD."
                      className="w-full min-h-[38px] px-2.5 rounded-lg border text-xs"
                      style={{
                        backgroundColor: 'var(--ks-card)',
                        borderColor: 'var(--ks-line)',
                        color: 'var(--ks-ink)',
                      }}
                    />
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={isSavingDay}
                      className="px-3.5 min-h-[38px] rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                      style={{ backgroundColor: 'var(--ks-accent)' }}
                    >
                      {isSavingDay ? 'Menyimpan…' : 'Simpan'}
                    </button>
                    <button
                      type="button"
                      onClick={closeEditDay}
                      className="px-3.5 min-h-[38px] rounded-lg border text-xs font-semibold cursor-pointer"
                      style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-mut)' }}
                    >
                      Batal
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  {day.items.length > 0 && (
                    <div>
                      {day.items.map((item, i) => (
                        <div
                          key={`${day.id}-${item.poli}-${i}`}
                          className="flex items-center justify-between gap-3 py-2 border-t border-dashed"
                          style={{ borderColor: 'var(--ks-line)' }}
                        >
                          <div className="min-w-0">
                            <div
                              className="text-sm font-semibold"
                              style={{ color: 'var(--ks-ink)' }}
                            >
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
                </>
              )}
            </div>
          );
        })}

        <div
          className="rounded-xl border border-dashed p-4 md:col-span-2"
          style={{
            backgroundColor: 'var(--ks-bg)',
            borderColor: editingInfo ? 'var(--ks-gold)' : 'var(--ks-line)',
          }}
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <h3
              className="font-display font-semibold text-lg"
              style={{ color: 'var(--ks-accent)' }}
            >
              {serviceInfo.judul}
            </h3>
            {!editingInfo ? (
              <button
                type="button"
                onClick={openEditInfo}
                className="h-8 px-2.5 rounded-lg border inline-flex items-center gap-1 text-xs font-medium cursor-pointer"
                style={{
                  borderColor: 'var(--ks-line)',
                  color: 'var(--ks-mut)',
                  backgroundColor: 'var(--ks-card)',
                }}
              >
                <Pencil className="h-3 w-3" />
                Edit
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setEditingInfo(false)}
                className="h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer"
                style={{ color: 'var(--ks-mut)' }}
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {editingInfo ? (
            <form onSubmit={(e) => void handleSaveInfoSubmit(e)} className="space-y-2.5 mt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={draftInfo.judul}
                  onChange={(e) => setDraftInfo((p) => ({ ...p, judul: e.target.value }))}
                  placeholder="Judul"
                  className="min-h-[40px] px-3 rounded-lg border text-xs"
                  style={{
                    backgroundColor: 'var(--ks-card)',
                    borderColor: 'var(--ks-line)',
                    color: 'var(--ks-ink)',
                  }}
                />
                <input
                  type="text"
                  value={draftInfo.layanan}
                  onChange={(e) => setDraftInfo((p) => ({ ...p, layanan: e.target.value }))}
                  placeholder="mis. Ambulance 24 Jam"
                  className="min-h-[40px] px-3 rounded-lg border text-xs"
                  style={{
                    backgroundColor: 'var(--ks-card)',
                    borderColor: 'var(--ks-line)',
                    color: 'var(--ks-ink)',
                  }}
                />
              </div>
              <input
                type="text"
                value={draftInfo.alamat}
                onChange={(e) => setDraftInfo((p) => ({ ...p, alamat: e.target.value }))}
                placeholder="Alamat klinik"
                className="w-full min-h-[40px] px-3 rounded-lg border text-xs"
                style={{
                  backgroundColor: 'var(--ks-card)',
                  borderColor: 'var(--ks-line)',
                  color: 'var(--ks-ink)',
                }}
              />
              <textarea
                value={draftInfo.catatan}
                onChange={(e) => setDraftInfo((p) => ({ ...p, catatan: e.target.value }))}
                rows={2}
                placeholder="Catatan pelayanan"
                className="w-full p-3 rounded-lg border text-xs resize-none"
                style={{
                  backgroundColor: 'var(--ks-card)',
                  borderColor: 'var(--ks-line)',
                  color: 'var(--ks-ink)',
                }}
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={isSavingInfo}
                  className="px-4 min-h-[38px] rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                  style={{ backgroundColor: 'var(--ks-accent)' }}
                >
                  {isSavingInfo ? 'Menyimpan…' : 'Simpan'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingInfo(false)}
                  className="px-4 min-h-[38px] rounded-lg border text-xs font-semibold cursor-pointer"
                  style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-mut)' }}
                >
                  Batal
                </button>
              </div>
            </form>
          ) : (
            <>
              <p className="text-sm font-semibold" style={{ color: 'var(--ks-ink)' }}>
                {serviceInfo.layanan}
              </p>
              <p className="text-xs leading-relaxed mt-1.5" style={{ color: 'var(--ks-mut)' }}>
                {serviceInfo.alamat}
              </p>
              <p className="text-xs leading-relaxed mt-1" style={{ color: 'var(--ks-mut)' }}>
                {serviceInfo.catatan}
              </p>
            </>
          )}
        </div>

        <TarifKendaraanCard />
      </div>
    </section>
  );
}
