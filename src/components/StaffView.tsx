import { FormEvent, useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import {
  ROLE_OPTIONS,
  ShiftKey,
  StaffMember,
  formatRupiah,
  getBisyarahRate,
  getFixedShift,
  isAdmin,
  isPetugasStaff,
  isShiftStaff,
} from '../data/clinicData';
import { AvatarMap } from '../utils/mediaStorage';
import { StaffAvatar } from './StaffAvatar';

type ScheduleType = 'reguler' | 'nurse' | 'petugas' | 'Sopir Pagi' | 'Sopir Sore';

interface StaffViewProps {
  staff: StaffMember[];
  currentUser: StaffMember;
  staffRemoteEmpty: boolean;
  avatars?: AvatarMap;
  onSaveStaff: (member: StaffMember) => Promise<void>;
  onDeleteStaff: (uid: string) => Promise<void>;
  onSeedStaff: () => Promise<void>;
}

function getScheduleType(member: StaffMember): ScheduleType {
  const fixed = getFixedShift(member);
  if (fixed === 'Sopir Pagi' || fixed === 'Sopir Sore') return fixed;
  if (isShiftStaff(member)) {
    return isPetugasStaff(member) ? 'petugas' : 'nurse';
  }
  return 'reguler';
}

function getScheduleLabel(member: StaffMember): string | null {
  const fixed = getFixedShift(member);
  if (fixed) return fixed;
  if (isShiftStaff(member)) {
    return isPetugasStaff(member) ? 'Shift Petugas' : 'Shift Perawat';
  }
  return null;
}

export function StaffView({
  staff,
  currentUser,
  staffRemoteEmpty,
  avatars,
  onSaveStaff,
  onDeleteStaff,
  onSeedStaff,
}: StaffViewProps) {
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('Semua');
  const [isSeeding, setIsSeeding] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [uidInput, setUidInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [roleInput, setRoleInput] = useState<string>(ROLE_OPTIONS[0]);
  const [scheduleType, setScheduleType] = useState<ScheduleType>('reguler');
  const [adminFlag, setAdminFlag] = useState(false);
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [deletingUid, setDeletingUid] = useState<string | null>(null);

  const roles = useMemo(() => {
    const unique = Array.from(new Set(staff.map((s) => s.r)));
    return ['Semua', ...unique];
  }, [staff]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return staff.filter((member) => {
      const matchRole = roleFilter === 'Semua' || member.r === roleFilter;
      const matchQuery =
        !q ||
        member.n.toLowerCase().includes(q) ||
        member.r.toLowerCase().includes(q) ||
        member.uid.includes(q);
      return matchRole && matchQuery;
    });
  }, [staff, query, roleFilter]);

  const openAddForm = () => {
    setEditingUid(null);
    setUidInput('');
    setNameInput('');
    setRoleInput(ROLE_OPTIONS[0]);
    setScheduleType('reguler');
    setAdminFlag(false);
    setFormError('');
    setFormOpen(true);
  };

  const openEditForm = (member: StaffMember) => {
    setEditingUid(member.uid);
    setUidInput(member.uid);
    setNameInput(member.n);
    setRoleInput(member.r);
    setScheduleType(getScheduleType(member));
    setAdminFlag(isAdmin(member));
    setFormError('');
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingUid(null);
    setFormError('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const uid = uidInput.trim();
    const name = nameInput.trim();
    const role = roleInput.trim();

    if (!uid || !/^[0-9A-Za-z_-]{3,32}$/.test(uid)) {
      setFormError('User ID minimal 3 karakter (angka/huruf).');
      return;
    }
    if (!name) {
      setFormError('Nama lengkap wajib diisi.');
      return;
    }
    if (!editingUid && staff.some((s) => s.uid === uid)) {
      setFormError('User ID sudah terdaftar.');
      return;
    }

    const existing = editingUid ? staff.find((s) => s.uid === editingUid) : undefined;
    const maxOrder = staff.reduce((acc, s) => Math.max(acc, s.order ?? s.id), 0);

    const isFixed = scheduleType === 'Sopir Pagi' || scheduleType === 'Sopir Sore';
    const isSh = scheduleType !== 'reguler';

    const payload: StaffMember = {
      id: existing?.id ?? maxOrder + 1,
      uid,
      n: name,
      r: role,
      order: existing?.order ?? maxOrder + 1,
      isAdmin: adminFlag,
      isShift: isSh,
      ...(isFixed ? { fixedShift: scheduleType as ShiftKey } : {}),
      ...(isSh && !isFixed ? { shiftGroup: scheduleType } : {}),
      ...(existing?.aliasUid ? { aliasUid: existing.aliasUid } : {}),
    };

    setIsSaving(true);
    setFormError('');
    try {
      await onSaveStaff(payload);
      closeForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data staf.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (uid: string) => {
    if (confirmDeleteUid !== uid) {
      setConfirmDeleteUid(uid);
      window.setTimeout(() => {
        setConfirmDeleteUid((prev) => (prev === uid ? null : prev));
      }, 4000);
      return;
    }
    setDeletingUid(uid);
    try {
      await onDeleteStaff(uid);
    } finally {
      setDeletingUid(null);
      setConfirmDeleteUid(null);
    }
  };

  const handleSeed = async () => {
    setIsSeeding(true);
    try {
      await onSeedStaff();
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
        <div>
          <h2
            className="font-display font-semibold text-2xl leading-tight tracking-[0.02em]"
            style={{ color: 'var(--ks-accent)' }}
          >
            Daftar Staf
          </h2>
          <span className="text-xs tabular-nums" style={{ color: 'var(--ks-mut)' }}>
            {filtered.length} dari {staff.length} personel
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {staffRemoteEmpty && (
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
              {isSeeding ? 'Menyimpan…' : 'Simpan Data Awal ke Firebase'}
            </button>
          )}
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl text-xs font-semibold text-white transition-opacity hover:opacity-95 cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'var(--ks-accent)' }}
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Staf
          </button>
        </div>
      </div>

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="mb-5 rounded-xl border p-4 space-y-3"
          style={{
            backgroundColor: 'var(--ks-bg)',
            borderColor: 'var(--ks-gold)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <h3
              className="font-display font-semibold text-lg"
              style={{ color: 'var(--ks-accent)' }}
            >
              {editingUid ? 'Edit Staf' : 'Tambah Staf Baru'}
            </h3>
            <button
              type="button"
              onClick={closeForm}
              aria-label="Tutup form"
              className="h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer"
              style={{ color: 'var(--ks-mut)' }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ks-mut)' }}>
                Nama lengkap
              </label>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="mis. dr. Nama"
                className="w-full min-h-[42px] px-3 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ks-accent)]/35"
                style={{
                  backgroundColor: 'var(--ks-card)',
                  borderColor: 'var(--ks-line)',
                  color: 'var(--ks-ink)',
                }}
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ks-mut)' }}>
                User ID (untuk login)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={uidInput}
                disabled={Boolean(editingUid)}
                onChange={(e) => setUidInput(e.target.value)}
                placeholder="mis. 14450001"
                className="w-full min-h-[42px] px-3 rounded-xl border text-sm tabular-nums disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[var(--ks-accent)]/35"
                style={{
                  backgroundColor: 'var(--ks-card)',
                  borderColor: 'var(--ks-line)',
                  color: 'var(--ks-ink)',
                }}
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ks-mut)' }}>
                Jabatan
              </label>
              <select
                value={roleInput}
                onChange={(e) => setRoleInput(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ks-accent)]/35"
                style={{
                  backgroundColor: 'var(--ks-card)',
                  borderColor: 'var(--ks-line)',
                  color: 'var(--ks-ink)',
                }}
              >
                {Array.from(new Set([...ROLE_OPTIONS, roleInput])).map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ks-mut)' }}>
                Pola Jadwal
              </label>
              <select
                value={scheduleType}
                onChange={(e) => setScheduleType(e.target.value as ScheduleType)}
                className="w-full min-h-[42px] px-3 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ks-accent)]/35"
                style={{
                  backgroundColor: 'var(--ks-card)',
                  borderColor: 'var(--ks-line)',
                  color: 'var(--ks-ink)',
                }}
              >
                <option value="reguler">Reguler (tepat waktu &le; 08.00)</option>
                <option value="nurse">Shift Perawat (Pagi/Siang/Malam)</option>
                <option value="petugas">Shift Petugas (Pagi/Sore 8 jam · Malam 10 jam)</option>
                <option value="Sopir Pagi">Sopir Pagi (07.00–15.00 · 8 jam)</option>
                <option value="Sopir Sore">Sopir Sore (15.00–23.00 · 8 jam)</option>
              </select>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer select-none" style={{ color: 'var(--ks-ink)' }}>
            <input
              type="checkbox"
              checked={adminFlag}
              onChange={(e) => setAdminFlag(e.target.checked)}
              className="h-4 w-4 accent-[var(--ks-accent)]"
            />
            Akses Admin (bisa lihat Jadwal Poli, Staf &amp; Rekap)
          </label>

          {formError && (
            <p className="text-xs font-medium" style={{ color: 'var(--ks-err)' }}>
              {formError}
            </p>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 min-h-[40px] rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
              style={{ backgroundColor: 'var(--ks-accent)' }}
            >
              {isSaving ? 'Menyimpan…' : editingUid ? 'Simpan Perubahan' : 'Simpan ke Firebase'}
            </button>
            <button
              type="button"
              onClick={closeForm}
              className="px-4 min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer"
              style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-mut)' }}
            >
              Batal
            </button>
          </div>
        </form>
      )}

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
            placeholder="Cari nama, jabatan, atau user ID…"
            aria-label="Cari staf"
            className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ks-accent)]/35"
            style={{
              backgroundColor: 'var(--ks-bg)',
              borderColor: 'var(--ks-line)',
              color: 'var(--ks-ink)',
            }}
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          aria-label="Filter jabatan"
          className="sm:w-52 min-h-[42px] px-3.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ks-accent)]/35"
          style={{
            backgroundColor: 'var(--ks-bg)',
            borderColor: 'var(--ks-line)',
            color: 'var(--ks-ink)',
          }}
        >
          {roles.map((r) => (
            <option key={r} value={r}>
              {r === 'Semua' ? 'Semua Jabatan' : r}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b" style={{ borderColor: 'var(--ks-line)' }}>
              <th className="text-left py-2.5 px-2 text-xs font-semibold tracking-wider uppercase" style={{ color: 'var(--ks-mut)' }}>
                Nama
              </th>
              <th className="text-left py-2.5 px-2 text-xs font-semibold tracking-wider uppercase" style={{ color: 'var(--ks-mut)' }}>
                Jabatan
              </th>
              <th className="text-right py-2.5 px-2 text-xs font-semibold tracking-wider uppercase whitespace-nowrap" style={{ color: 'var(--ks-mut)' }}>
                Bisyarah / Hadir
              </th>
              <th className="text-right py-2.5 px-2 text-xs font-semibold tracking-wider uppercase" style={{ color: 'var(--ks-mut)' }}>
                Aksi
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-6 text-center text-sm" style={{ color: 'var(--ks-mut)' }}>
                  Tidak ada staf yang cocok dengan pencarian.
                </td>
              </tr>
            ) : (
              filtered.map((s) => {
                const schedLabel = getScheduleLabel(s);
                const rate = getBisyarahRate(s.uid, s.n);
                const isSelf = s.uid === currentUser.uid;
                const confirming = confirmDeleteUid === s.uid;
                return (
                  <tr
                    key={s.uid}
                    className="border-b last:border-b-0"
                    style={{ borderColor: 'var(--ks-line)' }}
                  >
                    <td className="py-3 px-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <StaffAvatar
                          name={s.n}
                          photoUrl={avatars?.[s.uid]}
                          sizeClass="h-9 w-9"
                          textClass="text-xs"
                        />
                        <div className="min-w-0">
                          <div className="font-medium truncate" style={{ color: 'var(--ks-ink)' }}>
                            {s.n}
                          </div>
                          <div className="text-xs tabular-nums" style={{ color: 'var(--ks-mut)' }}>
                            ID {s.uid}
                            {isAdmin(s) && ' · Admin'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-2" style={{ color: 'var(--ks-mut)' }}>
                      <span>{s.r}</span>
                      {schedLabel && <span className="text-xs"> · {schedLabel}</span>}
                    </td>
                    <td
                      className="py-3 px-2 text-right whitespace-nowrap tabular-nums text-xs sm:text-sm font-semibold"
                      style={{ color: rate > 0 ? 'var(--ks-accent)' : 'var(--ks-mut)' }}
                    >
                      {rate > 0 ? formatRupiah(rate) : '—'}
                    </td>
                    <td className="py-3 px-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditForm(s)}
                          aria-label={`Edit ${s.n}`}
                          className="h-9 w-9 rounded-lg border flex items-center justify-center cursor-pointer transition-colors hover:bg-[var(--ks-bg)]"
                          style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-accent)' }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {!isSelf && (
                          <button
                            type="button"
                            onClick={() => void handleDelete(s.uid)}
                            disabled={deletingUid === s.uid}
                            aria-label={`Hapus ${s.n}`}
                            className="min-h-[36px] px-2.5 rounded-lg border flex items-center justify-center gap-1 text-xs font-semibold cursor-pointer transition-colors disabled:opacity-50"
                            style={{
                              borderColor: confirming ? 'var(--ks-err)' : 'var(--ks-line)',
                              color: confirming ? 'var(--ks-err)' : 'var(--ks-mut)',
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            {confirming && <span>Hapus?</span>}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
