import { useState } from 'react';
import {
  Check,
  ChevronRight,
  Copy,
  Download,
  Megaphone,
  MessageSquarePlus,
  Pencil,
  Share2,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  AnnouncementItem,
  AnnouncementTheme,
  SuggestionItem,
  formatShortDateTimeId,
  isAnnouncementExpired,
} from '../data/communityData';
import { playNotificationSound } from '../utils/appPrefs';

const CLINIC_LOGO_SRC =
  '/assets/aistudio/WhatsApp_Image_2026-11-06_at_21.11.32_2486a405.jpeg';

export interface AnnouncementThemeMeta {
  id: AnnouncementTheme;
  label: string;
  gradient: string;
  solid: string;
  dark: string;
  light: string;
  gold: string;
  shadow: string;
  tintBg: string;
  borderTint: string;
}

export const ANNOUNCEMENT_THEMES: Record<AnnouncementTheme, AnnouncementThemeMeta> = {
  teal: {
    id: 'teal',
    label: 'Sidogiri Klasik',
    gradient: 'linear-gradient(135deg, #0f3340 0%, #1b4e5f 55%, #236578 100%)',
    solid: '#1b4e5f',
    dark: '#0f3340',
    light: '#236578',
    gold: '#e5c168',
    shadow: '0 16px 36px rgba(15, 51, 64, 0.16)',
    tintBg: 'rgba(27, 78, 95, 0.06)',
    borderTint: 'rgba(27, 78, 95, 0.22)',
  },
  emerald: {
    id: 'emerald',
    label: 'Zamrud Pesantren',
    gradient: 'linear-gradient(135deg, #0d3b2b 0%, #165942 55%, #1e7457 100%)',
    solid: '#165942',
    dark: '#0d3b2b',
    light: '#1e7457',
    gold: '#ebd07e',
    shadow: '0 16px 36px rgba(13, 59, 43, 0.18)',
    tintBg: 'rgba(22, 89, 66, 0.06)',
    borderTint: 'rgba(22, 89, 66, 0.24)',
  },
  crimson: {
    id: 'crimson',
    label: 'Penting / Marun',
    gradient: 'linear-gradient(135deg, #630f14 0%, #8d1a22 55%, #b3262e 100%)',
    solid: '#8d1a22',
    dark: '#630f14',
    light: '#b3262e',
    gold: '#f2d282',
    shadow: '0 16px 36px rgba(141, 26, 34, 0.18)',
    tintBg: 'rgba(141, 26, 34, 0.05)',
    borderTint: 'rgba(179, 38, 46, 0.28)',
  },
  gold: {
    id: 'gold',
    label: 'Emas Kehormatan',
    gradient: 'linear-gradient(135deg, #4b3610 0%, #735318 55%, #997021 100%)',
    solid: '#735318',
    dark: '#4b3610',
    light: '#997021',
    gold: '#fae4a5',
    shadow: '0 16px 36px rgba(115, 83, 24, 0.18)',
    tintBg: 'rgba(153, 112, 33, 0.06)',
    borderTint: 'rgba(153, 112, 33, 0.30)',
  },
};

