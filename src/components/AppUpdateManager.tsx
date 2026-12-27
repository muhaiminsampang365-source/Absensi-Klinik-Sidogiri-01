import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, RefreshCw, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const CHECK_INTERVAL_MS = 60_000;

export async function clearCachesAndReload(): Promise<void> {
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    }
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        registrations.map(async (reg) => {
          reg.waiting?.postMessage({ type: 'SKIP_WAITING' });
          await reg.update().catch(() => {});
        })
      );
    }
  } catch {
    // proceed to hard reload even if cache clearing fails
  }
  const url = new URL(window.location.href);
  url.searchParams.set('v', String(Date.now()));
  window.location.replace(url.toString());
}

export function AppUpdateManager() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const currentVersionRef = useRef<string>(
    typeof __APP_BUILD_VERSION__ !== 'undefined' ? __APP_BUILD_VERSION__ : 'dev'
  );

  const checkForUpdate = useCallback(async () => {
    // Skip polling inside local dev server where version.json is static 'dev'
    if (currentVersionRef.current === 'dev') return;
    try {
      const res = await fetch(`/version.json?t=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (!res.ok) return;
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('json')) return;
      const data = (await res.json()) as { version?: string };
      if (
        data.version &&
        data.version !== 'dev' &&
        data.version !== 'offline' &&
        data.version !== currentVersionRef.current
      ) {
        setUpdateAvailable(true);
        setDismissed(false);
      }
    } catch {
      // ignore offline check failures
    }
  }, []);

  useEffect(() => {
    // Register network-first Service Worker for smooth APK / PWA updates
    let swReg: ServiceWorkerRegistration | null = null;
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js', { updateViaCache: 'none' })
        .then((reg) => {
          swReg = reg;
          if (reg.waiting && navigator.serviceWorker.controller) {
            setUpdateAvailable(true);
          }
          reg.addEventListener('updatefound', () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (
                installing.state === 'installed' &&
                navigator.serviceWorker.controller
              ) {
                setUpdateAvailable(true);
                setDismissed(false);
              }
            });
          });
        })
        .catch(() => {
          // ignore SW registration failure in restricted WebViews
        });
    }

    // Immediate version check + periodic polling + foreground/online triggers
    void checkForUpdate();
    const timer = window.setInterval(() => {
      void checkForUpdate();
      void swReg?.update().catch(() => {});
    }, CHECK_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdate();
        void swReg?.update().catch(() => {});
      }
    };
    const handleOnline = () => {
      void checkForUpdate();
      void swReg?.update().catch(() => {});
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleVisibility);
    window.addEventListener('online', handleOnline);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleVisibility);
      window.removeEventListener('online', handleOnline);
    };
  }, [checkForUpdate]);

  if (!updateAvailable || dismissed) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-sm z-[80] rounded-2xl bg-white text-[#1f0d10] border border-[#f1d4d8] shadow-2xl p-4 flex items-start gap-3"
    >
      <div className="h-10 w-10 shrink-0 rounded-xl bg-[#fde8ea] text-[#b91c1c] flex items-center justify-center">
        <RefreshCw className={`h-5 w-5 ${isUpdating ? 'animate-spin' : ''}`} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-bold text-sm text-[#7f1d1d]">
          Pembaruan Tersedia
        </div>
        <p className="mt-0.5 text-xs text-[#5c3d41] leading-relaxed">
          Versi terbaru aplikasi siap dipakai tanpa perlu unduh ulang APK.
        </p>
        <div className="mt-2.5 flex items-center gap-2">
          <button
            type="button"
            disabled={isUpdating}
            onClick={() => {
              setIsUpdating(true);
              void clearCachesAndReload();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[36px] rounded-xl bg-[#b91c1c] hover:bg-[#991b1b] text-white text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-70"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isUpdating ? 'animate-spin' : ''}`} />
            {isUpdating ? 'Memperbarui…' : 'Refresh Sekarang'}
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="px-2.5 min-h-[36px] rounded-xl text-xs font-medium text-[#6b474b] hover:bg-[#faf2f3] cursor-pointer"
          >
            Nanti
          </button>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Tutup pemberitahuan pembaruan"
        className="h-8 w-8 shrink-0 rounded-lg flex items-center justify-center text-[#7c6166] hover:bg-[#faf2f3] cursor-pointer"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  if (isInstalled) return null;

  if (deferredPrompt) {
    return (
      <button
        type="button"
        onClick={() => {
          void deferredPrompt.prompt().then(async () => {
            const { outcome } = await deferredPrompt.userChoice;
            if (outcome === 'accepted') {
              setIsInstalled(true);
            }
            setDeferredPrompt(null);
          });
        }}
        className={`inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/12 hover:bg-white/22 text-white font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          compact ? 'px-3 min-h-[38px] text-xs' : 'px-3.5 min-h-[42px] text-xs'
        }`}
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        Pasang
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/12 hover:bg-white/22 text-white font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            compact ? 'px-3 min-h-[38px] text-xs' : 'px-3.5 min-h-[42px] text-xs'
          }`}
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          Pasang
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-[90] flex items-center justify-center p-4"
            style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
          >
            <div className="w-full max-w-sm rounded-2xl bg-white text-[#1f0d10] p-6 shadow-2xl">
              <h3 className="font-bold text-base text-[#7f1d1d]">
                Pasang di iPhone / iPad
              </h3>
              <p className="mt-2 text-sm text-[#5c3d41] leading-relaxed">
                1. Ketuk tombol <strong>Bagikan (Share)</strong> di Safari.
                <br />
                2. Pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full min-h-[44px] rounded-xl bg-[#b91c1c] text-white text-sm font-semibold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
