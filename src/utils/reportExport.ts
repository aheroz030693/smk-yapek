/**
 * Utilitas Cetak Printer, Ekspor Excel (.xls berborder rapi), dan Ekspor PDF (Print-to-PDF)
 * SMK YAPEK Gombong — Menggunakan escaping HTML ketat & sanitasi formula spreadsheet.
 */
import { sanitizeCsvCell } from './security';

export interface ReportSummaryItem {
  label: string;
  value: string | number;
}

export interface BorderedReportOptions {
  title: string;
  subtitle?: string;
  fileName: string;
  headers: string[];
  rows: (string | number | null | undefined)[][];
  orientation?: 'portrait' | 'landscape';
  schoolName?: string;
  schoolAddress?: string;
  filterInfo?: string;
  summaryItems?: ReportSummaryItem[];
  numericColumns?: number[]; // Indeks kolom yang diratakan ke kanan/tengah
  centerColumns?: number[];
  signatureLeft?: { title: string; name: string; nip?: string };
  signatureRight?: { title: string; name: string; nip?: string };
}

const DEFAULT_SCHOOL_NAME = 'SMK YAPEK GOMBONG';
const DEFAULT_SCHOOL_ADDRESS =
  'Jl. Widyatama No. 12, Gombong, Kab. Kebumen, Jawa Tengah 54411 • Telp. (0287) 471234';

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getFormattedDateTime(): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date()) + ' WIB';
  } catch {
    return new Date().toLocaleString('id-ID');
  }
}

function sanitizeFileBase(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').slice(0, 80) || 'laporan';
}

