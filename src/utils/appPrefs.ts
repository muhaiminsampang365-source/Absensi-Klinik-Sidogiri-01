export type FontChoice =
  | 'montserrat'
  | 'jakarta'
  | 'poppins'
  | 'noto'
  | 'serif'
  | 'mono';

export interface FontOption {
  id: FontChoice;
  label: string;
  sample: string;
  family: string;
}

export const FONT_OPTIONS: readonly FontOption[] = [
  {
    id: 'montserrat',
    label: 'Montserrat',
    sample: 'Bawaan rapi',
    family: "'Montserrat', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  },
  {
    id: 'jakarta',
    label: 'Plus Jakarta',
    sample: 'Modern bersih',
    family: "'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  },
  {
    id: 'poppins',
    label: 'Poppins',
    sample: 'Bulat lembut',
    family: "'Poppins', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  },
  {
    id: 'noto',
    label: 'Noto Sans',
    sample: 'Jelas dibaca',
    family: "'Noto Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  },
  {
    id: 'serif',
    label: 'Serif Klasik',
    sample: 'Formal elegan',
    family: "'Cormorant Garamond', Georgia, 'Times New Roman', serif",
  },
  {
    id: 'mono',
    label: 'Monospace',
    sample: 'Tegas teknis',
    family: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  },
];

export interface AppPreferences {
  scalePercent: number; // 85..125
  fontFamily: FontChoice;
  showMenuLabels: boolean;
  soundEnabled: boolean;
}

export const DEFAULT_APP_PREFERENCES: AppPreferences = {
  scalePercent: 100,
  fontFamily: 'montserrat',
  showMenuLabels: true,
  soundEnabled: true,
};

const PREFS_STORAGE_KEY = 'ks_app_prefs';
const SEEN_ANN_STORAGE_KEY = 'ks_seen_announcements';
const SEEN_SUG_STORAGE_KEY = 'ks_seen_suggestions';
const HIJRI_OFFSET_STORAGE_KEY = 'ks_falak_hijri_offset';

export function clampScalePercent(val: number): number {
  if (!Number.isFinite(val)) return 100;
  return Math.max(85, Math.min(125, Math.round(val / 5) * 5));
}

export function loadAppPreferences(): AppPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_APP_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<AppPreferences>;
    const validFont = FONT_OPTIONS.some((f) => f.id === parsed.fontFamily)
      ? (parsed.fontFamily as FontChoice)
      : 'montserrat';
    return {
      scalePercent: clampScalePercent(parsed.scalePercent ?? 100),
      fontFamily: validFont,
      showMenuLabels:
        typeof parsed.showMenuLabels === 'boolean' ? parsed.showMenuLabels : true,
      soundEnabled:
        typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
    };
  } catch {
    return { ...DEFAULT_APP_PREFERENCES };
  }
}

export function saveAppPreferences(prefs: AppPreferences): void {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

export function applyAppPreferences(prefs: AppPreferences): void {
  if (typeof document === 'undefined') return;
  const clamped = clampScalePercent(prefs.scalePercent);
  // Adjust root rem font size so all Tailwind spacing/typography scales cleanly
  document.documentElement.style.fontSize = `${(16 * clamped) / 100}px`;

  const fontMeta = FONT_OPTIONS.find((f) => f.id === prefs.fontFamily) ?? FONT_OPTIONS[0];
  document.documentElement.style.setProperty('--ks-font', fontMeta.family);
}

export const ANNOUNCEMENT_SOUND_SRC =
  '/assets/aistudio/WhatsApp_Audio_2026-12-29_at_16.10.40_996603dd.mpeg';

let sharedAudioCtx: AudioContext | null = null;
let sharedNotifAudio: HTMLAudioElement | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

function playFallbackChime(): boolean {
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const notes: Array<{ freq: number; start: number; dur: number; gain: number }> = [
      { freq: 659.25, start: 0, dur: 0.18, gain: 0.18 }, // E5
      { freq: 880.0, start: 0.14, dur: 0.22, gain: 0.2 }, // A5
      { freq: 1046.5, start: 0.3, dur: 0.35, gain: 0.18 }, // C6
    ];

    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gain.gain.setValueAtTime(0.0001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(n.gain, now + n.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    }
    return true;
  } catch {
    return false;
  }
}

export function playNotificationSound(): boolean {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([160, 80, 160]);
    }
    if (typeof Audio === 'undefined') {
      return playFallbackChime();
    }
    if (!sharedNotifAudio) {
      sharedNotifAudio = new Audio(ANNOUNCEMENT_SOUND_SRC);
      sharedNotifAudio.preload = 'auto';
      sharedNotifAudio.volume = 1;
    }
    sharedNotifAudio.pause();
    sharedNotifAudio.currentTime = 0;
    const playPromise = sharedNotifAudio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      void playPromise.catch(() => {
        playFallbackChime();
      });
    }
    return true;
  } catch {
    return playFallbackChime();
  }
}

export function loadSeenAnnouncementIds(): Set<string> | null {
  try {
    const raw = localStorage.getItem(SEEN_ANN_STORAGE_KEY);
    if (raw === null) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set<string>(parsed.map(String)) : new Set<string>();
  } catch {
    return null;
  }
}

export function saveSeenAnnouncementIds(ids: Iterable<string>): void {
  try {
    const arr = Array.from(new Set(ids)).slice(-150);
    localStorage.setItem(SEEN_ANN_STORAGE_KEY, JSON.stringify(arr));
  } catch {
    // ignore storage errors
  }
}

export function loadSeenSuggestionIds(): Set<string> | null {
  try {
    const raw = localStorage.getItem(SEEN_SUG_STORAGE_KEY);
    if (raw === null) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set<string>(parsed.map(String)) : new Set<string>();
  } catch {
    return null;
  }
}

export function saveSeenSuggestionIds(ids: Iterable<string>): void {
  try {
    const arr = Array.from(new Set(ids)).slice(-200);
    localStorage.setItem(SEEN_SUG_STORAGE_KEY, JSON.stringify(arr));
  } catch {
    // ignore storage errors
  }
}

export function loadHijriOffset(): number {
  try {
    const saved = Number(localStorage.getItem(HIJRI_OFFSET_STORAGE_KEY));
    return Number.isFinite(saved) && saved >= -2 && saved <= 2 ? saved : 0;
  } catch {
    return 0;
  }
}

export function saveHijriOffset(offset: number): void {
  try {
    const clamped = Math.max(-2, Math.min(2, Math.round(offset)));
    localStorage.setItem(HIJRI_OFFSET_STORAGE_KEY, String(clamped));
  } catch {
    // ignore storage errors
  }
}
