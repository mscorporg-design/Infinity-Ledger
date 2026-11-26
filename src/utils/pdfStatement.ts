import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { getCurrencySymbol } from '../data/currenciesAndTaxes';
import type { ComputedLedgerRow, NumberFormatMode } from '../types/ledger';
import {
  formatAccountingNumber,
  formatHeaderDate,
  formatStatementDate,
} from './ledgerFormat';

export interface PdfStatementParams {
  company: string;
  businessName?: string;
  fromDate: string;
  toDate: string;
  openingBalance: number;
  openingRemark: string;
  showOpeningRow: boolean;
  numberFormat: NumberFormatMode;
  baseCurrency?: string;
  rows: ComputedLedgerRow[];
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
}

export function buildStatementPdfDocument(params: PdfStatementParams): jsPDF {
  const {
    company,
    businessName,
    fromDate,
    toDate,
    openingBalance,
    openingRemark,
    showOpeningRow,
    numberFormat,
    baseCurrency = 'PKR',
    rows,
    totalDebit,
    totalCredit,
    closingBalance,
  } = params;

  const sym = getCurrencySymbol(baseCurrency);
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 10;

  // Brand + Title Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(22, 163, 74); // #16a34a
  doc.text('INFINITY LEDGER', margin, 12);

  if (businessName && businessName.trim()) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(businessName.trim(), margin, 16.5);
  }

  // Company Title (Centered)
  doc.setFont('times', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text((company || 'ACCOUNT STATEMENT').toUpperCase(), pageWidth / 2, 14, {
    align: 'center',
  });

  // Period (Top Right)
  doc.setFont('times', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  const fromLabel = fromDate ? formatHeaderDate(fromDate) : 'Start';
  const toLabel = toDate ? formatHeaderDate(toDate) : 'Present';
  doc.text(`${fromLabel}  To  ${toLabel}`, pageWidth - margin, 14, {
    align: 'right',
  });

  // Build table body
  const bodyRows: Array<Array<string>> = [];

  if (showOpeningRow) {
    const openDebit =
      openingBalance > 0
        ? formatAccountingNumber(openingBalance, numberFormat, {
            useParentheses: false,
            zeroAsDash: true,
          })
        : '-';
    const openCredit =
      openingBalance < 0
        ? formatAccountingNumber(Math.abs(openingBalance), numberFormat, {
            useParentheses: false,
            zeroAsDash: true,
          })
        : '-';
    const openBal = formatAccountingNumber(openingBalance, numberFormat, {
      useParentheses: true,
      zeroAsDash: true,
    });

    bodyRows.push([
      '1',
      fromDate ? formatStatementDate(fromDate) : '-',
      '',
      'OPENING BALANCE',
      openDebit,
      openCredit,
      openBal,
      openingRemark || '',
    ]);
  }

  for (const r of rows) {
    const debitStr = r.debitNum
      ? formatAccountingNumber(r.debitNum, numberFormat, {
          useParentheses: false,
          zeroAsDash: true,
        })
      : '-';
    const creditStr = r.creditNum
      ? formatAccountingNumber(r.creditNum, numberFormat, {
          useParentheses: false,
          zeroAsDash: true,
        })
      : '-';
    const balStr = formatAccountingNumber(r.runningBalance, numberFormat, {
      useParentheses: true,
      zeroAsDash: true,
    });

    bodyRows.push([
      String(r.serialNo),
      r.entry.date ? formatStatementDate(r.entry.date) : '',
      r.entry.invNo || '',
      r.entry.narration || '',
      debitStr,
      creditStr,
      balStr,
      r.entry.remark || '',
    ]);
  }

  // Totals Footer Row
  const totalDebitStr = formatAccountingNumber(totalDebit, numberFormat, {
    useParentheses: false,
    zeroAsDash: false,
  });
  const totalCreditStr = formatAccountingNumber(totalCredit, numberFormat, {
    useParentheses: false,
    zeroAsDash: false,
  });
  const closingStr = formatAccountingNumber(closingBalance, numberFormat, {
    useParentheses: true,
    zeroAsDash: true,
  });

  autoTable(doc, {
    startY: 21,
    margin: { left: margin, right: margin, bottom: 14 },
    head: [
      [
        'S.No#',
        'Date',
        'Inv No#',
        'Narration',
        `DEBIT (${sym})`,
        `CREDIT (${sym})`,
        `BALANCE (${sym})`,
        'REMARK',
      ],
    ],
    body: bodyRows,
    foot: [
      ['', '', '', 'TOTAL', totalDebitStr, totalCreditStr, closingStr, ''],
    ],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      textColor: [15, 23, 42],
      lineColor: [15, 23, 42],
      lineWidth: 0.2,
      cellPadding: { top: 2.2, right: 2.5, bottom: 2.2, left: 2.5 },
      valign: 'middle',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      halign: 'center',
      lineWidth: 0.25,
    },
    footStyles: {
      fillColor: [248, 250, 252],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      lineWidth: 0.25,
    },
    columnStyles: {
      0: { cellWidth: 13, halign: 'center' },
      1: { cellWidth: 23, halign: 'center' },
      2: { cellWidth: 20, halign: 'center' },
      3: { cellWidth: 66, halign: 'left' },
      4: { cellWidth: 30, halign: 'right' },
      5: { cellWidth: 30, halign: 'right' },
      6: { cellWidth: 33, halign: 'right', fontStyle: 'bold' },
      7: { cellWidth: 'auto', halign: 'left' },
    },
    didParseCell: (data) => {
      if (data.section === 'foot' && (data.column.index === 4 || data.column.index === 5 || data.column.index === 6)) {
        data.cell.styles.halign = 'right';
      }
    },
    didDrawPage: () => {
      const pageCount = doc.getNumberOfPages();
      const currPage = doc.getCurrentPageInfo().pageNumber;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        'INFINITY LEDGER · Generated Statement',
        margin,
        pageHeight - 6
      );
      doc.text(
        `Page ${currPage} of ${pageCount}`,
        pageWidth - margin,
        pageHeight - 6,
        { align: 'right' }
      );
    },
  });

  return doc;
}

export function downloadStatementPdf(params: PdfStatementParams): string {
  const doc = buildStatementPdfDocument(params);
  const safeName = (params.company || 'ledger-statement')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const datePart = params.toDate || params.fromDate || new Date().toISOString().slice(0, 10);
  const filename = `${safeName || 'ledger'}-statement-${datePart}.pdf`;
  doc.save(filename);
  return filename;
}
