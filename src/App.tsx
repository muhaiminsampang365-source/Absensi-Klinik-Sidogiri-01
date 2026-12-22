/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { ClinicHeader } from './components/ClinicHeader';
import { LoginModal } from './components/LoginModal';
import { AbsenView } from './components/AbsenView';
import { JadwalPoliView } from './components/JadwalPoliView';
import { StaffView } from './components/StaffView';
import { RekapView } from './components/RekapView';
import {
  AttendanceKind,
  AttendanceLog,
  FIXED_SHIFTS,
  LOGIN_ALIAS,
  SHIFTS,
  SHIFT_OPEN_MAX_AGE_MS,
  STORAGE_KEYS,
  ShiftKey,
  StaffMember,
  TabKey,
  formatDuration,
  formatLogTime,
  getShiftDeltaMinutes,
  isAdmin,
  isShiftStaff,
  loadStoredLogs,
  loadStoredStaff,
  pad2,
  saveStoredLogs,
  saveStoredStaff,
} from './data/clinicData';

const TABS: ReadonlyArray<{ key: TabKey; label: string }> = [
  { key: 'a', label: 'Absen' },
  { key: 'j', label: 'Jadwal Poli' },
  { key: 's', label: 'Staf' },
  { key: 'r', label: 'Rekap' },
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

  const [staff] = useState<StaffMember[]>(() => {
    const loaded = loadStoredStaff();
    saveStoredStaff(loaded);
    return loaded;
  });

  const [logs, setLogs] = useState<AttendanceLog[]>(() => loadStoredLogs());

  const [me, setMe] = useState<StaffMember | null>(() => {
    try {
      const savedUid = localStorage.getItem(STORAGE_KEYS.session);
      if (!savedUid) return null;
      return loadStoredStaff().find((s) => s.uid === savedUid) ?? null;
    } catch {
      return null;
    }
  });

  const [activeTab, setActiveTab] = useState<TabKey>('a');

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

  const userIsAdmin = isAdmin(me);

  const myLogs = useMemo(() => {
    if (!me) return [];
    return logs.filter((l) => l.n === me.n);
  }, [logs, me]);

  const handleLogin = (rawUser: string, password: string): boolean => {
    const mappedUid = LOGIN_ALIAS[rawUser] ?? rawUser;
    const found = staff.find((s) => s.uid === mappedUid);
    if (found && password === rawUser) {
      setMe(found);
      setActiveTab('a');
      try {
        localStorage.setItem(STORAGE_KEYS.session, found.uid);
      } catch {
        // ignore storage errors
      }
      return true;
    }
    return false;
  };

  const handleLogout = () => {
    setMe(null);
    setActiveTab('a');
    try {
      localStorage.removeItem(STORAGE_KEYS.session);
    } catch {
      // ignore storage errors
    }
  };

  const appendLog = (entry: AttendanceLog) => {
    setLogs((prev) => {
      const next = [...prev, entry];
      saveStoredLogs(next);
      return next;
    });
  };

  const handleClearLogs = () => {
    setLogs([]);
    saveStoredLogs([]);
  };

  const handleSubmitAttendance = (
    kind: AttendanceKind,
    selectedShift: ShiftKey
  ): { text: string; isWarning: boolean } | null => {
    if (!me) return null;

    const current = new Date();
    const formattedTime = formatLogTime(current);

    if (!isShiftStaff(me)) {
      let status = 'Tepat waktu';
      let warn = false;
      if (
        kind === 'Masuk' &&
        (current.getHours() > 8 || (current.getHours() === 8 && current.getMinutes() > 0))
      ) {
        status = 'Terlambat';
        warn = true;
      }
      if (kind === 'Pulang') {
        status = 'Tercatat';
      }

      appendLog({
        ts: current.getTime(),
        w: formattedTime,
        n: me.n,
        r: me.r,
        k: kind,
        m: 'User & Sandi',
        st: status,
      });

      return {
        text: `✓ ${me.n} — absen ${kind.toLowerCase()} berhasil (User & Sandi) pukul ${pad2(current.getHours())}:${pad2(current.getMinutes())}.`,
        isWarning: warn,
      };
    }

    const activeShift: ShiftKey = FIXED_SHIFTS[me.uid] ?? selectedShift;
    const lastMine = myLogs.length > 0 ? myLogs[myLogs.length - 1] : null;
    const hasFreshOpenShift = Boolean(
      lastMine &&
        lastMine.k === 'Masuk' &&
        lastMine.sh &&
        lastMine.ts &&
        current.getTime() - lastMine.ts < SHIFT_OPEN_MAX_AGE_MS
    );

    if (kind === 'Masuk') {
      if (hasFreshOpenShift && lastMine) {
        return {
          text: `Anda masih tercatat masuk shift ${lastMine.sh} sejak ${lastMine.w}. Absen pulang dulu.`,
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

      appendLog({
        ts: current.getTime(),
        w: formattedTime,
        n: me.n,
        r: me.r,
        k: 'Masuk',
        m: 'User & Sandi',
        st: `Shift ${activeShift}`,
        sh: activeShift,
      });

      return {
        text: `✓ ${me.n} — masuk shift ${activeShift} (${SHIFTS[activeShift].l}) pukul ${pad2(current.getHours())}:${pad2(current.getMinutes())}. Wajib ${SHIFTS[activeShift].h} jam kerja.`,
        isWarning: false,
      };
    }

    // Pulang for shift staff
    if (!hasFreshOpenShift || !lastMine || !lastMine.sh || !lastMine.ts) {
      return {
        text: 'Belum ada absen masuk shift yang aktif. Absen Masuk dulu.',
        isWarning: true,
      };
    }

    const durationMinutes = Math.floor((current.getTime() - lastMine.ts) / 60000);
    const requiredMinutes = SHIFTS[lastMine.sh].h * 60;
    const deficitMinutes = Math.max(0, requiredMinutes - durationMinutes);
    const statusText =
      deficitMinutes > 0
        ? `Durasi ${formatDuration(durationMinutes)} · Kurang ${formatDuration(deficitMinutes)} (potong gaji)`
        : `Durasi ${formatDuration(durationMinutes)} · Terpenuhi`;

    appendLog({
      ts: current.getTime(),
      w: formattedTime,
      n: me.n,
      r: me.r,
      k: 'Pulang',
      m: 'User & Sandi',
      st: statusText,
    });

    return {
      text:
        `✓ ${me.n} — pulang. Durasi kerja ${formatDuration(durationMinutes)} dari wajib ${SHIFTS[lastMine.sh].h} jam.` +
        (deficitMinutes > 0
          ? ` Kurang ${formatDuration(deficitMinutes)}, gaji dipotong.`
          : ' Jam kerja terpenuhi.'),
      isWarning: deficitMinutes > 0,
    };
  };

  return (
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
              boxShadow: '0 6px 20px rgba(25, 10, 50, 0.12)',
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

        {me && (
          <>
            {(!userIsAdmin || activeTab === 'a') && (
              <AbsenView
                me={me}
                myLogs={myLogs}
                onLogout={handleLogout}
                onSubmitAttendance={handleSubmitAttendance}
              />
            )}
            {userIsAdmin && activeTab === 'j' && <JadwalPoliView />}
            {userIsAdmin && activeTab === 's' && <StaffView staff={staff} />}
            {userIsAdmin && activeTab === 'r' && (
              <RekapView logs={logs} onClearLogs={handleClearLogs} />
            )}
          </>
        )}
      </main>

      {!me && <LoginModal onLogin={handleLogin} />}
    </div>
  );
}
