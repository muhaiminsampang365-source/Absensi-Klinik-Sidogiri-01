import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, MapPin, X } from 'lucide-react';
import { isMobileDevice } from '../data/clinicData';

const DISMISS_SESSION_KEY = 'ks_gps_prompt_dismissed';

type PromptState = 'checking' | 'hidden' | 'prompt' | 'denied' | 'gps_error' | 'granted';

export function LocationPermissionPrompt() {
  const [state, setState] = useState<PromptState>('checking');
  const [isRequesting, setIsRequesting] = useState(false);

  useEffect(() => {
    // Only ask on phones / tablets / Android APK WebViews; laptop & desktop bypass GPS
    if (!isMobileDevice()) {
      setState('hidden');
      return;
    }

    let dismissed = false;
    try {
      dismissed = sessionStorage.getItem(DISMISS_SESSION_KEY) === '1';
    } catch {
      dismissed = false;
    }

    if (!navigator.geolocation) {
      setState(dismissed ? 'hidden' : 'gps_error');
      return;
    }

    let permissionStatus: PermissionStatus | null = null;
    let cancelled = false;

    const syncFromPermission = (perm: PermissionState) => {
      if (cancelled) return;
      if (perm === 'granted') {
        setState('hidden');
      } else if (perm === 'denied') {
        setState(dismissed ? 'hidden' : 'denied');
      } else {
        setState(dismissed ? 'hidden' : 'prompt');
      }
    };

    if (navigator.permissions && typeof navigator.permissions.query === 'function') {
      navigator.permissions
        .query({ name: 'geolocation' as PermissionName })
        .then((status) => {
          if (cancelled) return;
          permissionStatus = status;
          syncFromPermission(status.state);
          status.onchange = () => {
            if (status.state === 'granted') {
              setState('hidden');
            } else if (status.state === 'denied') {
              setState('denied');
            }
          };
        })
        .catch(() => {
          if (!cancelled) {
            setState(dismissed ? 'hidden' : 'prompt');
          }
        });
    } else {
      // Older Android WebViews without Permissions API: show friendly prompt on launch
      setState(dismissed ? 'hidden' : 'prompt');
    }

    return () => {
      cancelled = true;
      if (permissionStatus) {
        permissionStatus.onchange = null;
      }
    };
  }, []);

  const handleDismiss = useCallback(() => {
    try {
      sessionStorage.setItem(DISMISS_SESSION_KEY, '1');
    } catch {
      // ignore storage errors
    }
    setState('hidden');
  }, []);

  const handleRequestPermission = useCallback(() => {
    if (!navigator.geolocation) {
      setState('gps_error');
      return;
    }

    setIsRequesting(true);
    navigator.geolocation.getCurrentPosition(
      () => {
        setIsRequesting(false);
        setState('granted');
        window.setTimeout(() => setState('hidden'), 1800);
      },
      (err) => {
        setIsRequesting(false);
        if (err.code === 1) {
          setState('denied');
        } else {
          setState('gps_error');
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  }, []);

  if (state === 'checking' || state === 'hidden') {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(15, 10, 12, 0.62)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="gps-prompt-title"
    >
      <div className="w-full max-w-sm rounded-3xl bg-white text-[#1f0d10] p-6 shadow-2xl border border-[#f1d4d8]">
        {state === 'granted' ? (
          <div className="flex flex-col items-center text-center py-3">
            <div className="h-14 w-14 rounded-full bg-[#e8f7ee] text-[#15804d] flex items-center justify-center mb-3">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2
              id="gps-prompt-title"
              className="font-bold text-lg text-[#0f1f16]"
            >
              Izin Lokasi Aktif
            </h2>
            <p className="mt-1 text-sm text-[#5a6e62]">
              Aplikasi siap digunakan untuk absensi di area Klinik Sidogiri.
            </p>
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-3 mb-3">
              <div
                className="h-12 w-12 shrink-0 rounded-2xl flex items-center justify-center"
                style={{
                  backgroundColor:
                    state === 'denied' || state === 'gps_error'
                      ? '#fef3f2'
                      : '#fde8ea',
                  color: '#b91c1c',
                }}
              >
                {state === 'denied' || state === 'gps_error' ? (
                  <AlertTriangle className="h-6 w-6" />
                ) : (
                  <MapPin className="h-6 w-6" />
                )}
              </div>
              <button
                type="button"
                onClick={handleDismiss}
                aria-label="Tutup notifikasi izin lokasi"
                className="h-10 w-10 rounded-xl flex items-center justify-center text-[#7c6166] hover:bg-[#f8eff0] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <h2
              id="gps-prompt-title"
              className="font-bold text-lg leading-snug text-[#7f1d1d]"
            >
              {state === 'denied'
                ? 'Izin Lokasi Masih Ditolak'
                : state === 'gps_error'
                  ? 'Aktifkan GPS di HP Anda'
                  : 'Izinkan Akses Lokasi (GPS)'}
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-[#5c3d41]">
              {state === 'denied'
                ? 'Agar absensi di APK berjalan lancar, buka Pengaturan HP → Aplikasi → Izin → Lokasi → pilih "Izinkan saat menggunakan aplikasi", lalu tekan Coba Lagi.'
                : state === 'gps_error'
                  ? 'Lokasi GPS belum aktif atau sinyal belum terbaca. Aktifkan Lokasi/GPS di bilah atas HP Anda, lalu tekan Coba Lagi.'
                  : 'Agar absensi lewat HP/APK berjalan lancar dan akurat di area Klinik Pratama Sidogiri, mohon berikan izin akses lokasi (GPS).'}
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleRequestPermission}
                disabled={isRequesting}
                className="w-full min-h-[48px] rounded-xl bg-[#b91c1c] hover:bg-[#991b1b] active:bg-[#7f1d1d] text-white font-semibold text-sm transition-colors cursor-pointer disabled:opacity-70"
              >
                {isRequesting
                  ? 'Meminta izin lokasi…'
                  : state === 'prompt'
                    ? 'Izinkan Lokasi'
                    : 'Coba Lagi'}
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                className="w-full min-h-[44px] rounded-xl border border-[#e6cfd3] text-sm font-medium text-[#6b474b] hover:bg-[#faf2f3] transition-colors cursor-pointer"
              >
                Nanti Saja
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
