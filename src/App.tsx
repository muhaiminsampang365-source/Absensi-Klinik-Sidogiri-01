/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, RefreshCw } from 'lucide-react';
import { AnnouncementBanner, SuggestionBanner } from './components/AnnouncementArt';
import { KioskAttendanceResult, LoginModal } from './components/LoginModal';
import { AppUpdateManager } from './components/AppUpdateManager';
import { AbsenView } from './components/AbsenView';
import { JadwalPoliView } from './components/JadwalPoliView';
import { StaffView } from './components/StaffView';
import { RekapView } from './components/RekapView';
import { LokasiRadiusView } from './components/LokasiRadiusView';
import { DashboardRoute, MobileDashboardHome } from './components/MobileDashboardHome';
import { RiwayatCardsView } from './components/RiwayatCardsView';
import { BottomNavBar } from './components/BottomNavBar';
import {
  PersonalSlipBisyarahView,
  ProfilView,
  ReadOnlyJadwalView,
} from './components/PersonalExtrasViews';
import { TarifKendaraanCard } from './components/TarifKendaraanCard';
import { JadwalPiketView } from './components/JadwalPiketView';
import { PengaturanView } from './components/PengaturanView';
import { DigitalFalakView } from './components/DigitalFalakView';
import { PengumumanView } from './components/PengumumanView';
import { BukberView } from './components/BukberView';
import { UsulanView } from './components/UsulanView';
import { GaleriKlinikView } from './components/GaleriKlinikView';
import { PanduanView } from './components/PanduanView';
import {
  AvatarMap,
  GalleryPhoto,
  loadStoredAvatars,
  loadStoredGallery,
  saveStoredAvatars,
  saveStoredGallery,
} from './utils/mediaStorage';
import {
  PiketCode,
  PiketOverrideMap,
  StaffPhoneMap,
  loadStoredPiketOverrides,
  loadStoredStaffPhones,
  saveStoredPiketOverrides,
  saveStoredStaffPhones,
} from './data/jadwalPiketData';
import {
  AppPreferences,
  applyAppPreferences,
  loadAppPreferences,
  loadHijriOffset,
  loadSeenAnnouncementIds,
  loadSeenSuggestionIds,
  playNotificationSound,
  saveAppPreferences,
  saveHijriOffset,
  saveSeenAnnouncementIds,
  saveSeenSuggestionIds,
} from './utils/appPrefs';
import {
  AnnouncementItem,
  AuthPasswordMap,
  BukberInfo,
  BukberRsvp,
  SuggestionItem,
  isAnnouncementExpired,
  loadStoredAnnouncements,
  loadStoredAuthPasswords,
  loadStoredBukberInfo,
  loadStoredBukberRsvps,
  loadStoredSuggestions,
  saveStoredAnnouncements,
  saveStoredAuthPasswords,
  saveStoredBukberInfo,
  saveStoredBukberRsvps,
  saveStoredSuggestions,
  verifyUserPassword,
} from './data/communityData';
import {
  AttendanceKind,
  AttendanceLog,
  AttendancePolicy,
  ClinicServiceInfo,
  DaySchedule,
  INITIAL_JADWAL_POLI,
  INITIAL_LOCATION_SETTINGS,
  INITIAL_SERVICE_INFO,
  INITIAL_STAFF,
  LOGIN_ALIAS,
  LocationPoint,
  LocationSettings,
  SHIFTS,
  STORAGE_KEYS,
  ShiftKey,
  StaffLocationMap,
  StaffMember,
  TabKey,
  buildAutoCheckoutLog,
  checkLocationRadius,
  formatClock,
  formatDuration,
  formatFullDateId,
  formatLateMinutes,
  formatLogDateOnly,
  formatLogTime,
  getAllowedLocationsForStaff,
  getCustomPiketSlotForDate,
  getFixedShift,
  getShiftDeltaMinutes,
  isActiveOpenCheckIn,
  isAdmin,
  isDeductionShift,
  isForgottenOpenCheckIn,
  isGpsExemptUser,
  isIzinLog,
  isSameLocalDate,
  isShiftStaff,
  loadStoredAttendancePolicy,
  loadStoredLocationPoints,
  loadStoredLocationSettings,
  loadStoredLogs,
  loadStoredSchedule,
  loadStoredServiceInfo,
  loadStoredStaff,
  loadStoredStaffLocations,
  saveStoredAttendancePolicy,
  saveStoredLocationPoints,
  saveStoredLocationSettings,
  saveStoredLogs,
  saveStoredSchedule,
  saveStoredServiceInfo,
  saveStoredStaff,
  saveStoredStaffLocations,
} from './data/clinicData';
import {
  addAttendanceLog,
  clearAllAttendanceLogs,
  deleteAnnouncement,
  deleteClinicGalleryPhotoFromCloud,
  deleteLocationPoint,
  deleteStaffMember,
  deleteUserAvatarFromCloud,
  fetchLatestLogForStaff,
  resetPiketOverride,
  saveAnnouncement,
  saveAttendancePolicy,
  saveBukberInfo,
  saveBukberRsvp,
  saveClinicGalleryPhotoToCloud,
  saveDaySchedule,
  saveLocationPoint,
  saveLocationSettings,
  savePiketOverride,
  saveServiceInfo,
  saveStaffLocations,
  saveStaffMember,
  saveStaffPhone,
  saveSuggestion,
  saveUserAvatarToCloud,
  saveUserPasswordHash,
  seedInitialScheduleToFirestore,
  seedInitialStaffToFirestore,
  subscribeAttendanceLogs,
  subscribeClinicGallery,
  subscribeCommunityData,
  subscribeLocationSettings,
  subscribeMultiLocations,
  subscribeSchedule,
  subscribeServiceInfo,
  subscribeStaff,
  subscribeUserAvatars,
  testAndSeedFirestore,
} from './firebase';

const TABS: ReadonlyArray<{ key: TabKey; label: string }> = [
  { key: 'a', label: 'Absen' },
  { key: 'j', label: 'Jadwal Poli' },
  { key: 's', label: 'Staf' },
  { key: 'r', label: 'Rekap' },
  { key: 'l', label: 'Lokasi' },
];

