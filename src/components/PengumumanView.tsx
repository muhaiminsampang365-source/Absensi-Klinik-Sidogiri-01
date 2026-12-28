import { FormEvent, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Megaphone,
  Plus,
  Trash2,
} from 'lucide-react';
import { StaffMember, isAdmin } from '../data/clinicData';
import {
  AnnouncementItem,
  AnnouncementPriority,
  formatShortDateTimeId,
} from '../data/communityData';

interface PengumumanViewProps {
  me: StaffMember;
  announcements: AnnouncementItem[];
  onSaveAnnouncement: (item: AnnouncementItem) => Promise<void>;
  onDeleteAnnouncement: (id: string) => Promise<void>;
  onBack: () => void;
}

export function PengumumanView({
  me,
  announcements,
  onSaveAnnouncement,
  onDeleteAnnouncement,
  onBack,
}: PengumumanViewProps) {
  const adminUser = isAdmin(me);
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [priority, setPriority] = useState<AnnouncementPriority>('normal');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; isWarning: boolean } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminUser || busy) return;
    if (!title.trim() || !body.trim()) {
      setFeedback({ text: 'Judul dan isi pengumuman wajib diisi.', isWarning: true });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      await onSaveAnnouncement({
        id: `ann_${Date.now()}`,
        title: title.trim().slice(0, 80),
        body: body.trim().slice(0, 300),
        priority,
        authorName: me.n,
        authorUid: me.uid,
        createdAt: Date.now(),
      });
      setTitle('');
      setBody('');
      setPriority('normal');
      setFormOpen(false);
      setFeedback({ text: 'Pengumuman berhasil dipublikasikan.', isWarning: false });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal menyimpan pengumuman.',
        isWarning: true,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!adminUser || busy) return;
    setBusy(true);
    try {
      await onDeleteAnnouncement(id);
      setFeedback({ text: 'Pengumuman berhasil dihapus.', isWarning: false });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal menghapus pengumuman.',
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
              Pengumuman
            </h1>
            <p className="text-xs" style={{ color: 'var(--ks-mut)' }}>
              {adminUser
                ? 'Admin & Kabag dapat menerbitkan informasi'
                : 'Informasi resmi dari Admin & Kabag'}
            </p>
          </div>
        </div>

        {adminUser && !formOpen && (
          <button
            type="button"
            onClick={() => {
              setFormOpen(true);
              setFeedback(null);
            }}
            className="h-10 px-3.5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            style={{ backgroundColor: '#1b4e5f' }}
          >
            <Plus className="h-4 w-4" />
            Buat
          </button>
        )}
      </div>

      {adminUser && formOpen && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-2xl border p-4 shadow-sm space-y-3"
          style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
        >
          <div className="text-sm font-bold" style={{ color: 'var(--ks-ink)' }}>
            Tulis Pengumuman Baru
          </div>
          <input
            type="text"
            maxLength={80}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Judul pengumuman"
            className="w-full min-h-[42px] px-3 rounded-xl border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1b4e5f]/30"
            style={{
              backgroundColor: 'var(--ks-bg)',
              borderColor: 'var(--ks-line)',
              color: 'var(--ks-ink)',
            }}
          />
          <div>
            <textarea
              rows={4}
              maxLength={300}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Isi pengumuman untuk seluruh staf Klinik Pratama Sidogiri..."
              className="w-full p-3 rounded-xl border text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#1b4e5f]/30"
              style={{
                backgroundColor: 'var(--ks-bg)',
                borderColor: 'var(--ks-line)',
                color: 'var(--ks-ink)',
              }}
            />
            <div className="text-[11px] text-right tabular-nums" style={{ color: 'var(--ks-mut)' }}>
              {body.length}/300
            </div>
          </div>
          <div className="flex items-center gap-2">
            {(['normal', 'penting'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriority(p)}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor:
                    priority === p
                      ? p === 'penting'
                        ? '#dc2626'
                        : '#1b4e5f'
                      : 'transparent',
                  borderColor:
                    priority === p
                      ? p === 'penting'
                        ? '#dc2626'
                        : '#1b4e5f'
                      : 'var(--ks-line)',
                  color: priority === p ? '#ffffff' : 'var(--ks-ink)',
                }}
              >
                {p === 'penting' ? 'Penting' : 'Biasa'}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={busy}
              className="flex-1 min-h-[42px] rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
              style={{ backgroundColor: '#1b4e5f' }}
            >
              {busy ? 'Menerbitkan…' : 'Terbitkan Pengumuman'}
            </button>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 min-h-[42px] rounded-xl border text-xs font-semibold cursor-pointer"
              style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-mut)' }}
            >
              Batal
            </button>
          </div>
        </form>
      )}

      {feedback && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl p-3 text-xs leading-relaxed"
          style={{
            backgroundColor: feedback.isWarning
              ? 'color-mix(in srgb, var(--ks-warn) 14%, var(--ks-card))'
              : 'color-mix(in srgb, var(--ks-ok) 14%, var(--ks-card))',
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

      {announcements.length === 0 ? (
        <div
          className="rounded-2xl border p-8 text-center space-y-2"
          style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
        >
          <Megaphone className="h-8 w-8 mx-auto opacity-40" style={{ color: 'var(--ks-mut)' }} />
          <div className="text-sm font-semibold" style={{ color: 'var(--ks-ink)' }}>
            Belum ada pengumuman
          </div>
          <p className="text-xs" style={{ color: 'var(--ks-mut)' }}>
            {adminUser
              ? 'Tekan tombol Buat untuk memberikan pengumuman ke seluruh staf.'
              : 'Informasi terbaru dari Admin & Kabag akan tampil di halaman ini.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {announcements.map((item) => {
            const isImportant = item.priority === 'penting';
            return (
              <article
                key={item.id}
                className="rounded-2xl border p-4 shadow-sm space-y-2"
                style={{
                  backgroundColor: 'var(--ks-card)',
                  borderColor: 'var(--ks-line)',
                  borderLeftWidth: '5px',
                  borderLeftColor: isImportant ? '#dc2626' : '#1b4e5f',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-sm sm:text-base font-bold" style={{ color: 'var(--ks-ink)' }}>
                        {item.title}
                      </h2>
                      {isImportant && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#fee2e2] text-[#b91c1c]">
                          PENTING
                        </span>
                      )}
                    </div>
                  </div>
                  {adminUser && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDelete(item.id)}
                      aria-label="Hapus pengumuman"
                      className="h-8 w-8 rounded-lg border flex items-center justify-center cursor-pointer shrink-0 disabled:opacity-50"
                      style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-err)' }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-line" style={{ color: 'var(--ks-ink)' }}>
                  {item.body}
                </p>
                <div className="text-[11px] flex flex-wrap items-center justify-between gap-1 pt-1" style={{ color: 'var(--ks-mut)' }}>
                  <span>Oleh {item.authorName}</span>
                  <span className="tabular-nums">{formatShortDateTimeId(item.createdAt)}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
