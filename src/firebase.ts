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
  FIXED_SHIFTS,
  INITIAL_ATTENDANCE_POLICY,
  INITIAL_JADWAL_POLI,
  INITIAL_LOCATION_POINTS,
  INITIAL_LOCATION_SETTINGS,
  INITIAL_SERVICE_INFO,
  INITIAL_STAFF,
  LocationPoint,
  LocationSettings,
  PETUGAS_UIDS,
  PoliItem,
  SHIFT_UIDS,
  ShiftGroup,
  ShiftKey,
  StaffLocationMap,
  StaffMember,
  ensureRequiredAdmins,
  isAdmin,
  normalizeAttendancePolicy,
  normalizeLocationPoint,
  normalizeLocationSettings,
} from './data/clinicData';
import {
  DEFAULT_STAFF_PHONES,
  PiketCode,
  PiketOverrideMap,
  StaffPhoneMap,
  normalizeWaPhone,
} from './data/jadwalPiketData';
import {
  AnnouncementItem,
  AnnouncementTheme,
  AuthPasswordMap,
  BukberInfo,
  BukberRsvp,
  DEFAULT_BUKBER_INFO,
  SuggestionItem,
} from './data/communityData';
import {
  AvatarMap,
  GALLERY_CATEGORIES,
  GalleryCategory,
  GalleryPhoto,
} from './utils/mediaStorage';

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
  avatars: 'user_avatars',
  gallery: 'clinic_gallery',
} as const;

