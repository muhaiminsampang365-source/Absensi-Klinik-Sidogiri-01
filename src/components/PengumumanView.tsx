import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Megaphone,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { StaffMember, isAdmin } from '../data/clinicData';
import {
  AnnouncementItem,
  AnnouncementPriority,
  AnnouncementTheme,
  formatShortDateTimeId,
  isAnnouncementExpired,
} from '../data/communityData';
import {
  ANNOUNCEMENT_THEMES,
  AnnouncementHeroCard,
} from './AnnouncementArt';

const DEFAULT_GREETING = "Assalamu'alaikum Wr. Wb.";
const THEME_ORDER: AnnouncementTheme[] = ['teal', 'emerald', 'crimson', 'gold'];

type AnnouncementFilter = 'all' | AnnouncementPriority;

interface PengumumanViewProps {
  me: StaffMember;
  announcements: AnnouncementItem[];
  onSaveAnnouncement: (item: AnnouncementItem) => Promise<void>;
  onDeleteAnnouncement: (id: string) => Promise<void>;
  onBack: () => void;
}

const TWO_DAYS_MS = 48 * 60 * 60 * 1000;
type ExpiryPreset = 'none' | '1d' | '3d' | '7d' | '30d' | 'custom';

function toDateTimeLocalValue(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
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
  const [editingItem, setEditingItem] = useState<AnnouncementItem | null>(null);
  const [filter, setFilter] = useState<AnnouncementFilter>('all');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [priority, setPriority] = useState<AnnouncementPriority>('normal');
  const [theme, setTheme] = useState<AnnouncementTheme>('teal');
  const [refNumber, setRefNumber] = useState('');
  const [greeting, setGreeting] = useState(DEFAULT_GREETING);
  const [expiryPreset, setExpiryPreset] = useState<ExpiryPreset>('none');
  const [customExpiry, setCustomExpiry] = useState('');
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; isWarning: boolean } | null>(null);

  const nowMs = Date.now();

  const activeAnnouncements = useMemo(
    () => announcements.filter((a) => !isAnnouncementExpired(a, nowMs)),
    [announcements, nowMs]
  );

  const expiredAnnouncements = useMemo(
    () =>
      announcements
        .filter((a) => isAnnouncementExpired(a, nowMs))
        .sort((a, b) => (b.expiresAt ?? b.createdAt) - (a.expiresAt ?? a.createdAt)),
    [announcements, nowMs]
  );

  const filtered = useMemo(() => {
    const sorted = [...activeAnnouncements].sort((a, b) => b.createdAt - a.createdAt);
    if (filter === 'all') return sorted;
    return sorted.filter((a) => a.priority === filter);
  }, [activeAnnouncements, filter]);

  const counts = useMemo(() => {
    let penting = 0;
    let normal = 0;
    for (const a of activeAnnouncements) {
      if (a.priority === 'penting') penting += 1;
      else normal += 1;
    }
    return { all: activeAnnouncements.length, penting, normal };
  }, [activeAnnouncements]);

  const featuredItem = filtered[0] ?? null;
  const archiveItems = filtered.slice(1);

  const resolveExpiresAt = (): number | undefined => {
    const base = Date.now();
    if (expiryPreset === '1d') return base + 24 * 60 * 60 * 1000;
    if (expiryPreset === '3d') return base + 3 * 24 * 60 * 60 * 1000;
    if (expiryPreset === '7d') return base + 7 * 24 * 60 * 60 * 1000;
    if (expiryPreset === '30d') return base + 30 * 24 * 60 * 60 * 1000;
    if (expiryPreset === 'custom' && customExpiry) {
      const parsed = new Date(customExpiry).getTime();
      return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
    }
    return undefined;
  };

  const resetForm = () => {
    setEditingItem(null);
    setTitle('');
    setBody('');
    setPriority('normal');
    setTheme('teal');
    setRefNumber('');
    setGreeting(DEFAULT_GREETING);
    setExpiryPreset('none');
    setCustomExpiry('');
  };

  const handleStartEdit = (item: AnnouncementItem) => {
    if (!adminUser) return;
    setEditingItem(item);
    setTitle(item.title);
    setBody(item.body);
    setPriority(item.priority);
    setTheme(item.theme ?? (item.priority === 'penting' ? 'crimson' : 'teal'));
    setRefNumber(item.refNumber ?? '');
    setGreeting(item.greeting !== undefined ? item.greeting : DEFAULT_GREETING);
    if (item.expiresAt && item.expiresAt > 0) {
      setExpiryPreset('custom');
      setCustomExpiry(toDateTimeLocalValue(item.expiresAt));
    } else {
      setExpiryPreset('none');
      setCustomExpiry('');
    }
    setFeedback(null);
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const previewItem: AnnouncementItem = {
    id: editingItem?.id ?? 'preview',
    title: title.trim() || 'Judul Pengumuman Baru',
    body: body.trim() || 'Pratinjau isi pengumuman resmi untuk seluruh staf Klinik Pratama Sidogiri.',
    priority,
    theme,
    refNumber: refNumber.trim() || undefined,
    greeting: greeting.trim(),
    authorName: editingItem?.authorName ?? me.n,
    authorUid: editingItem?.authorUid ?? me.uid,
    createdAt: editingItem?.createdAt ?? nowMs,
    updatedAt: editingItem ? nowMs : undefined,
    expiresAt: resolveExpiresAt(),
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
      const expiresAt = resolveExpiresAt();
      const saveTs = Date.now();
      await onSaveAnnouncement({
        id: editingItem ? editingItem.id : `ann_${saveTs}`,
        title: title.trim().slice(0, 80),
        body: body.trim().slice(0, 300),
        priority,
        theme,
        ...(refNumber.trim() ? { refNumber: refNumber.trim().slice(0, 40) } : {}),
        ...(greeting.trim() ? { greeting: greeting.trim().slice(0, 50) } : { greeting: '' }),
        authorName: editingItem ? editingItem.authorName : me.n,
        authorUid: editingItem ? editingItem.authorUid : me.uid,
        createdAt: editingItem ? editingItem.createdAt : saveTs,
        ...(editingItem ? { updatedAt: saveTs } : {}),
        ...(expiresAt ? { expiresAt } : {}),
      });
      const wasEdit = Boolean(editingItem);
      resetForm();
      setFilter('all');
      setFormOpen(false);
      setFeedback({
        text: wasEdit
          ? 'Pengumuman berhasil diperbarui.'
          : 'Pengumuman berhasil dipublikasikan.',
        isWarning: false,
      });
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
              resetForm();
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

      {/* Admin Compose / Edit Form + Live Card Preview */}
      {adminUser && formOpen && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-3xl border p-5 shadow-sm space-y-4"
          style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="text-sm font-bold" style={{ color: 'var(--ks-ink)' }}>
              {editingItem ? 'Edit Pengumuman' : 'Tulis Pengumuman Baru'}
            </div>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                resetForm();
              }}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--ks-mut)' }}>
                Nomor Surat (opsional)
              </label>
              <input
                type="text"
                maxLength={40}
                value={refNumber}
                onChange={(e) => setRefNumber(e.target.value)}
                placeholder="mis. 012/KS/2026"
                className="w-full min-h-[40px] px-3 rounded-xl border text-xs font-medium tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1b4e5f]/30"
                style={{
                  backgroundColor: 'var(--ks-bg)',
                  borderColor: 'var(--ks-line)',
                  color: 'var(--ks-ink)',
                }}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--ks-mut)' }}>
                Salam Pembuka (opsional)
              </label>
              <input
                type="text"
                maxLength={50}
                value={greeting}
                onChange={(e) => setGreeting(e.target.value)}
                placeholder="Assalamu'alaikum Wr. Wb."
                className="w-full min-h-[40px] px-3 rounded-xl border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#1b4e5f]/30"
                style={{
                  backgroundColor: 'var(--ks-bg)',
                  borderColor: 'var(--ks-line)',
                  color: 'var(--ks-ink)',
                }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['normal', 'penting'] as const).map((p) => {
              const active = priority === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setPriority(p);
                    if (p === 'penting' && theme === 'teal') setTheme('crimson');
                    if (p === 'normal' && theme === 'crimson') setTheme('teal');
                  }}
                  className="min-h-[38px] px-4 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
                  style={{
                    backgroundColor: active
                      ? p === 'penting'
                        ? '#8d1a22'
                        : '#1b4e5f'
                      : 'transparent',
                    borderColor: active
                      ? p === 'penting'
                        ? '#8d1a22'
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

          <div className="space-y-2">
            <div className="text-[11px] font-semibold" style={{ color: 'var(--ks-mut)' }}>
              Tema Kartu Elegan
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {THEME_ORDER.map((id) => {
                const meta = ANNOUNCEMENT_THEMES[id];
                const active = theme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTheme(id)}
                    className="flex items-center gap-2 min-h-[40px] px-2.5 rounded-xl border text-left text-[11px] font-semibold cursor-pointer transition-all"
                    style={{
                      borderColor: active ? meta.solid : 'var(--ks-line)',
                      backgroundColor: active ? meta.tintBg : 'transparent',
                      color: active ? 'var(--ks-ink)' : 'var(--ks-mut)',
                    }}
                  >
                    <span
                      className="h-5 w-5 rounded-full shrink-0 ring-2 ring-white shadow-sm"
                      style={{ background: meta.gradient }}
                    />
                    <span className="truncate">{meta.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: 'var(--ks-mut)' }}>
              <Clock className="h-3.5 w-3.5" />
              <span>Batas Waktu Tampil / Hapus Otomatis (opsional)</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'none', label: 'Tanpa Batas' },
                  { id: '1d', label: '1 Hari' },
                  { id: '3d', label: '3 Hari' },
                  { id: '7d', label: '7 Hari' },
                  { id: '30d', label: '30 Hari' },
                  { id: 'custom', label: 'Atur Tanggal' },
                ] as const
              ).map((opt) => {
                const active = expiryPreset === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setExpiryPreset(opt.id);
                      if (opt.id === 'custom' && !customExpiry) {
                        setCustomExpiry(toDateTimeLocalValue(Date.now() + 3 * 24 * 60 * 60 * 1000));
                      }
                    }}
                    className="min-h-[34px] px-3 rounded-xl border text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors"
                    style={{
                      backgroundColor: active ? '#1b4e5f' : 'transparent',
                      borderColor: active ? '#1b4e5f' : 'var(--ks-line)',
                      color: active ? '#ffffff' : 'var(--ks-ink)',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            {expiryPreset === 'custom' && (
              <input
                type="datetime-local"
                value={customExpiry}
                onChange={(e) => setCustomExpiry(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border text-xs font-medium tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1b4e5f]/30"
                style={{
                  backgroundColor: 'var(--ks-bg)',
                  borderColor: 'var(--ks-line)',
                  color: 'var(--ks-ink)',
                }}
              />
            )}
          </div>

          <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--ks-line)' }}>
            <div className="text-xs font-semibold" style={{ color: 'var(--ks-mut)' }}>
              Pratinjau Kartu Surat Edaran
            </div>
            <AnnouncementHeroCard item={previewItem} isNew showActions={false} />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={busy}
              className="flex-1 min-h-[44px] rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60 whitespace-nowrap"
              style={{ backgroundColor: ANNOUNCEMENT_THEMES[theme].solid }}
            >
              {busy
                ? 'Menyimpan…'
                : editingItem
                  ? 'Simpan Perubahan'
                  : 'Terbitkan Pengumuman'}
            </button>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                resetForm();
              }}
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
              canEdit={adminUser}
              canDelete={adminUser}
              busy={busy}
              onEdit={handleStartEdit}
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
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleStartEdit(item)}
                                aria-label="Edit pengumuman"
                                className="h-9 w-9 rounded-full border flex items-center justify-center cursor-pointer disabled:opacity-50 transition-colors hover:opacity-80"
                                style={{ borderColor: 'var(--ks-line)', color: '#1b4e5f' }}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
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
                            </>
                          )}
                        </div>
                      </div>

                      {item.expiresAt && item.expiresAt > 0 && (
                        <div className="text-[11px] font-medium tabular-nums" style={{ color: 'var(--ks-mut)' }}>
                          Tayang s/d {formatShortDateTimeId(item.expiresAt)}
                        </div>
                      )}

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

          {/* Expired announcements visible ONLY to Admin / Kabag */}
          {adminUser && expiredAnnouncements.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-xs font-semibold px-1" style={{ color: 'var(--ks-warn)' }}>
                Pengumuman Berakhir ({expiredAnnouncements.length}) — Hanya terlihat oleh Admin &amp; Kabag
              </h2>
              <div
                className="rounded-3xl border overflow-hidden divide-y opacity-90"
                style={{
                  backgroundColor: 'var(--ks-card)',
                  borderColor: 'var(--ks-line)',
                }}
              >
                {expiredAnnouncements.map((item) => (
                  <article key={item.id} className="p-4 space-y-1.5" style={{ borderColor: 'var(--ks-line)' }}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold tabular-nums" style={{ color: 'var(--ks-warn)' }}>
                          Berakhir {item.expiresAt ? formatShortDateTimeId(item.expiresAt) : ''}
                        </div>
                        <h3 className="text-sm font-bold truncate" style={{ color: 'var(--ks-ink)' }}>
                          {item.title}
                        </h3>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleStartEdit(item)}
                          aria-label="Edit atau perpanjang pengumuman"
                          className="h-8 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                          style={{ borderColor: 'var(--ks-line)', color: '#1b4e5f' }}
                        >
                          <Pencil className="h-3 w-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDelete(item.id)}
                          aria-label="Hapus pengumuman"
                          className="h-8 w-8 rounded-lg border flex items-center justify-center cursor-pointer"
                          style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-err)' }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs line-clamp-2" style={{ color: 'var(--ks-mut)' }}>
                      {item.body}
                    </p>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
