import { CLINIC_LOCATION, DAY_NAMES_ID, FULL_MONTH_NAMES_ID, pad2 } from '../data/clinicData';

const KAABA_LAT = 21.422487;
const KAABA_LNG = 39.826206;
const WIB_OFFSET_HOURS = 7;

export interface PrayerScheduleItem {
  key: 'imsak' | 'subuh' | 'terbit' | 'dhuha' | 'dzuhur' | 'ashar' | 'maghrib' | 'isya';
  label: string;
  timeStr: string;
  minutesFromMidnight: number;
  isMain: boolean;
}

export interface FalakDayInfo {
  date: Date;
  gregorianLabel: string;
  hijriLabel: string;
  prayers: PrayerScheduleItem[];
  qiblaBearingDeg: number;
  qiblaCompassLabel: string;
  distanceToKaabaKm: number;
  declinationDeg: number;
  eqTimeMinutes: number;
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

function fixAngle(a: number): number {
  return a - 360 * Math.floor(a / 360);
}

function fixHour(h: number): number {
  return h - 24 * Math.floor(h / 24);
}

function julianDate(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return (
    Math.floor(365.25 * (y + 4716)) +
    Math.floor(30.6001 * (m + 1)) +
    day +
    B -
    1524.5
  );
}

function sunPosition(jd: number): { declinationDeg: number; eqTimeHours: number } {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * Math.sin(toRad(g)) + 0.02 * Math.sin(toRad(2 * g)));
  const e = 23.439 - 0.00000036 * D;
  const RA = toDeg(Math.atan2(Math.cos(toRad(e)) * Math.sin(toRad(L)), Math.cos(toRad(L)))) / 15;
  const declinationDeg = toDeg(Math.asin(Math.sin(toRad(e)) * Math.sin(toRad(L))));
  const eqTimeHours = q / 15 - fixHour(RA);
  return { declinationDeg, eqTimeHours };
}

function hourAngleForAltitude(latDeg: number, declDeg: number, altDeg: number): number {
  const lat = toRad(latDeg);
  const decl = toRad(declDeg);
  const alt = toRad(altDeg);
  const cosH =
    (Math.sin(alt) - Math.sin(lat) * Math.sin(decl)) /
    (Math.cos(lat) * Math.cos(decl));
  const clamped = Math.max(-1, Math.min(1, cosH));
  return toDeg(Math.acos(clamped)) / 15;
}

function asrAltitude(latDeg: number, declDeg: number, shadowFactor = 1): number {
  const diff = Math.abs(latDeg - declDeg);
  return toDeg(Math.atan(1 / (shadowFactor + Math.tan(toRad(diff)))));
}

function hoursToMinutesRound(hours: number): number {
  const normalized = fixHour(hours);
  return Math.round(normalized * 60) % 1440;
}

