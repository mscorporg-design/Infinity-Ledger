import '../models/ledger.dart';
import '../utils/ledger_format.dart';

LedgerDocument createDefaultLedgerDocument({String id = 'ledger-default'}) {
  return LedgerDocument(
    id: id,
    updatedAt: DateTime.now().millisecondsSinceEpoch,
    company: 'LALA LOCK (SMC-PRIVATE) LTD',
    fromDate: '2026-10-21',
    toDate: '2026-11-10',
    openingBalance: 0.0,
    openingRemark: '',
    showOpeningRow: true,
    showSpacerRow: true,
    numberFormat: NumberFormatMode.auto,
    entries: const [
      LedgerEntry(
        id: 'row-1',
        date: '2026-10-21',
        invNo: '-',
        narration: 'PAYMENT TRANSFER IN BAHL',
        debit: '',
        credit: '500000',
        remark: 'BANK AL HABIB LTD\nCHEQUE NO (11913747)',
        order: 1,
      ),
      LedgerEntry(
        id: 'row-2',
        date: '2026-11-03',
        invNo: '-',
        narration: 'PAYMENT TRANSFER IN BAHL',
        debit: '',
        credit: '400000',
        remark: 'BANK AL HABIB LTD\nCHEQUE NO (11913747)',
        order: 2,
      ),
      LedgerEntry(
        id: 'row-3',
        date: '2026-11-04',
        invNo: '',
        narration: 'PAYMENT TRANSFER IN BAHL',
        debit: '',
        credit: '500000',
        remark: 'BANK AL HABIB LTD (HB- 7896085)\nCHEQUE NO (11913762)',
        order: 3,
      ),
      LedgerEntry(
        id: 'row-4',
        date: '2026-11-04',
        invNo: '',
        narration: 'SALES',
        debit: '2587000',
        credit: '',
        remark: '',
        order: 4,
      ),
      LedgerEntry(
        id: 'row-5',
        date: '2026-11-10',
        invNo: '',
        narration: 'SALES',
        debit: '2042138',
        credit: '',
        remark: '',
        order: 5,
      ),
    ],
  );
}

LedgerDocument createBlankLedgerDocument(String companyName) {
  final trimmed = companyName.trim();
  return LedgerDocument(
    id: 'ledger-${DateTime.now().millisecondsSinceEpoch}',
    updatedAt: DateTime.now().millisecondsSinceEpoch,
    company: trimmed.isEmpty ? 'NEW ACCOUNT LEDGER' : trimmed,
    fromDate: monthStartIso(),
    toDate: todayIso(),
    openingBalance: 0.0,
    openingRemark: '',
    showOpeningRow: true,
    showSpacerRow: true,
    numberFormat: NumberFormatMode.auto,
    entries: const [],
  );
}

MultiLedgerStore createInitialMultiLedgerStore() {
  final doc = createDefaultLedgerDocument();
  return MultiLedgerStore(activeLedgerId: doc.id, ledgers: [doc]);
}
