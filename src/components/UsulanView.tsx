import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  CheckCircle2,
  MessageSquarePlus,
  Send,
} from 'lucide-react';
import { StaffMember, isAdmin } from '../data/clinicData';
import {
  SuggestionCategory,
  SuggestionItem,
  SuggestionStatus,
  formatShortDateTimeId,
} from '../data/communityData';

interface UsulanViewProps {
  me: StaffMember;
  suggestions: SuggestionItem[];
  onSaveSuggestion: (item: SuggestionItem) => Promise<void>;
  onBack: () => void;
}

const CATEGORIES: readonly SuggestionCategory[] = ['Usulan', 'Kritikan', 'Apresiasi'];

export function UsulanView({
  me,
  suggestions,
  onSaveSuggestion,
  onBack,
}: UsulanViewProps) {
  const adminUser = isAdmin(me);
  const [category, setCategory] = useState<SuggestionCategory>('Usulan');
  const [message, setMessage] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; isWarning: boolean } | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [statusFilter, setStatusFilter] = useState<'all' | SuggestionStatus>('all');

  const newCount = useMemo(
    () => suggestions.filter((s) => s.status === 'baru').length,
    [suggestions]
  );

  const visibleItems = useMemo(() => {
    const base = adminUser
      ? suggestions
      : suggestions.filter((s) => s.uid === me.uid);
    if (!adminUser || statusFilter === 'all') return base;
    return base.filter((s) => s.status === statusFilter);
  }, [suggestions, adminUser, me.uid, statusFilter]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (message.trim().length < 5) {
      setFeedback({ text: 'Tuliskan usulan atau kritikan minimal 5 karakter.', isWarning: true });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      await onSaveSuggestion({
        id: `usl_${Date.now()}`,
        uid: me.uid,
        name: me.n,
        role: me.r,
        category,
        message: message.trim().slice(0, 300),
        anonymous,
        status: 'baru',
        createdAt: Date.now(),
      });
      setMessage('');
      setAnonymous(false);
      setFeedback({
        text: 'Terima kasih! Masukan Anda sudah terkirim ke Admin & Kabag.',
        isWarning: false,
      });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal mengirim masukan.',
        isWarning: true,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateStatus = async (item: SuggestionItem, nextStatus: SuggestionStatus) => {
    if (!adminUser || busy) return;
    setBusy(true);
    try {
      const replyText = (replyDrafts[item.id] ?? item.reply ?? '').trim().slice(0, 160);
      await onSaveSuggestion({
        ...item,
        status: nextStatus,
        reply: replyText || undefined,
      });
      setFeedback({ text: 'Status / tanggapan berhasil disimpan.', isWarning: false });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal memperbarui status.',
        isWarning: true,
      });
    } finally {
      setBusy(false);
    }
  };

  const statusBadge = (st: SuggestionStatus) => {
    if (st === 'ditindaklanjuti') {
      return { bg: '#dcfce7', color: '#15803d', label: 'Ditindaklanjuti' };
    }
    if (st === 'dibaca') {
      return { bg: '#dbeafe', color: '#1d4ed8', label: 'Dibaca' };
    }
    return { bg: '#fef3c7', color: '#b45309', label: 'Baru' };
  };

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center gap-3">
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
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--ks-ink)' }}>
            Usulan &amp; Kritikan
          </h1>
          <p className="text-xs" style={{ color: 'var(--ks-mut)' }}>
            {adminUser
              ? 'Kotak masuk seluruh masukan staf klinik'
              : 'Sampaikan masukan membangun untuk Klinik Sidogiri'}
          </p>
        </div>
      </div>

      {adminUser && newCount > 0 && (
        <div
          role="status"
          className="rounded-2xl border p-3.5 flex items-center justify-between gap-3"
          style={{
            backgroundColor: 'color-mix(in srgb, #6d28d9 10%, var(--ks-card))',
            borderColor: 'rgba(109, 40, 217, 0.30)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="h-9 w-9 rounded-full flex items-center justify-center shrink-0 text-white"
              style={{ backgroundColor: '#6d28d9' }}
            >
              <Bell className="h-4 w-4" />
            </div>
            <div className="min-w-0 text-xs leading-snug">
              <div className="font-bold" style={{ color: 'var(--ks-ink)' }}>
                {newCount} masukan baru menunggu dibaca
              </div>
              <div style={{ color: 'var(--ks-mut)' }}>
                Notifikasi otomatis untuk Admin &amp; Kabag
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'baru' ? 'all' : 'baru')}
            className="px-3 min-h-[34px] rounded-xl text-[11px] font-semibold text-white shrink-0 cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: '#6d28d9' }}
          >
            {statusFilter === 'baru' ? 'Semua' : 'Lihat Baru'}
          </button>
        </div>
      )}

      {/* Form */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-2xl border p-4 shadow-sm space-y-3"
        style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
      >
        <div className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--ks-ink)' }}>
          <MessageSquarePlus className="h-4 w-4" style={{ color: '#6d28d9' }} />
          Tulis Masukan
        </div>

        <div className="grid grid-cols-3 gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className="min-h-[38px] rounded-xl border text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: category === cat ? '#1b4e5f' : 'transparent',
                borderColor: category === cat ? '#1b4e5f' : 'var(--ks-line)',
                color: category === cat ? '#ffffff' : 'var(--ks-ink)',
              }}
            >
              {cat}
            </button>
          ))}
        </div>

        <div>
          <textarea
            rows={4}
            maxLength={300}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Sampaikan usulan, kritikan, atau masukan Anda dengan sopan..."
            className="w-full p-3 rounded-xl border text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#1b4e5f]/30"
            style={{
              backgroundColor: 'var(--ks-bg)',
              borderColor: 'var(--ks-line)',
              color: 'var(--ks-ink)',
            }}
          />
          <div className="text-[11px] text-right tabular-nums" style={{ color: 'var(--ks-mut)' }}>
            {message.length}/300
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--ks-ink)' }}>
          <input
            type="checkbox"
            checked={anonymous}
            onChange={(e) => setAnonymous(e.target.checked)}
            className="h-4 w-4 rounded accent-[#1b4e5f]"
          />
          <span>Kirim sebagai Anonim (nama tidak ditampilkan ke Admin/Kabag)</span>
        </label>

        <button
          type="submit"
          disabled={busy}
          className="w-full min-h-[44px] rounded-xl text-sm font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          style={{ backgroundColor: '#1b4e5f' }}
        >
          <Send className="h-4 w-4" />
          {busy ? 'Mengirim…' : 'Kirim Masukan'}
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

      {/* List */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ks-mut)' }}>
            {adminUser ? `Kotak Masuk (${visibleItems.length})` : `Riwayat Masukan Anda (${visibleItems.length})`}
          </div>
          {adminUser && suggestions.length > 0 && (
            <div className="inline-flex items-center gap-1 p-0.5 rounded-xl border" style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}>
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'baru', label: `Baru (${newCount})` },
                  { id: 'ditindaklanjuti', label: 'Selesai' },
                ] as const
              ).map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap tabular-nums"
                    style={{
                      backgroundColor: active ? '#6d28d9' : 'transparent',
                      color: active ? '#ffffff' : 'var(--ks-mut)',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {visibleItems.length === 0 ? (
          <div
            className="rounded-2xl border p-6 text-center text-xs"
            style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)', color: 'var(--ks-mut)' }}
          >
            {adminUser
              ? 'Belum ada usulan atau kritikan masuk.'
              : 'Anda belum pernah mengirim usulan atau kritikan.'}
          </div>
        ) : (
          visibleItems.map((item) => {
            const badge = statusBadge(item.status);
            return (
              <div
                key={item.id}
                className="rounded-2xl border p-4 shadow-sm space-y-2.5"
                style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold" style={{ color: '#1b4e5f' }}>
                        {item.category}
                      </span>
                      <span className="text-xs font-semibold truncate" style={{ color: 'var(--ks-ink)' }}>
                        {item.anonymous ? 'Anonim' : item.name}
                      </span>
                    </div>
                    <div className="text-[11px] tabular-nums" style={{ color: 'var(--ks-mut)' }}>
                      {formatShortDateTimeId(item.createdAt)}
                    </div>
                  </div>
                  <span
                    className="px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0"
                    style={{ backgroundColor: badge.bg, color: badge.color }}
                  >
                    {badge.label}
                  </span>
                </div>

                <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-line" style={{ color: 'var(--ks-ink)' }}>
                  {item.message}
                </p>

                {item.reply && (
                  <div
                    className="rounded-xl p-3 text-xs leading-relaxed border"
                    style={{
                      backgroundColor: 'var(--ks-bg)',
                      borderColor: 'var(--ks-line)',
                      color: 'var(--ks-ink)',
                    }}
                  >
                    <strong style={{ color: '#1b4e5f' }}>Tanggapan Admin/Kabag:</strong> {item.reply}
                  </div>
                )}

                {adminUser && (
                  <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--ks-line)' }}>
                    <input
                      type="text"
                      maxLength={160}
                      value={replyDrafts[item.id] ?? item.reply ?? ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder="Tulis tanggapan singkat (opsional)..."
                      className="w-full min-h-[36px] px-3 rounded-xl border text-xs"
                      style={{
                        backgroundColor: 'var(--ks-bg)',
                        borderColor: 'var(--ks-line)',
                        color: 'var(--ks-ink)',
                      }}
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {(['dibaca', 'ditindaklanjuti'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={busy}
                          onClick={() => void handleUpdateStatus(item, st)}
                          className="px-3 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                          style={{
                            borderColor: st === 'ditindaklanjuti' ? '#15803d' : '#1d4ed8',
                            color: st === 'ditindaklanjuti' ? '#15803d' : '#1d4ed8',
                          }}
                        >
                          {st === 'ditindaklanjuti' ? 'Tandai Ditindaklanjuti' : 'Tandai Dibaca'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
