import { initializeApp } from 'firebase/app';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  AttendanceKind,
  AttendanceLog,
  AttendancePolicy,
  ClinicServiceInfo,
  DaySchedule,
  DEFAULT_GPS_EXEMPT_UIDS,
  INITIAL_ATTENDANCE_POLICY,
  INITIAL_JADWAL_POLI,
  INITIAL_LOCATION_POINTS,
  INITIAL_LOCATION_SETTINGS,
  INITIAL_SERVICE_INFO,
  INITIAL_STAFF,
  LocationPoint,
  LocationSettings,
  PoliItem,
  ShiftGroup,
  ShiftKey,
  StaffLocationMap,
  StaffMember,
  isAdmin,
  normalizeAttendancePolicy,
  normalizeLocationPoint,
  normalizeLocationSettings,
} from './data/clinicData';

const firebaseConfig = {
  apiKey: "AIzaSyBjKb0_Jkdp4V3f2JBbBtSnKFtrVWTMkI4",
  authDomain: "gen-lang-client-0383714366.firebaseapp.com",
  projectId: "gen-lang-client-0383714366",
  storageBucket: "gen-lang-client-0383714366.firebasestorage.app",
  messagingSenderId: "878237673201",
  appId: "1:878237673201:web:13c3f09221d3c7579a6b50",
};

export const FIRESTORE_DATABASE_ID = 'ai-studio-b10c0d78-6988-41f2-9349-eb753e4ffece';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, FIRESTORE_DATABASE_ID);

export const COLLECTIONS = {
  logs: 'attendance_logs',
  staff: 'staff',
  schedule: 'jadwal_poli',
  clinicInfo: 'clinic_info',
} as const;

export const SERVICE_INFO_DOC_ID = 'service_info';
export const LOCATION_SETTINGS_DOC_ID = 'location_settings';
export const ATTENDANCE_POLICY_DOC_ID = 'attendance_policy';
export const LOCATION_POINT_PREFIX = 'loc_point_';
export const LOCATION_ASSIGN_PREFIX = 'loc_assign_';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
  };
}

export interface FirestoreAvailabilityResult {
  available: boolean;
  message: string | null;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  activeUser?: StaffMember | null
): Error {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: activeUser?.uid ?? null,
      email: null,
    },
  };
  console.warn('Firestore Notice:', JSON.stringify(errInfo));
  return new Error(JSON.stringify(errInfo));
}

export function formatFirebaseUserMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  if (/permission[-_ ]denied|Missing or insufficient permissions/i.test(raw)) {
    return `Akses Firestore pada database ${FIRESTORE_DATABASE_ID} ditolak oleh Security Rules. Buka Firebase Console → Firestore Database → pilih database ${FIRESTORE_DATABASE_ID} → tab Rules → tempel isi firestore.rules lalu klik Publish.`;
  }
  if (/not[-_ ]found|database.*does not exist/i.test(raw)) {
    return `Database Firestore ${FIRESTORE_DATABASE_ID} tidak ditemukan di project ${firebaseConfig.projectId}.`;
  }
  if (/quota|resource-exhausted/i.test(raw)) {
    return 'Kuota harian Firebase Firestore sudah penuh. Kuota akan reset otomatis keesokan hari.';
  }
  if (/offline|network|failed to fetch/i.test(raw)) {
    return 'Tidak dapat terhubung ke Firebase Firestore saat ini. Data sementara disimpan di perangkat dan akan tersinkronisasi saat database siap.';
  }
  return 'Gagal menyinkronkan data dengan Firebase Firestore.';
}

/**
 * Probes the Firestore REST endpoint before opening WebChannel listeners so a
 * missing (default) database does not spam "client is offline" runtime errors.
 */