export function getAnnouncementThemeMeta(
  item?: Pick<AnnouncementItem, 'theme' | 'priority'> | null
): AnnouncementThemeMeta {
  if (!item) return ANNOUNCEMENT_THEMES.teal;
  if (item.theme && ANNOUNCEMENT_THEMES[item.theme]) {
    return ANNOUNCEMENT_THEMES[item.theme];
  }
  return item.priority === 'penting'
    ? ANNOUNCEMENT_THEMES.crimson
    : ANNOUNCEMENT_THEMES.teal;
}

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

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function renderAnnouncementPng(
  item: AnnouncementItem,
  themeMeta: AnnouncementThemeMeta
): Promise<{ blob: Blob; dataUrl: string; filename: string } | null> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Soft ivory background
  ctx.fillStyle = '#faf8f2';
  ctx.fillRect(0, 0, W, H);

  // Outer refined border frame
  ctx.strokeStyle = themeMeta.borderTint;
  ctx.lineWidth = 4;
  ctx.strokeRect(44, 44, W - 88, H - 88);
  ctx.strokeStyle = 'rgba(197, 160, 74, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(56, 56, W - 112, H - 112);

  // Letterhead header band
  const headerTop = 56;
  const headerHeight = 350;
  const grad = ctx.createLinearGradient(56, headerTop, W - 56, headerTop + headerHeight);
  grad.addColorStop(0, themeMeta.dark);
  grad.addColorStop(0.55, themeMeta.solid);
  grad.addColorStop(1, themeMeta.light);
  ctx.fillStyle = grad;
  ctx.fillRect(56, headerTop, W - 112, headerHeight);

  // Subtle decorative star ornament
  ctx.save();
  ctx.translate(W - 150, headerTop + 95);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-72, -72, 144, 144);
  ctx.rotate(Math.PI / 4);
  ctx.strokeRect(-72, -72, 144, 144);
  ctx.beginPath();
  ctx.arc(0, 0, 96, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Logo circle
  const logoImg = await loadImage(CLINIC_LOGO_SRC);
  const logoCx = 158;
  const logoCy = headerTop + 94;
  const logoR = 46;
  ctx.save();
  ctx.beginPath();
  ctx.arc(logoCx, logoCy, logoR, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.clip();
  if (logoImg) {
    const scale = Math.max((logoR * 2) / logoImg.width, (logoR * 2) / logoImg.height);
    const dw = logoImg.width * scale;
    const dh = logoImg.height * scale;
    ctx.drawImage(logoImg, logoCx - dw / 2, logoCy - dh / 2, dw, dh);
  }
  ctx.restore();

  // Header brand title
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '600 22px system-ui, -apple-system, sans-serif';
  ctx.fillText('KLINIK PRATAMA SIDOGIRI', 224, headerTop + 82);

  ctx.fillStyle = themeMeta.gold;
  ctx.font = '700 20px system-ui, -apple-system, sans-serif';
  const kindLabel =
    item.priority === 'penting' ? 'SURAT EDARAN PENTING' : 'PENGUMUMAN RESMI';
  ctx.fillText(kindLabel, 224, headerTop + 114);

  // Main announcement title inside header
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 46px Georgia, "Times New Roman", serif';
  const titleLines = wrapCanvasText(ctx, item.title || 'Pengumuman', W - 220).slice(0, 3);
  let titleY = headerTop + 206;
  for (const line of titleLines) {
    ctx.fillText(line, 110, titleY);
    titleY += 56;
  }

  // Date & Ref bar below header (double gold hairline)
  const goldY = headerTop + headerHeight;
  ctx.fillStyle = themeMeta.gold;
  ctx.fillRect(56, goldY, W - 112, 8);
  ctx.fillStyle = themeMeta.dark;
  ctx.fillRect(56, goldY + 12, W - 112, 2);

  // Optional ref number + date
  let cursorY = goldY + 72;
  ctx.fillStyle = '#5f6b67';
  ctx.font = '500 22px system-ui, -apple-system, sans-serif';
  const metaParts = [formatShortDateTimeId(item.createdAt)];
  if (item.refNumber?.trim()) {
    metaParts.unshift(`No: ${item.refNumber.trim()}`);
  }
  ctx.fillText(metaParts.join('  ·  '), 110, cursorY);
  cursorY += 56;

  // Greeting
  const greeting = (item.greeting ?? "Assalamu'alaikum Wr. Wb.").trim();
  if (greeting) {
    ctx.fillStyle = themeMeta.solid;
    ctx.font = 'italic 600 30px Georgia, "Times New Roman", serif';
    ctx.fillText(greeting, 110, cursorY);
    cursorY += 62;
  }

  // Body text
  ctx.fillStyle = '#1f2926';
  ctx.font = '400 31px system-ui, -apple-system, sans-serif';
  const bodyLines = wrapCanvasText(ctx, item.body || '', W - 220);
  const maxBodyY = H - 255;
  for (const line of bodyLines) {
    if (cursorY > maxBodyY) {
      ctx.fillText('…', 110, cursorY);
      break;
    }
    if (line === '') {
      cursorY += 22;
    } else {
      ctx.fillText(line, 110, cursorY);
      cursorY += 48;
    }
  }

  // Signature block at footer
  const sigTop = H - 215;
  ctx.strokeStyle = 'rgba(27, 78, 95, 0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(110, sigTop);
  ctx.lineTo(W - 110, sigTop);
  ctx.stroke();

  ctx.fillStyle = '#64706c';
  ctx.font = '400 22px system-ui, -apple-system, sans-serif';
  ctx.fillText('Mengetahui,', 110, sigTop + 52);

  ctx.fillStyle = themeMeta.dark;
  ctx.font = '700 29px Georgia, "Times New Roman", serif';
  ctx.fillText(item.authorName, 110, sigTop + 92);

  ctx.fillStyle = '#64706c';
  ctx.font = '500 21px system-ui, -apple-system, sans-serif';
  ctx.fillText('Klinik Pratama Sidogiri', 110, sigTop + 126);

  // Corner seal label
  ctx.textAlign = 'right';
  ctx.fillStyle = themeMeta.solid;
  ctx.font = '600 18px system-ui, -apple-system, sans-serif';
  ctx.fillText('DOKUMEN RESMI', W - 110, sigTop + 90);
  ctx.fillStyle = '#8b9591';
  ctx.font = '400 18px system-ui, -apple-system, sans-serif';
  ctx.fillText('Sistem Presensi Klinik', W - 110, sigTop + 122);
  ctx.textAlign = 'left';

  const safeSlug = (item.title || 'pengumuman')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
  const filename = `pengumuman-${safeSlug || 'klinik'}.png`;
  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) return null;
  return { blob, dataUrl, filename };
}

