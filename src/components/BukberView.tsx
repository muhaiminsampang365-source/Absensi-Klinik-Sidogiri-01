import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  Edit3,
  MapPin,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { StaffMember, isAdmin } from '../data/clinicData';
import { BukberInfo, BukberRsvp, BukberStatus } from '../data/communityData';

interface BukberViewProps {
  me: StaffMember;
  info: BukberInfo;
  rsvps: BukberRsvp[];
  onSaveInfo: (info: BukberInfo) => Promise<void>;
  onSaveRsvp: (rsvp: BukberRsvp) => Promise<void>;
  onBack: () => void;
}

export function BukberView({
  me,
  info,
  rsvps,
  onSaveInfo,
  onSaveRsvp,
  onBack,
}: BukberViewProps) {
  const adminUser = isAdmin(me);
  const myRsvp = useMemo(() => rsvps.find((r) => r.uid === me.uid), [rsvps, me.uid]);

  const [editOpen, setEditOpen] = useState(false);
  const [title, setTitle] = useState(info.title);
  const [dateLabel, setDateLabel] = useState(info.dateLabel);
  const [timeLabel, setTimeLabel] = useState(info.timeLabel);
  const [location, setLocation] = useState(info.location);
  const [note, setNote] = useState(info.note);

  const [status, setStatus] = useState<BukberStatus>(myRsvp?.status ?? 'hadir');
  const [guests, setGuests] = useState<number>(myRsvp?.guests ?? 1);
  const [rsvpNote, setRsvpNote] = useState<string>(myRsvp?.note ?? '');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; isWarning: boolean } | null>(null);

  const stats = useMemo(() => {
    const attending = rsvps.filter((r) => r.status === 'hadir');
    const notAttending = rsvps.filter((r) => r.status === 'tidak_hadir');
    const totalPortions = attending.reduce((sum, r) => sum + (r.guests || 1), 0);
    return {
      attendingCount: attending.length,
      notAttendingCount: notAttending.length,
      totalPortions,
    };
  }, [rsvps]);

  const handleSaveInfo = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminUser || busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      await onSaveInfo({
        title: title.trim() || info.title,
        dateLabel: dateLabel.trim() || info.dateLabel,
        timeLabel: timeLabel.trim() || info.timeLabel,
        location: location.trim() || info.location,
        note: note.trim(),
        updatedAt: Date.now(),
        updatedBy: me.n,
      });
      setEditOpen(false);
      setFeedback({ text: 'Info acara Bukber Ramadhan berhasil diperbarui.', isWarning: false });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal menyimpan info acara.',
        isWarning: true,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRsvp = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      await onSaveRsvp({
        uid: me.uid,
        name: me.n,
        role: me.r,
        status,
        guests: status === 'hadir' ? Math.max(1, Math.min(10, guests)) : 1,
        note: rsvpNote.trim().slice(0, 200),
        updatedAt: Date.now(),
      });
      setFeedback({
        text:
          status === 'hadir'
            ? 'Konfirmasi kehadiran Bukber Ramadhan tersimpan. Jazakallah khair!'
            : 'Konfirmasi berhalangan hadir telah tercatat.',
        isWarning: false,
      });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal menyimpan konfirmasi kehadiran.',
        isWarning: true,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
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
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight truncate" style={{ color: 'var(--ks-ink)' }}>
              Bukber Ramadhan
            </h1>
            <p className="text-xs" style={{ color: 'var(--ks-mut)' }}>
              Jadwal &amp; konfirmasi kehadiran keluarga klinik
            </p>
          </div>
        </div>
        {adminUser && !editOpen && (
          <button
            type="button"
            onClick={() => {
              setTitle(info.title);
              setDateLabel(info.dateLabel);
              setTimeLabel(info.timeLabel);
              setLocation(info.location);
              setNote(info.note);
              setEditOpen(true);
            }}
            className="h-10 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--ks-card)',
              borderColor: 'var(--ks-line)',
              color: 'var(--ks-ink)',
            }}
          >
            <Edit3 className="h-3.5 w-3.5" />
            Atur
          </button>
        )}
      </div>

      {/* Info Banner */}
      <div
        className="rounded-2xl p-5 text-white shadow-md space-y-3"
        style={{ background: 'linear-gradient(135deg, #14532d 0%, #166534 55%, #1b4e5f 100%)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/80">
              <UtensilsCrossed className="h-3.5 w-3.5" />
              Undangan Buka Bersama
            </div>
            <h2 className="mt-1 text-lg font-bold leading-snug">{info.title}</h2>
          </div>
        </div>
        <div className="space-y-1.5 text-xs text-white/95">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#bbf7d0]" />
            <span>{info.dateLabel}</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="h-3.5 w-3.5 shrink-0 text-[#bbf7d0]" />
            <span>{info.timeLabel}</span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#bbf7d0]" />
            <span>{info.location}</span>
          </div>
        </div>
        {info.note && <p className="text-xs text-white/85 leading-relaxed">{info.note}</p>}
      </div>

      {adminUser && editOpen && (
        <form
          onSubmit={(e) => void handleSaveInfo(e)}
          className="rounded-2xl border p-4 shadow-sm space-y-2.5"
          style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
        >
          <div className="text-sm font-bold" style={{ color: 'var(--ks-ink)' }}>
            Edit Informasi Acara Bukber
          </div>
          <input
            type="text"
            maxLength={80}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Judul acara"
            className="w-full min-h-[40px] px-3 rounded-xl border text-xs font-semibold"
            style={{ backgroundColor: 'var(--ks-bg)', borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
          />
          <input
            type="text"
            maxLength={80}
            value={dateLabel}
            onChange={(e) => setDateLabel(e.target.value)}
            placeholder="Hari & Tanggal (contoh: Sabtu, 14 Maret 2027)"
            className="w-full min-h-[40px] px-3 rounded-xl border text-xs"
            style={{ backgroundColor: 'var(--ks-bg)', borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              maxLength={60}
              value={timeLabel}
              onChange={(e) => setTimeLabel(e.target.value)}
              placeholder="Jam mulai"
              className="w-full min-h-[40px] px-3 rounded-xl border text-xs"
              style={{ backgroundColor: 'var(--ks-bg)', borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
            />
            <input
              type="text"
              maxLength={100}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Lokasi acara"
              className="w-full min-h-[40px] px-3 rounded-xl border text-xs"
              style={{ backgroundColor: 'var(--ks-bg)', borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
            />
          </div>
          <textarea
            rows={2}
            maxLength={250}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Catatan tambahan"
            className="w-full p-2.5 rounded-xl border text-xs"
            style={{ backgroundColor: 'var(--ks-bg)', borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="flex-1 min-h-[40px] rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
              style={{ backgroundColor: '#1b4e5f' }}
            >
              Simpan Info
            </button>
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="px-4 min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer"
              style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-mut)' }}
            >
              Batal
            </button>
          </div>
        </form>
      )}

      {/* Summary Counters */}
      <div className="grid grid-cols-3 gap-2.5">
        <div
          className="rounded-2xl border p-3 text-center"
          style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
        >
          <div className="text-xl font-bold tabular-nums" style={{ color: '#15803d' }}>
            {stats.attendingCount}
          </div>
          <div className="text-[11px]" style={{ color: 'var(--ks-mut)' }}>
            Hadir
          </div>
        </div>
        <div
          className="rounded-2xl border p-3 text-center"
          style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
        >
          <div className="text-xl font-bold tabular-nums" style={{ color: '#1b4e5f' }}>
            {stats.totalPortions}
          </div>
          <div className="text-[11px]" style={{ color: 'var(--ks-mut)' }}>
            Total Porsi
          </div>
        </div>
        <div
          className="rounded-2xl border p-3 text-center"
          style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
        >
          <div className="text-xl font-bold tabular-nums" style={{ color: 'var(--ks-warn)' }}>
            {stats.notAttendingCount}
          </div>
          <div className="text-[11px]" style={{ color: 'var(--ks-mut)' }}>
            Berhalangan
          </div>
        </div>
      </div>

      {/* RSVP Form */}
      <form
        onSubmit={(e) => void handleSaveRsvp(e)}
        className="rounded-2xl border p-4 shadow-sm space-y-3"
        style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold" style={{ color: 'var(--ks-ink)' }}>
            Konfirmasi Kehadiran Anda
          </h2>
          {myRsvp && (
            <span
              className="px-2 py-0.5 rounded-md text-[10px] font-bold"
              style={{
                backgroundColor: myRsvp.status === 'hadir' ? '#dcfce7' : '#fef3c7',
                color: myRsvp.status === 'hadir' ? '#15803d' : '#b45309',
              }}
            >
              {myRsvp.status === 'hadir' ? `Hadir (${myRsvp.guests} porsi)` : 'Berhalangan'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setStatus('hadir')}
            className="min-h-[42px] rounded-xl border text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: status === 'hadir' ? '#15803d' : 'transparent',
              borderColor: status === 'hadir' ? '#15803d' : 'var(--ks-line)',
              color: status === 'hadir' ? '#ffffff' : 'var(--ks-ink)',
            }}
          >
            InsyaAllah Hadir
          </button>
          <button
            type="button"
            onClick={() => setStatus('tidak_hadir')}
            className="min-h-[42px] rounded-xl border text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: status === 'tidak_hadir' ? '#d97706' : 'transparent',
              borderColor: status === 'tidak_hadir' ? '#d97706' : 'var(--ks-line)',
              color: status === 'tidak_hadir' ? '#ffffff' : 'var(--ks-ink)',
            }}
          >
            Berhalangan
          </button>
        </div>

        {status === 'hadir' && (
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="bukber-guests" className="text-xs font-medium" style={{ color: 'var(--ks-ink)' }}>
              Jumlah Orang / Porsi
            </label>
            <input
              id="bukber-guests"
              type="number"
              min={1}
              max={10}
              value={guests}
              onChange={(e) => setGuests(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
              className="w-20 min-h-[38px] px-2.5 rounded-xl border text-sm font-bold text-center tabular-nums"
              style={{
                backgroundColor: 'var(--ks-bg)',
                borderColor: 'var(--ks-line)',
                color: 'var(--ks-ink)',
              }}
            />
          </div>
        )}

        <input
          type="text"
          maxLength={200}
          value={rsvpNote}
          onChange={(e) => setRsvpNote(e.target.value)}
          placeholder="Catatan (opsional, mis. hadir bersama keluarga / izin jaga)"
          className="w-full min-h-[40px] px-3 rounded-xl border text-xs"
          style={{
            backgroundColor: 'var(--ks-bg)',
            borderColor: 'var(--ks-line)',
            color: 'var(--ks-ink)',
          }}
        />

        <button
          type="submit"
          disabled={busy}
          className="w-full min-h-[44px] rounded-xl text-sm font-semibold text-white cursor-pointer disabled:opacity-60"
          style={{ backgroundColor: '#1b4e5f' }}
        >
          {busy ? 'Menyimpan…' : myRsvp ? 'Perbarui Konfirmasi' : 'Simpan Konfirmasi'}
        </button>

        {feedback && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl p-3 text-xs leading-relaxed"
            style={{
              backgroundColor: feedback.isWarning
                ? 'color-mix(in srgb, var(--ks-warn) 14%, transparent)'
                : 'color-mix(in srgb, var(--ks-ok) 14%, transparent)',
              color: feedback.isWarning ? 'var(--ks-warn)' : 'var(--ks-ok)',
            }}
          >
            {feedback.isWarning ? (
              <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </form>

      {/* Admin attendee list */}
      {adminUser && (
        <div
          className="rounded-2xl border p-4 shadow-sm space-y-2.5"
          style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
        >
          <div className="flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--ks-ink)' }}>
            <Users className="h-4 w-4" style={{ color: '#1b4e5f' }} />
            Daftar Konfirmasi ({rsvps.length})
          </div>
          {rsvps.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--ks-mut)' }}>
              Belum ada staf yang mengisi konfirmasi.
            </p>
          ) : (
            <ul className="divide-y" style={{ borderColor: 'var(--ks-line)' }}>
              {rsvps.map((r) => (
                <li
                  key={r.uid}
                  className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-2 text-xs"
                  style={{ borderColor: 'var(--ks-line)' }}
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate" style={{ color: 'var(--ks-ink)' }}>
                      {r.name}
                    </div>
                    <div style={{ color: 'var(--ks-mut)' }}>
                      {r.role}
                      {r.note ? ` · ${r.note}` : ''}
                    </div>
                  </div>
                  <span
                    className="px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0"
                    style={{
                      backgroundColor: r.status === 'hadir' ? '#dcfce7' : '#fef3c7',
                      color: r.status === 'hadir' ? '#15803d' : '#b45309',
                    }}
                  >
                    {r.status === 'hadir' ? `Hadir · ${r.guests}` : 'Tidak hadir'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