export const SERVICE_INFO_DOC_ID = 'service_info';
export const LOCATION_SETTINGS_DOC_ID = 'location_settings';
export const ATTENDANCE_POLICY_DOC_ID = 'attendance_policy';
export const LOCATION_POINT_PREFIX = 'loc_point_';
export const LOCATION_ASSIGN_PREFIX = 'loc_assign_';
export const WA_PHONE_PREFIX = 'wa_phone_';
export const AUTH_PWD_PREFIX = 'auth_pwd_';
export const ANNOUNCEMENT_PREFIX = 'pengumuman_';
export const BUKBER_INFO_DOC_ID = 'bukber_info';
export const BUKBER_RSVP_PREFIX = 'bukber_rsvp_';
export const SUGGESTION_PREFIX = 'usulan_';
export const PIKET_OVERRIDE_PREFIX = 'piket_override_';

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
  const enforcedFixed = FIXED_SHIFTS[uid] ?? (typeof data.fixedShift === 'string' ? (data.fixedShift as ShiftKey) : undefined);
  const enforcedPetugas = PETUGAS_UIDS.includes(uid);
  const enforcedShift = SHIFT_UIDS.includes(uid) || Boolean(enforcedFixed) || Boolean(data.isShift);
  const rawGroup =
    data.shiftGroup === 'nurse' || data.shiftGroup === 'petugas'
      ? (data.shiftGroup as ShiftGroup)
      : undefined;
  return {
    id: typeof data.order === 'number' ? data.order : idx + 1,
    uid,
    n: typeof data.n === 'string' ? data.n : '',
    r: typeof data.r === 'string' ? data.r : '',
    order: typeof data.order === 'number' ? data.order : idx + 1,
    isAdmin: Boolean(data.isAdmin),
    isShift: enforcedShift,
    fixedShift: enforcedFixed,
    shiftGroup: enforcedPetugas
      ? 'petugas'
      : rawGroup ?? (enforcedShift && !enforcedFixed ? 'nurse' : undefined),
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
      const items = ensureRequiredAdmins(
        snapshot.docs.map((d, idx) =>
          mapDocToStaff(d.id, d.data() as Record<string, unknown>, idx)
        )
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
  staffPhones: StaffPhoneMap;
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
      const staffPhones: StaffPhoneMap = { ...DEFAULT_STAFF_PHONES };
      let attendancePolicy: AttendancePolicy = {
        autoCheckoutEnabled: INITIAL_ATTENDANCE_POLICY.autoCheckoutEnabled,
        noCheckoutPenaltyMinutes: INITIAL_ATTENDANCE_POLICY.noCheckoutPenaltyMinutes,
        exemptUids: [...DEFAULT_GPS_EXEMPT_UIDS],
      };

      for (const docSnap of snap.docs) {
        const docId = docSnap.id;
        const data = docSnap.data() as Record<string, unknown>;

        if (docId.startsWith(WA_PHONE_PREFIX)) {
          const uid = docId.slice(WA_PHONE_PREFIX.length);
          if (uid && data.layanan === 'wa_phone' && typeof data.alamat === 'string') {
            const norm = normalizeWaPhone(data.alamat);
            if (norm) staffPhones[uid] = norm;
          }
          continue;
        }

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

      onData({ points, staffLocations, attendancePolicy, staffPhones });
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

export async function saveStaffPhone(
  member: StaffMember,
  rawPhone: string,
  activeUser?: StaffMember | null
): Promise<string> {
  const safeUid = sanitizeDocKey(member.uid);
  if (!safeUid) {
    throw new Error('ID Personalia staf tidak valid.');
  }
  const normalized = normalizeWaPhone(rawPhone);
  const docId = `${WA_PHONE_PREFIX}${safeUid}`;
  const payload = {
    judul: member.n.slice(0, 80),
    layanan: 'wa_phone',
    alamat: normalized.slice(0, 300),
    catatan: `WA ${safeUid}`.slice(0, 400),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, COLLECTIONS.clinicInfo, docId), payload);
    return normalized;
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

export interface CommunityDataSnapshot {
  authPasswords: AuthPasswordMap;
  announcements: AnnouncementItem[];
  bukberInfo: BukberInfo;
  bukberRsvps: BukberRsvp[];
  suggestions: SuggestionItem[];
  piketOverrides: PiketOverrideMap;
}

export function subscribeCommunityData(
  onData: (data: CommunityDataSnapshot) => void,
  onError: (friendlyMessage: string) => void
): Unsubscribe {
  const ref = collection(db, COLLECTIONS.clinicInfo);
  return onSnapshot(
    ref,
    (snap) => {
      const authPasswords: AuthPasswordMap = {};
      const announcements: AnnouncementItem[] = [];
      const bukberRsvps: BukberRsvp[] = [];
      const suggestions: SuggestionItem[] = [];
      const piketOverrides: PiketOverrideMap = {};
      let bukberInfo: BukberInfo = { ...DEFAULT_BUKBER_INFO };

      for (const docSnap of snap.docs) {
        const docId = docSnap.id;
        const data = docSnap.data() as Record<string, unknown>;

        if (docId.startsWith(AUTH_PWD_PREFIX)) {
          const uid = docId.slice(AUTH_PWD_PREFIX.length);
          if (uid && data.layanan === 'auth_pwd' && typeof data.alamat === 'string' && data.alamat.trim()) {
            authPasswords[uid] = data.alamat.trim();
          }
          continue;
        }

        if (docId.startsWith(ANNOUNCEMENT_PREFIX)) {
          if (data.layanan !== 'pengumuman') continue;
          const id = docId.slice(ANNOUNCEMENT_PREFIX.length);
          let meta: {
            p?: string;
            ts?: number;
            up?: number;
            ex?: number;
            a?: string;
            u?: string;
            th?: string;
            rn?: string;
            gr?: string;
          } = {};
          if (typeof data.catatan === 'string' && data.catatan.trim()) {
            try {
              meta = JSON.parse(data.catatan);
            } catch {
              meta = {};
            }
          }
          const validTheme: AnnouncementTheme | undefined =
            meta.th === 'teal' ||
            meta.th === 'emerald' ||
            meta.th === 'crimson' ||
            meta.th === 'gold'
              ? meta.th
              : undefined;
          announcements.push({
            id,
            title: typeof data.judul === 'string' ? data.judul : 'Pengumuman',
            body: typeof data.alamat === 'string' ? data.alamat : '',
            priority: meta.p === 'penting' ? 'penting' : 'normal',
            theme: validTheme,
            refNumber: meta.rn ? String(meta.rn) : undefined,
            greeting: meta.gr ? String(meta.gr) : undefined,
            authorName: meta.a ?? 'Admin',
            authorUid: meta.u ?? '',
            createdAt: typeof meta.ts === 'number' ? meta.ts : 0,
            updatedAt: typeof meta.up === 'number' ? meta.up : undefined,
            expiresAt: typeof meta.ex === 'number' ? meta.ex : undefined,
          });
          continue;
        }

        if (docId === BUKBER_INFO_DOC_ID && data.layanan === 'bukber_info') {
          let main: { d?: string; t?: string; l?: string } = {};
          let extra: { n?: string; ts?: number; by?: string } = {};
          if (typeof data.alamat === 'string' && data.alamat.trim()) {
            try {
              main = JSON.parse(data.alamat);
            } catch {
              main = {};
            }
          }
          if (typeof data.catatan === 'string' && data.catatan.trim()) {
            try {
              extra = JSON.parse(data.catatan);
            } catch {
              extra = {};
            }
          }
          bukberInfo = {
            title: typeof data.judul === 'string' && data.judul.trim() ? data.judul : DEFAULT_BUKBER_INFO.title,
            dateLabel: main.d ?? DEFAULT_BUKBER_INFO.dateLabel,
            timeLabel: main.t ?? DEFAULT_BUKBER_INFO.timeLabel,
            location: main.l ?? DEFAULT_BUKBER_INFO.location,
            note: extra.n ?? DEFAULT_BUKBER_INFO.note,
            updatedAt: typeof extra.ts === 'number' ? extra.ts : 0,
            updatedBy: extra.by ?? 'Admin',
          };
          continue;
        }

        if (docId.startsWith(BUKBER_RSVP_PREFIX) && data.layanan === 'bukber_rsvp') {
          const uid = docId.slice(BUKBER_RSVP_PREFIX.length);
          let main: { s?: string; g?: number; r?: string } = {};
          let extra: { n?: string; ts?: number } = {};
          if (typeof data.alamat === 'string' && data.alamat.trim()) {
            try {
              main = JSON.parse(data.alamat);
            } catch {
              main = {};
            }
          }
          if (typeof data.catatan === 'string' && data.catatan.trim()) {
            try {
              extra = JSON.parse(data.catatan);
            } catch {
              extra = {};
            }
          }
          bukberRsvps.push({
            uid,
            name: typeof data.judul === 'string' ? data.judul : uid,
            role: main.r ?? 'Staf',
            status: main.s === 'tidak_hadir' ? 'tidak_hadir' : 'hadir',
            guests: typeof main.g === 'number' && main.g >= 1 ? main.g : 1,
            note: extra.n ?? '',
            updatedAt: typeof extra.ts === 'number' ? extra.ts : 0,
          });
          continue;
        }

        if (docId.startsWith(SUGGESTION_PREFIX) && data.layanan === 'usulan') {
          const id = docId.slice(SUGGESTION_PREFIX.length);
          let meta: {
            u?: string;
            n?: string;
            r?: string;
            c?: string;
            an?: boolean;
            st?: string;
            rp?: string;
            ts?: number;
          } = {};
          if (typeof data.catatan === 'string' && data.catatan.trim()) {
            try {
              meta = JSON.parse(data.catatan);
            } catch {
              meta = {};
            }
          }
          const category =
            meta.c === 'Kritikan' || meta.c === 'Apresiasi' ? meta.c : 'Usulan';
          const status =
            meta.st === 'dibaca' || meta.st === 'ditindaklanjuti' ? meta.st : 'baru';
          suggestions.push({
            id,
            uid: meta.u ?? '',
            name: meta.n ?? 'Staf',
            role: meta.r ?? 'Staf',
            category,
            message: typeof data.alamat === 'string' ? data.alamat : '',
            anonymous: Boolean(meta.an),
            status,
            reply: meta.rp ?? undefined,
            createdAt: typeof meta.ts === 'number' ? meta.ts : 0,
          });
          continue;
        }

        if (docId.startsWith(PIKET_OVERRIDE_PREFIX) && data.layanan === 'piket_override') {
          const uid = docId.slice(PIKET_OVERRIDE_PREFIX.length);
          if (uid && typeof data.alamat === 'string' && data.alamat.trim()) {
            try {
              const raw = JSON.parse(data.alamat) as Record<string, unknown>;
              const clean: Partial<Record<number, PiketCode>> = {};
              for (const [k, v] of Object.entries(raw)) {
                const day = Number(k);
                if (day >= 1 && day <= 31 && (v === 'P' || v === 'S' || v === 'M')) {
                  clean[day] = v;
                }
              }
              piketOverrides[uid] = clean;
            } catch {
              // ignore malformed override
            }
          }
        }
      }

      announcements.sort((a, b) => {
        if (a.priority !== b.priority) return a.priority === 'penting' ? -1 : 1;
        return b.createdAt - a.createdAt;
      });
      bukberRsvps.sort((a, b) => b.updatedAt - a.updatedAt);
      suggestions.sort((a, b) => b.createdAt - a.createdAt);

      onData({ authPasswords, announcements, bukberInfo, bukberRsvps, suggestions, piketOverrides });
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, COLLECTIONS.clinicInfo);
      onError(formatFirebaseUserMessage(error));
    }
  );
}

export async function saveUserPasswordHash(
  member: StaffMember,
  passwordHash: string
): Promise<void> {
  const safeUid = sanitizeDocKey(member.uid);
  if (!safeUid) throw new Error('ID Personalia tidak valid.');
  const docId = `${AUTH_PWD_PREFIX}${safeUid}`;
  const payload = {
    judul: `Sandi ${member.n}`.slice(0, 80),
    layanan: 'auth_pwd',
    alamat: passwordHash.slice(0, 300),
    catatan: new Date().toISOString().slice(0, 400),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, COLLECTIONS.clinicInfo, docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${COLLECTIONS.clinicInfo}/${docId}`, member);
    throw new Error(formatFirebaseUserMessage(error));
  }
}

export async function saveAnnouncement(
  item: AnnouncementItem,
  activeUser?: StaffMember | null
): Promise<void> {
  const safeId = sanitizeDocKey(item.id) || `ann_${Date.now()}`;
  const docId = `${ANNOUNCEMENT_PREFIX}${safeId}`;
  const metaObj: Record<string, unknown> = {
    p: item.priority,
    ts: item.createdAt,
    a: item.authorName.slice(0, 40),
    u: item.authorUid.slice(0, 20),
  };
  if (item.theme) metaObj.th = item.theme;
  if (item.refNumber?.trim()) metaObj.rn = item.refNumber.trim().slice(0, 45);
  if (item.greeting?.trim()) metaObj.gr = item.greeting.trim().slice(0, 60);
  if (typeof item.updatedAt === 'number' && item.updatedAt > 0) metaObj.up = item.updatedAt;
  if (typeof item.expiresAt === 'number' && item.expiresAt > 0) metaObj.ex = item.expiresAt;

  const payload = {
    judul: item.title.trim().slice(0, 80) || 'Pengumuman',
    layanan: 'pengumuman',
    alamat: item.body.trim().slice(0, 300),
    catatan: JSON.stringify(metaObj).slice(0, 400),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, COLLECTIONS.clinicInfo, docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${COLLECTIONS.clinicInfo}/${docId}`, activeUser);
    throw new Error(formatFirebaseUserMessage(error));
  }
}

export async function deleteAnnouncement(
  id: string,
  activeUser?: StaffMember | null
): Promise<void> {
  const safeId = sanitizeDocKey(id);
  if (!safeId) return;
  const docId = `${ANNOUNCEMENT_PREFIX}${safeId}`;
  const payload = {
    judul: 'Pengumuman dihapus',
    layanan: 'pengumuman_deleted',
    alamat: '',
    catatan: new Date().toISOString().slice(0, 400),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, COLLECTIONS.clinicInfo, docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${COLLECTIONS.clinicInfo}/${docId}`, activeUser);
    throw new Error(formatFirebaseUserMessage(error));
  }
}

export async function saveBukberInfo(
  info: BukberInfo,
  activeUser?: StaffMember | null
): Promise<void> {
  const payload = {
    judul: info.title.trim().slice(0, 80) || DEFAULT_BUKBER_INFO.title,
    layanan: 'bukber_info',
    alamat: JSON.stringify({
      d: info.dateLabel.trim().slice(0, 80),
      t: info.timeLabel.trim().slice(0, 60),
      l: info.location.trim().slice(0, 110),
    }).slice(0, 300),
    catatan: JSON.stringify({
      n: info.note.trim().slice(0, 280),
      ts: info.updatedAt,
      by: info.updatedBy.slice(0, 40),
    }).slice(0, 400),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, COLLECTIONS.clinicInfo, BUKBER_INFO_DOC_ID), payload);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${COLLECTIONS.clinicInfo}/${BUKBER_INFO_DOC_ID}`,
      activeUser
    );
    throw new Error(formatFirebaseUserMessage(error));
  }
}