export async function probeFirestoreDatabase(): Promise<FirestoreAvailabilityResult> {
  const url = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${FIRESTORE_DATABASE_ID}/documents/${COLLECTIONS.clinicInfo}/${SERVICE_INFO_DOC_ID}?key=${firebaseConfig.apiKey}`;
  try {
    const res = await fetch(url, { method: 'GET' });
    if (res.ok) {
      return { available: true, message: null };
    }

    const bodyText = await res.text();
    let apiStatus = '';
    let apiMessage = bodyText;
    try {
      const parsed = JSON.parse(bodyText) as {
        error?: { status?: string; message?: string };
      };
      apiStatus = parsed.error?.status ?? '';
      apiMessage = parsed.error?.message ?? bodyText;
    } catch {
      // keep raw text
    }

    // Document missing inside an existing database is totally fine (we will seed it)
    if (res.status === 404 && !/database.*does not exist/i.test(apiMessage)) {
      return { available: true, message: null };
    }

    if (res.status === 404 && /database.*does not exist/i.test(apiMessage)) {
      return {
        available: false,
        message: `Database Firestore ${FIRESTORE_DATABASE_ID} tidak ditemukan di project ${firebaseConfig.projectId}.`,
      };
    }

    if (res.status === 403 || apiStatus === 'PERMISSION_DENIED') {
      return {
        available: false,
        message: `Akses Firestore pada database ${FIRESTORE_DATABASE_ID} ditolak oleh Security Rules. Pastikan Anda membuka database ${FIRESTORE_DATABASE_ID} → tab Rules → tempel isi file firestore.rules lalu klik Publish.`,
      };
    }

    if (res.status === 429 || apiStatus === 'RESOURCE_EXHAUSTED') {
      return {
        available: false,
        message:
          'Kuota harian Firebase Firestore sudah penuh. Kuota akan reset otomatis keesokan hari.',
      };
    }

    return { available: false, message: formatFirebaseUserMessage(apiMessage) };
  } catch (error) {
    return { available: false, message: formatFirebaseUserMessage(error) };
  }
}

let autoSeedPromise: Promise<void> | null = null;

/**
 * Verifies database availability and automatically seeds initial staff,
 * jadwal_poli, and clinic_info once when those collections are empty.
 */
export async function testAndSeedFirestore(): Promise<FirestoreAvailabilityResult> {
  const probe = await probeFirestoreDatabase();
  if (!probe.available) {
    autoSeedPromise = null;
    return probe;
  }

  try {
    const infoRef = doc(db, COLLECTIONS.clinicInfo, SERVICE_INFO_DOC_ID);
    const infoSnap = await getDocFromServer(infoRef);

    if (!autoSeedPromise) {
      autoSeedPromise = (async () => {
        const [staffSnap, schedSnap] = await Promise.all([
          getDocs(query(collection(db, COLLECTIONS.staff), limit(1))),
          getDocs(query(collection(db, COLLECTIONS.schedule), limit(1))),
        ]);

        const batch = writeBatch(db);
        let writeCount = 0;

        if (staffSnap.empty) {
          for (const member of INITIAL_STAFF) {
            batch.set(doc(db, COLLECTIONS.staff, member.uid), buildStaffPayload(member));
            writeCount += 1;
          }
        }

        if (schedSnap.empty) {
          for (const day of INITIAL_JADWAL_POLI) {
            batch.set(doc(db, COLLECTIONS.schedule, day.id), buildSchedulePayload(day));
            writeCount += 1;
          }
        }

        if (!infoSnap.exists()) {
          batch.set(infoRef, {
            judul: INITIAL_SERVICE_INFO.judul,
            layanan: INITIAL_SERVICE_INFO.layanan,
            alamat: INITIAL_SERVICE_INFO.alamat,
            catatan: INITIAL_SERVICE_INFO.catatan,
            updatedAt: serverTimestamp(),
          });
          writeCount += 1;
        }

        if (writeCount > 0) {
          await batch.commit();
        }
      })();
    }

    await autoSeedPromise;
    return { available: true, message: null };
  } catch (error) {
    autoSeedPromise = null;
    handleFirestoreError(
      error,
      OperationType.GET,
      `${COLLECTIONS.clinicInfo}/${SERVICE_INFO_DOC_ID}`
    );
    return { available: false, message: formatFirebaseUserMessage(error) };
  }
}

// ============================================================
// REKAP ABSENSI (attendance_logs)
// ============================================================

function mapDocToLog(id: string, data: Record<string, unknown>): AttendanceLog {
  const rawMethod = typeof data.m === 'string' ? data.m : 'ID Personalia';
  const rawStatus = typeof data.st === 'string' ? data.st : '';
  const isIzin = data.k === 'Izin' || rawMethod === 'Izin' || /^Izin\b/i.test(rawStatus);
  const kind: AttendanceKind = isIzin
    ? 'Izin'
    : data.k === 'Pulang'
      ? 'Pulang'
      : 'Masuk';
  return {
    id,
    uid: typeof data.uid === 'string' ? data.uid : undefined,
    ts: typeof data.ts === 'number' ? data.ts : 0,
    w: typeof data.w === 'string' ? data.w : '',
    n: typeof data.n === 'string' ? data.n : '',
    r: typeof data.r === 'string' ? data.r : '',
    k: kind,
    m: rawMethod,
    st: rawStatus,
    sh: !isIzin && typeof data.sh === 'string' ? (data.sh as ShiftKey) : undefined,
  };
}

export function subscribeAttendanceLogs(
  activeUser: StaffMember,
  onLogs: (logs: AttendanceLog[]) => void,
  onError: (friendlyMessage: string) => void
): Unsubscribe {
  const colRef = collection(db, COLLECTIONS.logs);
  const admin = isAdmin(activeUser);

  const liveQuery = admin
    ? query(colRef, orderBy('ts', 'desc'), limit(200))
    : query(colRef, where('n', '==', activeUser.n), limit(100));

  return onSnapshot(
    liveQuery,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        mapDocToLog(d.id, d.data() as Record<string, unknown>)
      );
      items.sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0));
      onLogs(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, COLLECTIONS.logs, activeUser);
      onError(formatFirebaseUserMessage(error));
    }
  );
}

export async function fetchLatestLogForStaff(
  member: Pick<StaffMember, 'n'>
): Promise<AttendanceLog | null> {
  try {
    const q = query(
      collection(db, COLLECTIONS.logs),
      where('n', '==', member.n),
      limit(100)
    );
    const snapshot = await getDocs(q);
    if (snapshot.empty) return null;
    const items = snapshot.docs.map((d) =>
      mapDocToLog(d.id, d.data() as Record<string, unknown>)
    );
    items.sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0));
    return items[items.length - 1] ?? null;
  } catch {
    return null;
  }
}

export async function addAttendanceLog(
  entry: Omit<AttendanceLog, 'id'>,
  activeUser: StaffMember
): Promise<string> {
  try {
    const isIzin = entry.k === 'Izin';
    // Live Firestore rules allow k in ['Masuk', 'Pulang']; encode Izin with k='Masuk' and m='Izin'
    const payload: Record<string, unknown> = {
      uid: String(entry.uid ?? activeUser.uid).slice(0, 32),
      ts: typeof entry.ts === 'number' ? entry.ts : Date.now(),
      w: String(entry.w).slice(0, 40),
      n: String(entry.n).slice(0, 120),
      r: String(entry.r).slice(0, 80),
      k: isIzin ? 'Masuk' : entry.k === 'Pulang' ? 'Pulang' : 'Masuk',
      m: isIzin ? 'Izin' : String(entry.m).slice(0, 80),
      st: String(entry.st).slice(0, 180),
      createdAt: serverTimestamp(),
    };
    if (!isIzin && entry.sh) {
      payload.sh = String(entry.sh).slice(0, 40);
    }

    const docRef = await addDoc(collection(db, COLLECTIONS.logs), payload);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COLLECTIONS.logs, activeUser);
    throw new Error(formatFirebaseUserMessage(error));
  }
}

export async function clearAllAttendanceLogs(activeUser: StaffMember): Promise<void> {
  try {
    const snap = await getDocs(collection(db, COLLECTIONS.logs));
    if (snap.empty) return;

    const docs = snap.docs;
    const chunkSize = 400;
    for (let i = 0; i < docs.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const d of docs.slice(i, i + chunkSize)) {
        batch.delete(d.ref);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, COLLECTIONS.logs, activeUser);
    throw new Error(formatFirebaseUserMessage(error));
  }
}

// ============================================================
// DAFTAR STAF (staff)
// ============================================================

function mapDocToStaff(id: string, data: Record<string, unknown>, idx: number): StaffMember {
  const uid = typeof data.uid === 'string' && data.uid ? data.uid : id;
  return {
    id: typeof data.order === 'number' ? data.order : idx + 1,
    uid,
    n: typeof data.n === 'string' ? data.n : '',
    r: typeof data.r === 'string' ? data.r : '',
    order: typeof data.order === 'number' ? data.order : idx + 1,
    isAdmin: Boolean(data.isAdmin),
    isShift: Boolean(data.isShift),
    fixedShift: typeof data.fixedShift === 'string' ? (data.fixedShift as ShiftKey) : undefined,
    shiftGroup:
      data.shiftGroup === 'nurse' || data.shiftGroup === 'petugas'
        ? (data.shiftGroup as ShiftGroup)
        : undefined,
    aliasUid: typeof data.aliasUid === 'string' && data.aliasUid ? data.aliasUid : undefined,
  };
}

function buildStaffPayload(member: StaffMember): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    uid: String(member.uid).trim().slice(0, 32),
    n: String(member.n).trim().slice(0, 120),
    r: String(member.r).trim().slice(0, 80),
    order: typeof member.order === 'number' ? member.order : member.id,
    isAdmin: Boolean(member.isAdmin),
    isShift: Boolean(member.isShift),
    updatedAt: serverTimestamp(),
  };
  if (member.fixedShift) {
    payload.fixedShift = String(member.fixedShift).slice(0, 40);
  }
  if (member.shiftGroup) {
    payload.shiftGroup = member.shiftGroup;
  }
  if (member.aliasUid) {
    payload.aliasUid = String(member.aliasUid).trim().slice(0, 32);
  }
  return payload;
}

export function subscribeStaff(
  onStaff: (staff: StaffMember[], isRemoteEmpty: boolean) => void,
  onError: (friendlyMessage: string) => void
): Unsubscribe {
  const q = query(collection(db, COLLECTIONS.staff), limit(200));
  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        onStaff([], true);
        return;
      }
      const items = snapshot.docs.map((d, idx) =>
        mapDocToStaff(d.id, d.data() as Record<string, unknown>, idx)
      );
      items.sort((a, b) => (a.order ?? a.id) - (b.order ?? b.id));
      onStaff(items, false);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, COLLECTIONS.staff);
      onError(formatFirebaseUserMessage(error));
    }
  );
}

export async function saveStaffMember(
  member: StaffMember,
  activeUser?: StaffMember | null
): Promise<void> {
  const docId = String(member.uid).trim();
  try {
    await setDoc(doc(db, COLLECTIONS.staff, docId), buildStaffPayload(member));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${COLLECTIONS.staff}/${docId}`,
      activeUser
    );
    throw new Error(formatFirebaseUserMessage(error));
  }
}

