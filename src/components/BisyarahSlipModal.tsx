import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Download, FileText, Printer, Users, X } from 'lucide-react';
import {
  AttendanceLog,
  BisyarahStaffSummary,
  LOGO_SRC,
  StaffMember,
  calculateLogDeduction,
  formatClock,
  formatFullDateId,
  formatHijriShortId,
  formatHoursMinutes,
  formatLateMinutes,
  formatRupiah,
  formatStatusDisplay,
  getRequiredMinutesForLog,
  isIzinLog,
  normalizePersonName,
  parseAttendanceMetrics,
} from '../data/clinicData';
import { ScheduledPiketQuota } from '../data/jadwalPiketData';

export type SlipPrintMode = 'single' | 'rekap' | 'batch';

interface PairedAttendanceSession {
  key: string;
  dateMs: number;
  dateLabel: string;
  hijriLabel: string;
  shiftLabel: string;
  masukTime: string;
  pulangTime: string;
  requiredMinutes: number;
  actualMinutes: number;
  isIzin: boolean;
  isOpen: boolean;
  potongBisyarah: boolean;
  deductibleMinutes: number;
  potongan: number;
  statusNote: string;
}

function parseDurationFromStatus(statusText: string): number {
  const m = (statusText || '').match(
    /Durasi\s+((?:\d+\s*jam(?:\s*\d+\s*menit)?)|(?:\d+\s*menit))/i
  );
  if (!m) return 0;
  const hMatch = m[1].match(/(\d+)\s*jam/i);
  const minMatch = m[1].match(/(\d+)\s*menit/i);
  return (hMatch ? Number(hMatch[1]) * 60 : 0) + (minMatch ? Number(minMatch[1]) : 0);
}

function extractTimeShort(log: AttendanceLog): string {
  if (log.ts) return formatClock(new Date(log.ts));
  const m = (log.w || '').match(/(\d{1,2}[:.]\d{2})/);
  return m ? m[1].replace('.', ':') : '—';
}

function extractDateShort(log: AttendanceLog): string {
  if (log.ts) {
    const d = new Date(log.ts);
    const day = String(d.getDate()).padStart(2, '0');
    const mon = String(d.getMonth() + 1).padStart(2, '0');
    return `${day}/${mon}/${d.getFullYear()}`;
  }
  const part = (log.w || '').split(',')[0] || (log.w || '').split(' ')[0];
  return part || '—';
}

function buildSessionsForStaff(
  row: BisyarahStaffSummary,
  logs: AttendanceLog[],
  staffMember: StaffMember | undefined,
  hijriOffset: number
): PairedAttendanceSession[] {
  const targetKey = normalizePersonName(row.name);
  const relevant = logs
    .filter((l) => {
      if (row.uid && l.uid && l.uid === row.uid) return true;
      return normalizePersonName(l.n) === targetKey;
    })
    .sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0));

  const sessions: PairedAttendanceSession[] = [];
  let openSession: { log: AttendanceLog; session: PairedAttendanceSession } | null = null;

  for (let i = 0; i < relevant.length; i += 1) {
    const log = relevant[i];
    const dt = log.ts ? new Date(log.ts) : null;
    const hijriLabel = dt ? formatHijriShortId(dt, hijriOffset) : '';
    const dateLabel = extractDateShort(log);
    const metrics = parseAttendanceMetrics(log);
    const nominal = calculateLogDeduction(log, row.ratePerHadir);

    if (isIzinLog(log)) {
      if (openSession) {
        sessions.push(openSession.session);
        openSession = null;
      }
      sessions.push({
        key: `${log.id ?? i}-izin`,
        dateMs: log.ts ?? 0,
        dateLabel,
        hijriLabel,
        shiftLabel: 'Izin',
        masukTime: '—',
        pulangTime: '—',
        requiredMinutes: 0,
        actualMinutes: 0,
        isIzin: true,
        isOpen: false,
        potongBisyarah: false,
        deductibleMinutes: 0,
        potongan: 0,
        statusNote: 'Izin (tanpa jam)',
      });
      continue;
    }

    if (log.k === 'Masuk') {
      if (openSession) {
        sessions.push(openSession.session);
        openSession = null;
      }
      const reqMin = getRequiredMinutesForLog(log, staffMember);
      const statusText = formatStatusDisplay(log.st);
      const note =
        metrics.potongBisyarah && metrics.totalMinutes > 0
          ? `${statusText} (Potong ${nominal > 0 ? formatRupiah(nominal) : `${metrics.totalMinutes} mnt`})`
          : statusText || 'Tepat waktu';
      openSession = {
        log,
        session: {
          key: `${log.id ?? i}-masuk`,
          dateMs: log.ts ?? 0,
          dateLabel,
          hijriLabel,
          shiftLabel: log.sh ?? 'Umum',
          masukTime: extractTimeShort(log),
          pulangTime: '—',
          requiredMinutes: reqMin,
          actualMinutes: 0,
          isIzin: false,
          isOpen: true,
          potongBisyarah: metrics.potongBisyarah,
          deductibleMinutes: metrics.potongBisyarah ? metrics.deductibleMinutes : 0,
          potongan: metrics.potongBisyarah ? nominal : 0,
          statusNote: note,
        },
      };
    } else if (log.k === 'Pulang') {
      const parsedDur = parseDurationFromStatus(log.st);
      const fallbackDur =
        openSession?.log.ts && log.ts && log.ts > openSession.log.ts
          ? Math.min(Math.floor((log.ts - openSession.log.ts) / 60000), 24 * 60)
          : 0;
      const actualMin = parsedDur > 0 ? parsedDur : fallbackDur;
      const statusText = formatStatusDisplay(log.st);

      if (openSession) {
        const s = openSession.session;
        s.pulangTime = extractTimeShort(log);
        s.actualMinutes = actualMin;
        s.isOpen = false;
        if (metrics.potongBisyarah) {
          s.potongBisyarah = true;
          s.deductibleMinutes += metrics.deductibleMinutes;
          s.potongan += nominal;
          const extra =
            metrics.totalMinutes > 0
              ? `Pulang: ${formatLateMinutes(metrics.totalMinutes)} (${nominal > 0 ? formatRupiah(nominal) : 'potong bisyarah'})`
              : statusText;
          s.statusNote = s.statusNote && s.statusNote !== 'Tepat waktu' ? `${s.statusNote}; ${extra}` : extra;
        } else if (statusText && s.statusNote === 'Tepat waktu') {
          s.statusNote = statusText;
        }
        sessions.push(s);
        openSession = null;
      } else {
        sessions.push({
          key: `${log.id ?? i}-pulang`,
          dateMs: log.ts ?? 0,
          dateLabel,
          hijriLabel,
          shiftLabel: log.sh ?? 'Umum',
          masukTime: '—',
          pulangTime: extractTimeShort(log),
          requiredMinutes: 0,
          actualMinutes: actualMin,
          isIzin: false,
          isOpen: false,
          potongBisyarah: metrics.potongBisyarah,
          deductibleMinutes: metrics.potongBisyarah ? metrics.deductibleMinutes : 0,
          potongan: metrics.potongBisyarah ? nominal : 0,
          statusNote:
            metrics.potongBisyarah && nominal > 0
              ? `${statusText} (Potong ${formatRupiah(nominal)})`
              : statusText || 'Pulang',
        });
      }
    }
  }

  if (openSession) {
    openSession.session.statusNote =
      openSession.session.statusNote === 'Tepat waktu'
        ? 'Belum absen pulang'
        : `${openSession.session.statusNote} · Belum pulang`;
    sessions.push(openSession.session);
  }

  return sessions;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