export async function saveBukberRsvp(
  rsvp: BukberRsvp,
  activeUser?: StaffMember | null
): Promise<void> {
  const safeUid = sanitizeDocKey(rsvp.uid);
  if (!safeUid) throw new Error('ID Personalia tidak valid.');
  const docId = `${BUKBER_RSVP_PREFIX}${safeUid}`;
  const payload = {
    judul: rsvp.name.trim().slice(0, 80),
    layanan: 'bukber_rsvp',
    alamat: JSON.stringify({
      s: rsvp.status,
      g: Math.max(1, Math.min(10, Math.round(rsvp.guests || 1))),
      r: rsvp.role.slice(0, 40),
    }).slice(0, 300),
    catatan: JSON.stringify({
      n: rsvp.note.trim().slice(0, 300),
      ts: rsvp.updatedAt,
    }).slice(0, 400),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, COLLECTIONS.clinicInfo, docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${COLLECTIONS.clinicInfo}/${docId}`, activeUser);
    throw new Error(formatFirebaseUserMessage(error));
  }
}

export async function saveSuggestion(
  item: SuggestionItem,
  activeUser?: StaffMember | null
): Promise<void> {
  const safeId = sanitizeDocKey(item.id) || `usl_${Date.now()}`;
  const docId = `${SUGGESTION_PREFIX}${safeId}`;
  const displayName = item.anonymous ? 'Anonim' : item.name;
  const payload = {
    judul: `${item.category} · ${displayName}`.slice(0, 80),
    layanan: 'usulan',
    alamat: item.message.trim().slice(0, 300),
    catatan: JSON.stringify({
      u: item.uid.slice(0, 20),
      n: item.name.slice(0, 40),
      r: item.role.slice(0, 30),
      c: item.category,
      an: item.anonymous,
      st: item.status,
      rp: item.reply ? item.reply.trim().slice(0, 160) : undefined,
      ts: item.createdAt,
    }).slice(0, 400),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, COLLECTIONS.clinicInfo, docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${COLLECTIONS.clinicInfo}/${docId}`, activeUser);
    throw new Error(formatFirebaseUserMessage(error));
  }
}