function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

interface AnnouncementHeroCardProps {
  item: AnnouncementItem;
  isNew?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  busy?: boolean;
  onEdit?: (item: AnnouncementItem) => void;
  onDelete?: (id: string) => void;
  showActions?: boolean;
}

/**
 * Dignified official circular-letter card (Surat Edaran) for announcements & live preview.
 */
export function AnnouncementHeroCard({
  item,
  isNew = false,
  canEdit = false,
  canDelete = false,
  busy = false,
  onEdit,
  onDelete,
  showActions = true,
}: AnnouncementHeroCardProps) {
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const [savedCard, setSavedCard] = useState<{
    blob: Blob;
    dataUrl: string;
    filename: string;
  } | null>(null);

  const isImportant = item.priority === 'penting';
  const themeMeta = getAnnouncementThemeMeta(item);
  const greetingText =
    item.greeting !== undefined
      ? item.greeting.trim()
      : "Assalamu'alaikum Wr. Wb.";

  const handleCopy = async () => {
    const headerLines = ['*KLINIK PRATAMA SIDOGIRI*'];
    if (item.refNumber?.trim()) headerLines.push(`No: ${item.refNumber.trim()}`);
    headerLines.push(`*${item.title}*`);
    const parts = [headerLines.join('\n')];
    if (greetingText) parts.push(`_${greetingText}_`);
    parts.push(item.body);
    parts.push(`— ${item.authorName} · Klinik Pratama Sidogiri`);
    try {
      await navigator.clipboard.writeText(parts.join('\n\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleShareCard = async (card: { blob: Blob; filename: string }) => {
    try {
      const file = new File([card.blob], card.filename, { type: 'image/png' });
      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (nav.share && (!nav.canShare || nav.canShare({ files: [file] }))) {
        await nav.share({
          files: [file],
          title: item.title,
          text: `${item.title} — Klinik Pratama Sidogiri`,
        });
        return true;
      }
    } catch {
      // User canceled or WebView blocked share — fall back gracefully
    }
    return false;
  };

  const handleDownloadCard = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const card = await renderAnnouncementPng(item, themeMeta);
      if (!card) return;
      triggerFileDownload(card.blob, card.filename);
      setSavedCard(card);
      setDownloaded(true);
      window.setTimeout(() => setDownloaded(false), 2400);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <article
      className="ks-ann-card-in rounded-3xl overflow-hidden border shadow-md"
      style={{
        backgroundColor: 'var(--ks-card)',
        borderColor: themeMeta.borderTint,
        boxShadow: themeMeta.shadow,
      }}
    >
      {/* Letterhead Band */}
      <div
        className="relative px-5 pt-5 pb-5 text-white overflow-hidden"
        style={{ background: themeMeta.gradient }}
      >
        <GeometricStarAccent className="pointer-events-none absolute -right-5 -top-6 h-36 w-36 text-white" />
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-11 w-11 rounded-full bg-white/95 overflow-hidden flex items-center justify-center shrink-0 shadow-sm ring-2 ring-white/30">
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
                  style={{ color: themeMeta.solid }}
                />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold tracking-[0.06em] uppercase text-white/90 truncate">
                Klinik Pratama Sidogiri
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                <span style={{ color: themeMeta.gold }}>
                  {isImportant ? 'Surat Edaran Penting' : 'Pengumuman Resmi'}
                </span>
                {isNew && (
                  <>
                    <span aria-hidden="true" className="opacity-60">
                      ·
                    </span>
                    <span className="text-white/95 font-semibold">Baru</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {((canEdit && onEdit) || (canDelete && onDelete)) && (
            <div className="flex items-center gap-1.5 shrink-0">
              {canEdit && onEdit && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onEdit(item)}
                  aria-label="Edit pengumuman"
                  className="h-9 w-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer shrink-0 disabled:opacity-50 transition-colors"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              )}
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
          )}
        </div>

        <h2
          className="relative z-10 mt-4 font-display text-xl sm:text-2xl font-bold leading-snug tracking-tight"
          style={{ textWrap: 'balance' }}
        >
          {item.title || 'Judul Pengumuman'}
        </h2>

        <div className="relative z-10 mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-white/85 tabular-nums">
          {item.refNumber?.trim() && (
            <>
              <span className="font-semibold text-white/95">
                No: {item.refNumber.trim()}
              </span>
              <span aria-hidden="true" className="opacity-60">
                ·
              </span>
            </>
          )}
          <span>{formatShortDateTimeId(item.createdAt)}</span>
          {item.updatedAt && item.updatedAt > item.createdAt && (
            <>
              <span aria-hidden="true" className="opacity-60">
                ·
              </span>
              <span className="text-white/90">Diedit</span>
            </>
          )}
          {item.expiresAt && item.expiresAt > 0 && (
            <>
              <span aria-hidden="true" className="opacity-60">
                ·
              </span>
              <span
                className="font-semibold"
                style={{ color: isAnnouncementExpired(item) ? '#fecaca' : themeMeta.gold }}
              >
                {isAnnouncementExpired(item)
                  ? `Berakhir ${formatShortDateTimeId(item.expiresAt)}`
                  : `s/d ${formatShortDateTimeId(item.expiresAt)}`}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Double Gold Hairline Divider */}
      <div className="flex flex-col" aria-hidden="true">
        <div className="h-[3px] w-full" style={{ backgroundColor: themeMeta.gold }} />
        <div className="h-[2px] w-full bg-transparent" />
        <div
          className="h-[1px] w-full opacity-35"
          style={{ backgroundColor: themeMeta.solid }}
        />
      </div>

      {/* Official Letter Body */}
      <div
        className="px-5 py-5 space-y-4"
        style={{
          backgroundImage: `linear-gradient(180deg, ${themeMeta.tintBg} 0%, transparent 110px)`,
        }}
      >
        {greetingText && (
          <div
            className="font-display italic text-base font-semibold tracking-wide"
            style={{ color: themeMeta.solid }}
          >
            {greetingText}
          </div>
        )}

        <p
          className="text-sm sm:text-[15px] leading-relaxed whitespace-pre-line"
          style={{ color: 'var(--ks-ink)' }}
        >
          {item.body || 'Isi pengumuman untuk seluruh staf akan tampil di sini.'}
        </p>

        {/* Formal Signature Footer */}
        <div
          className="pt-4 border-t flex items-end justify-between gap-3"
          style={{ borderColor: 'var(--ks-line)' }}
        >
          <div className="min-w-0">
            <div className="text-[11px]" style={{ color: 'var(--ks-mut)' }}>
              Mengetahui,
            </div>
            <div
              className="mt-0.5 font-display text-sm sm:text-base font-bold truncate"
              style={{ color: 'var(--ks-ink)' }}
            >
              {item.authorName}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--ks-mut)' }}>
              Klinik Pratama Sidogiri
            </div>
          </div>

          <div
            className="text-right shrink-0 text-[10px] font-semibold tracking-[0.08em] uppercase"
            style={{ color: themeMeta.solid }}
          >
            Dokumen Resmi
          </div>
        </div>

        {showActions && (
          <div
            className="pt-3.5 border-t flex flex-wrap items-center justify-end gap-2"
            style={{ borderColor: 'var(--ks-line)' }}
          >
            <button
              type="button"
              onClick={() => void playNotificationSound()}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors hover:opacity-80"
              style={{
                borderColor: 'var(--ks-line)',
                color: 'var(--ks-ink)',
              }}
            >
              <Volume2 className="h-3.5 w-3.5" />
              Suara
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors hover:opacity-80"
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
                  Salin Teks
                </>
              )}
            </button>
            <button
              type="button"
              disabled={downloading}
              onClick={() => void handleDownloadCard()}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 disabled:opacity-60"
              style={{ backgroundColor: themeMeta.solid }}
            >
              {downloaded ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Siap Disimpan
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5" />
                  {downloading ? 'Menyiapkan…' : 'Simpan / Unduh'}
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Mobile / WebView Gallery-Save & Share Modal */}
      {savedCard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Simpan Kartu Pengumuman ke Galeri"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSavedCard(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl overflow-hidden shadow-2xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-bold" style={{ color: 'var(--ks-ink)' }}>
                Simpan ke Galeri / Bagikan
              </div>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setSavedCard(null)}
                className="h-8 w-8 rounded-full border flex items-center justify-center cursor-pointer"
                style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-mut)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="rounded-2xl overflow-hidden border bg-black/5" style={{ borderColor: 'var(--ks-line)' }}>
              <img
                src={savedCard.dataUrl}
                alt={`Kartu pengumuman ${item.title}`}
                className="w-full max-h-[55vh] object-contain"
              />
            </div>
            <p className="text-[11px] leading-relaxed text-center" style={{ color: 'var(--ks-mut)' }}>
              Di HP, <strong>tekan &amp; tahan gambar</strong> di atas lalu pilih <strong>Simpan ke Galeri</strong>, atau tekan tombol <strong>Bagikan</strong> untuk mengirim ke WhatsApp / Google Foto.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleShareCard(savedCard)}
                className="flex-1 min-h-[42px] px-3 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{ backgroundColor: themeMeta.solid }}
              >
                <Share2 className="h-3.5 w-3.5" />
                Bagikan / Galeri
              </button>
              <button
                type="button"
                onClick={() => triggerFileDownload(savedCard.blob, savedCard.filename)}
                className="min-h-[42px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
              >
                <Download className="h-3.5 w-3.5" />
                Unduh PNG
              </button>
            </div>
          </div>
        </div>
      )}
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
  const themeMeta = getAnnouncementThemeMeta(item);

  return (
    <div
      role="alert"
      className="ks-ann-banner-in fixed top-4 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md rounded-3xl overflow-hidden shadow-2xl border"
      style={{
        backgroundColor: 'var(--ks-card)',
        borderColor: themeMeta.borderTint,
        boxShadow: '0 22px 48px rgba(15, 31, 22, 0.30)',
      }}
    >
      <div
        className="relative px-4 py-3 text-white flex items-center justify-between gap-3 overflow-hidden"
        style={{ background: themeMeta.gradient }}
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
      <div className="h-[2px] w-full" style={{ backgroundColor: themeMeta.gold }} />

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
            style={{ backgroundColor: themeMeta.solid }}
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

interface SuggestionBannerProps {
  item: SuggestionItem;
  onOpen: () => void;
  onDismiss: () => void;
}

/**
 * Floating notification banner shown to Admin & Kabag when a new Usulan / Kritikan arrives.
 */
export function SuggestionBanner({
  item,
  onOpen,
  onDismiss,
}: SuggestionBannerProps) {
  const senderLabel = item.anonymous ? 'Anonim' : item.name;
  return (
    <div
      role="alert"
      className="ks-ann-banner-in fixed top-4 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md rounded-3xl overflow-hidden shadow-2xl border"
      style={{
        backgroundColor: 'var(--ks-card)',
        borderColor: 'rgba(109, 40, 217, 0.28)',
        boxShadow: '0 22px 48px rgba(15, 31, 22, 0.30)',
      }}
    >
      <div
        className="relative px-4 py-3 text-white flex items-center justify-between gap-3 overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #4c1d95 0%, #6d28d9 60%, #7c3aed 100%)' }}
      >
        <GeometricStarAccent className="pointer-events-none absolute -right-4 -top-6 h-24 w-24 text-white" />
        <div className="relative z-10 flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-full bg-white/15 flex items-center justify-center shrink-0">
            <MessageSquarePlus className="ks-ann-bell h-4 w-4 text-white" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold tracking-tight truncate">
              {item.category} Baru Masuk
            </div>
            <div className="text-[11px] text-white/85 truncate tabular-nums">
              {senderLabel} · {formatShortDateTimeId(item.createdAt)}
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
      <div className="h-[2px] w-full" style={{ backgroundColor: '#fde68a' }} />

      <div className="px-4 py-3.5 space-y-3">
        <p
          className="text-xs sm:text-sm leading-relaxed line-clamp-3"
          style={{ color: 'var(--ks-ink)' }}
        >
          {item.message}
        </p>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onOpen}
            className="flex-1 min-h-[40px] px-4 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-transform active:scale-[0.98]"
            style={{ backgroundColor: '#6d28d9' }}
          >
            <span>Lihat Usulan</span>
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