export async function deleteStaffMember(
  uid: string,
  activeUser?: StaffMember | null
): Promise<void> {
  const docId = String(uid).trim();
  try {
    await deleteDoc(doc(db, COLLECTIONS.staff, docId));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${COLLECTIONS.staff}/${docId}`,
      activeUser
    );
    throw new Error(formatFirebaseUserMessage(error));
  }
}

export async function seedInitialStaffToFirestore(
  activeUser?: StaffMember | null
): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const member of INITIAL_STAFF) {
      batch.set(doc(db, COLLECTIONS.staff, member.uid), buildStaffPayload(member));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, COLLECTIONS.staff, activeUser);
    throw new Error(formatFirebaseUserMessage(error));
  }
}

// ============================================================
// JADWAL POLI (jadwal_poli) & INFORMASI PELAYANAN (clinic_info)
// ============================================================

function mapDocToSchedule(
  id: string,
  data: Record<string, unknown>,
  idx: number
): DaySchedule {
  const rawItems = Array.isArray(data.items) ? data.items : [];
  const items: PoliItem[] = rawItems
    .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
    .map((x) => ({
      poli: typeof x.poli === 'string' ? x.poli : '',
      dokter: typeof x.dokter === 'string' ? x.dokter : '',
      jam: typeof x.jam === 'string' ? x.jam : '',
    }))
    .filter((x) => x.poli.trim().length > 0);

  return {
    id,
    hari: typeof data.hari === 'string' ? data.hari : id,
    order: typeof data.order === 'number' ? data.order : idx,
    items,
    catatan: typeof data.catatan === 'string' && data.catatan ? data.catatan : undefined,
  };
}

function buildSchedulePayload(day: DaySchedule): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    hari: String(day.hari).trim().slice(0, 30),
    order: day.order,
    items: day.items.slice(0, 30).map((it) => ({
      poli: String(it.poli).trim().slice(0, 80),
      dokter: String(it.dokter).trim().slice(0, 100),
      jam: String(it.jam).trim().slice(0, 60),
    })),
    updatedAt: serverTimestamp(),
  };
  if (day.catatan && day.catatan.trim()) {
    payload.catatan = day.catatan.trim().slice(0, 300);
  }
  return payload;
}

export function subscribeSchedule(
  onSchedule: (days: DaySchedule[], isRemoteEmpty: boolean) => void,
  onError: (friendlyMessage: string) => void
): Unsubscribe {
  const q = query(collection(db, COLLECTIONS.schedule), limit(14));
  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        onSchedule([], true);
        return;
      }
      const items = snapshot.docs.map((d, idx) =>
        mapDocToSchedule(d.id, d.data() as Record<string, unknown>, idx)
      );
      items.sort((a, b) => a.order - b.order);
      onSchedule(items, false);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, COLLECTIONS.schedule);
      onError(formatFirebaseUserMessage(error));
    }
  );
}

export async function saveDaySchedule(
  day: DaySchedule,
  activeUser?: StaffMember | null
): Promise<void> {
  try {
    await setDoc(doc(db, COLLECTIONS.schedule, day.id), buildSchedulePayload(day));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${COLLECTIONS.schedule}/${day.id}`,
      activeUser
    );
    throw new Error(formatFirebaseUserMessage(error));
  }
}