export async function savePiketOverride(
  uid: string,
  staffName: string,
  days: Partial<Record<number, PiketCode>>,
  activeUser?: StaffMember | null
): Promise<Partial<Record<number, PiketCode>>> {
  const safeUid = sanitizeDocKey(uid);
  if (!safeUid) throw new Error('ID Personalia staf tidak valid.');
  const clean: Partial<Record<number, PiketCode>> = {};
  for (let d = 1; d <= 31; d += 1) {
    const code = days[d];
    if (code === 'P' || code === 'S' || code === 'M') {
      clean[d] = code;
    }
  }
  const encoded = JSON.stringify(clean);
  if (encoded.length > 300) {
    throw new Error('Data perubahan jadwal terlalu panjang untuk disimpan.');
  }
  const docId = `${PIKET_OVERRIDE_PREFIX}${safeUid}`;
  const payload = {
    judul: staffName.slice(0, 80),
    layanan: 'piket_override',
    alamat: encoded,
    catatan: `Rolingan ${new Date().toISOString()}`.slice(0, 400),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, COLLECTIONS.clinicInfo, docId), payload);
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${COLLECTIONS.clinicInfo}/${docId}`, activeUser);
    throw new Error(formatFirebaseUserMessage(error));
  }
}

export async function resetPiketOverride(
  uid: string,
  staffName: string,
  activeUser?: StaffMember | null
): Promise<void> {
  const safeUid = sanitizeDocKey(uid);
  if (!safeUid) return;
  const docId = `${PIKET_OVERRIDE_PREFIX}${safeUid}`;
  const payload = {
    judul: staffName.slice(0, 80),
    layanan: 'piket_override_reset',
    alamat: '{}',
    catatan: `Reset ${new Date().toISOString()}`.slice(0, 400),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, COLLECTIONS.clinicInfo, docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${COLLECTIONS.clinicInfo}/${docId}`, activeUser);
    throw new Error(formatFirebaseUserMessage(error));
  }
}