async function downloadSlipAsPng(
  row: BisyarahStaffSummary,
  sessions: PairedAttendanceSession[],
  quota: ScheduledPiketQuota | undefined,
  periodLabel: string,
  periodHijriLabel: string,
  printedDateLabel: string
): Promise<boolean> {
  const W = 1080;
  const headerH = 210;
  const infoH = 165;
  const tableHeaderH = 54;
  const rowH = 58;
  const visibleRows = Math.max(1, sessions.length);
  const tableH = tableHeaderH + visibleRows * rowH + 20;
  const totalsH = 230;
  const signH = 170;
  const pad = 48;
  const H = pad + headerH + infoH + tableH + totalsH + signH + pad;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  // Outer border
  drawRoundedRect(ctx, 24, 24, W - 48, H - 48, 18);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.stroke();

  let y = pad;

  // Header band
  drawRoundedRect(ctx, pad, y, W - pad * 2, headerH - 22, 14);
  const grad = ctx.createLinearGradient(pad, y, W - pad, y + headerH);
  grad.addColorStop(0, '#072e1c');
  grad.addColorStop(1, '#0f6b3e');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.fillStyle = '#8bdcb0';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('KLINIK PRATAMA SIDOGIRI', pad + 32, y + 54);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 38px Georgia, serif';
  ctx.fillText('SLIP BISYARAH KEHADIRAN', pad + 32, y + 104);

  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '20px sans-serif';
  const peri = periodHijriLabel ? `${periodLabel} · ${periodHijriLabel}` : periodLabel;
  ctx.fillText(`Periode: ${peri}`, pad + 32, y + 146);

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.font = '18px sans-serif';
  ctx.fillText(`Dicetak: ${printedDateLabel}`, W - pad - 32, y + 146);
  ctx.textAlign = 'left';

  y += headerH;

  // Identity grid
  drawRoundedRect(ctx, pad, y, W - pad * 2, infoH - 22, 12);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#64748b';
  ctx.font = '17px sans-serif';
  ctx.fillText('NAMA STAF', pad + 26, y + 36);
  ctx.fillText('TARIF / HADIR', W / 2 + 20, y + 36);

  ctx.fillStyle = '#0f1f16';
  ctx.font = 'bold 25px sans-serif';
  ctx.fillText(row.name.slice(0, 34), pad + 26, y + 68);
  ctx.fillText(
    row.ratePerHadir > 0 ? formatRupiah(row.ratePerHadir) : 'Belum diatur',
    W / 2 + 20,
    y + 68
  );

  ctx.fillStyle = '#475569';
  ctx.font = '18px sans-serif';
  ctx.fillText(`${row.role}${row.uid ? ` · ID ${row.uid}` : ''}`, pad + 26, y + 106);
  const quotaText =
    quota && quota.monthlyDays > 0
      ? `Wajib/Hari: ${quota.dailyLabel} · Wajib/Bln: ${formatHoursMinutes(quota.monthlyMinutes)}`
      : `Wajib dari Hadir: ${row.requiredMinutes > 0 ? formatHoursMinutes(row.requiredMinutes) : '—'}`;
  ctx.fillText(quotaText, W / 2 + 20, y + 106);

  y += infoH;

  // Table header
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(pad, y, W - pad * 2, tableHeaderH);
  ctx.strokeStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.moveTo(pad, y + tableHeaderH);
  ctx.lineTo(W - pad, y + tableHeaderH);
  ctx.stroke();

  const cols = [
    { label: 'NO', x: pad + 12 },
    { label: 'TANGGAL', x: pad + 64 },
    { label: 'SHIFT', x: pad + 286 },
    { label: 'MASUK', x: pad + 402 },
    { label: 'PULANG', x: pad + 510 },
    { label: 'DURASI', x: pad + 622 },
    { label: 'KETERANGAN / POTONGAN', x: pad + 754 },
  ];
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 16px sans-serif';
  for (const c of cols) ctx.fillText(c.label, c.x, y + 34);
  y += tableHeaderH;

  if (sessions.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.font = '19px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Belum ada data kehadiran pada periode ini.', W / 2, y + 36);
    ctx.textAlign = 'left';
    y += rowH;
  } else {
    sessions.forEach((s, idx) => {
      if (idx % 2 === 1) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(pad, y, W - pad * 2, rowH);
      }
      ctx.fillStyle = '#0f1f16';
      ctx.font = '17px sans-serif';
      ctx.fillText(String(idx + 1), cols[0].x, y + 26);
      ctx.font = 'bold 17px sans-serif';
      ctx.fillText(s.dateLabel, cols[1].x, y + 24);
      if (s.hijriLabel) {
        ctx.fillStyle = '#0f6b3e';
        ctx.font = '14px sans-serif';
        ctx.fillText(s.hijriLabel.slice(0, 22), cols[1].x, y + 45);
      }
      ctx.fillStyle = s.isIzin ? '#b45309' : '#0f1f16';
      ctx.font = '17px sans-serif';
      ctx.fillText(s.shiftLabel.slice(0, 12), cols[2].x, y + 28);
      ctx.fillStyle = '#0f1f16';
      ctx.fillText(s.masukTime, cols[3].x, y + 28);
      ctx.fillText(s.pulangTime, cols[4].x, y + 28);
      ctx.fillText(
        s.isIzin ? '—' : s.actualMinutes > 0 ? formatHoursMinutes(s.actualMinutes) : '—',
        cols[5].x,
        y + 28
      );
      ctx.fillStyle = s.potongBisyarah ? '#b45309' : s.isIzin ? '#b45309' : '#334155';
      ctx.font = '14px sans-serif';
      ctx.fillText(s.statusNote.slice(0, 34), cols[6].x, y + 28);

      ctx.strokeStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(pad, y + rowH);
      ctx.lineTo(W - pad, y + rowH);
      ctx.stroke();
      y += rowH;
    });
  }

  y += 22;

  // Totals box
  drawRoundedRect(ctx, pad, y, W - pad * 2, totalsH - 22, 14);
  ctx.fillStyle = '#f0fdf4';
  ctx.fill();
  ctx.strokeStyle = '#86efac';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const leftItems: [string, string][] = [
    ['Total Hadir (Masuk)', `${row.hadirCount} hari`],
    ['Total Izin', `${row.izinCount} hari`],
    ['Total Jam Wajib Piket', row.requiredMinutes > 0 ? formatHoursMinutes(row.requiredMinutes) : '—'],
    ['Total Jam Piket Aktual', row.actualMinutes > 0 ? formatHoursMinutes(row.actualMinutes) : '—'],
  ];
  let ly = y + 40;
  for (const [k, v] of leftItems) {
    ctx.fillStyle = '#475569';
    ctx.font = '18px sans-serif';
    ctx.fillText(k, pad + 26, ly);
    ctx.fillStyle = '#0f1f16';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(v, W / 2 - 20, ly);
    ctx.textAlign = 'left';
    ly += 38;
  }

  const rx = W / 2 + 24;
  ctx.fillStyle = '#475569';
  ctx.font = '18px sans-serif';
  ctx.fillText('Bisyarah Kotor', rx, y + 40);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#0f1f16';
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText(formatRupiah(row.bisyarahKotor), W - pad - 26, y + 40);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#475569';
  ctx.font = '18px sans-serif';
  ctx.fillText(`Total Potongan (${row.deductibleMinutes} mnt)`, rx, y + 78);
  ctx.textAlign = 'right';
  ctx.fillStyle = row.potongan > 0 ? '#c0771a' : '#64748b';
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText(row.potongan > 0 ? `-${formatRupiah(row.potongan)}` : 'Rp 0', W - pad - 26, y + 78);
  ctx.textAlign = 'left';

  ctx.strokeStyle = '#15803d';
  ctx.beginPath();
  ctx.moveTo(rx, y + 100);
  ctx.lineTo(W - pad - 26, y + 100);
  ctx.stroke();

  ctx.fillStyle = '#0f6b3e';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('TOTAL BERSIH', rx, y + 140);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#072e1c';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(formatRupiah(row.bisyarahBersih), W - pad - 26, y + 144);
  ctx.textAlign = 'left';

  y += totalsH + 10;

  // Signature block
  ctx.fillStyle = '#475569';
  ctx.font = '18px sans-serif';
  ctx.fillText('Penerima,', pad + 90, y + 26);
  ctx.textAlign = 'right';
  ctx.fillText('Mengetahui, Kepala Klinik Sidogiri', W - pad - 50, y + 26);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#0f1f16';
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText(row.name, pad + 60, y + 118);
  ctx.textAlign = 'right';
  ctx.fillText('Ns. Muhammad Hatta S.Kep.,Ns', W - pad - 50, y + 118);
  ctx.textAlign = 'left';

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  const safeName = row.name.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  const link = document.createElement('a');
  link.href = url;
  link.download = `Slip_Bisyarah_${safeName}_${periodLabel.replace(/\s+/g, '_')}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

interface StaffSlipSheetProps {
  row: BisyarahStaffSummary;
  sessions: PairedAttendanceSession[];
  quota?: ScheduledPiketQuota;
  periodLabel: string;
  periodHijriLabel: string;
  printedDateLabel: string;
  pageBreakBefore?: boolean;
}

function StaffSlipSheet({
  row,
  sessions,
  quota,
  periodLabel,
  periodHijriLabel,
  printedDateLabel,
  pageBreakBefore = false,
}: StaffSlipSheetProps) {
  return (
    <article
      className={`ks-print-sheet rounded-2xl border p-5 sm:p-6 bg-white text-[#0f1f16] border-[#cbd5e1] shadow-sm ${
        pageBreakBefore ? 'ks-print-page-break mt-6' : ''
      }`}
    >
      {/* Header Kop Slip */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b-2"
        style={{ borderColor: '#0f6b3e' }}
      >
        <div className="flex items-center gap-3">
          <img
            src={LOGO_SRC}
            alt="Logo Klinik Pratama Sidogiri"
            className="h-12 w-12 rounded-xl object-cover border border-[#cbd5e1] shrink-0"
          />
          <div>
            <div className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#0f6b3e]">
              Klinik Pratama Sidogiri
            </div>
            <h3 className="font-display font-bold text-2xl leading-tight text-[#072e1c]">
              Slip Bisyarah Kehadiran
            </h3>
            <div className="text-xs text-[#475569]">
              Periode: <strong>{periodLabel}</strong>
              {periodHijriLabel ? ` · ${periodHijriLabel}` : ''}
            </div>
          </div>
        </div>
        <div className="text-left sm:text-right text-xs text-[#475569]">
          <div>Tanggal Cetak</div>
          <div className="font-semibold text-[#0f1f16]">{printedDateLabel}</div>
        </div>
      </div>

      {/* Identitas Staf */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4 p-3.5 rounded-xl bg-[#f8fafc] border border-[#e2e8f0] text-xs">
        <div className="space-y-1">
          <div className="flex justify-between gap-2">
            <span className="text-[#64748b]">Nama Staf</span>
            <strong className="text-[#0f1f16] text-right">{row.name}</strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#64748b]">Jabatan</span>
            <span className="font-medium text-[#0f1f16] text-right">{row.role}</span>
          </div>
          {row.uid && (
            <div className="flex justify-between gap-2">
              <span className="text-[#64748b]">ID Staf</span>
              <span className="font-mono text-[#0f1f16]">{row.uid}</span>
            </div>
          )}
        </div>
        <div className="space-y-1 sm:border-l sm:border-[#e2e8f0] sm:pl-3">
          <div className="flex justify-between gap-2">
            <span className="text-[#64748b]">Tarif / Hadir</span>
            <strong className="tabular-nums text-[#0f1f16]">
              {row.ratePerHadir > 0 ? formatRupiah(row.ratePerHadir) : 'Belum diatur'}
            </strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#64748b]">Wajib / Hari</span>
            <span className="tabular-nums font-medium text-[#0f1f16]">
              {quota && quota.monthlyDays > 0 ? quota.dailyLabel : '—'}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#64748b]">Wajib / Bulan</span>
            <span className="tabular-nums font-medium text-[#0f1f16]">
              {quota && quota.monthlyDays > 0
                ? `${formatHoursMinutes(quota.monthlyMinutes)} (${quota.monthlyDays} hr)`
                : '—'}
            </span>
          </div>
        </div>
      </div>

      {/* Rincian Masuk, Pulang & Jam */}
      <div className="mb-4">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[#475569] mb-2">
          Rincian Kehadiran (Masuk, Pulang &amp; Jam Piket)
        </div>
        <div className="overflow-x-auto border border-[#e2e8f0] rounded-xl">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-[#f1f5f9] border-b border-[#cbd5e1] text-[#334155]">
                <th className="py-2 px-2 text-left font-semibold w-8">No</th>
                <th className="py-2 px-2 text-left font-semibold">Tanggal</th>
                <th className="py-2 px-2 text-left font-semibold">Shift</th>
                <th className="py-2 px-2 text-center font-semibold">Masuk</th>
                <th className="py-2 px-2 text-center font-semibold">Pulang</th>
                <th className="py-2 px-2 text-right font-semibold">Jam Piket</th>
                <th className="py-2 px-2 text-left font-semibold">Keterangan / Potongan</th>
              </tr>
            </thead>
            <tbody>
              {sessions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-5 text-center text-[#64748b]">
                    Belum ada catatan absensi masuk/pulang pada periode ini.
                  </td>
                </tr>
              ) : (
                sessions.map((s, idx) => (
                  <tr
                    key={s.key}
                    className={`border-b last:border-b-0 border-[#e2e8f0] ${
                      idx % 2 === 1 ? 'bg-[#f8fafc]' : 'bg-white'
                    }`}
                  >
                    <td className="py-2 px-2 tabular-nums text-[#64748b]">{idx + 1}</td>
                    <td className="py-2 px-2 whitespace-nowrap">
                      <div className="font-medium text-[#0f1f16] tabular-nums">{s.dateLabel}</div>
                      {s.hijriLabel && (
                        <div className="text-[10px] text-[#0f6b3e]">{s.hijriLabel}</div>
                      )}
                    </td>
                    <td
                      className={`py-2 px-2 whitespace-nowrap font-medium ${
                        s.isIzin ? 'text-[#b45309]' : 'text-[#0f1f16]'
                      }`}
                    >
                      {s.shiftLabel}
                    </td>
                    <td className="py-2 px-2 text-center tabular-nums text-[#0f1f16]">
                      {s.masukTime}
                    </td>
                    <td className="py-2 px-2 text-center tabular-nums text-[#0f1f16]">
                      {s.isOpen ? (
                        <span className="text-[#c0771a] text-[11px]">Belum</span>
                      ) : (
                        s.pulangTime
                      )}
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums whitespace-nowrap">
                      {s.isIzin ? (
                        <span className="text-[#94a3b8]">—</span>
                      ) : (
                        <div>
                          <div className="font-semibold text-[#0f1f16]">
                            {s.actualMinutes > 0 ? formatHoursMinutes(s.actualMinutes) : '—'}
                          </div>
                          {s.requiredMinutes > 0 && (
                            <div className="text-[10px] text-[#64748b]">
                              wajib {formatHoursMinutes(s.requiredMinutes)}
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                    <td
                      className={`py-2 px-2 text-[11px] leading-snug ${
                        s.potongBisyarah
                          ? 'text-[#b45309] font-medium'
                          : s.isIzin
                            ? 'text-[#b45309]'
                            : 'text-[#334155]'
                      }`}
                    >
                      {s.statusNote}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ringkasan & Total Keseluruhan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-[#f0fdf4] border border-[#86efac] text-xs mb-5">
        <div className="space-y-1.5">
          <div className="flex justify-between gap-2">
            <span className="text-[#475569]">Total Hadir (Masuk)</span>
            <strong className="tabular-nums text-[#0f6b3e]">{row.hadirCount} hari</strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#475569]">Total Izin</span>
            <strong className="tabular-nums text-[#b45309]">{row.izinCount} hari</strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#475569]">Total Jam Wajib (dari Hadir)</span>
            <strong className="tabular-nums text-[#0f1f16]">
              {row.requiredMinutes > 0 ? formatHoursMinutes(row.requiredMinutes) : '—'}
            </strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#475569]">Total Jam Piket Aktual</span>
            <strong className="tabular-nums text-[#0f1f16]">
              {row.actualMinutes > 0 ? formatHoursMinutes(row.actualMinutes) : '—'}
            </strong>
          </div>
        </div>

        <div className="space-y-1.5 sm:border-l sm:border-[#86efac] sm:pl-4 flex flex-col justify-between">
          <div className="space-y-1.5">
            <div className="flex justify-between gap-2">
              <span className="text-[#475569]">Bisyarah Kotor</span>
              <strong className="tabular-nums text-[#0f1f16]">
                {formatRupiah(row.bisyarahKotor)}
              </strong>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#475569]">
                Potongan Shift ({row.deductibleMinutes} mnt)
              </span>
              <strong
                className={`tabular-nums ${
                  row.potongan > 0 ? 'text-[#c0771a]' : 'text-[#64748b]'
                }`}
              >
                {row.potongan > 0 ? `-${formatRupiah(row.potongan)}` : 'Rp 0'}
              </strong>
            </div>
          </div>
          <div className="flex justify-between items-baseline gap-2 pt-2 border-t border-[#15803d]">
            <span className="font-bold uppercase tracking-wide text-[#0f6b3e]">
              Total Bersih
            </span>
            <strong className="text-lg font-display font-bold tabular-nums text-[#072e1c]">
              {formatRupiah(row.bisyarahBersih)}
            </strong>
          </div>
        </div>
      </div>

      {/* Tanda Tangan */}
      <div className="grid grid-cols-2 gap-4 text-xs text-center pt-2">
        <div>
          <div className="text-[#475569] mb-12">Penerima,</div>
          <div className="font-bold text-[#0f1f16] underline underline-offset-4">{row.name}</div>
        </div>
        <div>
          <div className="text-[#475569] mb-12">Mengetahui, Kepala Klinik Sidogiri</div>
          <div className="font-bold text-[#0f1f16] underline underline-offset-4">
            Ns. Muhammad Hatta S.Kep.,Ns
          </div>
        </div>
      </div>
    </article>
  );
}

interface BisyarahSlipModalProps {
  open: boolean;
  initialMode: SlipPrintMode;
  allowModeSwitch?: boolean;
  singleRow?: BisyarahStaffSummary | null;
  rows: BisyarahStaffSummary[];
  logs: AttendanceLog[];
  staff: StaffMember[];
  scheduleQuotaMap?: Record<string, ScheduledPiketQuota>;
  periodLabel: string;
  periodHijriLabel?: string;
  hijriOffset?: number;
  onClose: () => void;
}

export function BisyarahSlipModal({
  open,
  initialMode,
  allowModeSwitch = true,
  singleRow = null,
  rows,
  logs,
  staff,
  scheduleQuotaMap = {},
  periodLabel,
  periodHijriLabel = '',
  hijriOffset = 0,
  onClose,
}: BisyarahSlipModalProps) {
  const [mode, setMode] = useState<SlipPrintMode>(initialMode);
  const [savingPng, setSavingPng] = useState(false);
  const [savedPng, setSavedPng] = useState(false);

  const staffByUid = useMemo(() => {
    const m = new Map<string, StaffMember>();
    for (const s of staff) m.set(s.uid, s);
    return m;
  }, [staff]);

  const printedDateLabel = useMemo(() => {
    const d = new Date();
    const hj = formatHijriShortId(d, hijriOffset);
    return hj ? `${formatFullDateId(d)} · ${hj}` : formatFullDateId(d);
  }, [hijriOffset]);

  const activeSingleRow = singleRow ?? rows[0] ?? null;

  const singleSessions = useMemo(() => {
    if (!activeSingleRow) return [];
    const member = activeSingleRow.uid ? staffByUid.get(activeSingleRow.uid) : undefined;
    return buildSessionsForStaff(activeSingleRow, logs, member, hijriOffset);
  }, [activeSingleRow, logs, staffByUid, hijriOffset]);

  const batchEntries = useMemo(() => {
    if (mode !== 'batch') return [];
    return rows.map((row) => {
      const member = row.uid ? staffByUid.get(row.uid) : undefined;
      const quota = (row.uid ? scheduleQuotaMap[row.uid] : undefined) ?? scheduleQuotaMap[row.key];
      return {
        row,
        quota,
        sessions: buildSessionsForStaff(row, logs, member, hijriOffset),
      };
    });
  }, [mode, rows, logs, staffByUid, scheduleQuotaMap, hijriOffset]);

  const rekapTotals = useMemo(() => {
    let hadir = 0;
    let izin = 0;
    let monthlySchedMinutes = 0;
    let requiredMinutes = 0;
    let actualMinutes = 0;
    let kotor = 0;
    let potongan = 0;
    let bersih = 0;
    for (const r of rows) {
      const q = (r.uid ? scheduleQuotaMap[r.uid] : undefined) ?? scheduleQuotaMap[r.key];
      hadir += r.hadirCount;
      izin += r.izinCount;
      monthlySchedMinutes += q?.monthlyMinutes ?? 0;
      requiredMinutes += r.requiredMinutes;
      actualMinutes += r.actualMinutes;
      kotor += r.bisyarahKotor;
      potongan += r.potongan;
      bersih += r.bisyarahBersih;
    }
    return {
      hadir,
      izin,
      monthlySchedMinutes,
      requiredMinutes,
      actualMinutes,
      kotor,
      potongan,
      bersih,
    };
  }, [rows, scheduleQuotaMap]);

  if (!open) return null;

  const currentMode: SlipPrintMode = initialMode === 'single' ? 'single' : mode;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPng = async () => {
    if (!activeSingleRow || savingPng) return;
    setSavingPng(true);
    try {
      const quota =
        (activeSingleRow.uid ? scheduleQuotaMap[activeSingleRow.uid] : undefined) ??
        scheduleQuotaMap[activeSingleRow.key];
      const ok = await downloadSlipAsPng(
        activeSingleRow,
        singleSessions,
        quota,
        periodLabel,
        periodHijriLabel,
        printedDateLabel
      );
      if (ok) {
        setSavedPng(true);
        window.setTimeout(() => setSavedPng(false), 3000);
      }
    } finally {
      setSavingPng(false);
    }
  };

  return createPortal(
    <div
      className="ks-print-portal fixed inset-0 z-50 bg-black/60 backdrop-blur-xs overflow-y-auto p-3 sm:p-6 flex justify-center items-start"
      role="dialog"
      aria-modal="true"
      aria-label="Pratinjau Slip Bisyarah Kehadiran"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl my-2 sm:my-4">
        {/* Action Toolbar (hidden when printing) */}
        <div
          className="ks-no-print sticky top-2 z-10 mb-3 rounded-2xl border p-3 shadow-lg flex flex-wrap items-center justify-between gap-2.5"
          style={{
            backgroundColor: 'var(--ks-card)',
            borderColor: 'var(--ks-line)',
          }}
        >
          <div className="flex flex-wrap items-center gap-2">
            {allowModeSwitch && initialMode !== 'single' ? (
              <div
                className="inline-flex items-center gap-1 p-1 rounded-xl"
                style={{ backgroundColor: 'var(--ks-bg)' }}
              >
                <button
                  type="button"
                  onClick={() => setMode('rekap')}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: currentMode === 'rekap' ? 'var(--ks-card)' : 'transparent',
                    color: currentMode === 'rekap' ? 'var(--ks-accent)' : 'var(--ks-mut)',
                  }}
                >
                  <FileText className="h-3.5 w-3.5" />
                  Rekap Keseluruhan
                </button>
                <button
                  type="button"
                  onClick={() => setMode('batch')}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: currentMode === 'batch' ? 'var(--ks-card)' : 'transparent',
                    color: currentMode === 'batch' ? 'var(--ks-accent)' : 'var(--ks-mut)',
                  }}
                >
                  <Users className="h-3.5 w-3.5" />
                  Semua Slip ({rows.length})
                </button>
              </div>
            ) : (
              <div className="text-xs font-semibold px-1" style={{ color: 'var(--ks-ink)' }}>
                Slip Bisyarah · {activeSingleRow?.name ?? ''}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {currentMode === 'single' && activeSingleRow && (
              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={savingPng}
                className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
                style={{
                  borderColor: 'var(--ks-line)',
                  backgroundColor: 'var(--ks-bg)',
                  color: 'var(--ks-ink)',
                }}
              >
                {savedPng ? (
                  <Check className="h-3.5 w-3.5 text-[#15804d]" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                {savedPng ? 'Tersimpan' : savingPng ? 'Menyiapkan…' : 'Unduh PNG'}
              </button>
            )}
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 min-h-[38px] rounded-xl text-xs font-semibold text-white cursor-pointer whitespace-nowrap hover:opacity-95 active:scale-[0.98]"
              style={{ backgroundColor: 'var(--ks-accent)' }}
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak / Print
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau slip"
              className="h-[38px] w-[38px] rounded-xl border flex items-center justify-center cursor-pointer"
              style={{
                borderColor: 'var(--ks-line)',
                backgroundColor: 'var(--ks-bg)',
                color: 'var(--ks-ink)',
              }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable Content */}
        {currentMode === 'single' && activeSingleRow && (
          <StaffSlipSheet
            row={activeSingleRow}
            sessions={singleSessions}
            quota={
              (activeSingleRow.uid ? scheduleQuotaMap[activeSingleRow.uid] : undefined) ??
              scheduleQuotaMap[activeSingleRow.key]
            }
            periodLabel={periodLabel}
            periodHijriLabel={periodHijriLabel}
            printedDateLabel={printedDateLabel}
          />
        )}

        {currentMode === 'batch' && (
          <div className="space-y-4">
            {batchEntries.length === 0 ? (
              <div className="ks-print-sheet rounded-2xl border p-8 text-center bg-white text-[#64748b]">
                Tidak ada data staf untuk dicetak.
              </div>
            ) : (
              batchEntries.map((entry, idx) => (
                <StaffSlipSheet
                  key={entry.row.key}
                  row={entry.row}
                  sessions={entry.sessions}
                  quota={entry.quota}
                  periodLabel={periodLabel}
                  periodHijriLabel={periodHijriLabel}
                  printedDateLabel={printedDateLabel}
                  pageBreakBefore={idx > 0}
                />
              ))
            )}
          </div>
        )}

        {currentMode === 'rekap' && (
          <article className="ks-print-sheet ks-print-sheet-multi rounded-2xl border p-5 sm:p-6 bg-white text-[#0f1f16] border-[#cbd5e1] shadow-sm">
            <div
              className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b-2"
              style={{ borderColor: '#0f6b3e' }}
            >
              <div className="flex items-center gap-3">
                <img
                  src={LOGO_SRC}
                  alt="Logo Klinik Pratama Sidogiri"
                  className="h-12 w-12 rounded-xl object-cover border border-[#cbd5e1] shrink-0"
                />
                <div>
                  <div className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#0f6b3e]">
                    Klinik Pratama Sidogiri
                  </div>
                  <h3 className="font-display font-bold text-2xl leading-tight text-[#072e1c]">
                    Rekap Kehadiran &amp; Bisyarah
                  </h3>
                  <div className="text-xs text-[#475569]">
                    Periode: <strong>{periodLabel}</strong>
                    {periodHijriLabel ? ` · ${periodHijriLabel}` : ''}
                  </div>
                </div>
              </div>
              <div className="text-left sm:text-right text-xs text-[#475569]">
                <div>Tanggal Cetak</div>
                <div className="font-semibold text-[#0f1f16]">{printedDateLabel}</div>
              </div>
            </div>

            <div className="overflow-x-auto border border-[#e2e8f0] rounded-xl mb-5">
              <table className="w-full border-collapse text-[11px]">
                <thead>
                  <tr className="bg-[#f1f5f9] border-b border-[#cbd5e1] text-[#334155]">
                    <th className="py-2 px-1.5 text-left font-semibold">No</th>
                    <th className="py-2 px-1.5 text-left font-semibold">Nama Staf</th>
                    <th className="py-2 px-1.5 text-right font-semibold">Tarif</th>
                    <th className="py-2 px-1.5 text-center font-semibold">Hadir</th>
                    <th className="py-2 px-1.5 text-center font-semibold">Izin</th>
                    <th className="py-2 px-1.5 text-right font-semibold">Wajib/Hr</th>
                    <th className="py-2 px-1.5 text-right font-semibold">Wajib/Bln</th>
                    <th className="py-2 px-1.5 text-right font-semibold">Jam Piket</th>
                    <th className="py-2 px-1.5 text-right font-semibold">Kotor</th>
                    <th className="py-2 px-1.5 text-right font-semibold">Potongan</th>
                    <th className="py-2 px-1.5 text-right font-semibold">Bersih</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="py-6 text-center text-[#64748b]">
                        Tidak ada data bisyarah untuk periode ini.
                      </td>
                    </tr>
                  ) : (
                    rows.map((r, idx) => {
                      const q =
                        (r.uid ? scheduleQuotaMap[r.uid] : undefined) ?? scheduleQuotaMap[r.key];
                      return (
                        <tr
                          key={r.key}
                          className={`border-b last:border-b-0 border-[#e2e8f0] ${
                            idx % 2 === 1 ? 'bg-[#f8fafc]' : 'bg-white'
                          }`}
                        >
                          <td className="py-1.5 px-1.5 tabular-nums text-[#64748b]">{idx + 1}</td>
                          <td className="py-1.5 px-1.5">
                            <div className="font-semibold text-[#0f1f16]">{r.name}</div>
                            <div className="text-[10px] text-[#64748b]">{r.role}</div>
                          </td>
                          <td className="py-1.5 px-1.5 text-right tabular-nums whitespace-nowrap">
                            {r.ratePerHadir > 0 ? formatRupiah(r.ratePerHadir) : '—'}
                          </td>
                          <td className="py-1.5 px-1.5 text-center tabular-nums font-semibold text-[#0f6b3e]">
                            {r.hadirCount}
                          </td>
                          <td className="py-1.5 px-1.5 text-center tabular-nums text-[#b45309]">
                            {r.izinCount}
                          </td>
                          <td className="py-1.5 px-1.5 text-right tabular-nums whitespace-nowrap">
                            {q && q.monthlyDays > 0 ? q.dailyLabel : '—'}
                          </td>
                          <td className="py-1.5 px-1.5 text-right tabular-nums whitespace-nowrap">
                            {q && q.monthlyDays > 0 ? formatHoursMinutes(q.monthlyMinutes) : '—'}
                          </td>
                          <td className="py-1.5 px-1.5 text-right tabular-nums whitespace-nowrap">
                            <div className="font-semibold">
                              {r.actualMinutes > 0 ? formatHoursMinutes(r.actualMinutes) : '—'}
                            </div>
                            {r.requiredMinutes > 0 && (
                              <div className="text-[9px] text-[#64748b]">
                                wjb {formatHoursMinutes(r.requiredMinutes)}
                              </div>
                            )}
                          </td>
                          <td className="py-1.5 px-1.5 text-right tabular-nums whitespace-nowrap">
                            {formatRupiah(r.bisyarahKotor)}
                          </td>
                          <td className="py-1.5 px-1.5 text-right tabular-nums whitespace-nowrap text-[#c0771a]">
                            {r.potongan > 0 ? `-${formatRupiah(r.potongan)}` : '—'}
                          </td>
                          <td className="py-1.5 px-1.5 text-right tabular-nums whitespace-nowrap font-bold text-[#072e1c]">
                            {formatRupiah(r.bisyarahBersih)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {rows.length > 0 && (
                  <tfoot>
                    <tr className="bg-[#f0fdf4] border-t-2 border-[#15803d] font-bold text-[11px]">
                      <td colSpan={3} className="py-2 px-1.5 uppercase tracking-wide text-[#072e1c]">
                        Total Keseluruhan
                      </td>
                      <td className="py-2 px-1.5 text-center tabular-nums text-[#0f6b3e]">
                        {rekapTotals.hadir}
                      </td>
                      <td className="py-2 px-1.5 text-center tabular-nums text-[#b45309]">
                        {rekapTotals.izin}
                      </td>
                      <td className="py-2 px-1.5 text-right text-[#64748b]">—</td>
                      <td className="py-2 px-1.5 text-right tabular-nums whitespace-nowrap">
                        {rekapTotals.monthlySchedMinutes > 0
                          ? formatHoursMinutes(rekapTotals.monthlySchedMinutes)
                          : '—'}
                      </td>
                      <td className="py-2 px-1.5 text-right tabular-nums whitespace-nowrap">
                        {rekapTotals.actualMinutes > 0
                          ? formatHoursMinutes(rekapTotals.actualMinutes)
                          : '—'}
                      </td>
                      <td className="py-2 px-1.5 text-right tabular-nums whitespace-nowrap">
                        {formatRupiah(rekapTotals.kotor)}
                      </td>
                      <td className="py-2 px-1.5 text-right tabular-nums whitespace-nowrap text-[#c0771a]">
                        {rekapTotals.potongan > 0 ? `-${formatRupiah(rekapTotals.potongan)}` : '—'}
                      </td>
                      <td className="py-2 px-1.5 text-right tabular-nums whitespace-nowrap text-[#0f6b3e]">
                        {formatRupiah(rekapTotals.bersih)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs text-center pt-2">
              <div>
                <div className="text-[#475569] mb-12">Admin / Bendahara,</div>
                <div className="font-bold text-[#0f1f16]">________________________</div>
              </div>
              <div>
                <div className="text-[#475569] mb-12">Mengetahui, Kepala Klinik Sidogiri</div>
                <div className="font-bold text-[#0f1f16] underline underline-offset-4">
                  Ns. Muhammad Hatta S.Kep.,Ns
                </div>
              </div>
            </div>
          </article>
        )}
      </div>
    </div>,
    document.body
  );
}
