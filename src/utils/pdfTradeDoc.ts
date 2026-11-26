import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { getCurrencySymbol } from '../data/currenciesAndTaxes';
import type {
  DocumentLineItem,
  InvoiceKind,
  QuotationKind,
} from '../types/ledger';

export const INVOICE_KIND_LABELS: Record<InvoiceKind, string> = {
  tax: 'TAX INVOICE',
  commercial: 'COMMERCIAL INVOICE',
  proforma: 'PROFORMA INVOICE',
  challan: 'DELIVERY CHALLAN',
  credit_note: 'CREDIT NOTE',
  debit_note: 'DEBIT NOTE',
  purchase_bill: 'PURCHASE BILL',
  recurring: 'RECURRING INVOICE',
};

export const QUOTATION_KIND_LABELS: Record<QuotationKind, string> = {
  quotation: 'SALES QUOTATION',
  estimate: 'COST ESTIMATE',
  tender: 'TENDER / RFQ BID',
  work_order: 'JOB ORDER QUOTE',
};

export interface TradeDocPdfParams {
  businessName: string;
  taxRegNo?: string;
  docTitle: string;
  docNumber: string;
  partyLabel: string;
  partyName: string;
  issueDate: string;
  secondaryDateLabel: string;
  secondaryDate: string;
  poNumber?: string;
  currency: string;
  taxName: string;
  taxRate: number;
  statusLabel: string;
  lineItems: DocumentLineItem[];
  subtotal: number;
  discountAmount?: number;
  taxAmount: number;
  total: number;
  paidAmount?: number;
  deliveryTerms?: string;
  paymentTerms?: string;
  notes?: string;
}

