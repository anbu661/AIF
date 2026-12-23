import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export function formatDate(value?: string | Date | null): string {
  if (!value) return '—';
  const d = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(value?: string | Date | null): string {
  if (!value) return '—';
  const d = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatCurrency(amount?: string | number | null): string {
  const num = Number(amount ?? 0);
  if (Number.isNaN(num)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function statusColorClass(status: string): string {
  const s = (status || '').toLowerCase();
  if (['active', 'approved', 'present', 'verified', 'completed', 'paid', 'disbursed', 'checked_in', 'available', 'accepted', 'graduated'].includes(s)) {
    return 'text-emerald-700';
  }
  if (['pending', 'submitted', 'verification', 'screening', 'committee_evaluation', 'presentation', 'info_required', 'late', 'early_exit', 'requested', 'rescheduled', 'in_use', 'maintenance', 'expiring', 'approved_conditions', 'deferred', 'early'].includes(s)) {
    return 'text-amber-700';
  }
  if (['rejected', 'suspended', 'absent', 'revoked', 'damaged', 'cancelled', 'delayed', 'exception'].includes(s)) {
    return 'text-red-700';
  }
  return 'text-royal-600';
}

export function exportToCsv(filename: string, headers: string[], rows: (string | number | null | undefined)[][]): void {
  const escape = (val: string | number | null | undefined) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportToExcel(filename: string, sheetTitle: string, headers: string[], rows: (string | number | null | undefined)[][]): void {
  const escapeXml = (val: string | number | null | undefined) =>
    String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  const xmlRows = [
    `<Row>${headers.map((h) => `<Cell><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`).join('')}</Row>`,
    ...rows.map(
      (r) =>
        `<Row>${r
          .map((cell) => {
            const isNum = typeof cell === 'number' && Number.isFinite(cell);
            return `<Cell><Data ss:Type="${isNum ? 'Number' : 'String'}">${escapeXml(cell)}</Data></Cell>`;
          })
          .join('')}</Row>`,
    ),
  ].join('');
  const xml = `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="${escapeXml(sheetTitle.slice(0, 30))}"><Table>${xmlRows}</Table></Worksheet></Workbook>`;
  const blob = new Blob([xml], { type: 'application/vnd.ms-excel' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.xls') ? filename : `${filename}.xls`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportToPdf(title: string, subtitle: string, headers: string[], rows: (string | number | null | undefined)[][]): void {
  const doc = new jsPDF({ orientation: headers.length > 6 ? 'landscape' : 'portrait' });
  doc.setFontSize(15);
  doc.setTextColor(11, 31, 58);
  doc.text('Agni Incubation Foundation', 14, 16);
  doc.setFontSize(11);
  doc.setTextColor(22, 82, 163);
  doc.text(title, 14, 23);
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`${subtitle} · Generated ${new Date().toLocaleString('en-IN')}`, 14, 29);

  autoTable(doc, {
    startY: 34,
    head: [headers],
    body: rows.map((r) => r.map((v) => String(v ?? '—'))),
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [11, 31, 58], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [245, 247, 250] },
  });

  const safeName = title.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  doc.save(`${safeName}.pdf`);
}

export function humanize(text?: string | null): string {
  if (!text) return '—';
  return text
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
