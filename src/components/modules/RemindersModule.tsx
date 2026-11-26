import {
  ArrowLeft,
  BellRing,
  Check,
  Copy,
  Mail,
  MessageCircle,
  Smartphone,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { getCurrencySymbol } from '../../data/currenciesAndTaxes';
import type { InvoiceDoc, LedgerDocument, NumberFormatMode } from '../../types/ledger';
import { computeLedgerStatement, formatAccountingNumber } from '../../utils/ledgerFormat';

interface RemindersModuleProps {
  businessName: string;
  ledgers: LedgerDocument[];
  invoices: InvoiceDoc[];
  baseCurrency: string;
  numberFormat: NumberFormatMode;
  onBackHome: () => void;
}

interface ReminderTarget {
  id: string;
  name: string;
  source: string;
  amount: number;
  currency: string;
  dueLabel: string;
}

export function RemindersModule({
  businessName,
  ledgers,
  invoices,
  baseCurrency,
  numberFormat,
  onBackHome,
}: RemindersModuleProps) {
  const [contacts, setContacts] = useState<Record<string, { phone: string; email: string }>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const targets = useMemo<ReminderTarget[]>(() => {
    const items: ReminderTarget[] = [];

    for (const l of ledgers) {
      const st = computeLedgerStatement({
        entries: l.entries,
        fromDate: '',
        toDate: '',
        openingBalance: l.openingBalance,
        showOpeningRow: l.showOpeningRow,
      });
      if (st.closingBalance > 0) {
        items.push({
          id: `ledger-${l.id}`,
          name: l.company || 'Party Account',
          source: 'Party Ledger Balance',
          amount: st.closingBalance,
          currency: baseCurrency,
          dueLabel: `${l.entries.length} entries`,
        });
      }
    }

    for (const inv of invoices) {
      if (inv.status !== 'paid' && inv.total > 0) {
        items.push({
          id: `inv-${inv.id}`,
          name: inv.partyName,
          source: `Invoice ${inv.invoiceNo} (${inv.status})`,
          amount: inv.total,
          currency: inv.currency,
          dueLabel: `Due ${inv.dueDate}`,
        });
      }
    }

    return items;
  }, [ledgers, invoices, baseCurrency]);

  const buildMessage = (item: ReminderTarget) => {
    const sym = getCurrencySymbol(item.currency);
    const formatted = formatAccountingNumber(item.amount, numberFormat, { zeroAsDash: false });
    return `Assalam-o-Alaikum / Hello ${item.name},\n\nThis is a friendly payment reminder from ${businessName} regarding your outstanding balance of ${sym} ${formatted} (${item.source}, ${item.dueLabel}).\n\nPlease share payment confirmation at your earliest convenience. Thank you!`;
  };

  const handleCopy = async (item: ReminderTarget) => {
    try {
      await navigator.clipboard.writeText(buildMessage(item));
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId((curr) => (curr === item.id ? null : curr)), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div className="no-print space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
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
              Payment Reminders
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Send WhatsApp, SMS, or Email payment reminders for receivables &amp; unpaid invoices
            </p>
          </div>
        </div>
      </div>

      {targets.length === 0 ? (
        <div className="card-elevated rounded-3xl p-10 text-center">
          <BellRing className="mx-auto h-10 w-10 text-emerald-600" />
          <div className="mt-2 font-display text-base font-bold text-slate-900 dark:text-white">
            All receivables are settled!
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Parties with positive receivable balances or unpaid invoices appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {targets.map((item) => {
            const sym = getCurrencySymbol(item.currency);
            const contact = contacts[item.id] ?? { phone: '', email: '' };
            const cleanPhone = contact.phone.replace(/[^\d+]/g, '').replace(/^\+/, '');
            const msg = buildMessage(item);
            const waHref = cleanPhone
              ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`
              : `https://wa.me/?text=${encodeURIComponent(msg)}`;
            const smsHref = cleanPhone
              ? `sms:${cleanPhone}?body=${encodeURIComponent(msg)}`
              : `sms:?body=${encodeURIComponent(msg)}`;
            const mailHref = `mailto:${encodeURIComponent(contact.email)}?subject=${encodeURIComponent(
              `Payment Reminder from ${businessName}`
            )}&body=${encodeURIComponent(msg)}`;

            return (
              <div key={item.id} className="card-elevated rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="font-display text-base font-bold text-slate-900 dark:text-white">
                      {item.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {item.source} · {item.dueLabel}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">
                      Receivable
                    </div>
                    <div className="font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                      {sym} {formatAccountingNumber(item.amount, numberFormat, { zeroAsDash: false })}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="tel"
                    value={contact.phone}
                    onChange={(e) =>
                      setContacts((prev) => ({
                        ...prev,
                        [item.id]: { ...contact, phone: e.target.value },
                      }))
                    }
                    placeholder="Phone / WhatsApp (e.g. 923001234567)"
                    className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <input
                    type="email"
                    value={contact.email}
                    onChange={(e) =>
                      setContacts((prev) => ({
                        ...prev,
                        [item.id]: { ...contact, email: e.target.value },
                      }))
                    }
                    placeholder="Customer email (optional)"
                    className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp
                  </a>
                  <a
                    href={smsHref}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 text-xs font-bold text-white hover:bg-blue-800"
                  >
                    <Smartphone className="h-3.5 w-3.5" />
                    SMS
                  </a>
                  <a
                    href={mailHref}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <Mail className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                    Email
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopy(item)}
                    className="ml-auto inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy Text</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
