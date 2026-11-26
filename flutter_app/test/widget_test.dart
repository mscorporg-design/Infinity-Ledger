import 'package:flutter_test/flutter_test.dart';
import 'package:lala_lock_ledger/data/default_ledger.dart';
import 'package:lala_lock_ledger/models/ledger.dart';
import 'package:lala_lock_ledger/utils/ledger_format.dart';

void main() {
  test('Default ledger computes expected closing balance', () {
    final doc = createDefaultLedgerDocument();
    final statement = computeLedgerStatement(
      entries: doc.entries,
      fromDate: doc.fromDate,
      toDate: doc.toDate,
      openingBalance: doc.openingBalance,
      showOpeningRow: doc.showOpeningRow,
      searchQuery: '',
    );

    expect(statement.totalDebit, 4629138);
    expect(statement.totalCredit, 1400000);
    expect(statement.closingBalance, 3229138);
    expect(
      formatAccountingNumber(-500000, NumberFormatMode.auto),
      '(500,000)',
    );
  });
}