export async function seedInitialScheduleToFirestore(
  activeUser?: StaffMember | null
): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const day of INITIAL_JADWAL_POLI) {
      batch.set(doc(db, COLLECTIONS.schedule, day.id), buildSchedulePayload(day));
    }
    batch.set(doc(db, COLLECTIONS.clinicInfo, SERVICE_INFO_DOC_ID), {
      judul: INITIAL_SERVICE_INFO.judul,
      layanan: INITIAL_SERVICE_INFO.layanan,
      alamat: INITIAL_SERVICE_INFO.alamat,
      catatan: INITIAL_SERVICE_INFO.catatan,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, COLLECTIONS.schedule, activeUser);
    throw new Error(formatFirebaseUserMessage(error));
  }
}

export function subscribeServiceInfo(
  onInfo: (info: ClinicServiceInfo | null) => void,
  onError: (friendlyMessage: string) => void
): Unsubscribe {
  const ref = doc(db, COLLECTIONS.clinicInfo, SERVICE_INFO_DOC_ID);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onInfo(null);
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      onInfo({
        judul: typeof data.judul === 'string' ? data.judul : INITIAL_SERVICE_INFO.judul,
        layanan: typeof data.layanan === 'string' ? data.layanan : INITIAL_SERVICE_INFO.layanan,
        alamat: typeof data.alamat === 'string' ? data.alamat : INITIAL_SERVICE_INFO.alamat,
        catatan: typeof data.catatan === 'string' ? data.catatan : INITIAL_SERVICE_INFO.catatan,
      });
    },
    (error) => {
      handleFirestoreError(
        error,
        OperationType.GET,
        `${COLLECTIONS.clinicInfo}/${SERVICE_INFO_DOC_ID}`
      );
      onError(formatFirebaseUserMessage(error));
    }
  );
}

