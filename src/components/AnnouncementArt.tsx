import { useState } from 'react';
import {
  Check,
  ChevronRight,
  Copy,
  Megaphone,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  AnnouncementItem,
  formatShortDateTimeId,
} from '../data/communityData';
import { playNotificationSound } from '../utils/appPrefs';

const CLINIC_LOGO_SRC =
  '/assets/aistudio/WhatsApp_Image_2026-11-06_at_21.11.32_2486a405.jpeg';

/**
 * Subtle geometric 8-point Islamic star pattern used as a refined header ornament.
 */
export function GeometricStarAccent({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <g stroke="currentColor" strokeWidth="1.2" opacity="0.22">
        <rect x="26" y="26" width="68" height="68" rx="4" />
        <rect
          x="26"
          y="26"
          width="68"
          height="68"
          rx="4"
          transform="rotate(45 60 60)"
        />
        <circle cx="60" cy="60" r="18" />
        <circle cx="60" cy="60" r="46" strokeDasharray="3 5" />
      </g>
    </svg>
  );
}

function getHeaderGradient(isImportant: boolean): string {
  return isImportant
    ? 'linear-gradient(135deg, #6f1116 0%, #921921 55%, #b3262e 100%)'
    : 'linear-gradient(135deg, #123a47 0%, #1b4e5f 55%, #236578 100%)';
}

interface AnnouncementHeroCardProps {
  item: AnnouncementItem;
  isNew?: boolean;
  canDelete?: boolean;
  busy?: boolean;
  onDelete?: (id: string) => void;
  showActions?: boolean;
}

/**
 * Dignified circular-letter card for the newest announcement (or live preview).
 */
