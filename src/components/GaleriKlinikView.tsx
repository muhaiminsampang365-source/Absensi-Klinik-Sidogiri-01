import { ChangeEvent, FormEvent, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  ImagePlus,
  Images,
  Share2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { StaffMember, isAdmin } from '../data/clinicData';
import { formatShortDateTimeId } from '../data/communityData';
import {
  GALLERY_CATEGORIES,
  GalleryCategory,
  GalleryPhoto,
  compressImageToDataUrl,
} from '../utils/mediaStorage';

type GalleryFilter = 'Semua' | GalleryCategory;

interface GaleriKlinikViewProps {
  me: StaffMember;
  photos: GalleryPhoto[];
  onSavePhoto: (photo: GalleryPhoto) => Promise<{ syncedCloud: boolean }>;
  onDeletePhoto: (id: string) => Promise<void>;
  onBack: () => void;
}

export function GaleriKlinikView({
  me,
  photos,
  onSavePhoto,
  onDeletePhoto,
  onBack,
}: GaleriKlinikViewProps) {
  const adminUser = isAdmin(me);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [filter, setFilter] = useState<GalleryFilter>('Semua');
  const [formOpen, setFormOpen] = useState(false);
  const [draftDataUrl, setDraftDataUrl] = useState('');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState<GalleryCategory>('Pelayanan');
  const [busy, setBusy] = useState(false);
  const [activePhoto, setActivePhoto] = useState<GalleryPhoto | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; isWarning: boolean } | null>(null);

  const filtered = useMemo(() => {
    const sorted = [...photos].sort((a, b) => b.createdAt - a.createdAt);
    if (filter === 'Semua') return sorted;
    return sorted.filter((p) => p.category === filter);
  }, [photos, filter]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFeedback({ text: 'Pilih file foto (JPG, PNG, atau WebP).', isWarning: true });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const compressed = await compressImageToDataUrl(file, {
        maxDim: 920,
        quality: 0.76,
      });
      setDraftDataUrl(compressed);
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal membaca foto.',
        isWarning: true,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminUser || busy) return;
    if (!draftDataUrl) {
      setFeedback({ text: 'Silakan pilih foto terlebih dahulu.', isWarning: true });
      return;
    }
    if (!title.trim()) {
      setFeedback({ text: 'Judul foto wajib diisi.', isWarning: true });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const photo: GalleryPhoto = {
        id: `gal_${Date.now()}`,
        title: title.trim().slice(0, 100),
        caption: caption.trim().slice(0, 260),
        category,
        dataUrl: draftDataUrl,
        authorName: me.n,
        authorUid: me.uid,
        createdAt: Date.now(),
      };
      const res = await onSavePhoto(photo);
      setDraftDataUrl('');
      setTitle('');
      setCaption('');
      setCategory('Pelayanan');
      setFormOpen(false);
      setFilter('Semua');
      setFeedback({
        text: res.syncedCloud
          ? 'Foto berhasil ditambahkan ke Galeri Klinik dan tersinkron ke semua perangkat.'
          : 'Foto berhasil ditambahkan ke Galeri Klinik (tersimpan di perangkat ini).',
        isWarning: false,
      });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal menyimpan foto.',
        isWarning: true,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (photo: GalleryPhoto) => {
    if (!adminUser || busy) return;
    setBusy(true);
    try {
      await onDeletePhoto(photo.id);
      if (activePhoto?.id === photo.id) setActivePhoto(null);
      setFeedback({ text: 'Foto berhasil dihapus dari galeri.', isWarning: false });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Gagal menghapus foto.',
        isWarning: true,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async (photo: GalleryPhoto) => {
    const safeName =
      photo.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'foto-klinik';
    const filename = `${safeName}.jpg`;
    const a = document.createElement('a');
    a.href = photo.dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSharePhoto = async (photo: GalleryPhoto) => {
    try {
      const resp = await fetch(photo.dataUrl);
      const blob = await resp.blob();
      const safeName =
        photo.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'foto-klinik';
      const file = new File([blob], `${safeName}.jpg`, { type: 'image/jpeg' });
      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (nav.share && (!nav.canShare || nav.canShare({ files: [file] }))) {
        await nav.share({
          files: [file],
          title: photo.title,
          text: `${photo.title} — Galeri Klinik Pratama Sidogiri`,
        });
        return;
      }
    } catch {
      // fall through to download
    }
    void handleDownload(photo);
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
              Galeri Klinik
            </h1>
            <p className="text-xs truncate" style={{ color: 'var(--ks-mut)' }}>
              {adminUser
                ? 'Hanya Admin & Kabag yang dapat mengunggah foto'
                : 'Dokumentasi resmi · Unggah khusus Admin & Kabag'}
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
            <ImagePlus className="h-4 w-4" />
            Tambah Foto
          </button>
        )}
      </div>

      {/* Upload Form (Admin / Kabag) */}
      {adminUser && formOpen && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-3xl border p-5 shadow-sm space-y-4"
          style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="text-sm font-bold" style={{ color: 'var(--ks-ink)' }}>
              Unggah Dokumentasi Baru
            </div>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setDraftDataUrl('');
              }}
              className="text-xs font-semibold cursor-pointer"
              style={{ color: 'var(--ks-mut)' }}
            >
              Tutup
            </button>
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />

          {!draftDataUrl ? (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full min-h-[140px] rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-2 text-xs font-semibold cursor-pointer transition-colors hover:opacity-85"
              style={{
                borderColor: 'var(--ks-line)',
                backgroundColor: 'var(--ks-bg)',
                color: 'var(--ks-mut)',
              }}
            >
              <Upload className="h-6 w-6" style={{ color: '#1b4e5f' }} />
              <span>Ketuk untuk memilih foto dari galeri / kamera HP</span>
            </button>
          ) : (
            <div className="relative rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--ks-line)' }}>
              <img
                src={draftDataUrl}
                alt="Pratinjau foto galeri"
                referrerPolicy="no-referrer"
                className="w-full max-h-64 object-cover"
              />
              <button
                type="button"
                onClick={() => setDraftDataUrl('')}
                aria-label="Ganti foto"
                className="absolute top-2.5 right-2.5 h-9 w-9 rounded-full bg-black/65 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <input
            type="text"
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Judul kegiatan / dokumentasi"
            className="w-full min-h-[42px] px-3.5 rounded-xl border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1b4e5f]/30"
            style={{
              backgroundColor: 'var(--ks-bg)',
              borderColor: 'var(--ks-line)',
              color: 'var(--ks-ink)',
            }}
          />

          <textarea
            rows={2}
            maxLength={260}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Keterangan singkat (opsional)"
            className="w-full p-3.5 rounded-xl border text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#1b4e5f]/30"
            style={{
              backgroundColor: 'var(--ks-bg)',
              borderColor: 'var(--ks-line)',
              color: 'var(--ks-ink)',
            }}
          />

          <div className="flex flex-wrap gap-1.5">
            {GALLERY_CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className="min-h-[36px] px-3.5 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: active ? '#1b4e5f' : 'transparent',
                    borderColor: active ? '#1b4e5f' : 'var(--ks-line)',
                    color: active ? '#ffffff' : 'var(--ks-ink)',
                  }}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={busy}
              className="flex-1 min-h-[44px] rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
              style={{ backgroundColor: '#1b4e5f' }}
            >
              {busy ? 'Mengunggah…' : 'Simpan ke Galeri'}
            </button>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setDraftDataUrl('');
              }}
              className="px-4 min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer"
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

      {/* Filter Tabs */}
      {photos.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {(['Semua', ...GALLERY_CATEGORIES] as const).map((cat) => {
            const active = filter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className="min-h-[36px] px-3.5 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                style={{
                  backgroundColor: active ? '#1b4e5f' : 'var(--ks-card)',
                  borderColor: active ? '#1b4e5f' : 'var(--ks-line)',
                  color: active ? '#ffffff' : 'var(--ks-mut)',
                }}
              >
                {cat}
              </button>
            );
          })}
        </div>
      )}

      {/* Photo Grid */}
      {filtered.length === 0 ? (
        <div
          className="rounded-3xl border px-6 py-10 text-center space-y-2.5"
          style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
        >
          <div
            className="h-12 w-12 mx-auto rounded-full flex items-center justify-center"
            style={{ backgroundColor: 'var(--ks-bg)', color: 'var(--ks-mut)' }}
          >
            <Images className="h-6 w-6" />
          </div>
          <div className="text-sm font-bold" style={{ color: 'var(--ks-ink)' }}>
            {photos.length === 0 ? 'Galeri klinik masih kosong' : 'Belum ada foto di kategori ini'}
          </div>
          <p className="text-xs max-w-xs mx-auto leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
            {adminUser
              ? 'Tekan tombol Tambah Foto untuk mengunggah dokumentasi pelayanan, kegiatan, atau fasilitas klinik.'
              : 'Dokumentasi resmi dari Admin & Kabag Klinik Pratama Sidogiri akan ditampilkan di sini.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {filtered.map((photo) => (
            <button
              key={photo.id}
              type="button"
              onClick={() => setActivePhoto(photo)}
              className="group rounded-2xl border overflow-hidden text-left shadow-sm cursor-pointer transition-transform active:scale-[0.98]"
              style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-black/5">
                <img
                  src={photo.dataUrl}
                  alt={photo.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="p-3 space-y-1">
                <div className="text-xs font-bold leading-snug line-clamp-1" style={{ color: 'var(--ks-ink)' }}>
                  {photo.title}
                </div>
                <div className="text-[11px] truncate tabular-nums" style={{ color: 'var(--ks-mut)' }}>
                  {photo.category} · {formatShortDateTimeId(photo.createdAt).split(' · ')[0]}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Lightbox Viewer */}
      {activePhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.title}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActivePhoto(null)}
        >
          <div
            className="w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl border"
            style={{ backgroundColor: 'var(--ks-card)', borderColor: 'var(--ks-line)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-black flex items-center justify-center">
              <img
                src={activePhoto.dataUrl}
                alt={activePhoto.title}
                referrerPolicy="no-referrer"
                className="w-full max-h-[60vh] object-contain"
              />
              <button
                type="button"
                aria-label="Tutup pratinjau"
                onClick={() => setActivePhoto(null)}
                className="absolute top-3 right-3 h-10 w-10 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div>
                <div className="text-[11px] tabular-nums" style={{ color: 'var(--ks-mut)' }}>
                  {activePhoto.category} · {formatShortDateTimeId(activePhoto.createdAt)} · {activePhoto.authorName}
                </div>
                <h2 className="mt-1 text-lg font-bold leading-snug" style={{ color: 'var(--ks-ink)' }}>
                  {activePhoto.title}
                </h2>
                {activePhoto.caption && (
                  <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-line" style={{ color: 'var(--ks-mut)' }}>
                    {activePhoto.caption}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t" style={{ borderColor: 'var(--ks-line)' }}>
                <button
                  type="button"
                  onClick={() => void handleSharePhoto(activePhoto)}
                  className="flex-1 min-w-[130px] min-h-[40px] px-3 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: '#1b4e5f' }}
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Bagikan / Galeri
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownload(activePhoto)}
                  className="min-h-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ borderColor: 'var(--ks-line)', color: 'var(--ks-ink)' }}
                >
                  <Download className="h-3.5 w-3.5" />
                  Unduh
                </button>
                {adminUser && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDelete(activePhoto)}
                    className="min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    style={{
                      borderColor: 'color-mix(in srgb, var(--ks-err) 40%, var(--ks-line))',
                      color: 'var(--ks-err)',
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
