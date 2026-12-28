/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { ClinicHeader } from './components/ClinicHeader';
import { KioskAttendanceResult, LoginModal } from './components/LoginModal';
import { AppUpdateManager } from './components/AppUpdateManager';
import { AbsenView } from './components/AbsenView';
import { JadwalPoliView } from './components/JadwalPoliView';
import { StaffView } from './components/StaffView';
import { RekapView } from './components/RekapView';
import { LokasiRadiusView } from './components/LokasiRadiusView';
import {
  AttendanceKind,
  AttendanceLog,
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
  checkLocationRadius,
  formatClock,
  formatDuration,
  formatFullDateId,
  formatLateMinutes,
  formatLogDateOnly,
  formatLogTime,
  getAllowedLocationsForStaff,
  getFixedShift,
  getShiftDeltaMinutes,
  isActiveOpenCheckIn,
  isAdmin,
  isDeductionShift,
  isIzinLog,
  isSameLocalDate,
  isShiftStaff,
  loadStoredLocationPoints,
  loadStoredLocationSettings,
  loadStoredLogs,
  loadStoredSchedule,
  loadStoredServiceInfo,
  loadStoredStaff,
  loadStoredStaffLocations,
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
  deleteLocationPoint,
  deleteStaffMember,
  fetchLatestLogForStaff,
  saveDaySchedule,
  saveLocationPoint,
  saveLocationSettings,
  saveServiceInfo,
  saveStaffLocations,
  saveStaffMember,
  seedInitialScheduleToFirestore,
  seedInitialStaffToFirestore,
  subscribeAttendanceLogs,
  subscribeLocationSettings,
  subscribeMultiLocations,
  subscribeSchedule,
  subscribeServiceInfo,
  subscribeStaff,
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

  const [activeTab, setActiveTab] = useState<TabKey>('a');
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
      ({ points, staffLocations: assignments }) => {
        setLocationPoints(points);
        saveStoredLocationPoints(points);
        setStaffLocations(assignments);
        saveStoredStaffLocations(assignments);
      },
      (friendlyMessage) => {
        setSyncError(friendlyMessage);
      }
    );
    return unsubscribe;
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

  const handleLogin = (rawUser: string, password: string): boolean => {
    const found = findStaffByLogin(rawUser);
    if (!found) return false;

    const requiresPassword = isAdmin(found);
    if (requiresPassword && password !== rawUser) {
      return false;
    }

    setLogs([]);
    saveStoredLogs([]);
    setMe(found);
    setActiveTab('a');
    setLogsLoadedForUid(null);
    setAutoAbsenPending(!requiresPassword);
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
    setActiveTab('a');
    setLogsLoadedForUid(null);
    setAutoAbsenPending(false);
    setInitialAbsenFeedback({
      text: `✓ Login sidik jari berhasil sebagai ${found.n} (ID ${found.uid}). Halaman absensi siap digunakan.`,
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
    setActiveTab('a');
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
    setActiveTab('a');
    setLogsLoadedForUid(null);
    setAutoAbsenPending(false);
    setInitialAbsenFeedback(null);
    try {
      localStorage.removeItem(STORAGE_KEYS.session);
    } catch {
      // ignore storage errors
    }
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

    if (kind === 'Masuk' && !isAdmin(me) && locationSettings.enabled) {
      const allowedPoints = getAllowedLocationsForStaff(
        me.uid,
        locationPoints,
        staffLocations,
        locationSettings
      );
      const locCheck = await checkLocationRadius(locationSettings, allowedPoints);
      if (!locCheck.ok) {
        return {
          text: locCheck.message,
          isWarning: true,
        };
      }
    }

    const current = new Date();
    const formattedTime = formatLogTime(current);
    const fullTimeLabel = `${formatFullDateId(current)} pukul ${formatClock(current)} WIB`;
    const lastMine = myLogs.length > 0 ? myLogs[myLogs.length - 1] : null;
    const hasOpenCheckIn = isActiveOpenCheckIn(lastMine, current.getTime());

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
        const lateMinutes = Math.max(0, nowMin - 480);
        if (lateMinutes > 0) {
          const lateLabel = formatLateMinutes(lateMinutes);
          status = `Telat ${lateLabel} (tidak mengurangi)`;
          warn = true;
          feedbackSuffix = ` Telat ${lateLabel} (tidak mengurangi bisyarah).`;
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
          text: `✓ ${me.n} — Absen ${kind} berhasil. ${fullTimeLabel}.${feedbackSuffix}`,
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
            : `Shift ${activeShift} · Telat ${lateLabel} (tidak mengurangi)`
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
                : ` Telat ${lateLabel} (tidak mengurangi bisyarah).`
              : ' Tepat waktu.'),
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
          : `Durasi ${formatDuration(durationMinutes)} · Kurang ${formatDuration(deficitMinutes)} (tidak mengurangi)`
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
              : ` Kurang ${formatDuration(deficitMinutes)} (tidak mengurangi bisyarah).`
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

    if (kind === 'Masuk' && locationSettings.enabled) {
      const allowedPoints = getAllowedLocationsForStaff(
        staffMember.uid,
        locationPoints,
        staffLocations,
        locationSettings
      );
      const locCheck = await checkLocationRadius(locationSettings, allowedPoints);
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

    const hasOpenCheckIn = isActiveOpenCheckIn(latestLog, current.getTime());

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
        const lateMinutes = Math.max(0, nowMin - 480);
        if (lateMinutes > 0) {
          const lateLabel = formatLateMinutes(lateMinutes);
          statusText = `Telat ${lateLabel} (tidak mengurangi)`;
          isWarning = true;
          message = `${fullDateLabel} · Telat ${lateLabel} (tidak mengurangi bisyarah)`;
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
          message,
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
            : `Shift ${activeShift} · Telat ${lateLabel} (tidak mengurangi)`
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
          message,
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
          : `Durasi ${formatDuration(durationMinutes)} · Kurang ${formatDuration(deficitMinutes)} (tidak mengurangi)`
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
          style={{ backgroundColor: 'var(--ks-bg)', color: 'var(--ks-ink)' }}
        >
          <ClinicHeader
            now={now}
            isDark={isDark}
            onToggleTheme={() => setIsDark((prev) => !prev)}
          />

          <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 -mt-9 pb-12">
            {userIsAdmin && (
              <nav
                aria-label="Menu utama"
                className="flex gap-1.5 p-1.5 rounded-2xl border shadow-lg mb-4 overflow-x-auto"
                style={{
                  backgroundColor: 'var(--ks-card)',
                  borderColor: 'var(--ks-line)',
                  boxShadow: '0 6px 20px rgba(7, 46, 28, 0.14)',
                }}
              >
                {TABS.map((tab) => {
                  const active = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveTab(tab.key)}
                      className="flex-1 min-w-[88px] min-h-[44px] px-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ks-gold)]"
                      style={{
                        backgroundColor: active ? 'var(--ks-accent)' : 'transparent',
                        color: active ? '#ffffff' : 'var(--ks-mut)',
                      }}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </nav>
            )}

            {syncError && (
              <div
                role="alert"
                className="mb-4 flex flex-wrap items-start justify-between gap-3 rounded-xl border p-3.5 text-sm leading-relaxed"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--ks-warn) 14%, var(--ks-card))',
                  borderColor: 'var(--ks-warn)',
                  color: 'var(--ks-warn)',
                }}
              >
                <div className="flex items-start gap-2.5 flex-1 min-w-[220px]">
                  <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                  <span>{syncError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void checkAndConnectFirestore()}
                  disabled={isCheckingDb}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
                  style={{
                    borderColor: 'var(--ks-warn)',
                    color: 'var(--ks-warn)',
                  }}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isCheckingDb ? 'animate-spin' : ''}`} />
                  {isCheckingDb ? 'Memeriksa…' : 'Coba Sambungkan Ulang'}
                </button>
              </div>
            )}

            {(!userIsAdmin || activeTab === 'a') && (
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
              />
            )}
            {userIsAdmin && activeTab === 'j' && (
              <JadwalPoliView
                schedule={schedule}
                serviceInfo={serviceInfo}
                scheduleRemoteEmpty={scheduleRemoteEmpty}
                onSaveDay={handleSaveDay}
                onSaveServiceInfo={handleSaveServiceInfo}
                onSeedSchedule={handleSeedSchedule}
              />
            )}
            {userIsAdmin && activeTab === 's' && (
              <StaffView
                staff={staff}
                currentUser={me}
                staffRemoteEmpty={staffRemoteEmpty}
                onSaveStaff={handleSaveStaff}
                onDeleteStaff={handleDeleteStaff}
                onSeedStaff={handleSeedStaff}
              />
            )}
            {userIsAdmin && activeTab === 'r' && (
              <RekapView logs={logs} staff={staff} onClearLogs={handleClearLogs} />
            )}
            {userIsAdmin && activeTab === 'l' && (
              <LokasiRadiusView
                settings={locationSettings}
                points={locationPoints}
                staff={staff}
                staffLocations={staffLocations}
                onSaveSettings={handleSaveLocationSettings}
                onSavePoint={handleSaveLocationPoint}
                onDeletePoint={handleDeleteLocationPoint}
                onSaveStaffLocations={handleSaveStaffLocations}
              />
            )}
          </main>
        </div>
      )}
    </>
  );
}
