import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { FIXED_SHIFTS, SHIFT_UIDS, StaffMember } from '../data/clinicData';

interface StaffViewProps {
  staff: StaffMember[];
}

export function StaffView({ staff }: StaffViewProps) {
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('Semua');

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

  return (
    <section
      className="rounded-2xl border p-5 sm:p-6 shadow-sm"
      style={{
        backgroundColor: 'var(--ks-card)',
        borderColor: 'var(--ks-line)',
      }}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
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
            placeholder="Cari nama atau jabatan…"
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
              <th
                className="text-left py-2.5 px-2 text-xs font-semibold tracking-wider uppercase"
                style={{ color: 'var(--ks-mut)' }}
              >
                Nama
              </th>
              <th
                className="text-left py-2.5 px-2 text-xs font-semibold tracking-wider uppercase"
                style={{ color: 'var(--ks-mut)' }}
              >
                Jabatan
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={2} className="py-6 text-center text-sm" style={{ color: 'var(--ks-mut)' }}>
                  Tidak ada staf yang cocok dengan pencarian.
                </td>
              </tr>
            ) : (
              filtered.map((s) => {
                const isShift = SHIFT_UIDS.includes(s.uid);
                const fixed = FIXED_SHIFTS[s.uid];
                return (
                  <tr
                    key={s.uid}
                    className="border-b last:border-b-0"
                    style={{ borderColor: 'var(--ks-line)' }}
                  >
                    <td className="py-3 px-2 font-medium" style={{ color: 'var(--ks-ink)' }}>
                      {s.n}
                    </td>
                    <td className="py-3 px-2" style={{ color: 'var(--ks-mut)' }}>
                      <span>{s.r}</span>
                      {fixed ? (
                        <span className="text-xs"> · {fixed}</span>
                      ) : isShift ? (
                        <span className="text-xs"> · Shift</span>
                      ) : null}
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