export async function saveServiceInfo(
  info: ClinicServiceInfo,
  activeUser?: StaffMember | null
): Promise<void> {
  try {
    await setDoc(doc(db, COLLECTIONS.clinicInfo, SERVICE_INFO_DOC_ID), {
      judul: String(info.judul).trim().slice(0, 80),
      layanan: String(info.layanan).trim().slice(0, 120),
      alamat: String(info.alamat).trim().slice(0, 300),
      catatan: String(info.catatan).trim().slice(0, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${COLLECTIONS.clinicInfo}/${SERVICE_INFO_DOC_ID}`,
      activeUser
    );
    throw new Error(formatFirebaseUserMessage(error));
  }
}

export function subscribeLocationSettings(
  onSettings: (settings: LocationSettings | null) => void,
  onError: (friendlyMessage: string) => void
): Unsubscribe {
  const ref = doc(db, COLLECTIONS.clinicInfo, LOCATION_SETTINGS_DOC_ID);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onSettings(null);
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      if (typeof data.alamat === 'string') {
        try {
          onSettings(normalizeLocationSettings(JSON.parse(data.alamat)));
          return;
        } catch {
          // fallback below
        }
      }
      onSettings(INITIAL_LOCATION_SETTINGS);
    },
    (error) => {
      handleFirestoreError(
        error,
        OperationType.GET,
        `${COLLECTIONS.clinicInfo}/${LOCATION_SETTINGS_DOC_ID}`
      );
      onError(formatFirebaseUserMessage(error));
    }
  );
}

export async function saveLocationSettings(
  settings: LocationSettings,
  activeUser?: StaffMember | null
): Promise<void> {
  const clean = normalizeLocationSettings(settings);
  const payload = {
    judul: 'Pengaturan Lokasi',
    layanan: clean.enabled ? 'aktif' : 'nonaktif',
    alamat: JSON.stringify(clean).slice(0, 300),
    catatan: `Lat ${clean.lat}, Lng ${clean.lng}, Radius ${clean.radiusMeters} m (${clean.enabled ? 'Aktif' : 'Nonaktif'})`.slice(
      0,
      400
    ),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, COLLECTIONS.clinicInfo, LOCATION_SETTINGS_DOC_ID), payload);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${COLLECTIONS.clinicInfo}/${LOCATION_SETTINGS_DOC_ID}`,
      activeUser
    );
    throw new Error(formatFirebaseUserMessage(error));
  }
}

function sanitizeDocKey(raw: string): string {
  return String(raw)
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64);
}

export interface MultiLocationSnapshot {
  points: LocationPoint[];
  staffLocations: StaffLocationMap;
  attendancePolicy: AttendancePolicy;
}

export function subscribeMultiLocations(
  onData: (data: MultiLocationSnapshot) => void,
  onError: (friendlyMessage: string) => void
): Unsubscribe {
  const ref = collection(db, COLLECTIONS.clinicInfo);
  return onSnapshot(
    ref,
    (snap) => {
      const pointMap = new Map<string, LocationPoint>();
      const deletedIds = new Set<string>();
      const staffLocations: StaffLocationMap = {};
      let attendancePolicy: AttendancePolicy = {
        autoCheckoutEnabled: INITIAL_ATTENDANCE_POLICY.autoCheckoutEnabled,
        noCheckoutPenaltyMinutes: INITIAL_ATTENDANCE_POLICY.noCheckoutPenaltyMinutes,
        exemptUids: [...DEFAULT_GPS_EXEMPT_UIDS],
      };

      for (const docSnap of snap.docs) {
        const docId = docSnap.id;
        const data = docSnap.data() as Record<string, unknown>;

        if (docId === ATTENDANCE_POLICY_DOC_ID) {
          let parsedObj: Partial<AttendancePolicy> = {};
          if (typeof data.alamat === 'string' && data.alamat.trim()) {
            try {
              parsedObj = JSON.parse(data.alamat) as Partial<AttendancePolicy>;
            } catch {
              parsedObj = {};
            }
          }
          const rawExemptStr = typeof data.catatan === 'string' ? data.catatan.trim() : '';
          const exemptFromCatatan =
            rawExemptStr === '__none__'
              ? []
              : rawExemptStr
                  ? rawExemptStr
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean)
                  : [...DEFAULT_GPS_EXEMPT_UIDS];
          attendancePolicy = normalizeAttendancePolicy({
            autoCheckoutEnabled:
              typeof parsedObj.autoCheckoutEnabled === 'boolean'
                ? parsedObj.autoCheckoutEnabled
                : data.layanan !== 'auto_pulang_nonaktif',
            noCheckoutPenaltyMinutes: parsedObj.noCheckoutPenaltyMinutes,
            exemptUids: Array.isArray(parsedObj.exemptUids)
              ? parsedObj.exemptUids
              : exemptFromCatatan,
          });
          continue;
        }

        if (docId.startsWith(LOCATION_POINT_PREFIX)) {
          const pointId = docId.slice(LOCATION_POINT_PREFIX.length);
          if (!pointId) continue;
          if (data.layanan === 'location_point_deleted') {
            deletedIds.add(pointId);
            pointMap.delete(pointId);
            continue;
          }
          if (data.layanan === 'location_point' && typeof data.alamat === 'string') {
            try {
              const parsed = JSON.parse(data.alamat);
              const name = typeof data.judul === 'string' ? data.judul : pointId;
              const normalized = normalizeLocationPoint(pointId, name, parsed);
              if (normalized && normalized.active) {
                pointMap.set(pointId, normalized);
              } else {
                deletedIds.add(pointId);
                pointMap.delete(pointId);
              }
            } catch {
              // ignore malformed document
            }
          }
        } else if (docId.startsWith(LOCATION_ASSIGN_PREFIX)) {
          const uid = docId.slice(LOCATION_ASSIGN_PREFIX.length);
          if (!uid || data.layanan !== 'location_assignment') continue;
          const rawAlamat = typeof data.alamat === 'string' ? data.alamat.trim() : '';
          const ids = rawAlamat
            ? Array.from(
                new Set(
                  rawAlamat
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                )
              )
            : [];
          staffLocations[uid] = ids;
        }
      }

      // Preserve initial default clinic point unless explicitly saved or soft-deleted in Firestore
      for (const initPt of INITIAL_LOCATION_POINTS) {
        if (!pointMap.has(initPt.id) && !deletedIds.has(initPt.id)) {
          pointMap.set(initPt.id, initPt);
        }
      }

      const points = Array.from(pointMap.values()).sort((a, b) => {
        if (a.id === 'utama' && b.id !== 'utama') return -1;
        if (b.id === 'utama' && a.id !== 'utama') return 1;
        return a.name.localeCompare(b.name, 'id');
      });

      onData({ points, staffLocations, attendancePolicy });
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, COLLECTIONS.clinicInfo);
      onError(formatFirebaseUserMessage(error));
    }
  );
}