function minutesToStr(totalMinutes: number): string {
  const safe = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(safe / 60))}:${pad2(safe % 60)}`;
}

export function calculateQibla(
  lat: number = CLINIC_LOCATION.lat,
  lng: number = CLINIC_LOCATION.lng
): { bearingDeg: number; distanceKm: number; compassLabel: string } {
  const phi1 = toRad(lat);
  const phi2 = toRad(KAABA_LAT);
  const dLambda = toRad(KAABA_LNG - lng);

  const y = Math.sin(dLambda);
  const x = Math.cos(phi1) * Math.tan(phi2) - Math.sin(phi1) * Math.cos(dLambda);
  const bearingDeg = (toDeg(Math.atan2(y, x)) + 360) % 360;

  const R = 6371;
  const dPhi = phi2 - phi1;
  const a =
    Math.sin(dPhi / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) ** 2;
  const distanceKm = 2 * R * Math.asin(Math.sqrt(a));

  const dirs = ['U', 'UTL', 'TL', 'TTL', 'T', 'TGR', 'TG', 'STG', 'S', 'SBD', 'BD', 'BBD', 'B', 'BBL', 'BL', 'UBL'];
  const fullLabel =
    bearingDeg >= 270 && bearingDeg <= 315
      ? 'Barat Laut'
      : dirs[Math.round(bearingDeg / 22.5) % 16];

  return {
    bearingDeg: Math.round(bearingDeg * 10) / 10,
    distanceKm: Math.round(distanceKm),
    compassLabel: fullLabel,
  };
}

export function formatHijriWithOffset(date: Date, offsetDays = 0): string {
  const adjusted = new Date(date.getTime() + offsetDays * 86400000);
  try {
    const formatter = new Intl.DateTimeFormat('id-ID-u-ca-islamic', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const parts = formatter.formatToParts(adjusted);
    const day = parts.find((p) => p.type === 'day')?.value ?? '';
    const month = parts.find((p) => p.type === 'month')?.value ?? '';
    const year = (parts.find((p) => p.type === 'year')?.value ?? '').replace(/\s*H$/i, '');
    const dayName = date.getDay() === 0 ? 'Ahad' : DAY_NAMES_ID[date.getDay()];
    if (day && month && year) {
      return `${dayName}, ${day} ${month} ${year} H`;
    }
  } catch {
    // fallback
  }
  return `${DAY_NAMES_ID[date.getDay()]}, ${date.getDate()} ${FULL_MONTH_NAMES_ID[date.getMonth()]} ${date.getFullYear()}`;
}

export function calculateFalakForDate(
  date: Date,
  hijriOffsetDays = 0,
  lat: number = CLINIC_LOCATION.lat,
  lng: number = CLINIC_LOCATION.lng
): FalakDayInfo {
  const jd = julianDate(date.getFullYear(), date.getMonth() + 1, date.getDate()) - lng / 360;
  const { declinationDeg, eqTimeHours } = sunPosition(jd);

  // Midday (Dzuhur base) in local WIB hours
  const transit = fixHour(12 + WIB_OFFSET_HOURS - lng / 15 - eqTimeHours);

  // Kemenag RI / Sidogiri standard angles + 2 menit ihtiyat
  const ihtiyatMin = 2;
  const subuhH = transit - hourAngleForAltitude(lat, declinationDeg, -20);
  const terbitH = transit - hourAngleForAltitude(lat, declinationDeg, -0.833);
  const dhuhaH = transit - hourAngleForAltitude(lat, declinationDeg, 4.5);
  const asharH = transit + hourAngleForAltitude(lat, declinationDeg, asrAltitude(lat, declinationDeg, 1));
  const maghribH = transit + hourAngleForAltitude(lat, declinationDeg, -0.833);
  const isyaH = transit + hourAngleForAltitude(lat, declinationDeg, -18);

  const subuhMin = hoursToMinutesRound(subuhH) + ihtiyatMin;
  const imsakMin = subuhMin - 10;
  const terbitMin = hoursToMinutesRound(terbitH) - 1;
  const dhuhaMin = hoursToMinutesRound(dhuhaH) + ihtiyatMin;
  const dzuhurMin = hoursToMinutesRound(transit) + ihtiyatMin;
  const asharMin = hoursToMinutesRound(asharH) + ihtiyatMin;
  const maghribMin = hoursToMinutesRound(maghribH) + ihtiyatMin;
  const isyaMin = hoursToMinutesRound(isyaH) + ihtiyatMin;

  const prayers: PrayerScheduleItem[] = [
    { key: 'imsak', label: 'Imsak', timeStr: minutesToStr(imsakMin), minutesFromMidnight: imsakMin, isMain: false },
    { key: 'subuh', label: 'Subuh', timeStr: minutesToStr(subuhMin), minutesFromMidnight: subuhMin, isMain: true },
    { key: 'terbit', label: 'Terbit', timeStr: minutesToStr(terbitMin), minutesFromMidnight: terbitMin, isMain: false },
    { key: 'dhuha', label: 'Dhuha', timeStr: minutesToStr(dhuhaMin), minutesFromMidnight: dhuhaMin, isMain: false },
    { key: 'dzuhur', label: 'Dzuhur', timeStr: minutesToStr(dzuhurMin), minutesFromMidnight: dzuhurMin, isMain: true },
    { key: 'ashar', label: 'Ashar', timeStr: minutesToStr(asharMin), minutesFromMidnight: asharMin, isMain: true },
    { key: 'maghrib', label: 'Maghrib', timeStr: minutesToStr(maghribMin), minutesFromMidnight: maghribMin, isMain: true },
    { key: 'isya', label: 'Isya', timeStr: minutesToStr(isyaMin), minutesFromMidnight: isyaMin, isMain: true },
  ];

  const qibla = calculateQibla(lat, lng);
  const dayName = date.getDay() === 0 ? 'Ahad' : DAY_NAMES_ID[date.getDay()];

  return {
    date,
    gregorianLabel: `${dayName}, ${date.getDate()} ${FULL_MONTH_NAMES_ID[date.getMonth()]} ${date.getFullYear()}`,
    hijriLabel: formatHijriWithOffset(date, hijriOffsetDays),
    prayers,
    qiblaBearingDeg: qibla.bearingDeg,
    qiblaCompassLabel: qibla.compassLabel,
    distanceToKaabaKm: qibla.distanceKm,
    declinationDeg: Math.round(declinationDeg * 100) / 100,
    eqTimeMinutes: Math.round(eqTimeHours * 600) / 10,
  };
}

export function getNextPrayerCountdown(
  falak: FalakDayInfo,
  now: Date
): { label: string; timeStr: string; countdown: string } {
  const mainPrayers = falak.prayers.filter((p) => p.isMain);
  const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();

  for (const p of mainPrayers) {
    const targetSec = p.minutesFromMidnight * 60;
    if (targetSec > nowSec) {
      const diff = targetSec - nowSec;
      const h = Math.floor(diff / 3600);
      const m = Math.floor((diff % 3600) / 60);
      const s = diff % 60;
      return {
        label: p.label,
        timeStr: p.timeStr,
        countdown: `${pad2(h)}:${pad2(m)}:${pad2(s)}`,
      };
    }
  }

  // After Isya -> countdown to tomorrow's Subuh
  const subuh = mainPrayers[0];
  const diff = 86400 - nowSec + subuh.minutesFromMidnight * 60;
  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const s = diff % 60;
  return {
    label: `${subuh.label} (besok)`,
    timeStr: subuh.timeStr,
    countdown: `${pad2(h)}:${pad2(m)}:${pad2(s)}`,
  };
}
