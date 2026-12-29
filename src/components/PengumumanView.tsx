import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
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
import { AnnouncementHeroCard } from './AnnouncementArt';

type AnnouncementFilter = 'all' | AnnouncementPriority;

interface PengumumanViewProps {
  me: StaffMember;
  announcements: AnnouncementItem[];
  onSaveAnnouncement: (item: AnnouncementItem) => Promise<void>;
  onDeleteAnnouncement: (id: string) => Promise<void>;
  onBack: () => void;
}

const TWO_DAYS_MS = 48 * 60 * 60 * 1000;

export function PengumumanView({
  me,
  announcements,
  onSaveAnnouncement,
  onDeleteAnnouncement,
  onBack,
}: PengumumanViewProps) {
  const adminUser = isAdmin(me);
  const [formOpen, setFormOpen] = useState(false);
  const [filter, setFilter] = useState<AnnouncementFilter>('all');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [priority, setPriority] = useState<AnnouncementPriority>('normal');
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; isWarning: boolean } | null>(null);

  const nowMs = Date.now();

  const filtered = useMemo(() => {
    const sorted = [...announcements].sort((a, b) => b.createdAt - a.createdAt);
    if (filter === 'all') return sorted;
    return sorted.filter((a) => a.priority === filter);
  }, [announcements, filter]);

  const counts = useMemo(() => {
    let penting = 0;
    let normal = 0;
    for (const a of announcements) {
      if (a.priority === 'penting') penting += 1;
      else normal += 1;
    }
    return { all: announcements.length, penting, normal };
  }, [announcements]);

  const featuredItem = filtered[0] ?? null;
  const archiveItems = filtered.slice(1);

  const previewItem: AnnouncementItem = {
    id: 'preview',
    title: title.trim() || 'Judul Pengumuman Baru',
    body: body.trim() || 'Pratinjau isi pengumuman resmi untuk seluruh staf Klinik Pratama Sidogiri.',
    priority,
    authorName: me.n,
    authorUid: me.uid,
    createdAt: nowMs,
  };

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
      setFilter('all');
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

  const handleCopyArchive = async (item: AnnouncementItem) => {
    const formatted = `${item.title}\n\n${item.body}\n\n— ${item.authorName} · Klinik Pratama Sidogiri`;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 2000);
    } catch {
      setCopiedId(null);
    }
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali"
            className="h-11 w-11 rounded-full flex items-center justify-center border cursor-pointer shrink-0"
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
            <p className="text-xs truncate" style={{ color: 'var(--ks-mut)' }}>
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
            className="min-h-[40px] px-4 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
            style={{ backgroundColor: '#1b4e5f' }}
          >
            <Plus className="h-4 w-4" />
            Buat Baru
          </button>
        )}
      </div>

      {/* Admin Compose Form + Live Card Preview */}
      {adminUser && formOpen && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-3xl border p-5 shadow-sm space-y-4"
          style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="text-sm font-bold" style={{ color: 'var(--ks-ink)' }}>
              Tulis Pengumuman Baru
            </div>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="text-xs font-semibold cursor-pointer"
              style={{ color: 'var(--ks-mut)' }}
            >
              Tutup
            </button>
          </div>

          <input
            type="text"
            maxLength={80}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Judul pengumuman"
            className="w-full min-h-[44px] px-3.5 rounded-xl border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1b4e5f]/30"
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
              className="w-full p-3.5 rounded-xl border text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#1b4e5f]/30"
              style={{
                backgroundColor: 'var(--ks-bg)',
                borderColor: 'var(--ks-line)',
                color: 'var(--ks-ink)',
              }}
            />
            <div className="text-[11px] text-right tabular-nums mt-1" style={{ color: 'var(--ks-mut)' }}>
              {body.length}/300
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(['normal', 'penting'] as const).map((p) => {
              const active = priority === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className="min-h-[38px] px-4 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
                  style={{
                    backgroundColor: active
                      ? p === 'penting'
                        ? '#921921'
                        : '#1b4e5f'
                      : 'transparent',
                    borderColor: active
                      ? p === 'penting'
                        ? '#921921'
                        : '#1b4e5f'
                      : 'var(--ks-line)',
                    color: active ? '#ffffff' : 'var(--ks-ink)',
                  }}
                >
                  {p === 'penting' ? 'Pengumuman Penting' : 'Pengumuman Biasa'}
                </button>
              );
            })}
          </div>

          {(title.trim() || body.trim()) && (
            <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--ks-line)' }}>
              <div className="text-xs font-semibold" style={{ color: 'var(--ks-mut)' }}>
                Pratinjau Tampilan Staf
              </div>
              <AnnouncementHeroCard item={previewItem} isNew showActions={false} />
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={busy}
              className="flex-1 min-h-[44px] rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60 whitespace-nowrap"
              style={{ backgroundColor: priority === 'penting' ? '#921921' : '#1b4e5f' }}
            >
              {busy ? 'Menerbitkan…' : 'Terbitkan Pengumuman'}
            </button>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap"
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
          className="flex items-start gap-2 rounded-2xl border p-3.5 text-xs leading-relaxed"
          style={{
            backgroundColor: feedback.isWarning
              ? 'color-mix(in srgb, var(--ks-warn) 12%, var(--ks-card))'
              : 'color-mix(in srgb, var(--ks-ok) 12%, var(--ks-card))',
            borderColor: feedback.isWarning
              ? 'color-mix(in srgb, var(--ks-warn) 35%, transparent)'
              : 'color-mix(in srgb, var(--ks-ok) 35%, transparent)',
            color: feedback.isWarning ? 'var(--ks-warn)' : 'var(--ks-ok)',
          }}
        >
          {feedback.isWarning ? (
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Segmented Filter Tabs */}
      {announcements.length > 0 && (
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl border"
          style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
        >
          {(
            [
              { id: 'all', label: `Semua (${counts.all})` },
              { id: 'penting', label: `Penting (${counts.penting})` },
              { id: 'normal', label: `Biasa (${counts.normal})` },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className="min-h-[36px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap tabular-nums transition-colors"
                style={{
                  backgroundColor: active
                    ? tab.id === 'penting'
                      ? '#921921'
                      : '#1b4e5f'
                    : 'transparent',
                  color: active ? '#ffffff' : 'var(--ks-mut)',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      {filtered.length === 0 ? (
        <div
          className="rounded-3xl border px-6 py-10 text-center space-y-2.5"
          style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
        >
          <div
            className="h-12 w-12 mx-auto rounded-full flex items-center justify-center"
            style={{ backgroundColor: 'var(--ks-bg)', color: 'var(--ks-mut)' }}
          >
            <Megaphone className="h-6 w-6" />
          </div>
          <div className="text-sm font-bold" style={{ color: 'var(--ks-ink)' }}>
            {announcements.length === 0
              ? 'Belum ada pengumuman'
              : 'Tidak ada pengumuman pada kategori ini'}
          </div>
          <p className="text-xs max-w-xs mx-auto leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
            {adminUser && announcements.length === 0
              ? 'Tekan tombol Buat Baru untuk menerbitkan informasi resmi ke seluruh staf.'
              : 'Informasi terbaru dari Admin & Kabag akan tampil di halaman ini.'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Featured Latest Announcement Card */}
          {featuredItem && (
            <AnnouncementHeroCard
              item={featuredItem}
              isNew={nowMs - featuredItem.createdAt < TWO_DAYS_MS}
              canDelete={adminUser}
              busy={busy}
              onDelete={(id) => void handleDelete(id)}
            />
          )}

          {/* Hairline-divided Archive List */}
          {archiveItems.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-xs font-semibold px-1" style={{ color: 'var(--ks-mut)' }}>
                Pengumuman Sebelumnya
              </h2>
              <div
                className="rounded-3xl border overflow-hidden divide-y"
                style={{
                  backgroundColor: 'var(--ks-card)',
                  borderColor: 'var(--ks-line)',
                }}
              >
                {archiveItems.map((item) => {
                  const isImportant = item.priority === 'penting';
                  const isCopied = copiedId === item.id;
                  return (
                    <article
                      key={item.id}
                      className="p-5 space-y-2.5"
                      style={{ borderColor: 'var(--ks-line)' }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] tabular-nums">
                            {isImportant && (
                              <>
                                <span className="font-bold" style={{ color: '#b3262e' }}>
                                  Penting
                                </span>
                                <span aria-hidden="true" style={{ color: 'var(--ks-mut)' }}>
                                  ·
                                </span>
                              </>
                            )}
                            <span style={{ color: 'var(--ks-mut)' }}>
                              {formatShortDateTimeId(item.createdAt)}
                            </span>
                            <span aria-hidden="true" style={{ color: 'var(--ks-mut)' }}>
                              ·
                            </span>
                            <span style={{ color: 'var(--ks-mut)' }}>
                              {item.authorName}
                            </span>
                          </div>

                          <h3
                            className="text-base font-bold leading-snug"
                            style={{ color: 'var(--ks-ink)', textWrap: 'balance' }}
                          >
                            {item.title}
                          </h3>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleCopyArchive(item)}
                            aria-label="Salin pengumuman"
                            className="h-9 w-9 rounded-full border flex items-center justify-center cursor-pointer transition-colors hover:opacity-80"
                            style={{
                              borderColor: 'var(--ks-line)',
                              color: isCopied ? 'var(--ks-ok)' : 'var(--ks-mut)',
                            }}
                          >
                            {isCopied ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                          {adminUser && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDelete(item.id)}
                              aria-label="Hapus pengumuman"
                              className="h-9 w-9 rounded-full border flex items-center justify-center cursor-pointer disabled:opacity-50 transition-colors hover:opacity-80"
                              style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-err)' }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <p
                        className="text-sm leading-relaxed whitespace-pre-line"
                        style={{ color: 'var(--ks-ink)' }}
                      >
                        {item.body}
                      </p>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