// ============================================================
// FOTO PROFIL STAF (user_avatars) & GALERI KLINIK (clinic_gallery)
// Gracefully falls back to localStorage if live rules aren't published yet.
// ============================================================

export function subscribeUserAvatars(onAvatars: (avatars: AvatarMap) => void): Unsubscribe {
  const q = query(collection(db, COLLECTIONS.avatars), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const map: AvatarMap = {};
      for (const d of snap.docs) {
        const data = d.data() as Record<string, unknown>;
        if (typeof data.dataUrl === 'string' && data.dataUrl.startsWith('data:image/')) {
          map[d.id] = data.dataUrl;
        }
      }
      onAvatars(map);
    },
    () => {
      // Silently rely on localStorage if rules for user_avatars aren't published yet
    }
  );
}

export async function saveUserAvatarToCloud(uid: string, dataUrl: string): Promise<boolean> {
  const safeUid = sanitizeDocKey(uid);
  if (!safeUid || dataUrl.length > 195000) return false;
  try {
    await setDoc(doc(db, COLLECTIONS.avatars, safeUid), {
      uid: safeUid,
      dataUrl,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}

export async function deleteUserAvatarFromCloud(uid: string): Promise<boolean> {
  const safeUid = sanitizeDocKey(uid);
  if (!safeUid) return false;
  try {
    await deleteDoc(doc(db, COLLECTIONS.avatars, safeUid));
    return true;
  } catch {
    return false;
  }
}

export function subscribeClinicGallery(onPhotos: (photos: GalleryPhoto[]) => void): Unsubscribe {
  const q = query(collection(db, COLLECTIONS.gallery), orderBy('createdAt', 'desc'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const items: GalleryPhoto[] = [];
      for (const d of snap.docs) {
        const data = d.data() as Record<string, unknown>;
        if (typeof data.dataUrl !== 'string' || !data.dataUrl.startsWith('data:image/')) continue;
        const rawCat = typeof data.category === 'string' ? data.category : 'Kegiatan';
        const category: GalleryCategory = GALLERY_CATEGORIES.includes(rawCat as GalleryCategory)
          ? (rawCat as GalleryCategory)
          : 'Kegiatan';
        items.push({
          id: typeof data.id === 'string' ? data.id : d.id,
          title: typeof data.title === 'string' ? data.title : 'Dokumentasi Klinik',
          caption: typeof data.caption === 'string' ? data.caption : '',
          category,
          dataUrl: data.dataUrl,
          authorName: typeof data.authorName === 'string' ? data.authorName : 'Admin',
          authorUid: typeof data.authorUid === 'string' ? data.authorUid : '',
          createdAt: typeof data.createdAt === 'number' ? data.createdAt : 0,
        });
      }
      onPhotos(items);
    },
    () => {
      // Silently rely on localStorage if rules for clinic_gallery aren't published yet
    }
  );
}

export async function saveClinicGalleryPhotoToCloud(photo: GalleryPhoto): Promise<boolean> {
  const safeId = sanitizeDocKey(photo.id) || `gal_${Date.now()}`;
  if (photo.dataUrl.length > 345000) return false;
  try {
    await setDoc(doc(db, COLLECTIONS.gallery, safeId), {
      id: safeId,
      title: photo.title.trim().slice(0, 100),
      caption: photo.caption.trim().slice(0, 260),
      category: photo.category,
      dataUrl: photo.dataUrl,
      authorName: photo.authorName.trim().slice(0, 60),
      authorUid: photo.authorUid.trim().slice(0, 32),
      createdAt: photo.createdAt,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}

export async function deleteClinicGalleryPhotoFromCloud(id: string): Promise<boolean> {
  const safeId = sanitizeDocKey(id);
  if (!safeId) return false;
  try {
    await deleteDoc(doc(db, COLLECTIONS.gallery, safeId));
    return true;
  } catch {
    return false;
  }
}