export async function saveLocationPoint(
  point: LocationPoint,
  activeUser?: StaffMember | null
): Promise<LocationPoint> {
  const safeId = sanitizeDocKey(point.id) || `loc_${Date.now()}`;
  const clean = normalizeLocationPoint(safeId, point.name, point);
  if (!clean) {
    throw new Error('Koordinat Latitude atau Longitude tidak valid.');
  }
  const docId = `${LOCATION_POINT_PREFIX}${safeId}`;
  const payload = {
    judul: clean.name.slice(0, 80),
    layanan: clean.active ? 'location_point' : 'location_point_deleted',
    alamat: JSON.stringify({
      lat: clean.lat,
      lng: clean.lng,
      radiusMeters: clean.radiusMeters,
      active: clean.active,
    }).slice(0, 300),
    catatan: `Lat ${clean.lat}, Lng ${clean.lng}, Radius ${clean.radiusMeters} m`.slice(0, 400),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, COLLECTIONS.clinicInfo, docId), payload);
    return clean;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${COLLECTIONS.clinicInfo}/${docId}`,
      activeUser
    );
    throw new Error(formatFirebaseUserMessage(error));
  }
}

export async function deleteLocationPoint(
  point: LocationPoint,
  activeUser?: StaffMember | null
): Promise<void> {
  const safeId = sanitizeDocKey(point.id);
  if (!safeId) return;
  const docId = `${LOCATION_POINT_PREFIX}${safeId}`;
  const payload = {
    judul: (point.name || safeId).trim().slice(0, 80),
    layanan: 'location_point_deleted',
    alamat: JSON.stringify({
      lat: point.lat,
      lng: point.lng,
      radiusMeters: point.radiusMeters,
      active: false,
    }).slice(0, 300),
    catatan: `Titik lokasi dinonaktifkan/dihapus (${safeId})`.slice(0, 400),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, COLLECTIONS.clinicInfo, docId), payload);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${COLLECTIONS.clinicInfo}/${docId}`,
      activeUser
    );
    throw new Error(formatFirebaseUserMessage(error));
  }
}