function buildPrintableHtml(opts: BorderedReportOptions, forExcel = false): string {
  const schoolName = opts.schoolName || DEFAULT_SCHOOL_NAME;
  const schoolAddress = opts.schoolAddress || DEFAULT_SCHOOL_ADDRESS;
  const orientation = opts.orientation || 'landscape';
  const printedAt = getFormattedDateTime();
  const numericSet = new Set(opts.numericColumns || []);
  const centerSet = new Set(opts.centerColumns || []);

  const headerCells = opts.headers
    .map(
      (h, idx) =>
        `<th style="border: ${forExcel ? '0.5pt solid #1e293b' : '1px solid #1e293b'}; background-color: #0F4374; color: #FFFFFF; padding: 7px 8px; font-weight: 700; text-align: ${
          centerSet.has(idx) ? 'center' : numericSet.has(idx) ? 'right' : 'left'
        }; font-size: 11px;">${escapeHtml(h)}</th>`
    )
    .join('');

  const bodyRows = opts.rows.length
    ? opts.rows
        .map((row, rIdx) => {
          const bg = rIdx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
          const tds = row
            .map((cell, cIdx) => {
              const safeVal = forExcel ? sanitizeCsvCell(cell ?? '-') : String(cell ?? '-');
              const align = centerSet.has(cIdx) ? 'center' : numericSet.has(cIdx) ? 'right' : 'left';
              const textFmt = forExcel ? "mso-number-format:'\\@';" : '';
              return `<td style="border: ${
                forExcel ? '0.5pt solid #334155' : '1px solid #334155'
              }; background-color: ${bg}; padding: 6px 8px; text-align: ${align}; vertical-align: middle; font-size: 10.5px; color: #0F172A; ${textFmt}">${escapeHtml(
                safeVal
              )}</td>`;
            })
            .join('');
          return `<tr>${tds}</tr>`;
        })
        .join('')
    : `<tr><td colspan="${opts.headers.length}" style="border: 1px solid #334155; padding: 14px; text-align: center; color: #64748B;">Tidak ada data untuk ditampilkan.</td></tr>`;

  const summaryHtml =
    opts.summaryItems && opts.summaryItems.length > 0
      ? `<table style="width: 100%; border-collapse: collapse; margin: 10px 0 12px 0;">
          <tr>
            ${opts.summaryItems
              .map(
                (item) =>
                  `<td style="border: 1px solid #94A3B8; background-color: #F1F5F9; padding: 6px 10px; text-align: center;">
                    <div style="font-size: 9px; color: #475569; text-transform: uppercase; font-weight: 700;">${escapeHtml(
                      item.label
                    )}</div>
                    <div style="font-size: 13px; color: #0F4374; font-weight: 800;">${escapeHtml(item.value)}</div>
                  </td>`
              )
              .join('')}
          </tr>
        </table>`
      : '';

  const signatureHtml =
    !forExcel && (opts.signatureLeft || opts.signatureRight)
      ? `<table style="width: 100%; border: none; margin-top: 28px; page-break-inside: avoid;">
          <tr>
            <td style="width: 50%; text-align: center; font-size: 11px; vertical-align: top;">
              ${
                opts.signatureLeft
                  ? `<div>${escapeHtml(opts.signatureLeft.title)}</div>
                     <div style="height: 52px;"></div>
                     <div style="font-weight: 700; text-decoration: underline;">${escapeHtml(
                       opts.signatureLeft.name
                     )}</div>
                     ${opts.signatureLeft.nip ? `<div style="font-size: 10px; color: #475569;">${escapeHtml(opts.signatureLeft.nip)}</div>` : ''}`
                  : ''
              }
            </td>
            <td style="width: 50%; text-align: center; font-size: 11px; vertical-align: top;">
              ${
                opts.signatureRight
                  ? `<div>Gombong, ${escapeHtml(printedAt.split(' ').slice(0, 3).join(' '))}</div>
                     <div>${escapeHtml(opts.signatureRight.title)}</div>
                     <div style="height: 40px;"></div>
                     <div style="font-weight: 700; text-decoration: underline;">${escapeHtml(
                       opts.signatureRight.name
                     )}</div>
                     ${opts.signatureRight.nip ? `<div style="font-size: 10px; color: #475569;">${escapeHtml(opts.signatureRight.nip)}</div>` : ''}`
                  : ''
              }
            </td>
          </tr>
        </table>`
      : '';

  if (forExcel) {
    return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="UTF-8" />
<!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>${escapeHtml(
      opts.title.slice(0, 28)
    )}</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
<style>
  body { font-family: Calibri, Arial, sans-serif; color: #0F172A; }
  table { border-collapse: collapse; }
</style>
</head>
<body>
  <table style="width: 100%; margin-bottom: 10px;">
    <tr>
      <td colspan="${opts.headers.length}" style="font-size: 16px; font-weight: 800; color: #0F4374; text-align: center; border-bottom: 2pt solid #0F4374; padding: 6px;">
        ${escapeHtml(schoolName)}
      </td>
    </tr>
    <tr>
      <td colspan="${opts.headers.length}" style="font-size: 10px; color: #475569; text-align: center; padding: 3px;">
        ${escapeHtml(schoolAddress)}
      </td>
    </tr>
    <tr>
      <td colspan="${opts.headers.length}" style="font-size: 13px; font-weight: 700; text-align: center; padding-top: 8px;">
        ${escapeHtml(opts.title)}
      </td>
    </tr>
    ${
      opts.subtitle
        ? `<tr><td colspan="${opts.headers.length}" style="font-size: 10.5px; color: #334155; text-align: center; padding-bottom: 4px;">${escapeHtml(
            opts.subtitle
          )}</td></tr>`
        : ''
    }
    <tr>
      <td colspan="${opts.headers.length}" style="font-size: 9.5px; color: #64748B; text-align: right; padding-bottom: 6px;">
        ${opts.filterInfo ? escapeHtml(opts.filterInfo) + ' | ' : ''}Diekspor: ${escapeHtml(printedAt)}
      </td>
    </tr>
  </table>
  ${summaryHtml}
  <table>
    <thead><tr>${headerCells}</tr></thead>
    <tbody>${bodyRows}</tbody>
  </table>
</body>
</html>`;
  }

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(sanitizeFileBase(opts.fileName))}</title>
  <style>
    @page { size: A4 ${orientation}; margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
      color: #0F172A;
      margin: 0;
      padding: 0;
      background: #FFFFFF;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .kop {
      border-bottom: 3px double #0F4374;
      padding-bottom: 8px;
      margin-bottom: 12px;
      text-align: center;
    }
    .kop-title { font-size: 17px; font-weight: 800; color: #0F4374; letter-spacing: 0.4px; margin: 0; }
    .kop-addr { font-size: 10px; color: #475569; margin: 3px 0 0 0; }
    .doc-title { font-size: 14px; font-weight: 800; text-align: center; margin: 8px 0 2px 0; color: #0F172A; text-transform: uppercase; }
    .doc-sub { font-size: 10.5px; text-align: center; color: #475569; margin: 0 0 8px 0; }
    .meta { display: flex; justify-content: space-between; font-size: 9.5px; color: #475569; margin-bottom: 6px; border-top: 1px solid #CBD5E1; padding-top: 5px; }
    table.data-table { width: 100%; border-collapse: collapse; margin-top: 6px; }
    table.data-table thead { display: table-header-group; }
    table.data-table tr { page-break-inside: avoid; }
    .footer-note { margin-top: 14px; font-size: 9px; color: #64748B; text-align: right; border-top: 1px solid #E2E8F0; padding-top: 5px; }
  </style>
</head>
<body>
  <div class="kop">
    <p class="kop-title">${escapeHtml(schoolName)}</p>
    <p class="kop-addr">${escapeHtml(schoolAddress)}</p>
  </div>
  <div class="doc-title">${escapeHtml(opts.title)}</div>
  ${opts.subtitle ? `<div class="doc-sub">${escapeHtml(opts.subtitle)}</div>` : ''}
  <div class="meta">
    <span>${opts.filterInfo ? escapeHtml(opts.filterInfo) : 'Dokumen Resmi Portal Sekolah'}</span>
    <span>Dicetak: ${escapeHtml(printedAt)}</span>
  </div>
  ${summaryHtml}
  <table class="data-table">
    <thead><tr>${headerCells}</tr></thead>
    <tbody>${bodyRows}</tbody>
  </table>
  ${signatureHtml}
  <div class="footer-note">Total baris data: ${opts.rows.length} • Sistem Informasi &amp; MySQL ${escapeHtml(schoolName)}</div>
</body>
</html>`;
}

/**
 * Ekspor tabel laporan berborder rapi ke format Excel (.xls) — aman dari formula injection.
 */
export function exportBorderedExcel(opts: BorderedReportOptions): void {
  if (typeof window === 'undefined') return;
  const html = buildPrintableHtml(opts, true);
  const blob = new Blob(['\uFEFF' + html], {
    type: 'application/vnd.ms-excel;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${sanitizeFileBase(opts.fileName)}.xls`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Cetak laporan berborder rapi langsung ke printer atau Simpan sebagai PDF menggunakan iframe tersembunyi.
 * Menghindari popup blocker / window.open().
 */
function triggerIframePrint(opts: BorderedReportOptions): void {
  if (typeof window === 'undefined') return;
  const html = buildPrintableHtml(opts, false);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const originalTitle = document.title;
  const desiredTitle = sanitizeFileBase(opts.fileName);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    iframe.remove();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    try {
      document.title = desiredTitle;
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        document.title = originalTitle;
        iframe.remove();
      }, 1000);
    }
  }, 250);
}

export function printBorderedReport(opts: BorderedReportOptions): void {
  triggerIframePrint(opts);
}

export function exportBorderedPdf(opts: BorderedReportOptions): void {
  triggerIframePrint(opts);
}