export function downloadTradeDocumentPdf(params: TradeDocPdfParams): string {
  const {
    businessName,
    taxRegNo,
    docTitle,
    docNumber,
    partyLabel,
    partyName,
    issueDate,
    secondaryDateLabel,
    secondaryDate,
    poNumber,
    currency,
    taxName,
    taxRate,
    statusLabel,
    lineItems,
    subtotal,
    discountAmount = 0,
    taxAmount,
    total,
    paidAmount = 0,
    deliveryTerms,
    paymentTerms,
    notes,
  } = params;

  const sym = getCurrencySymbol(currency);
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  // Top emerald accent rule
  doc.setFillColor(22, 163, 74);
  doc.rect(margin, 12, pageWidth - margin * 2, 1.4, 'F');

  // Business Name & Tax Reg
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  doc.text((businessName || 'INFINITY LEDGER').toUpperCase(), margin, 22);

  if (taxRegNo && taxRegNo.trim()) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`NTN / Tax Reg#: ${taxRegNo.trim()}`, margin, 27);
  }

  // Document Type & Number (Top Right)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(22, 163, 74);
  doc.text(docTitle, pageWidth - margin, 21, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`# ${docNumber}`, pageWidth - margin, 26.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Status: ${statusLabel.toUpperCase()}`, pageWidth - margin, 31.5, { align: 'right' });

  // Party & Metadata Box
  const metaY = 36;
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, metaY, pageWidth - margin * 2, 24, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(partyLabel.toUpperCase(), margin + 4, metaY + 6);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(partyName || 'Customer / Party', margin + 4, metaY + 12.5);

  if (paymentTerms && paymentTerms.trim()) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(`Payment Terms: ${paymentTerms.trim()}`, margin + 4, metaY + 18.5);
  }

  const rightMetaX = pageWidth - margin - 4;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(`Issue Date: ${issueDate || '-'}`, rightMetaX, metaY + 6.5, { align: 'right' });
  doc.text(`${secondaryDateLabel}: ${secondaryDate || '-'}`, rightMetaX, metaY + 12, { align: 'right' });
  if (poNumber && poNumber.trim()) {
    doc.text(`PO / Ref#: ${poNumber.trim()}`, rightMetaX, metaY + 17.5, { align: 'right' });
  } else if (deliveryTerms && deliveryTerms.trim()) {
    doc.text(`Delivery: ${deliveryTerms.trim()}`, rightMetaX, metaY + 17.5, { align: 'right' });
  }

  // Line Items Table
  const tableRows = lineItems.map((item, index) => {
    const qty = Number(item.qty) || 0;
    const rate = Number(item.rate) || 0;
    const amt = qty * rate;
    return [
      String(index + 1),
      item.description || '-',
      qty.toLocaleString('en-US'),
      `${sym} ${rate.toLocaleString('en-US')}`,
      `${sym} ${amt.toLocaleString('en-US')}`,
    ];
  });

  autoTable(doc, {
    startY: metaY + 29,
    margin: { left: margin, right: margin, bottom: 42 },
    head: [['#', 'Item / Service Description', 'Qty', `Rate (${currency})`, `Amount (${currency})`]],
    body: tableRows,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 9,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      cellPadding: { top: 2.8, right: 3, bottom: 2.8, left: 3 },
      valign: 'middle',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    columnStyles: {
      0: { cellWidth: 11, halign: 'center' },
      1: { cellWidth: 'auto', halign: 'left' },
      2: { cellWidth: 18, halign: 'right' },
      3: { cellWidth: 32, halign: 'right' },
      4: { cellWidth: 36, halign: 'right', fontStyle: 'bold' },
    },
    didDrawPage: () => {
      const pageCount = doc.getNumberOfPages();
      const currPage = doc.getCurrentPageInfo().pageNumber;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(`${businessName || 'INFINITY LEDGER'} · ${docTitle} ${docNumber}`, margin, pageHeight - 8);
      doc.text(`Page ${currPage} of ${pageCount}`, pageWidth - margin, pageHeight - 8, {
        align: 'right',
      });
    },
  });

  const finalY = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 140) + 6;
  const summaryX = pageWidth - margin - 72;
  let y = Math.min(finalY, pageHeight - 62);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('Subtotal:', summaryX, y);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`${sym} ${subtotal.toLocaleString('en-US')}`, pageWidth - margin, y, { align: 'right' });
  y += 5.5;

  if (discountAmount > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text('Discount:', summaryX, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(220, 38, 38);
    doc.text(`- ${sym} ${discountAmount.toLocaleString('en-US')}`, pageWidth - margin, y, { align: 'right' });
    y += 5.5;
  }

  if (taxAmount > 0 || taxRate > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text(`${taxName} (${taxRate}%):`, summaryX, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(`${sym} ${taxAmount.toLocaleString('en-US')}`, pageWidth - margin, y, { align: 'right' });
    y += 5.5;
  }

  doc.setDrawColor(22, 163, 74);
  doc.line(summaryX, y - 1, pageWidth - margin, y - 1);
  y += 4.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Grand Total:', summaryX, y);
  doc.setTextColor(22, 163, 74);
  doc.text(`${sym} ${total.toLocaleString('en-US')}`, pageWidth - margin, y, { align: 'right' });
  y += 6;

  if (paidAmount > 0) {
    const balanceDue = Math.max(0, total - paidAmount);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text('Paid / Advance:', summaryX, y);
    doc.text(`${sym} ${paidAmount.toLocaleString('en-US')}`, pageWidth - margin, y, { align: 'right' });
    y += 5.5;

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('Balance Due:', summaryX, y);
    doc.text(`${sym} ${balanceDue.toLocaleString('en-US')}`, pageWidth - margin, y, { align: 'right' });
  }

  // Notes & Terms on the left side
  let noteY = Math.min(finalY, pageHeight - 62);
  if (deliveryTerms && deliveryTerms.trim()) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text('Delivery Terms:', margin, noteY);
    doc.setFont('helvetica', 'normal');
    doc.text(deliveryTerms.trim(), margin + 26, noteY);
    noteY += 5.5;
  }
  if (notes && notes.trim()) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text('Notes / Remarks:', margin, noteY);
    doc.setFont('helvetica', 'normal');
    const wrapped = doc.splitTextToSize(notes.trim(), 96) as string[];
    doc.text(wrapped, margin, noteY + 4.5);
  }

  // Signature lines near bottom
  const sigY = pageHeight - 24;
  doc.setDrawColor(148, 163, 184);
  doc.line(margin, sigY, margin + 52, sigY);
  doc.line(pageWidth - margin - 52, sigY, pageWidth - margin, sigY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('Receiver / Customer Signature', margin, sigY + 4.5);
  doc.text('Authorized Signature', pageWidth - margin, sigY + 4.5, { align: 'right' });

  const safeDoc = docNumber.toLowerCase().replace(/[^a-z0-9-]+/g, '-');
  const safeParty = (partyName || 'party').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28);
  const filename = `${safeDoc}-${safeParty}.pdf`;
  doc.save(filename);
  return filename;
}
