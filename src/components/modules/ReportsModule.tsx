import { ArrowLeft, Download, FileBarChart2, Printer } from 'lucide-react';
import { useMemo, useState } from 'react';
import { convertCurrencyAmount, getCurrencySymbol } from '../../data/currenciesAndTaxes';
import type {
  ExpenseDoc,
  FinanceSettings,
  InvoiceDoc,
  LedgerDocument,
  NumberFormatMode,
} from '../../types/ledger';
import {
  computeLedgerStatement,
  formatAccountingNumber,
  formatStatementDate,
  parseAmount,
} from '../../utils/ledgerFormat';

type ReportTab = 'pnl' | 'daybook' | 'party' | 'tax';

interface ReportsModuleProps {
  businessName: string;
  ledgers: LedgerDocument[];
  invoices: InvoiceDoc[];
  expenses: ExpenseDoc[];
  financeSettings: FinanceSettings;
  numberFormat: NumberFormatMode;
  onBackHome: () => void;
}

function escapeCsvCell(v: string | number): string {
  const s = String(v ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function downloadCsv(filename: string, rows: Array<Array<string | number>>) {
  const csv = rows.map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ReportsModule({
  businessName,
  ledgers,
  invoices,
  expenses,
  financeSettings,
  numberFormat,
  onBackHome,
}: ReportsModuleProps) {
  const [reportTab, setReportTab] = useState<ReportTab>('pnl');
  const [selectedPartyId, setSelectedPartyId] = useState<string>(ledgers[0]?.id ?? '');
  const baseCurrency = financeSettings.baseCurrency || 'PKR';
  const sym = getCurrencySymbol(baseCurrency);
  const rates = financeSettings.exchangeRates;

  // 1. Profit & Loss calculation
  const pnl = useMemo(() => {
    let ledgerReceipts = 0;
    let ledgerPayments = 0;
    for (const l of ledgers) {
      for (const e of l.entries) {
        ledgerReceipts += parseAmount(e.credit);
        ledgerPayments += parseAmount(e.debit);
      }
    }
    let invoiceSales = 0;
    let purchaseBillsOut = 0;
    for (const inv of invoices) {
      if (inv.status === 'cancelled' || inv.kind === 'challan') continue;
      const amt = convertCurrencyAmount(inv.total, inv.currency, baseCurrency, rates);
      if (inv.kind === 'credit_note') {
        invoiceSales -= amt;
      } else if (inv.kind === 'purchase_bill') {
        purchaseBillsOut += amt;
      } else {
        invoiceSales += amt;
      }
    }
    const operatingExpenses =
      expenses.reduce(
        (s, exp) => s + convertCurrencyAmount(exp.amount, exp.currency, baseCurrency, rates),
        0
      ) + purchaseBillsOut;

    const totalRevenue = ledgerReceipts + invoiceSales;
    const totalOutflow = ledgerPayments + operatingExpenses;
    const netProfit = totalRevenue - totalOutflow;

    return {
      ledgerReceipts,
      invoiceSales,
      totalRevenue,
      ledgerPayments,
      operatingExpenses,
      totalOutflow,
      netProfit,
    };
  }, [ledgers, invoices, expenses, baseCurrency, rates]);

  // 2. Daybook (All chronological transactions across parties + expenses)
  const daybookRows = useMemo(() => {
    const list: Array<{
      id: string;
      date: string;
      source: string;
      particulars: string;
      debit: number;
      credit: number;
    }> = [];

    for (const l of ledgers) {
      for (const e of l.entries) {
        list.push({
          id: `l-${l.id}-${e.id}`,
          date: e.date || '',
          source: l.company || 'Party',
          particulars: e.narration || e.remark || 'Ledger Entry',
          debit: parseAmount(e.debit),
          credit: parseAmount(e.credit),
        });
      }
    }

    for (const exp of expenses) {
      list.push({
        id: `exp-${exp.id}`,
        date: exp.date || '',
        source: `Expense (${exp.category})`,
        particulars: `${exp.vendor || 'Vendor'}${exp.notes ? ` — ${exp.notes}` : ''}`,
        debit: convertCurrencyAmount(exp.amount, exp.currency, baseCurrency, rates),
        credit: 0,
      });
    }

    list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    return list;
  }, [ledgers, expenses, baseCurrency, rates]);

  // 3. Party Statement
  const selectedParty = useMemo(
    () => ledgers.find((l) => l.id === selectedPartyId) ?? ledgers[0],
    [ledgers, selectedPartyId]
  );

  const partyStatement = useMemo(() => {
    if (!selectedParty) return null;
    return computeLedgerStatement({
      entries: selectedParty.entries,
      fromDate: selectedParty.fromDate,
      toDate: selectedParty.toDate,
      openingBalance: selectedParty.openingBalance,
      showOpeningRow: selectedParty.showOpeningRow,
    });
  }, [selectedParty]);

  // 4. Tax Report
  const taxReport = useMemo(() => {
    const invoiceTaxRows = invoices.map((inv) => {
      const taxBase = convertCurrencyAmount(inv.taxAmount, inv.currency, baseCurrency, rates);
      const totalBase = convertCurrencyAmount(inv.total, inv.currency, baseCurrency, rates);
      return {
        id: inv.id,
        ref: inv.invoiceNo,
        party: inv.partyName,
        date: inv.date,
        taxLabel: `${inv.taxName} ${inv.taxRate}%`,
        taxCollected: taxBase,
        gross: totalBase,
      };
    });

    const inputTaxPaid = expenses.reduce((sum, exp) => {
      if (!exp.taxRate || exp.taxRate <= 0) return sum;
      const baseAmt = convertCurrencyAmount(exp.amount, exp.currency, baseCurrency, rates);
      const taxPart = (baseAmt * exp.taxRate) / (100 + exp.taxRate);
      return sum + taxPart;
    }, 0);

    const outputTax = invoiceTaxRows.reduce((s, r) => s + r.taxCollected, 0);
    return {
      invoiceTaxRows,
      outputTax,
      inputTaxPaid,
      netTaxPayable: outputTax - inputTaxPaid,
    };
  }, [invoices, expenses, baseCurrency, rates]);

  const handleExportActiveCsv = () => {
    if (reportTab === 'pnl') {
      downloadCsv(`${businessName}-profit-loss.csv`, [
        ['Profit & Loss Summary', businessName, `Currency: ${baseCurrency}`],
        ['Line Item', 'Amount'],
        ['Party Ledger Receipts (You Got)', pnl.ledgerReceipts],
        ['Invoiced Sales Total', pnl.invoiceSales],
        ['Total Income', pnl.totalRevenue],
        ['Party Ledger Payouts (You Gave)', pnl.ledgerPayments],
        ['Operating Expenses', pnl.operatingExpenses],
        ['Total Outflow / Expense', pnl.totalOutflow],
        ['Net Profit / (Loss)', pnl.netProfit],
      ]);
    } else if (reportTab === 'daybook') {
      downloadCsv(`${businessName}-daybook.csv`, [
        ['Date', 'Account / Source', 'Particulars', `Debit (${baseCurrency})`, `Credit (${baseCurrency})`],
        ...daybookRows.map((r) => [r.date, r.source, r.particulars, r.debit, r.credit]),
      ]);
    } else if (reportTab === 'party' && selectedParty && partyStatement) {
      downloadCsv(`${selectedParty.company || 'party'}-statement.csv`, [
        ['Date', 'Inv#', 'Narration', 'Debit', 'Credit', 'Balance', 'Remarks'],
        ...partyStatement.rows.map((r) => [
          r.entry.date,
          r.entry.invNo,
          r.entry.narration,
          r.debitNum,
          r.creditNum,
          r.runningBalance,
          r.entry.remark.replace(/\n/g, ' '),
        ]),
      ]);
    } else if (reportTab === 'tax') {
      downloadCsv(`${businessName}-tax-report.csv`, [
        ['Invoice #', 'Date', 'Customer', 'Tax Rule', `Tax Amount (${baseCurrency})`, `Gross (${baseCurrency})`],
        ...taxReport.invoiceTaxRows.map((r) => [
          r.ref,
          r.date,
          r.party,
          r.taxLabel,
          r.taxCollected.toFixed(2),
          r.gross.toFixed(2),
        ]),
        ['Output Tax Collected', '', '', '', taxReport.outputTax.toFixed(2), ''],
        ['Input Tax Credit (Expenses)', '', '', '', taxReport.inputTaxPaid.toFixed(2), ''],
        ['Net Tax Payable', '', '', '', taxReport.netTaxPayable.toFixed(2), ''],
      ]);
    }
  };

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Home
          </button>
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Financial Reports
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Profit &amp; Loss, Daybook, Party Statement &amp; Tax Reports ({baseCurrency})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportActiveCsv}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
          >
            <Download className="h-4 w-4 text-emerald-600" />
            Excel / CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-700 px-4 text-xs font-bold text-white hover:bg-blue-800 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            Print / Save PDF
          </button>
        </div>
      </div>

      {/* Report Tabs */}
      <div className="no-print flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'pnl', label: 'Profit & Loss' },
            { id: 'daybook', label: 'Daybook' },
            { id: 'party', label: 'Party Statement' },
            { id: 'tax', label: `Tax Report (${financeSettings.taxName})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setReportTab(t.id)}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
              reportTab === t.id
                ? 'bg-blue-700 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Printable Sheet Body */}
      <div className="print-sheet card-elevated rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
          <div>
            <div className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {businessName}
            </div>
            <div className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
              {reportTab === 'pnl'
                ? 'Profit & Loss Statement'
                : reportTab === 'daybook'
                ? 'Business Daybook'
                : reportTab === 'party'
                ? `Party Statement — ${selectedParty?.company || 'Party'}`
                : `${financeSettings.taxName || 'Tax'} Summary Report`}
            </div>
          </div>
          <div className="text-right text-xs text-slate-500 dark:text-slate-400">
            <div>Base Currency: {baseCurrency}</div>
            {financeSettings.taxRegNo && <div>Tax Reg#: {financeSettings.taxRegNo}</div>}
          </div>
        </div>

        {reportTab === 'pnl' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/30">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  Total Revenue / Inflows
                </div>
                <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-800 dark:text-emerald-200">
                  {sym} {formatAccountingNumber(pnl.totalRevenue, numberFormat, { zeroAsDash: false })}
                </div>
              </div>
              <div className="rounded-2xl border border-red-200 bg-red-50/70 p-4 dark:border-red-900/50 dark:bg-red-950/30">
                <div className="text-xs font-semibold text-red-700 dark:text-red-300">
                  Total Outflows / Expenses
                </div>
                <div className="mt-1 font-mono text-xl font-bold tabular-nums text-red-700 dark:text-red-300">
                  {sym} {formatAccountingNumber(pnl.totalOutflow, numberFormat, { zeroAsDash: false })}
                </div>
              </div>
              <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-900/50 dark:bg-blue-950/30">
                <div className="text-xs font-semibold text-blue-800 dark:text-blue-300">
                  Net Profit / (Loss)
                </div>
                <div className="mt-1 font-mono text-xl font-bold tabular-nums text-blue-900 dark:text-white">
                  {sym} {formatAccountingNumber(pnl.netProfit, numberFormat, { useParentheses: true, zeroAsDash: false })}
                </div>
              </div>
            </div>

            <table className="w-full text-xs border-collapse">
              <tbody>
                <tr className="border-b border-slate-100 dark:border-slate-800">
                  <td className="py-2.5 font-semibold">Party Ledger Receipts (You Got)</td>
                  <td className="py-2.5 text-right font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {sym} {formatAccountingNumber(pnl.ledgerReceipts, numberFormat, { zeroAsDash: false })}
                  </td>
                </tr>
                <tr className="border-b border-slate-100 dark:border-slate-800">
                  <td className="py-2.5 font-semibold">Invoiced Sales Revenue</td>
                  <td className="py-2.5 text-right font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {sym} {formatAccountingNumber(pnl.invoiceSales, numberFormat, { zeroAsDash: false })}
                  </td>
                </tr>
                <tr className="border-b border-slate-100 dark:border-slate-800">
                  <td className="py-2.5 font-semibold">Party Ledger Payouts / Debits (You Gave)</td>
                  <td className="py-2.5 text-right font-mono font-bold tabular-nums text-red-600 dark:text-red-400">
                    ({sym} {formatAccountingNumber(pnl.ledgerPayments, numberFormat, { zeroAsDash: false })})
                  </td>
                </tr>
                <tr className="border-b border-slate-200 dark:border-slate-700">
                  <td className="py-2.5 font-semibold">Categorized Operating Expenses</td>
                  <td className="py-2.5 text-right font-mono font-bold tabular-nums text-red-600 dark:text-red-400">
                    ({sym} {formatAccountingNumber(pnl.operatingExpenses, numberFormat, { zeroAsDash: false })})
                  </td>
                </tr>
                <tr className="bg-slate-50 dark:bg-slate-800/50">
                  <td className="py-3 px-2 font-display text-sm font-bold">Net Surplus / Profit</td>
                  <td className="py-3 px-2 text-right font-mono text-sm font-bold tabular-nums">
                    {sym} {formatAccountingNumber(pnl.netProfit, numberFormat, { useParentheses: true, zeroAsDash: false })}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {reportTab === 'daybook' && (
          <div className="overflow-x-auto">
            {daybookRows.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                <FileBarChart2 className="mx-auto mb-2 h-8 w-8 text-blue-700" />
                No transactions recorded yet.
              </div>
            ) : (
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Account</th>
                    <th className="py-2 pr-3">Particulars</th>
                    <th className="py-2 pr-3 text-right">Debit (Out)</th>
                    <th className="py-2 text-right">Credit (In)</th>
                  </tr>
                </thead>
                <tbody>
                  {daybookRows.map((row) => (
                    <tr key={row.id} className="border-b border-slate-100 dark:border-slate-800">
                      <td className="py-2 pr-3 whitespace-nowrap font-mono tabular-nums">
                        {row.date ? formatStatementDate(row.date) : '—'}
                      </td>
                      <td className="py-2 pr-3 font-semibold">{row.source}</td>
                      <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">{row.particulars}</td>
                      <td className="py-2 pr-3 text-right font-mono font-bold tabular-nums text-red-600 dark:text-red-400">
                        {row.debit > 0 ? formatAccountingNumber(row.debit, numberFormat) : '—'}
                      </td>
                      <td className="py-2 text-right font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {row.credit > 0 ? formatAccountingNumber(row.credit, numberFormat) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {reportTab === 'party' && (
          <div className="space-y-4">
            <div className="no-print flex flex-wrap items-center gap-2">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Select Party:
              </label>
              <select
                value={selectedParty?.id ?? ''}
                onChange={(e) => setSelectedPartyId(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {ledgers.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.company || 'Untitled Ledger'}
                  </option>
                ))}
              </select>
            </div>

            {selectedParty && partyStatement && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-slate-500 dark:border-slate-800">
                      <th className="py-2 pr-3">Date</th>
                      <th className="py-2 pr-3">Narration</th>
                      <th className="py-2 pr-3 text-right">You Gave (Dr)</th>
                      <th className="py-2 pr-3 text-right">You Got (Cr)</th>
                      <th className="py-2 text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {partyStatement.rows.map((r) => (
                      <tr key={r.entry.id} className="border-b border-slate-100 dark:border-slate-800">
                        <td className="py-2 pr-3 whitespace-nowrap font-mono tabular-nums">
                          {r.entry.date ? formatStatementDate(r.entry.date) : '—'}
                        </td>
                        <td className="py-2 pr-3 font-semibold">{r.entry.narration || '—'}</td>
                        <td className="py-2 pr-3 text-right font-mono font-bold tabular-nums text-red-600 dark:text-red-400">
                          {r.debitNum > 0 ? formatAccountingNumber(r.debitNum, numberFormat) : '—'}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                          {r.creditNum > 0 ? formatAccountingNumber(r.creditNum, numberFormat) : '—'}
                        </td>
                        <td className="py-2 text-right font-mono font-bold tabular-nums">
                          {formatAccountingNumber(r.runningBalance, numberFormat, { useParentheses: true })}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-slate-50 font-bold dark:bg-slate-800/50">
                      <td colSpan={2} className="py-2.5 px-2">Closing Totals</td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-red-600">
                        {formatAccountingNumber(partyStatement.totalDebit, numberFormat)}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-emerald-700">
                        {formatAccountingNumber(partyStatement.totalCredit, numberFormat)}
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums">
                        {sym} {formatAccountingNumber(partyStatement.closingBalance, numberFormat, { useParentheses: true })}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {reportTab === 'tax' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
                <div className="text-xs font-semibold text-slate-500">Output Tax (Invoices)</div>
                <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {sym} {taxReport.outputTax.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
                <div className="text-xs font-semibold text-slate-500">Input Tax (Expenses)</div>
                <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {sym} {taxReport.inputTaxPaid.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                </div>
              </div>
              <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-900/50 dark:bg-blue-950/30">
                <div className="text-xs font-semibold text-blue-800 dark:text-blue-300">
                  Net Tax Payable
                </div>
                <div className="mt-1 font-mono text-xl font-bold tabular-nums text-blue-900 dark:text-white">
                  {sym} {taxReport.netTaxPayable.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                </div>
              </div>
            </div>

            {taxReport.invoiceTaxRows.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No taxed invoices yet. Create invoices in the Invoices module to populate tax schedules.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-slate-500 dark:border-slate-800">
                      <th className="py-2 pr-3">Invoice #</th>
                      <th className="py-2 pr-3">Date</th>
                      <th className="py-2 pr-3">Customer</th>
                      <th className="py-2 pr-3">Rule</th>
                      <th className="py-2 pr-3 text-right">Tax</th>
                      <th className="py-2 text-right">Invoice Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {taxReport.invoiceTaxRows.map((r) => (
                      <tr key={r.id} className="border-b border-slate-100 dark:border-slate-800">
                        <td className="py-2 pr-3 font-mono font-bold text-blue-700 dark:text-blue-400">{r.ref}</td>
                        <td className="py-2 pr-3 font-mono tabular-nums">{r.date}</td>
                        <td className="py-2 pr-3 font-semibold">{r.party}</td>
                        <td className="py-2 pr-3">{r.taxLabel}</td>
                        <td className="py-2 pr-3 text-right font-mono font-bold tabular-nums">
                          {sym} {r.taxCollected.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-2 text-right font-mono font-bold tabular-nums">
                          {sym} {r.gross.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