export function AnnouncementHeroCard({
  item,
  isNew = false,
  canDelete = false,
  busy = false,
  onDelete,
  showActions = true,
}: AnnouncementHeroCardProps) {
  const [copied, setCopied] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const isImportant = item.priority === 'penting';

  const handleCopy = async () => {
    const formatted = `${item.title}\n\n${item.body}\n\n— ${item.authorName} · Klinik Pratama Sidogiri`;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <article
      className="ks-ann-card-in rounded-3xl overflow-hidden border shadow-md"
      style={{
        backgroundColor: 'var(--ks-card)',
        borderColor: isImportant
          ? 'color-mix(in srgb, #b3262e 32%, var(--ks-line))'
          : 'var(--ks-line)',
        boxShadow: isImportant
          ? '0 14px 32px rgba(146, 25, 33, 0.14)'
          : '0 14px 32px rgba(18, 58, 71, 0.12)',
      }}
    >
      {/* Letterhead Band */}
      <div
        className="relative px-5 pt-5 pb-4 text-white overflow-hidden"
        style={{ background: getHeaderGradient(isImportant) }}
      >
        <GeometricStarAccent className="pointer-events-none absolute -right-5 -top-6 h-32 w-32 text-white" />
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-full bg-white/95 overflow-hidden flex items-center justify-center shrink-0 shadow-sm">
              {!logoError ? (
                <img
                  src={CLINIC_LOGO_SRC}
                  alt="Logo Klinik Pratama Sidogiri"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Megaphone
                  className="h-5 w-5"
                  style={{ color: isImportant ? '#921921' : '#1b4e5f' }}
                />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium tracking-wide text-white/85 truncate">
                Klinik Pratama Sidogiri
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-white/95 font-semibold">
                <span>{isImportant ? 'Pengumuman Penting' : 'Pengumuman Terbaru'}</span>
                {isNew && (
                  <>
                    <span aria-hidden="true" className="opacity-60">
                      ·
                    </span>
                    <span className="text-[#fde68a]">Baru</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {canDelete && onDelete && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onDelete(item.id)}
              aria-label="Hapus pengumuman"
              className="h-9 w-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer shrink-0 disabled:opacity-50 transition-colors"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>

        <h2
          className="relative z-10 mt-4 text-xl sm:text-2xl font-bold leading-snug tracking-tight"
          style={{ textWrap: 'balance' }}
        >
          {item.title || 'Judul Pengumuman'}
        </h2>

        <div className="relative z-10 mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-white/85 tabular-nums">
          <span>{formatShortDateTimeId(item.createdAt)}</span>
          <span aria-hidden="true" className="opacity-60">
            ·
          </span>
          <span>Oleh {item.authorName}</span>
        </div>
      </div>

      {/* Letter Body */}
      <div className="px-5 py-5 space-y-4">
        <p
          className="text-sm sm:text-[15px] leading-relaxed whitespace-pre-line"
          style={{ color: 'var(--ks-ink)' }}
        >
          {item.body || 'Isi pengumuman untuk seluruh staf akan tampil di sini.'}
        </p>

        {showActions && (
          <div
            className="pt-3.5 border-t flex flex-wrap items-center justify-between gap-2"
            style={{ borderColor: 'var(--ks-line)' }}
          >
            <div className="text-[11px]" style={{ color: 'var(--ks-mut)' }}>
              Informasi resmi · {item.authorName}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void playNotificationSound()}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors hover:opacity-80"
                style={{
                  borderColor: 'var(--ks-line)',
                  color: 'var(--ks-ink)',
                }}
              >
                <Volume2 className="h-3.5 w-3.5" />
                Putar Notif
              </button>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors hover:opacity-80"
                style={{
                  borderColor: 'var(--ks-line)',
                  color: copied ? 'var(--ks-ok)' : 'var(--ks-ink)',
                }}
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Salin
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

interface AnnouncementBannerProps {
  item: AnnouncementItem;
  onOpen: () => void;
  onDismiss: () => void;
}

/**
 * Refined floating notification banner shown whenever a new announcement arrives.
 */
export function AnnouncementBanner({
  item,
  onOpen,
  onDismiss,
}: AnnouncementBannerProps) {
  const isImportant = item.priority === 'penting';

  return (
    <div
      role="alert"
      className="ks-ann-banner-in fixed top-4 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md rounded-3xl overflow-hidden shadow-2xl border"
      style={{
        backgroundColor: 'var(--ks-card)',
        borderColor: isImportant
          ? 'color-mix(in srgb, #b3262e 45%, var(--ks-line))'
          : 'color-mix(in srgb, #1b4e5f 35%, var(--ks-line))',
        boxShadow: isImportant
          ? '0 22px 48px rgba(111, 17, 22, 0.34)'
          : '0 22px 48px rgba(18, 58, 71, 0.28)',
      }}
    >
      <div
        className="relative px-4 py-3 text-white flex items-center justify-between gap-3 overflow-hidden"
        style={{ background: getHeaderGradient(isImportant) }}
      >
        <GeometricStarAccent className="pointer-events-none absolute -right-4 -top-6 h-24 w-24 text-white" />
        <div className="relative z-10 flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-full bg-white/15 flex items-center justify-center shrink-0">
            <Megaphone className="ks-ann-bell h-4 w-4 text-white" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold tracking-tight truncate">
              {isImportant ? 'Pengumuman Penting Baru' : 'Pengumuman Baru'}
            </div>
            <div className="text-[11px] text-white/85 truncate tabular-nums">
              {item.authorName} · {formatShortDateTimeId(item.createdAt)}
            </div>
          </div>
        </div>
        <button
          type="button"
          aria-label="Tutup notifikasi"
          onClick={onDismiss}
          className="relative z-10 h-9 w-9 rounded-full bg-white/12 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="px-4 py-3.5 space-y-3">
        <div>
          <h3
            className="text-sm sm:text-base font-bold leading-snug"
            style={{ color: 'var(--ks-ink)', textWrap: 'balance' }}
          >
            {item.title}
          </h3>
          <p
            className="mt-1 text-xs leading-relaxed line-clamp-3"
            style={{ color: 'var(--ks-mut)' }}
          >
            {item.body}
          </p>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onOpen}
            className="flex-1 min-h-[40px] px-4 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-transform active:scale-[0.98]"
            style={{ backgroundColor: isImportant ? '#921921' : '#1b4e5f' }}
          >
            <span>Baca Pengumuman</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void playNotificationSound()}
            aria-label="Putar suara notifikasi"
            className="min-h-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors hover:opacity-80"
            style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>Suara</span>
          </button>
        </div>
      </div>
    </div>
  );
}