export default function App() {
  const [now, setNow] = useState<Date>(() => new Date());
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.theme);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  const [staff, setStaff] = useState<StaffMember[]>(() => loadStoredStaff());
  const [staffRemoteEmpty, setStaffRemoteEmpty] = useState(false);

  const [schedule, setSchedule] = useState<DaySchedule[]>(() => loadStoredSchedule());
  const [scheduleRemoteEmpty, setScheduleRemoteEmpty] = useState(false);

  const [serviceInfo, setServiceInfo] = useState<ClinicServiceInfo>(() =>
    loadStoredServiceInfo()
  );
  const [locationSettings, setLocationSettings] = useState<LocationSettings>(() =>
    loadStoredLocationSettings()
  );
  const [locationPoints, setLocationPoints] = useState<LocationPoint[]>(() =>
    loadStoredLocationPoints()
  );
  const [staffLocations, setStaffLocations] = useState<StaffLocationMap>(() =>
    loadStoredStaffLocations()
  );
  const [attendancePolicy, setAttendancePolicy] = useState<AttendancePolicy>(() =>
    loadStoredAttendancePolicy()
  );
  const [staffPhones, setStaffPhones] = useState<StaffPhoneMap>(() =>
    loadStoredStaffPhones()
  );
  const [authPasswords, setAuthPasswords] = useState<AuthPasswordMap>(() =>
    loadStoredAuthPasswords()
  );
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>(() =>
    loadStoredAnnouncements()
  );
  const [bukberInfo, setBukberInfo] = useState<BukberInfo>(() =>
    loadStoredBukberInfo()
  );
  const [bukberRsvps, setBukberRsvps] = useState<BukberRsvp[]>(() =>
    loadStoredBukberRsvps()
  );
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>(() =>
    loadStoredSuggestions()
  );
  const [piketOverrides, setPiketOverrides] = useState<PiketOverrideMap>(() =>
    loadStoredPiketOverrides()
  );
  const [avatars, setAvatars] = useState<AvatarMap>(() => loadStoredAvatars());
  const [galleryPhotos, setGalleryPhotos] = useState<GalleryPhoto[]>(() =>
    loadStoredGallery()
  );
  const [prefs, setPrefs] = useState<AppPreferences>(() => loadAppPreferences());
  const [hijriOffset, setHijriOffset] = useState<number>(() => loadHijriOffset());
  const [seenAnnIds, setSeenAnnIds] = useState<Set<string>>(() => {
    return loadSeenAnnouncementIds() ?? new Set<string>();
  });
  const [seenSuggestionIds, setSeenSuggestionIds] = useState<Set<string>>(() => {
    return loadSeenSuggestionIds() ?? new Set<string>();
  });
  const [annToast, setAnnToast] = useState<AnnouncementItem | null>(null);
  const [suggestionToast, setSuggestionToast] = useState<SuggestionItem | null>(null);
  const seenInitializedRef = useRef<boolean>(loadSeenAnnouncementIds() !== null);
  const seenAnnIdsRef = useRef<Set<string>>(seenAnnIds);
  const seenSugInitializedRef = useRef<boolean>(loadSeenSuggestionIds() !== null);
  const seenSugIdsRef = useRef<Set<string>>(seenSuggestionIds);
  const prefsRef = useRef<AppPreferences>(prefs);

  useEffect(() => {
    seenAnnIdsRef.current = seenAnnIds;
  }, [seenAnnIds]);

  useEffect(() => {
    seenSugIdsRef.current = seenSuggestionIds;
  }, [seenSuggestionIds]);

  useEffect(() => {
    prefsRef.current = prefs;
    applyAppPreferences(prefs);
    saveAppPreferences(prefs);
  }, [prefs]);

  const handleUpdatePrefs = useCallback((patch: Partial<AppPreferences>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleHijriOffsetChange = useCallback((next: number) => {
    setHijriOffset(next);
    saveHijriOffset(next);
  }, []);

  const [me, setMe] = useState<StaffMember | null>(() => {
    try {
      const savedUid = localStorage.getItem(STORAGE_KEYS.session);
      if (!savedUid) return null;
      // Restore session for ALL users (staff & Admin/Kabag) so the app never logs out automatically
      return loadStoredStaff().find((s) => s.uid === savedUid) ?? null;
    } catch {
      return null;
    }
  });
  const meRef = useRef<StaffMember | null>(me);

  useEffect(() => {
    meRef.current = me;
  }, [me]);

  const [logs, setLogs] = useState<AttendanceLog[]>(() => {
    try {
      const savedUid = localStorage.getItem(STORAGE_KEYS.session);
      if (!savedUid) return [];
      const found = loadStoredStaff().find((s) => s.uid === savedUid) ?? null;
      if (!found) return [];
      const cached = loadStoredLogs();
      return isAdmin(found) ? cached : cached.filter((l) => l.n === found.n);
    } catch {
      return [];
    }
  });
  const [dbReady, setDbReady] = useState(false);
  const [isCheckingDb, setIsCheckingDb] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [dashboardRoute, setDashboardRoute] = useState<DashboardRoute>('home');
  const [logsLoadedForUid, setLogsLoadedForUid] = useState<string | null>(null);
  const [autoAbsenPending, setAutoAbsenPending] = useState(false);
  const [initialAbsenFeedback, setInitialAbsenFeedback] = useState<{
    text: string;
    isWarning: boolean;
  } | null>(null);

  const checkAndConnectFirestore = useCallback(async () => {
    setIsCheckingDb(true);
    try {
      const res = await testAndSeedFirestore();
      setDbReady(res.available);
      setSyncError(res.message);
    } finally {
      setIsCheckingDb(false);
    }
  }, []);

  useEffect(() => {
    void checkAndConnectFirestore();
  }, [checkAndConnectFirestore]);

  // Automatically reconnect to Firestore if the device regains internet or returns to foreground
  useEffect(() => {
    if (dbReady) return;
    const handleReconnect = () => {
      if (navigator.onLine) {
        void checkAndConnectFirestore();
      }
    };
    window.addEventListener('online', handleReconnect);
    const handleVisible = () => {
      if (document.visibilityState === 'visible') {
        handleReconnect();
      }
    };
    document.addEventListener('visibilitychange', handleVisible);
    return () => {
      window.removeEventListener('online', handleReconnect);
      document.removeEventListener('visibilitychange', handleVisible);
    };
  }, [dbReady, checkAndConnectFirestore]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(STORAGE_KEYS.theme, isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  // Realtime sync: Daftar Staf (only attached once Firestore database is confirmed available)
  useEffect(() => {
    if (!dbReady) return;
    const unsubscribe = subscribeStaff(
      (remoteStaff, isEmpty) => {
        setStaffRemoteEmpty(isEmpty);
        if (!isEmpty && remoteStaff.length > 0) {
          setStaff(remoteStaff);
          saveStoredStaff(remoteStaff);
          setSyncError(null);
          setMe((prev) => {
            if (!prev) return null;
            const updated = remoteStaff.find((s) => s.uid === prev.uid);
            return updated ?? prev;
          });
        } else if (isEmpty) {
          setStaff((prev) => (prev.length > 0 ? prev : INITIAL_STAFF));
        }
      },
      (friendlyMessage) => {
        setSyncError(friendlyMessage);
      }
    );
    return unsubscribe;
  }, [dbReady]);

  // Realtime sync: Jadwal Poli
  useEffect(() => {
    if (!dbReady) return;
    const unsubscribe = subscribeSchedule(
      (remoteSchedule, isEmpty) => {
        setScheduleRemoteEmpty(isEmpty);
        if (!isEmpty && remoteSchedule.length > 0) {
          setSchedule(remoteSchedule);
          saveStoredSchedule(remoteSchedule);
          setSyncError(null);
        } else if (isEmpty) {
          setSchedule((prev) => (prev.length > 0 ? prev : INITIAL_JADWAL_POLI));
        }
      },
      (friendlyMessage) => {
        setSyncError(friendlyMessage);
      }
    );
    return unsubscribe;
  }, [dbReady]);

  // Realtime sync: Informasi Pelayanan
  useEffect(() => {
    if (!dbReady) return;
    const unsubscribe = subscribeServiceInfo(
      (remoteInfo) => {
        if (remoteInfo) {
          setServiceInfo(remoteInfo);
          saveStoredServiceInfo(remoteInfo);
        } else {
          setServiceInfo((prev) => prev ?? INITIAL_SERVICE_INFO);
        }
      },
      (friendlyMessage) => {
        setSyncError(friendlyMessage);
      }
    );
    return unsubscribe;
  }, [dbReady]);

  // Realtime sync: Pengaturan Radius & Koordinat Lokasi
  useEffect(() => {
    if (!dbReady) return;
    const unsubscribe = subscribeLocationSettings(
      (remoteSettings) => {
        if (remoteSettings) {
          setLocationSettings(remoteSettings);
          saveStoredLocationSettings(remoteSettings);
        } else {
          setLocationSettings(INITIAL_LOCATION_SETTINGS);
        }
      },
      (friendlyMessage) => {
        setSyncError(friendlyMessage);
      }
    );
    return unsubscribe;
  }, [dbReady]);

  // Realtime sync: Banyak Titik Lokasi & Penugasan Lokasi per Staf
  useEffect(() => {
    if (!dbReady) return;
    const unsubscribe = subscribeMultiLocations(
      ({ points, staffLocations: assignments, attendancePolicy: remotePolicy, staffPhones: remotePhones }) => {
        setLocationPoints(points);
        saveStoredLocationPoints(points);
        setStaffLocations(assignments);
        saveStoredStaffLocations(assignments);
        setAttendancePolicy(remotePolicy);
        saveStoredAttendancePolicy(remotePolicy);
        setStaffPhones(remotePhones);
        saveStoredStaffPhones(remotePhones);
      },
      (friendlyMessage) => {
        setSyncError(friendlyMessage);
      }
    );
    return unsubscribe;
  }, [dbReady]);

  // Realtime sync: Kata sandi hash, Pengumuman, Bukber Ramadhan, dan Usulan & Kritikan
  useEffect(() => {
    if (!dbReady) return;
    const unsubscribe = subscribeCommunityData(
      ({
        authPasswords: remotePwds,
        announcements: remoteAnn,
        bukberInfo: remoteBukber,
        bukberRsvps: remoteRsvps,
        suggestions: remoteSuggestions,
        piketOverrides: remotePiketOverrides,
      }) => {
        setAuthPasswords(remotePwds);
        saveStoredAuthPasswords(remotePwds);
        setAnnouncements(remoteAnn);
        saveStoredAnnouncements(remoteAnn);
        setBukberInfo(remoteBukber);
        saveStoredBukberInfo(remoteBukber);
        setBukberRsvps(remoteRsvps);
        saveStoredBukberRsvps(remoteRsvps);
        setSuggestions(remoteSuggestions);
        saveStoredSuggestions(remoteSuggestions);
        setPiketOverrides(remotePiketOverrides);
        saveStoredPiketOverrides(remotePiketOverrides);

        // Detect newly published active announcements & trigger sound + banner + system notification
        const activeRemoteAnn = remoteAnn.filter((a) => !isAnnouncementExpired(a));
        const incomingIds = activeRemoteAnn.map((a) => a.id);
        if (!seenInitializedRef.current) {
          seenInitializedRef.current = true;
          const seeded = new Set(incomingIds);
          setSeenAnnIds(seeded);
          saveSeenAnnouncementIds(seeded);
        } else {
          const unseen = activeRemoteAnn.filter((a) => !seenAnnIdsRef.current.has(a.id));
          if (unseen.length > 0) {
            const newest = [...unseen].sort((a, b) => b.createdAt - a.createdAt)[0];
            if (newest) {
              setAnnToast(newest);
              if (prefsRef.current.soundEnabled) {
                playNotificationSound();
              }
              if (
                typeof Notification !== 'undefined' &&
                Notification.permission === 'granted'
              ) {
                try {
                  new Notification(`Pengumuman: ${newest.title}`, {
                    body: newest.body,
                    icon: '/pwa-192x192.png?v=2',
                  });
                } catch {
                  // ignore notification errors in WebView
                }
              }
            }
          }
        }

        // Detect newly submitted suggestions & notify Admin/Kabag
        const incomingSugIds = remoteSuggestions.map((s) => s.id);
        if (!seenSugInitializedRef.current) {
          seenSugInitializedRef.current = true;
          const seededSug = new Set(incomingSugIds);
          seenSugIdsRef.current = seededSug;
          setSeenSuggestionIds(seededSug);
          saveSeenSuggestionIds(seededSug);
        } else if (isAdmin(meRef.current)) {
          const unseenSug = remoteSuggestions.filter(
            (s) => s.status === 'baru' && !seenSugIdsRef.current.has(s.id)
          );
          if (unseenSug.length > 0) {
            const newestSug = [...unseenSug].sort((a, b) => b.createdAt - a.createdAt)[0];
            if (newestSug) {
              setSuggestionToast(newestSug);
              if (prefsRef.current.soundEnabled) {
                playNotificationSound();
              }
              if (
                typeof Notification !== 'undefined' &&
                Notification.permission === 'granted'
              ) {
                try {
                  const senderLabel = newestSug.anonymous ? 'Anonim' : newestSug.name;
                  new Notification(`${newestSug.category} Baru: ${senderLabel}`, {
                    body: newestSug.message,
                    icon: '/pwa-192x192.png?v=2',
                  });
                } catch {
                  // ignore notification errors in WebView
                }
              }
            }
          }
        }
      },
      (friendlyMessage) => {
        setSyncError(friendlyMessage);
      }
    );
    return unsubscribe;
  }, [dbReady]);

  // Realtime sync: Foto profil staf & Galeri Klinik (silent fallback if rules not yet published)
  useEffect(() => {
    if (!dbReady) return;
    const unsubAvatars = subscribeUserAvatars((remoteAvatars) => {
      if (Object.keys(remoteAvatars).length === 0) return;
      setAvatars((prev) => {
        const merged = { ...prev, ...remoteAvatars };
        saveStoredAvatars(merged);
        return merged;
      });
    });
    const unsubGallery = subscribeClinicGallery((remotePhotos) => {
      if (remotePhotos.length === 0) return;
      setGalleryPhotos(remotePhotos);
      saveStoredGallery(remotePhotos);
    });
    return () => {
      unsubAvatars();
      unsubGallery();
    };
  }, [dbReady]);

  // Realtime sync: Rekap Absensi scoped to active user role
  useEffect(() => {
    if (!dbReady || !me) return;

    const unsubscribe = subscribeAttendanceLogs(
      me,
      (remoteLogs) => {
        setLogs(remoteLogs);
        saveStoredLogs(remoteLogs);
        setLogsLoadedForUid(me.uid);
        setSyncError(null);
      },
      (friendlyMessage) => {
        setSyncError(friendlyMessage);
      }
    );

    return unsubscribe;
  }, [dbReady, me]);

  const userIsAdmin = isAdmin(me);

  const activeAnnouncements = useMemo(
    () => announcements.filter((a) => !isAnnouncementExpired(a)),
    [announcements]
  );

  const unreadSuggestionsCount = useMemo(
    () => suggestions.filter((s) => s.status === 'baru').length,
    [suggestions]
  );

  const myLogs = useMemo(() => {
    if (!me) return [];
    return logs.filter((l) => l.n === me.n);
  }, [logs, me]);

  const findStaffByLogin = useCallback(
    (rawUser: string): StaffMember | undefined => {
      if (!rawUser) return undefined;
      return staff.find(
        (s) =>
          s.uid === rawUser ||
          s.aliasUid === rawUser ||
          (LOGIN_ALIAS[rawUser] && s.uid === LOGIN_ALIAS[rawUser])
      );
    },
    [staff]
  );

  const getCachedLatestLog = useCallback(
    (member: StaffMember): AttendanceLog | null => {
      const matched = logs.filter((l) => l.n === member.n);
      if (matched.length === 0) return null;
      return [...matched].sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0))[matched.length - 1] ?? null;
    },
    [logs]
  );

  const handleLogin = async (rawUser: string, password: string): Promise<boolean> => {
    const found = findStaffByLogin(rawUser);
    if (!found) return false;

    const requiresPassword = isAdmin(found) || Boolean(authPasswords[found.uid]);
    if (requiresPassword) {
      const ok = await verifyUserPassword(found.uid, password, authPasswords);
      if (!ok) return false;
    }

    setLogs([]);
    saveStoredLogs([]);
    setMe(found);
    setDashboardRoute('home');
    setLogsLoadedForUid(null);
    setAutoAbsenPending(false);
    setInitialAbsenFeedback(null);
    try {
      localStorage.setItem(STORAGE_KEYS.session, found.uid);
    } catch {
      // ignore storage errors
    }
    return true;
  };

  const handleBiometricLogin = (uid: string): boolean => {
    const found = findStaffByLogin(uid);
    if (!found) return false;

    setLogs([]);
    saveStoredLogs([]);
    setMe(found);
    setDashboardRoute('home');
    setLogsLoadedForUid(null);
    setAutoAbsenPending(false);
    setInitialAbsenFeedback({
      text: `✓ Login berhasil sebagai ${found.n} (ID ${found.uid}).`,
      isWarning: false,
    });
    try {
      localStorage.setItem(STORAGE_KEYS.session, found.uid);
    } catch {
      // ignore storage errors
    }
    return true;
  };

  const handleKeepSession = (
    member: StaffMember,
    feedback?: { text: string; isWarning: boolean }
  ) => {
    setLogs((prev) => {
      const next = prev.filter((l) => l.n === member.n);
      saveStoredLogs(next);
      return next;
    });
    setMe(member);
    setDashboardRoute('absen');
    setLogsLoadedForUid(null);
    setAutoAbsenPending(false);
    setInitialAbsenFeedback(feedback ?? null);
    try {
      localStorage.setItem(STORAGE_KEYS.session, member.uid);
    } catch {
      // ignore storage errors
    }
  };

  const handleLogout = () => {
    setLogs([]);
    saveStoredLogs([]);
    setMe(null);
    setDashboardRoute('home');
    setLogsLoadedForUid(null);
    setAutoAbsenPending(false);
    setInitialAbsenFeedback(null);
    try {
      localStorage.removeItem(STORAGE_KEYS.session);
    } catch {
      // ignore storage errors
    }
  };

  const handleNavigate = (route: DashboardRoute) => {
    if (
      !userIsAdmin &&
      (route === 'staff' ||
        route === 'rekap' ||
        route === 'lokasi' ||
        route === 'bisyarah')
    ) {
      setDashboardRoute('home');
      return;
    }
    if (route === 'pengumuman') {
      const nextSeen = new Set<string>(seenAnnIdsRef.current);
      for (const a of announcements) nextSeen.add(a.id);
      seenAnnIdsRef.current = nextSeen;
      setSeenAnnIds(nextSeen);
      saveSeenAnnouncementIds(nextSeen);
      setAnnToast(null);
    }
    if (route === 'usulan' && userIsAdmin) {
      const nextSeenSug = new Set<string>(seenSugIdsRef.current);
      for (const s of suggestions) nextSeenSug.add(s.id);
      seenSugIdsRef.current = nextSeenSug;
      setSeenSuggestionIds(nextSeenSug);
      saveSeenSuggestionIds(nextSeenSug);
      setSuggestionToast(null);
    }
    setDashboardRoute(route);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveStaff = async (member: StaffMember): Promise<void> => {
    try {
      await saveStaffMember(member, me);
      setSyncError(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal menyimpan staf ke Firebase.';
      setSyncError(message);
      throw err;
    }
  };

  const handleDeleteStaff = async (uid: string): Promise<void> => {
    try {
      await deleteStaffMember(uid, me);
      setSyncError(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal menghapus staf dari Firebase.';
      setSyncError(message);
    }
  };

  const handleSeedStaff = async (): Promise<void> => {
    try {
      await seedInitialStaffToFirestore(me);
      setSyncError(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal menyimpan daftar staf awal ke Firebase.';
      setSyncError(message);
    }
  };

  const handleSaveDay = async (day: DaySchedule): Promise<void> => {
    try {
      await saveDaySchedule(day, me);
      setSyncError(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal menyimpan jadwal poli ke Firebase.';
      setSyncError(message);
      throw err;
    }
  };

  const handleSaveServiceInfo = async (info: ClinicServiceInfo): Promise<void> => {
    try {
      await saveServiceInfo(info, me);
      setSyncError(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal menyimpan info pelayanan ke Firebase.';
      setSyncError(message);
      throw err;
    }
  };

  const handleSaveLocationSettings = async (
    nextSettings: LocationSettings
  ): Promise<void> => {
    try {
      await saveLocationSettings(nextSettings, me);
      setLocationSettings(nextSettings);
      saveStoredLocationSettings(nextSettings);
      setSyncError(null);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan pengaturan lokasi ke Firebase.';
      setSyncError(message);
      throw err;
    }
  };

  const handleSaveLocationPoint = async (point: LocationPoint): Promise<void> => {
    try {
      const saved = await saveLocationPoint(point, me);
      setLocationPoints((prev) => {
        const next = [...prev.filter((p) => p.id !== saved.id), saved].sort((a, b) => {
          if (a.id === 'utama' && b.id !== 'utama') return -1;
          if (b.id === 'utama' && a.id !== 'utama') return 1;
          return a.name.localeCompare(b.name, 'id');
        });
        saveStoredLocationPoints(next);
        return next;
      });
      setSyncError(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal menyimpan titik lokasi ke Firebase.';
      setSyncError(message);
      throw err;
    }
  };

  const handleDeleteLocationPoint = async (point: LocationPoint): Promise<void> => {
    try {
      await deleteLocationPoint(point, me);
      setLocationPoints((prev) => {
        const next = prev.filter((p) => p.id !== point.id);
        saveStoredLocationPoints(next);
        return next;
      });
      setStaffLocations((prev) => {
        const next: StaffLocationMap = {};
        for (const [uid, ids] of Object.entries(prev)) {
          next[uid] = ids.filter((id) => id !== point.id);
        }
        saveStoredStaffLocations(next);
        return next;
      });
      setSyncError(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal menghapus titik lokasi di Firebase.';
      setSyncError(message);
      throw err;
    }
  };

  const handleSaveStaffLocations = async (
    member: StaffMember,
    locationIds: string[]
  ): Promise<void> => {
    try {
      const fitted = await saveStaffLocations(member, locationIds, me);
      setStaffLocations((prev) => {
        const next: StaffLocationMap = { ...prev, [member.uid]: fitted };
        saveStoredStaffLocations(next);
        return next;
      });
      setSyncError(null);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan lokasi staf ke Firebase.';
      setSyncError(message);
      throw err;
    }
  };

  const handleSaveAttendancePolicy = async (nextPolicy: AttendancePolicy): Promise<void> => {
    try {
      const saved = await saveAttendancePolicy(nextPolicy, me);
      setAttendancePolicy(saved);
      saveStoredAttendancePolicy(saved);
      setSyncError(null);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan aturan jam piket ke Firebase.';
      setSyncError(message);
      throw err;
    }
  };

  const handleSaveStaffPhone = async (
    member: StaffMember,
    rawPhone: string
  ): Promise<void> => {
    try {
      const normalized = await saveStaffPhone(member, rawPhone, me);
      setStaffPhones((prev) => {
        const next: StaffPhoneMap = { ...prev };
        if (normalized) {
          next[member.uid] = normalized;
        } else {
          delete next[member.uid];
        }
        saveStoredStaffPhones(next);
        return next;
      });
      setSyncError(null);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan nomor WA staf ke Firebase.';
      setSyncError(message);
      throw err;
    }
  };

  const handleSavePasswordHash = async (passwordHash: string): Promise<void> => {
    if (!me) return;
    await saveUserPasswordHash(me, passwordHash);
    setAuthPasswords((prev) => {
      const next = { ...prev, [me.uid]: passwordHash };
      saveStoredAuthPasswords(next);
      return next;
    });
    setSyncError(null);
  };

  const handleSaveAnnouncement = async (item: AnnouncementItem): Promise<void> => {
    await saveAnnouncement(item, me);
    setAnnouncements((prev) => {
      const next = [item, ...prev.filter((a) => a.id !== item.id)].sort((a, b) => {
        if (a.priority !== b.priority) return a.priority === 'penting' ? -1 : 1;
        return b.createdAt - a.createdAt;
      });
      saveStoredAnnouncements(next);
      return next;
    });
    // Mark publisher's own announcement as seen on this device
    const nextSeen = new Set<string>(seenAnnIdsRef.current);
    nextSeen.add(item.id);
    setSeenAnnIds(nextSeen);
    saveSeenAnnouncementIds(nextSeen);
    setSyncError(null);
  };

  const handleDeleteAnnouncement = async (id: string): Promise<void> => {
    await deleteAnnouncement(id, me);
    setAnnouncements((prev) => {
      const next = prev.filter((a) => a.id !== id);
      saveStoredAnnouncements(next);
      return next;
    });
    setSyncError(null);
  };

  const handleSaveBukberInfo = async (info: BukberInfo): Promise<void> => {
    await saveBukberInfo(info, me);
    setBukberInfo(info);
    saveStoredBukberInfo(info);
    setSyncError(null);
  };

  const handleSaveBukberRsvp = async (rsvp: BukberRsvp): Promise<void> => {
    await saveBukberRsvp(rsvp, me);
    setBukberRsvps((prev) => {
      const next = [rsvp, ...prev.filter((r) => r.uid !== rsvp.uid)].sort(
        (a, b) => b.updatedAt - a.updatedAt
      );
      saveStoredBukberRsvps(next);
      return next;
    });
    setSyncError(null);
  };

  const handleSaveSuggestion = async (item: SuggestionItem): Promise<void> => {
    if (isAdmin(me)) {
      const nextSeenSug = new Set<string>(seenSugIdsRef.current);
      nextSeenSug.add(item.id);
      seenSugIdsRef.current = nextSeenSug;
      setSeenSuggestionIds(nextSeenSug);
      saveSeenSuggestionIds(nextSeenSug);
    }
    await saveSuggestion(item, me);
    setSuggestions((prev) => {
      const next = [item, ...prev.filter((s) => s.id !== item.id)].sort(
        (a, b) => b.createdAt - a.createdAt
      );
      saveStoredSuggestions(next);
      return next;
    });
    setSyncError(null);
  };

  const handleSavePiketOverride = async (
    uid: string,
    staffName: string,
    days: Partial<Record<number, PiketCode>>
  ): Promise<void> => {
    const clean = await savePiketOverride(uid, staffName, days, me);
    setPiketOverrides((prev) => {
      const next: PiketOverrideMap = { ...prev, [uid]: clean };
      saveStoredPiketOverrides(next);
      return next;
    });
    setSyncError(null);
  };

  const handleResetPiketOverride = async (uid: string, staffName: string): Promise<void> => {
    await resetPiketOverride(uid, staffName, me);
    setPiketOverrides((prev) => {
      const next: PiketOverrideMap = { ...prev };
      delete next[uid];
      saveStoredPiketOverrides(next);
      return next;
    });
    setSyncError(null);
  };

  const handleSaveAvatar = async (
    dataUrl: string
  ): Promise<{ syncedCloud: boolean }> => {
    if (!me) return { syncedCloud: false };
    setAvatars((prev) => {
      const next: AvatarMap = { ...prev, [me.uid]: dataUrl };
      saveStoredAvatars(next);
      return next;
    });
    const syncedCloud = dbReady ? await saveUserAvatarToCloud(me.uid, dataUrl) : false;
    return { syncedCloud };
  };

  const handleDeleteAvatar = async (): Promise<void> => {
    if (!me) return;
    setAvatars((prev) => {
      const next: AvatarMap = { ...prev };
      delete next[me.uid];
      saveStoredAvatars(next);
      return next;
    });
    if (dbReady) {
      await deleteUserAvatarFromCloud(me.uid);
    }
  };

  const handleSaveGalleryPhoto = async (
    photo: GalleryPhoto
  ): Promise<{ syncedCloud: boolean }> => {
    setGalleryPhotos((prev) => {
      const next = [photo, ...prev.filter((p) => p.id !== photo.id)].sort(
        (a, b) => b.createdAt - a.createdAt
      );
      saveStoredGallery(next);
      return next;
    });
    const syncedCloud = dbReady ? await saveClinicGalleryPhotoToCloud(photo) : false;
    return { syncedCloud };
  };

  const handleDeleteGalleryPhoto = async (id: string): Promise<void> => {
    setGalleryPhotos((prev) => {
      const next = prev.filter((p) => p.id !== id);
      saveStoredGallery(next);
      return next;
    });
    if (dbReady) {
      await deleteClinicGalleryPhotoFromCloud(id);
    }
  };

  const handleSeedSchedule = async (): Promise<void> => {
    try {
      await seedInitialScheduleToFirestore(me);
      setSyncError(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal menyimpan jadwal awal ke Firebase.';
      setSyncError(message);
    }
  };

  const handleClearLogs = async (): Promise<void> => {
    if (!me) return;
    try {
      if (dbReady) {
        await clearAllAttendanceLogs(me);
      }
      setLogs([]);
      saveStoredLogs([]);
      setSyncError(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal menghapus data rekap di Firebase.';
      setSyncError(message);
    }
  };

  const handleSubmitAttendance = async (
    kind: AttendanceKind,
    selectedShift: ShiftKey
  ): Promise<{ text: string; isWarning: boolean } | null> => {
    if (!me) return null;

    if (!dbReady) {
      const retry = await testAndSeedFirestore();
      setDbReady(retry.available);
      setSyncError(retry.message);
      if (!retry.available) {
        return {
          text:
            retry.message ??
            'Server database sedang tidak terjangkau. Periksa koneksi internet lalu coba lagi.',
          isWarning: true,
        };
      }
    }

    const current = new Date();
    const formattedTime = formatLogTime(current);
    const fullTimeLabel = `${formatFullDateId(current)} pukul ${formatClock(current)} WIB`;
    const lastMine = myLogs.length > 0 ? myLogs[myLogs.length - 1] : null;
    const hasOpenCheckIn = isActiveOpenCheckIn(lastMine, current.getTime());

    if (kind === 'Pulang' && !hasOpenCheckIn) {
      return {
        text: 'Tidak bisa absen Pulang sebelum absen Masuk terlebih dahulu. Silakan tekan tombol Masuk terlebih dahulu.',
        isWarning: true,
      };
    }

    if (
      (kind === 'Masuk' || kind === 'Pulang') &&
      !isAdmin(me) &&
      !isGpsExemptUser(me, attendancePolicy) &&
      locationSettings.enabled
    ) {
      const allowedPoints = getAllowedLocationsForStaff(
        me.uid,
        locationPoints,
        staffLocations,
        locationSettings
      );
      const locCheck = await checkLocationRadius(
        locationSettings,
        allowedPoints,
        kind === 'Pulang' ? 'pulang' : 'masuk'
      );
      if (!locCheck.ok) {
        return {
          text: locCheck.message,
          isWarning: true,
        };
      }
    }

    let autoClosedNote = '';
    if (
      kind === 'Masuk' &&
      attendancePolicy.autoCheckoutEnabled &&
      lastMine &&
      isForgottenOpenCheckIn(lastMine, current.getTime())
    ) {
      try {
        const autoLog = buildAutoCheckoutLog(lastMine, attendancePolicy, {
          referenceTs: current.getTime(),
        });
        await addAttendanceLog(autoLog, me);
        const penaltyEligible = Boolean(lastMine.sh && isDeductionShift(lastMine.sh));
        const penaltyLabel = formatLateMinutes(attendancePolicy.noCheckoutPenaltyMinutes);
        autoClosedNote = ` Catatan: absen pulang otomatis tercatat untuk ${lastMine.w}${
          penaltyEligible && attendancePolicy.noCheckoutPenaltyMinutes > 0
            ? ` (potong ${penaltyLabel}).`
            : '.'
        }`;
      } catch {
        // Non-blocking fallback: virtual auto-checkout will still apply in reports
      }
    }

    if (kind === 'Izin') {
      if (hasOpenCheckIn && lastMine) {
        return {
          text: `Anda masih tercatat masuk sejak ${lastMine.w}. Silakan tekan tombol Pulang terlebih dahulu.`,
          isWarning: true,
        };
      }
      if (
        lastMine &&
        isIzinLog(lastMine) &&
        lastMine.ts &&
        isSameLocalDate(new Date(lastMine.ts), current)
      ) {
        return {
          text: `Anda sudah tercatat Izin hari ini (${formatFullDateId(current)}).`,
          isWarning: true,
        };
      }

      try {
        await addAttendanceLog(
          {
            uid: me.uid,
            ts: current.getTime(),
            w: formatLogDateOnly(current),
            n: me.n,
            r: me.r,
            k: 'Izin',
            m: 'Izin',
            st: 'Izin (tanpa jam)',
          },
          me
        );
        setSyncError(null);
        return {
          text: `✓ ${me.n} — Izin berhasil dicatat (${formatFullDateId(current)}). Tidak ada jam masuk/pulang.`,
          isWarning: false,
        };
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Gagal menyimpan izin ke Firebase.';
        setSyncError(message);
        return { text: message, isWarning: true };
      }
    }

    if (!isShiftStaff(me)) {
      if (kind === 'Masuk' && hasOpenCheckIn && lastMine) {
        return {
          text: `Anda sudah tercatat masuk sejak ${lastMine.w}. Silakan tekan tombol Pulang terlebih dahulu.`,
          isWarning: true,
        };
      }

      let status = 'Tepat waktu';
      let warn = false;
      let feedbackSuffix = '';

      if (kind === 'Masuk') {
        const nowMin = current.getHours() * 60 + current.getMinutes();
        const customSlot = getCustomPiketSlotForDate(me.uid, current);
        const startMin = customSlot ? customSlot.startMin : 480;
        const lateMinutes = Math.max(0, nowMin - startMin);
        const prefix = customSlot ? `${customSlot.label} · ` : '';
        if (lateMinutes > 0) {
          const lateLabel = formatLateMinutes(lateMinutes);
          status = `${prefix}Telat ${lateLabel}`;
          warn = true;
          feedbackSuffix = ` ${customSlot ? `${customSlot.label} (${customSlot.range}) · ` : ''}Telat ${lateLabel}.`;
        } else if (customSlot) {
          status = `${customSlot.label} · Tepat waktu`;
          feedbackSuffix = ` ${customSlot.label} (${customSlot.range}).`;
        }
      } else if (hasOpenCheckIn && lastMine?.ts) {
        const durationMinutes = Math.max(
          0,
          Math.floor((current.getTime() - lastMine.ts) / 60000)
        );
        const checkInLabel = `${formatFullDateId(new Date(lastMine.ts))} ${formatClock(new Date(lastMine.ts))}`;
        status = `Durasi ${formatDuration(durationMinutes)} · Tercatat`;
        feedbackSuffix = ` Masuk: ${checkInLabel}. Total jam piket: ${formatDuration(durationMinutes)}.`;
      } else {
        status = 'Tercatat';
      }

      try {
        await addAttendanceLog(
          {
            uid: me.uid,
            ts: current.getTime(),
            w: formattedTime,
            n: me.n,
            r: me.r,
            k: kind,
            m: isAdmin(me) ? 'Username & Sandi' : 'ID Personalia',
            st: status,
          },
          me
        );
        setSyncError(null);
        return {
          text: `✓ ${me.n} — Absen ${kind} berhasil. ${fullTimeLabel}.${feedbackSuffix}${autoClosedNote}`,
          isWarning: warn,
        };
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Gagal menyimpan absensi ke Firebase.';
        setSyncError(message);
        return { text: message, isWarning: true };
      }
    }

    const activeShift: ShiftKey = getFixedShift(me) ?? selectedShift;
    const hasFreshOpenShift = Boolean(hasOpenCheckIn && lastMine?.sh);

    if (kind === 'Masuk') {
      if (hasOpenCheckIn && lastMine) {
        return {
          text: `Anda masih tercatat masuk${lastMine.sh ? ` shift ${lastMine.sh}` : ''} sejak ${lastMine.w}. Absen pulang dulu.`,
          isWarning: true,
        };
      }

      const delta = getShiftDeltaMinutes(current, activeShift);
      if (delta < -120 || delta > 240) {
        return {
          text: `Waktu sekarang tidak sesuai shift ${activeShift} (${SHIFTS[activeShift].l}). Pilih shift yang benar.`,
          isWarning: true,
        };
      }

      const lateMinutes = delta > 0 ? delta : 0;
      const eligible = isDeductionShift(activeShift);
      const lateLabel = formatLateMinutes(lateMinutes);
      const statusText =
        lateMinutes > 0
          ? eligible
            ? `Shift ${activeShift} · Telat ${lateLabel} (potong bisyarah)`
            : `Shift ${activeShift} · Telat ${lateLabel}`
          : `Shift ${activeShift} · Tepat waktu`;

      try {
        await addAttendanceLog(
          {
            uid: me.uid,
            ts: current.getTime(),
            w: formattedTime,
            n: me.n,
            r: me.r,
            k: 'Masuk',
            m: isAdmin(me) ? 'Username & Sandi' : 'ID Personalia',
            st: statusText,
            sh: activeShift,
          },
          me
        );
        setSyncError(null);
        return {
          text:
            `✓ ${me.n} — Absen Masuk shift ${activeShift} (${SHIFTS[activeShift].l}) berhasil. ${fullTimeLabel}. Wajib ${SHIFTS[activeShift].h} jam.` +
            (lateMinutes > 0
              ? eligible
                ? ` Telat ${lateLabel} (masuk hitungan potong bisyarah).`
                : ` Telat ${lateLabel}.`
              : ' Tepat waktu.') +
            autoClosedNote,
          isWarning: lateMinutes > 0,
        };
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Gagal menyimpan absensi ke Firebase.';
        setSyncError(message);
        return { text: message, isWarning: true };
      }
    }

    if (!hasFreshOpenShift || !lastMine || !lastMine.sh || !lastMine.ts) {
      return {
        text: 'Belum ada absen masuk shift yang aktif. Absen Masuk dulu.',
        isWarning: true,
      };
    }

    const durationMinutes = Math.max(0, Math.floor((current.getTime() - lastMine.ts) / 60000));
    const checkInLabel = `${formatFullDateId(new Date(lastMine.ts))} ${formatClock(new Date(lastMine.ts))}`;
    const requiredMinutes = SHIFTS[lastMine.sh].h * 60;
    const deficitMinutes = Math.max(0, requiredMinutes - durationMinutes);
    const eligible = isDeductionShift(lastMine.sh);
    const statusText =
      deficitMinutes > 0
        ? eligible
          ? `Durasi ${formatDuration(durationMinutes)} · Kurang ${formatDuration(deficitMinutes)} (potong bisyarah)`
          : `Durasi ${formatDuration(durationMinutes)} · Kurang ${formatDuration(deficitMinutes)}`
        : `Durasi ${formatDuration(durationMinutes)} · Terpenuhi`;

    try {
      await addAttendanceLog(
        {
          uid: me.uid,
          ts: current.getTime(),
          w: formattedTime,
          n: me.n,
          r: me.r,
          k: 'Pulang',
          m: isAdmin(me) ? 'Username & Sandi' : 'ID Personalia',
          st: statusText,
          sh: lastMine.sh,
        },
        me
      );
      setSyncError(null);
      return {
        text:
          `✓ ${me.n} — Absen Pulang berhasil. ${fullTimeLabel}. Masuk: ${checkInLabel}. Total jam piket: ${formatDuration(durationMinutes)} (wajib ${SHIFTS[lastMine.sh].h} jam).` +
          (deficitMinutes > 0
            ? eligible
              ? ` Kurang ${formatDuration(deficitMinutes)} (masuk hitungan potong bisyarah).`
              : ` Kurang ${formatDuration(deficitMinutes)}.`
            : ' Jam kerja terpenuhi.'),
        isWarning: deficitMinutes > 0,
      };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal menyimpan absensi ke Firebase.';
      setSyncError(message);
      return { text: message, isWarning: true };
    }
  };

  const handleStaffKioskSubmit = async (
    staffMember: StaffMember,
    kind: AttendanceKind,
    selectedShift: ShiftKey,
    latestLog: AttendanceLog | null
  ): Promise<KioskAttendanceResult> => {
    const current = new Date();
    const formattedTime = formatLogTime(current);
    const fullDateLabel = formatFullDateId(current);

    if (!dbReady) {
      const retry = await testAndSeedFirestore();
      setDbReady(retry.available);
      setSyncError(retry.message);
      if (!retry.available) {
        return {
          ok: false,
          kind,
          staff: staffMember,
          checkInTs: current.getTime(),
          durationMinutes: 0,
          statusText: '',
          message:
            retry.message ??
            'Server database sedang tidak terjangkau. Periksa koneksi internet lalu coba lagi.',
          isWarning: true,
        };
      }
    }

    const hasOpenCheckIn = isActiveOpenCheckIn(latestLog, current.getTime());

    if (kind === 'Pulang' && !hasOpenCheckIn) {
      return {
        ok: false,
        kind,
        staff: staffMember,
        checkInTs: current.getTime(),
        durationMinutes: 0,
        statusText: '',
        message:
          'Tidak bisa absen Pulang sebelum absen Masuk terlebih dahulu. Silakan tekan tombol Masuk terlebih dahulu.',
        isWarning: true,
      };
    }

    if (
      (kind === 'Masuk' || kind === 'Pulang') &&
      !isGpsExemptUser(staffMember, attendancePolicy) &&
      locationSettings.enabled
    ) {
      const allowedPoints = getAllowedLocationsForStaff(
        staffMember.uid,
        locationPoints,
        staffLocations,
        locationSettings
      );
      const locCheck = await checkLocationRadius(
        locationSettings,
        allowedPoints,
        kind === 'Pulang' ? 'pulang' : 'masuk'
      );
      if (!locCheck.ok) {
        return {
          ok: false,
          kind,
          staff: staffMember,
          checkInTs: current.getTime(),
          durationMinutes: 0,
          statusText: '',
          message: locCheck.message,
          isWarning: true,
        };
      }
    }

    let kioskAutoNote = '';
    if (
      kind === 'Masuk' &&
      attendancePolicy.autoCheckoutEnabled &&
      latestLog &&
      isForgottenOpenCheckIn(latestLog, current.getTime())
    ) {
      try {
        const autoLog = buildAutoCheckoutLog(latestLog, attendancePolicy, {
          referenceTs: current.getTime(),
        });
        await addAttendanceLog(autoLog, staffMember);
        setLogs((prev) => {
          const next = [...prev, autoLog];
          saveStoredLogs(next);
          return next;
        });
        const penaltyEligible = Boolean(latestLog.sh && isDeductionShift(latestLog.sh));
        const penaltyLabel = formatLateMinutes(attendancePolicy.noCheckoutPenaltyMinutes);
        kioskAutoNote = ` (Otomatis pulang ${latestLog.w}${
          penaltyEligible && attendancePolicy.noCheckoutPenaltyMinutes > 0
            ? ` · potong ${penaltyLabel}`
            : ''
        })`;
      } catch {
        // non-blocking fallback
      }
    }

    if (kind === 'Izin') {
      if (hasOpenCheckIn && latestLog) {
        return {
          ok: false,
          kind: 'Izin',
          staff: staffMember,
          checkInTs: latestLog.ts ?? current.getTime(),
          durationMinutes: 0,
          statusText: '',
          message: `Anda masih tercatat masuk sejak ${latestLog.w}. Tekan HADIR untuk absen pulang.`,
          isWarning: true,
        };
      }
      if (
        latestLog &&
        isIzinLog(latestLog) &&
        latestLog.ts &&
        isSameLocalDate(new Date(latestLog.ts), current)
      ) {
        return {
          ok: false,
          kind: 'Izin',
          staff: staffMember,
          checkInTs: current.getTime(),
          durationMinutes: 0,
          statusText: '',
          message: `Anda sudah tercatat Izin hari ini (${fullDateLabel}).`,
          isWarning: true,
        };
      }

      const logEntry: AttendanceLog = {
        uid: staffMember.uid,
        ts: current.getTime(),
        w: formatLogDateOnly(current),
        n: staffMember.n,
        r: staffMember.r,
        k: 'Izin',
        m: 'Izin',
        st: 'Izin (tanpa jam)',
      };

      try {
        await addAttendanceLog(logEntry, staffMember);
        setSyncError(null);
        setLogs((prev) => {
          const next = [...prev, logEntry];
          saveStoredLogs(next);
          return next;
        });
        return {
          ok: true,
          kind: 'Izin',
          staff: staffMember,
          checkInTs: current.getTime(),
          durationMinutes: 0,
          statusText: 'Izin (tanpa jam)',
          message: `${fullDateLabel} · Tercatat Izin (tidak ada jam piket)`,
          isWarning: false,
        };
      } catch (err) {
        const errMsg =
          err instanceof Error ? err.message : 'Gagal menyimpan izin ke Firebase.';
        setSyncError(errMsg);
        return {
          ok: false,
          kind: 'Izin',
          staff: staffMember,
          checkInTs: current.getTime(),
          durationMinutes: 0,
          statusText: '',
          message: errMsg,
          isWarning: true,
        };
      }
    }

    if (!isShiftStaff(staffMember)) {
      if (kind === 'Masuk' && hasOpenCheckIn && latestLog) {
        return {
          ok: false,
          kind,
          staff: staffMember,
          checkInTs: latestLog.ts ?? current.getTime(),
          durationMinutes: 0,
          statusText: '',
          message: `Anda sudah tercatat masuk sejak ${latestLog.w}.`,
          isWarning: true,
        };
      }

      let statusText = 'Tepat waktu';
      let isWarning = false;
      let durationMinutes = 0;
      let message = `${fullDateLabel} · Absen Masuk berhasil`;
      let checkInTs = current.getTime();
      let checkOutTs: number | undefined;

      if (kind === 'Masuk') {
        const nowMin = current.getHours() * 60 + current.getMinutes();
        const customSlot = getCustomPiketSlotForDate(staffMember.uid, current);
        const startMin = customSlot ? customSlot.startMin : 480;
        const lateMinutes = Math.max(0, nowMin - startMin);
        const prefix = customSlot ? `${customSlot.label} · ` : '';
        if (lateMinutes > 0) {
          const lateLabel = formatLateMinutes(lateMinutes);
          statusText = `${prefix}Telat ${lateLabel}`;
          isWarning = true;
          message = `${fullDateLabel} · ${customSlot ? `${customSlot.label} (${customSlot.range}) · ` : ''}Telat ${lateLabel}`;
        } else if (customSlot) {
          statusText = `${customSlot.label} · Tepat waktu`;
          message = `${fullDateLabel} · ${customSlot.label} (${customSlot.range})`;
        }
      } else {
        checkOutTs = current.getTime();
        if (hasOpenCheckIn && latestLog?.ts) {
          checkInTs = latestLog.ts;
          durationMinutes = Math.max(
            0,
            Math.floor((current.getTime() - latestLog.ts) / 60000)
          );
          statusText = `Durasi ${formatDuration(durationMinutes)} · Tercatat`;
          message = `${fullDateLabel} · Absen Pulang berhasil`;
        } else {
          statusText = 'Tercatat';
          message = `${fullDateLabel} · Absen Pulang tercatat`;
        }
      }

      const logEntry: AttendanceLog = {
        uid: staffMember.uid,
        ts: current.getTime(),
        w: formattedTime,
        n: staffMember.n,
        r: staffMember.r,
        k: kind,
        m: 'ID Personalia',
        st: statusText,
      };

      try {
        await addAttendanceLog(logEntry, staffMember);
        setSyncError(null);
        setLogs((prev) => {
          const next = [...prev, logEntry];
          saveStoredLogs(next);
          return next;
        });
        return {
          ok: true,
          kind,
          staff: staffMember,
          checkInTs,
          checkOutTs,
          durationMinutes,
          statusText,
          message: `${message}${kioskAutoNote}`,
          isWarning,
        };
      } catch (err) {
        const errMsg =
          err instanceof Error ? err.message : 'Gagal menyimpan absensi ke Firebase.';
        setSyncError(errMsg);
        return {
          ok: false,
          kind,
          staff: staffMember,
          checkInTs,
          durationMinutes: 0,
          statusText: '',
          message: errMsg,
          isWarning: true,
        };
      }
    }

    const activeShift: ShiftKey = getFixedShift(staffMember) ?? selectedShift;

    if (kind === 'Masuk') {
      if (hasOpenCheckIn && latestLog) {
        return {
          ok: false,
          kind,
          staff: staffMember,
          checkInTs: latestLog.ts ?? current.getTime(),
          durationMinutes: 0,
          shift: latestLog.sh,
          statusText: '',
          message: `Anda masih tercatat masuk shift ${latestLog.sh ?? activeShift} sejak ${latestLog.w}.`,
          isWarning: true,
        };
      }

      const delta = getShiftDeltaMinutes(current, activeShift);
      if (delta < -120 || delta > 240) {
        return {
          ok: false,
          kind,
          staff: staffMember,
          checkInTs: current.getTime(),
          durationMinutes: 0,
          shift: activeShift,
          statusText: '',
          message: `Waktu tidak sesuai shift ${activeShift} (${SHIFTS[activeShift].l}).`,
          isWarning: true,
        };
      }

      const lateMinutes = delta > 0 ? delta : 0;
      const eligible = isDeductionShift(activeShift);
      const lateLabel = formatLateMinutes(lateMinutes);
      const statusText =
        lateMinutes > 0
          ? eligible
            ? `Shift ${activeShift} · Telat ${lateLabel} (potong bisyarah)`
            : `Shift ${activeShift} · Telat ${lateLabel}`
          : `Shift ${activeShift} · Tepat waktu`;

      const message =
        lateMinutes > 0
          ? `${fullDateLabel} · Telat ${lateLabel} (potong bisyarah)`
          : `${fullDateLabel} · Shift ${activeShift} tepat waktu`;

      const logEntry: AttendanceLog = {
        uid: staffMember.uid,
        ts: current.getTime(),
        w: formattedTime,
        n: staffMember.n,
        r: staffMember.r,
        k: 'Masuk',
        m: 'ID Personalia',
        st: statusText,
        sh: activeShift,
      };

      try {
        await addAttendanceLog(logEntry, staffMember);
        setSyncError(null);
        setLogs((prev) => {
          const next = [...prev, logEntry];
          saveStoredLogs(next);
          return next;
        });
        return {
          ok: true,
          kind: 'Masuk',
          staff: staffMember,
          checkInTs: current.getTime(),
          durationMinutes: 0,
          shift: activeShift,
          statusText,
          message: `${message}${kioskAutoNote}`,
          isWarning: lateMinutes > 0,
        };
      } catch (err) {
        const errMsg =
          err instanceof Error ? err.message : 'Gagal menyimpan absensi ke Firebase.';
        setSyncError(errMsg);
        return {
          ok: false,
          kind: 'Masuk',
          staff: staffMember,
          checkInTs: current.getTime(),
          durationMinutes: 0,
          shift: activeShift,
          statusText: '',
          message: errMsg,
          isWarning: true,
        };
      }
    }

    if (!hasOpenCheckIn || !latestLog?.sh || !latestLog.ts) {
      return {
        ok: false,
        kind: 'Pulang',
        staff: staffMember,
        checkInTs: current.getTime(),
        durationMinutes: 0,
        statusText: '',
        message: 'Belum ada absen masuk shift yang aktif.',
        isWarning: true,
      };
    }

    const durationMinutes = Math.max(0, Math.floor((current.getTime() - latestLog.ts) / 60000));
    const requiredMinutes = SHIFTS[latestLog.sh].h * 60;
    const deficitMinutes = Math.max(0, requiredMinutes - durationMinutes);
    const eligible = isDeductionShift(latestLog.sh);
    const statusText =
      deficitMinutes > 0
        ? eligible
          ? `Durasi ${formatDuration(durationMinutes)} · Kurang ${formatDuration(deficitMinutes)} (potong bisyarah)`
          : `Durasi ${formatDuration(durationMinutes)} · Kurang ${formatDuration(deficitMinutes)}`
        : `Durasi ${formatDuration(durationMinutes)} · Terpenuhi`;

    const message =
      deficitMinutes > 0
        ? `${fullDateLabel} · Kurang ${formatDuration(deficitMinutes)} (potong bisyarah)`
        : `${fullDateLabel} · Jam kerja ${SHIFTS[latestLog.sh].h} jam terpenuhi`;

    const logEntry: AttendanceLog = {
      uid: staffMember.uid,
      ts: current.getTime(),
      w: formattedTime,
      n: staffMember.n,
      r: staffMember.r,
      k: 'Pulang',
      m: 'ID Personalia',
      st: statusText,
      sh: latestLog.sh,
    };

    try {
      await addAttendanceLog(logEntry, staffMember);
      setSyncError(null);
      setLogs((prev) => {
        const next = [...prev, logEntry];
        saveStoredLogs(next);
        return next;
      });
      return {
        ok: true,
        kind: 'Pulang',
        staff: staffMember,
        checkInTs: latestLog.ts,
        checkOutTs: current.getTime(),
        durationMinutes,
        shift: latestLog.sh,
        statusText,
        message,
        isWarning: deficitMinutes > 0,
      };
    } catch (err) {
      const errMsg =
        err instanceof Error ? err.message : 'Gagal menyimpan absensi ke Firebase.';
      setSyncError(errMsg);
      return {
        ok: false,
        kind: 'Pulang',
        staff: staffMember,
        checkInTs: latestLog.ts,
        checkOutTs: current.getTime(),
        durationMinutes,
        shift: latestLog.sh,
        statusText: '',
        message: errMsg,
        isWarning: true,
      };
    }
  };

  return (
    <>
      <AppUpdateManager />
      {!me ? (
        <LoginModal
          now={now}
          dbReady={dbReady}
          authPasswords={authPasswords}
          onAdminLogin={handleLogin}
          onBiometricLogin={handleBiometricLogin}
          onKeepSession={handleKeepSession}
          onStaffKioskSubmit={handleStaffKioskSubmit}
          findStaffByLogin={findStaffByLogin}
          getCachedLatestLog={getCachedLatestLog}
          fetchLatestLog={fetchLatestLogForStaff}
        />
      ) : (
        <div
          className="min-h-screen flex flex-col"
          style={{
            backgroundColor: isDark ? 'var(--ks-bg)' : '#eef8f5',
            color: 'var(--ks-ink)',
          }}
        >
          <main
            className={`flex-1 w-full mx-auto px-4 sm:px-6 pt-4 pb-28 ${
              dashboardRoute === 'rekap' ||
              dashboardRoute === 'staff' ||
              dashboardRoute === 'lokasi' ||
              dashboardRoute === 'absen' ||
              dashboardRoute === 'galeri' ||
              (userIsAdmin && (dashboardRoute === 'jadwal' || dashboardRoute === 'piket'))
                ? 'max-w-5xl'
                : 'max-w-lg'
            }`}
          >
            {/* Compact Admin Management Switcher when inside Admin Tools */}
            {userIsAdmin &&
              (dashboardRoute === 'staff' ||
                dashboardRoute === 'rekap' ||
                dashboardRoute === 'lokasi' ||
                dashboardRoute === 'jadwal') && (
                <div className="mb-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleNavigate('home')}
                    aria-label="Kembali ke Beranda"
                    className="h-10 w-10 rounded-full border flex items-center justify-center shrink-0 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--ks-card)',
                      borderColor: 'var(--ks-line)',
                      color: 'var(--ks-ink)',
                    }}
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <nav
                    aria-label="Menu admin"
                    className="flex-1 flex gap-1.5 p-1 rounded-2xl border overflow-x-auto"
                    style={{
                      backgroundColor: 'var(--ks-card)',
                      borderColor: 'var(--ks-line)',
                    }}
                  >
                    {TABS.filter((t) => t.key !== 'a').map((tab) => {
                      const routeKey: DashboardRoute =
                        tab.key === 'j'
                          ? 'jadwal'
                          : tab.key === 's'
                            ? 'staff'
                            : tab.key === 'r'
                              ? 'rekap'
                              : 'lokasi';
                      const active = dashboardRoute === routeKey;
                      return (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => handleNavigate(routeKey)}
                          className="flex-1 min-w-[82px] min-h-[38px] px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          style={{
                            backgroundColor: active ? '#1b4e5f' : 'transparent',
                            color: active ? '#ffffff' : 'var(--ks-mut)',
                          }}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </nav>
                </div>
              )}

            {syncError && (
              <div
                role="alert"
                className="mb-4 flex flex-wrap items-start justify-between gap-3 rounded-xl border p-3.5 text-xs sm:text-sm leading-relaxed"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--ks-warn) 14%, var(--ks-card))',
                  borderColor: 'var(--ks-warn)',
                  color: 'var(--ks-warn)',
                }}
              >
                <div className="flex items-start gap-2.5 flex-1 min-w-[200px]">
                  <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                  <span>{syncError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void checkAndConnectFirestore()}
                  disabled={isCheckingDb}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
                  style={{ borderColor: 'var(--ks-warn)', color: 'var(--ks-warn)' }}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isCheckingDb ? 'animate-spin' : ''}`} />
                  {isCheckingDb ? 'Memeriksa…' : 'Coba Lagi'}
                </button>
              </div>
            )}

            {dashboardRoute === 'home' && (
              <MobileDashboardHome
                me={me}
                now={now}
                myLogs={myLogs}
                allLogs={logs}
                piketOverrides={piketOverrides}
                serviceInfo={serviceInfo}
                latestAnnouncement={activeAnnouncements[0] ?? null}
                unreadAnnouncementsCount={
                  activeAnnouncements.filter((a) => !seenAnnIds.has(a.id)).length
                }
                unreadSuggestionsCount={unreadSuggestionsCount}
                hijriOffset={hijriOffset}
                showMenuLabels={prefs.showMenuLabels}
                avatars={avatars}
                isDark={isDark}
                onToggleTheme={() => setIsDark((prev) => !prev)}
                onNavigate={handleNavigate}
              />
            )}

            {dashboardRoute === 'riwayat' && (
              <RiwayatCardsView
                logs={myLogs}
                attendancePolicy={attendancePolicy}
                hijriOffset={hijriOffset}
                title="Riwayat Absensi"
                subtitle={`${me.n} · ID ${me.uid}`}
                onBack={() => handleNavigate('home')}
              />
            )}

            {dashboardRoute === 'absen' && (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleNavigate('home')}
                    aria-label="Kembali ke Beranda"
                    className="h-10 w-10 rounded-full border flex items-center justify-center shrink-0 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--ks-card)',
                      borderColor: 'var(--ks-line)',
                      color: 'var(--ks-ink)',
                    }}
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <h1 className="text-xl font-bold tracking-tight" style={{ color: 'var(--ks-ink)' }}>
                    Presensi
                  </h1>
                </div>
                <AbsenView
                  me={me}
                  now={now}
                  myLogs={myLogs}
                  autoAbsenPending={autoAbsenPending}
                  logsLoaded={logsLoadedForUid === me.uid}
                  initialFeedback={initialAbsenFeedback}
                  onInitialFeedbackConsumed={() => setInitialAbsenFeedback(null)}
                  onAutoAbsenHandled={() => setAutoAbsenPending(false)}
                  onLogout={handleLogout}
                  onSubmitAttendance={handleSubmitAttendance}
                  hijriOffset={hijriOffset}
                />
              </div>
            )}

            {userIsAdmin && dashboardRoute === 'bisyarah' && (
              <PersonalSlipBisyarahView
                me={me}
                myLogs={myLogs}
                attendancePolicy={attendancePolicy}
                hijriOffset={hijriOffset}
                onBack={() => handleNavigate('home')}
              />
            )}

            {dashboardRoute === 'tarif' && (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleNavigate('home')}
                    aria-label="Kembali ke Beranda"
                    className="h-10 w-10 rounded-full border flex items-center justify-center shrink-0 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--ks-card)',
                      borderColor: 'var(--ks-line)',
                      color: 'var(--ks-ink)',
                    }}
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <h1 className="text-xl font-bold tracking-tight" style={{ color: 'var(--ks-ink)' }}>
                    Tarif Ambulance
                  </h1>
                </div>
                <TarifKendaraanCard />
              </div>
            )}

            {dashboardRoute === 'profil' && (
              <ProfilView
                me={me}
                isDark={isDark}
                photoUrl={avatars[me.uid]}
                onSaveAvatar={handleSaveAvatar}
                onDeleteAvatar={handleDeleteAvatar}
                onToggleTheme={() => setIsDark((prev) => !prev)}
                onLogout={handleLogout}
                onBack={() => handleNavigate('home')}
              />
            )}

            {dashboardRoute === 'pengaturan' && (
              <PengaturanView
                me={me}
                authPasswords={authPasswords}
                prefs={prefs}
                isDark={isDark}
                onUpdatePrefs={handleUpdatePrefs}
                onToggleTheme={() => setIsDark((prev) => !prev)}
                onSavePasswordHash={handleSavePasswordHash}
                onBack={() => handleNavigate('home')}
              />
            )}

            {dashboardRoute === 'falak' && (
              <DigitalFalakView
                now={now}
                hijriOffset={hijriOffset}
                onHijriOffsetChange={handleHijriOffsetChange}
                onBack={() => handleNavigate('home')}
              />
            )}

            {dashboardRoute === 'pengumuman' && (
              <PengumumanView
                me={me}
                announcements={announcements}
                onSaveAnnouncement={handleSaveAnnouncement}
                onDeleteAnnouncement={handleDeleteAnnouncement}
                onBack={() => handleNavigate('home')}
              />
            )}

            {dashboardRoute === 'bukber' && (
              <BukberView
                me={me}
                info={bukberInfo}
                rsvps={bukberRsvps}
                onSaveInfo={handleSaveBukberInfo}
                onSaveRsvp={handleSaveBukberRsvp}
                onBack={() => handleNavigate('home')}
              />
            )}

            {dashboardRoute === 'usulan' && (
              <UsulanView
                me={me}
                suggestions={suggestions}
                onSaveSuggestion={handleSaveSuggestion}
                onBack={() => handleNavigate('home')}
              />
            )}

            {dashboardRoute === 'galeri' && (
              <GaleriKlinikView
                me={me}
                photos={galleryPhotos}
                onSavePhoto={handleSaveGalleryPhoto}
                onDeletePhoto={handleDeleteGalleryPhoto}
                onBack={() => handleNavigate('home')}
              />
            )}

            {dashboardRoute === 'panduan' && (
              <PanduanView
                me={me}
                onNavigate={handleNavigate}
                onBack={() => handleNavigate('home')}
              />
            )}

            {dashboardRoute === 'jadwal' &&
              (userIsAdmin ? (
                <JadwalPoliView
                  schedule={schedule}
                  serviceInfo={serviceInfo}
                  scheduleRemoteEmpty={scheduleRemoteEmpty}
                  onSaveDay={handleSaveDay}
                  onSaveServiceInfo={handleSaveServiceInfo}
                  onSeedSchedule={handleSeedSchedule}
                />
              ) : (
                <ReadOnlyJadwalView
                  schedule={schedule}
                  serviceInfo={serviceInfo}
                  onBack={() => handleNavigate('home')}
                />
              ))}

            {dashboardRoute === 'piket' && (
              <JadwalPiketView
                me={me}
                now={now}
                logs={userIsAdmin ? logs : myLogs}
                staff={staff}
                staffPhones={staffPhones}
                piketOverrides={piketOverrides}
                onSavePhone={handleSaveStaffPhone}
                onSavePiketOverride={handleSavePiketOverride}
                onResetPiketOverride={handleResetPiketOverride}
                onBack={() => handleNavigate('home')}
              />
            )}

            {userIsAdmin && dashboardRoute === 'staff' && (
              <StaffView
                staff={staff}
                currentUser={me}
                staffRemoteEmpty={staffRemoteEmpty}
                avatars={avatars}
                onSaveStaff={handleSaveStaff}
                onDeleteStaff={handleDeleteStaff}
                onSeedStaff={handleSeedStaff}
              />
            )}

            {userIsAdmin && dashboardRoute === 'rekap' && (
              <RekapView
                logs={logs}
                staff={staff}
                attendancePolicy={attendancePolicy}
                piketOverrides={piketOverrides}
                hijriOffset={hijriOffset}
                onClearLogs={handleClearLogs}
              />
            )}

            {userIsAdmin && dashboardRoute === 'lokasi' && (
              <LokasiRadiusView
                settings={locationSettings}
                points={locationPoints}
                staff={staff}
                staffLocations={staffLocations}
                attendancePolicy={attendancePolicy}
                onSaveSettings={handleSaveLocationSettings}
                onSavePoint={handleSaveLocationPoint}
                onDeletePoint={handleDeleteLocationPoint}
                onSaveStaffLocations={handleSaveStaffLocations}
                onSavePolicy={handleSaveAttendancePolicy}
              />
            )}
          </main>

          <BottomNavBar
            activeRoute={dashboardRoute}
            isAdminUser={userIsAdmin}
            showMenuLabels={prefs.showMenuLabels}
            onNavigate={handleNavigate}
          />

          {/* Floating ringing announcement banner */}
          {annToast && (
            <AnnouncementBanner
              item={annToast}
              onOpen={() => handleNavigate('pengumuman')}
              onDismiss={() => setAnnToast(null)}
            />
          )}

          {/* Floating ringing suggestion notification banner for Admin & Kabag */}
          {userIsAdmin && suggestionToast && !annToast && (
            <SuggestionBanner
              item={suggestionToast}
              onOpen={() => handleNavigate('usulan')}
              onDismiss={() => {
                const nextSeenSug = new Set<string>(seenSugIdsRef.current);
                nextSeenSug.add(suggestionToast.id);
                seenSugIdsRef.current = nextSeenSug;
                setSeenSuggestionIds(nextSeenSug);
                saveSeenSuggestionIds(nextSeenSug);
                setSuggestionToast(null);
              }}
            />
          )}
        </div>
      )}
    </>
  );
}