export async function saveStaffLocations(
  member: StaffMember,
  locationIds: string[],
  activeUser?: StaffMember | null
): Promise<string[]> {
  const safeUid = sanitizeDocKey(member.uid);
  if (!safeUid) {
    throw new Error('ID personalia staf tidak valid.');
  }
  const uniqueIds = Array.from(
    new Set(locationIds.map((id) => sanitizeDocKey(id)).filter(Boolean))
  );
  // Respect clinic_info.alamat <= 300 char rule without cutting an ID mid-token
  let encoded = '';
  const fittedIds: string[] = [];
  for (const id of uniqueIds) {
    const candidate = encoded ? `${encoded},${id}` : id;
    if (candidate.length <= 300) {
      encoded = candidate;
      fittedIds.push(id);
    } else {
      break;
    }
  }
  const docId = `${LOCATION_ASSIGN_PREFIX}${safeUid}`;
  const payload = {
    judul: (member.n || member.uid).trim().slice(0, 80),
    layanan: 'location_assignment',
    alamat: encoded,
    catatan:
      fittedIds.length === 0
        ? 'Bebas (semua lokasi aktif)'
        : `${fittedIds.length} lokasi diizinkan`.slice(0, 400),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, COLLECTIONS.clinicInfo, docId), payload);
    return fittedIds;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${COLLECTIONS.clinicInfo}/${docId}`,
      activeUser
    );
    throw new Error(formatFirebaseUserMessage(error));
  }
}

export async function saveAttendancePolicy(
  policy: AttendancePolicy,
  activeUser?: StaffMember | null
): Promise<AttendancePolicy> {
  const clean = normalizeAttendancePolicy(policy);
  // Fit exempt UIDs into clinic_info.catatan (<= 400 chars) without splitting mid-ID
  let exemptEncoded = '';
  const fittedExempt: string[] = [];
  for (const uid of clean.exemptUids) {
    const safeUid = sanitizeDocKey(uid);
    if (!safeUid) continue;
    const candidate = exemptEncoded ? `${exemptEncoded},${safeUid}` : safeUid;
    if (candidate.length <= 400) {
      exemptEncoded = candidate;
      fittedExempt.push(safeUid);
    } else {
      break;
    }
  }
  const finalPolicy: AttendancePolicy = {
    ...clean,
    exemptUids: fittedExempt,
  };
  const payload = {
    judul: 'Aturan Absensi',
    layanan: finalPolicy.autoCheckoutEnabled ? 'auto_pulang_aktif' : 'auto_pulang_nonaktif',
    alamat: JSON.stringify({
      autoCheckoutEnabled: finalPolicy.autoCheckoutEnabled,
      noCheckoutPenaltyMinutes: finalPolicy.noCheckoutPenaltyMinutes,
    }).slice(0, 300),
    catatan: fittedExempt.length > 0 ? exemptEncoded : '__none__',
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, COLLECTIONS.clinicInfo, ATTENDANCE_POLICY_DOC_ID), payload);
    return finalPolicy;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${COLLECTIONS.clinicInfo}/${ATTENDANCE_POLICY_DOC_ID}`,
      activeUser
    );
    throw new Error(formatFirebaseUserMessage(error));
  }
}
