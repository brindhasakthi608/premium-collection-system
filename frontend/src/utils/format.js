import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export function formatINR(amount, withDecimals = false) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: withDecimals ? 2 : 0,
    maximumFractionDigits: withDecimals ? 2 : 0,
  }).format(num);
}

// ASCII-safe currency formatting for jsPDF default Helvetica font
export function formatINRPlain(amount) {
  const num = Number(amount || 0);
  return `Rs. ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(num)}`;
}

export function formatDate(dateVal) {
  if (!dateVal) return '—';
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(dateVal) {
  if (!dateVal) return '—';
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function toInputDate(dateVal) {
  if (!dateVal) return '';
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join('') || 'U';
}

export function exportToCSV(filename, headers, rows) {
  const escapeCell = (val) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportTablePDF({ title, subtitle, headers, rows, filename, summaryItems = [] }) {
  const doc = new jsPDF({ orientation: headers.length > 6 ? 'landscape' : 'portrait' });

  // Brand banner
  doc.setFillColor(5, 150, 105);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text('ShieldLife Premium Collection System', 14, 12);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`WD-LIC-003  |  Generated: ${formatDateTime(new Date())}`, 14, 19);

  // Title & subtitle
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(title, 14, 37);

  let startY = 44;
  if (subtitle) {
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text(subtitle, 14, 43);
    startY = 50;
  }

  if (summaryItems.length > 0) {
    doc.setFillColor(236, 253, 245);
    const pageW = doc.internal.pageSize.getWidth();
    doc.roundedRect(14, startY - 2, pageW - 28, 14, 2, 2, 'F');
    doc.setTextColor(6, 95, 70);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    const summaryText = summaryItems.map((s) => `${s.label}: ${s.value}`).join('     |     ');
    doc.text(summaryText, 18, startY + 7);
    startY += 18;
  }

  autoTable(doc, {
    startY,
    head: [headers],
    body: rows,
    styles: { fontSize: 8.5, cellPadding: 3 },
    headStyles: { fillColor: [5, 150, 105], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [240, 253, 244] },
    margin: { left: 14, right: 14 },
  });

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

export function exportReceiptPDF(payment) {
  const doc = new jsPDF();
  const ph = payment.policyHolder || {};

  // Header
  doc.setFillColor(5, 150, 105);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('ShieldLife Insurance Corporation', 14, 15);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('Official Premium Payment Receipt  |  Task ID: WD-LIC-003', 14, 23);

  // Receipt Meta Box
  doc.setFillColor(236, 253, 245);
  doc.roundedRect(14, 40, 182, 22, 2, 2, 'F');
  doc.setTextColor(6, 95, 70);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(`Receipt No: ${payment.receiptNumber}`, 20, 49);
  doc.text(`Status: ${payment.status.toUpperCase()}`, 145, 49);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Payment Date: ${formatDateTime(payment.paymentDate)}`, 20, 56);
  doc.text(`Method: ${payment.paymentMethod} (${payment.transactionReference || 'N/A'})`, 108, 56);

  // Policy Holder Info
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11.5);
  doc.setFont('helvetica', 'bold');
  doc.text('Policy & Holder Details', 14, 74);

  autoTable(doc, {
    startY: 78,
    theme: 'plain',
    styles: { fontSize: 9.5, cellPadding: 3 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 42 }, 2: { fontStyle: 'bold', cellWidth: 42 } },
    body: [
      ['Policy Holder:', ph.fullName || 'N/A', 'Policy Number:', payment.policyNumber || ph.policyNumber || 'N/A'],
      ['Email:', ph.email || 'N/A', 'Plan Name:', ph.planName || 'N/A'],
      ['Phone:', ph.phone || 'N/A', 'Plan Type:', ph.planType || 'N/A'],
      ['Frequency:', ph.paymentFrequency || 'N/A', 'Sum Assured:', formatINRPlain(ph.sumAssured || 0)],
      ['Installment #:', payment.installmentNumber ? `#${payment.installmentNumber}` : 'Ad-hoc', 'Branch:', ph.branch || 'Mumbai Central (042)'],
    ],
  });

  // Payment Breakdown
  const breakdownStart = doc.lastAutoTable.finalY + 10;
  doc.setFontSize(11.5);
  doc.setFont('helvetica', 'bold');
  doc.text('Payment Breakdown', 14, breakdownStart);

  autoTable(doc, {
    startY: breakdownStart + 4,
    head: [['Description', 'Amount (INR)']],
    body: [
      ['Base Renewal Premium', formatINRPlain(payment.baseAmount)],
      ['Late Fee / Interest (if applicable)', formatINRPlain(payment.lateFee || 0)],
      ['GST / Service Tax', formatINRPlain(payment.gstAmount || 0)],
      ['TOTAL AMOUNT RECEIVED', formatINRPlain(payment.amount)],
    ],
    headStyles: { fillColor: [5, 150, 105], textColor: 255 },
    columnStyles: { 1: { halign: 'right' } },
    didParseCell(data) {
      if (data.row.index === 3 && data.section === 'body') {
        data.cell.styles.fillColor = [209, 250, 229];
        data.cell.styles.textColor = [6, 95, 70];
        data.cell.styles.fontStyle = 'bold';
      }
    },
  });

  const endY = doc.lastAutoTable.finalY + 16;
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Collected By: ${payment.collectedBy?.name || 'System'} (${payment.collectedBy?.role || 'Staff'})`, 14, endY);
  doc.text(`Remarks: ${payment.remarks || 'Renewal premium collected successfully.'}`, 14, endY + 6);
  doc.text('This is a computer-generated receipt issued by ShieldLife Premium Collection System.', 14, endY + 18);
  doc.text('No physical signature is required.', 14, endY + 24);

  doc.save(`${payment.receiptNumber}.pdf`);
}
