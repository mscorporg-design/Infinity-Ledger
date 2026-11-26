import 'package:intl/intl.dart';
import '../models/ledger.dart';

const _shortMonths = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const _fullMonths = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

String todayIso() {
  final now = DateTime.now();
  return '${now.year.toString().padLeft(4, '0')}-'
      '${now.month.toString().padLeft(2, '0')}-'
      '${now.day.toString().padLeft(2, '0')}';
}

String monthStartIso() {
  final now = DateTime.now();
  return '${now.year.toString().padLeft(4, '0')}-'
      '${now.month.toString().padLeft(2, '0')}-01';
}

/// Formats ISO date (YYYY-MM-DD) as "21-Oct-26" or "3-Nov-26".
String formatStatementDate(String isoDate) {
  final match = RegExp(r'^(\d{4})-(\d{2})-(\d{2})$').firstMatch(isoDate);
  if (match == null) return isoDate;
  final year = match.group(1)!.substring(2);
  final monthIdx = int.parse(match.group(2)!) - 1;
  final day = int.parse(match.group(3)!);
  final month = (monthIdx >= 0 && monthIdx < 12) ? _shortMonths[monthIdx] : match.group(2)!;
  return '$day-$month-$year';
}

/// Formats ISO date (YYYY-MM-DD) as "21-October-2026".
String formatHeaderDate(String isoDate) {
  final match = RegExp(r'^(\d{4})-(\d{2})-(\d{2})$').firstMatch(isoDate);
  if (match == null) return '—';
  final year = match.group(1)!;
  final monthIdx = int.parse(match.group(2)!) - 1;
  final day = int.parse(match.group(3)!);
  final month = (monthIdx >= 0 && monthIdx < 12) ? _fullMonths[monthIdx] : match.group(2)!;
  return '$day-$month-$year';
}

double _roundCurrency(double val) {
  if (!val.isFinite) return 0.0;
  final rounded = (val * 10000).round() / 10000;
  return rounded.abs() < 0.00001 ? 0.0 : rounded;
}

double parseAmount(dynamic raw) {
  if (raw == null) return 0.0;
  if (raw is num) return raw.isFinite ? raw.toDouble() : 0.0;
  var cleaned = raw
      .toString()
      .replaceAll(RegExp(r'\b(?:rs|pkr|inr|usd)\b\.?', caseSensitive: false), '')
      .replaceAll(RegExp(r'[$₹€£]'), '')
      .replaceAll(RegExp(r'/[-=]'), '')
      .replaceAll(',', '')
      .replaceAll(RegExp(r'\s+'), '')
      .trim();
  if (cleaned.isEmpty || cleaned == '-') return 0.0;
  if (RegExp(r'^\([^()]+\)$').hasMatch(cleaned)) {
    cleaned = '-${cleaned.substring(1, cleaned.length - 1)}';
  }
  final parsed = double.tryParse(cleaned);
  return (parsed != null && parsed.isFinite) ? parsed : 0.0;
}

String formatAccountingNumber(
  double value,
  NumberFormatMode mode, {
  bool useParentheses = true,
  bool zeroAsDash = true,
}) {
  if (!value.isFinite) return '-';
  if (value.abs() < 0.0001) {
    return zeroAsDash ? '-' : '0';
  }

  final absVal = value.abs();
  final hasDecimals = (absVal - absVal.round()).abs() > 0.001;

  late final String formatted;
  if (mode == NumberFormatMode.whole) {
    formatted = NumberFormat('#,##0', 'en_US').format(absVal.round());
  } else if (mode == NumberFormatMode.decimals || (mode == NumberFormatMode.auto && hasDecimals)) {
    formatted = NumberFormat('#,##0.00', 'en_US').format(absVal);
  } else {
    formatted = NumberFormat('#,##0', 'en_US').format(absVal);
  }

  if (value < 0) {
    return useParentheses ? '($formatted)' : '-$formatted';
  }
  return formatted;
}

List<LedgerEntry> sortEntriesChronologically(List<LedgerEntry> entries) {
  final copy = List<LedgerEntry>.from(entries);
  copy.sort((a, b) {
    final da = a.date.isEmpty ? '9999-99-99' : a.date;
    final db = b.date.isEmpty ? '9999-99-99' : b.date;
    if (da != db) return da.compareTo(db);
    return a.order.compareTo(b.order);
  });
  return copy;
}

ComputedStatement computeLedgerStatement({
  required List<LedgerEntry> entries,
  required String fromDate,
  required String toDate,
  required double openingBalance,
  required bool showOpeningRow,
  required String searchQuery,
}) {
  final sorted = sortEntriesChronologically(entries);

  final priorEntries = fromDate.isNotEmpty
      ? sorted.where((e) => e.date.isNotEmpty && e.date.compareTo(fromDate) < 0).toList()
      : <LedgerEntry>[];

  final priorEntriesNet = _roundCurrency(
    priorEntries.fold<double>(
      0.0,
      (acc, e) => acc + parseAmount(e.debit) - parseAmount(e.credit),
    ),
  );

  final inDateRange = sorted.where((e) {
    if (fromDate.isNotEmpty && e.date.isNotEmpty && e.date.compareTo(fromDate) < 0) {
      return false;
    }
    if (toDate.isNotEmpty && e.date.isNotEmpty && e.date.compareTo(toDate) > 0) {
      return false;
    }
    return true;
  }).toList();

  var running = _roundCurrency(openingBalance);
  var totalDebit = 0.0;
  var totalCredit = 0.0;
  final startSerial = showOpeningRow ? 2 : 1;

  final computedAll = <ComputedLedgerRow>[];
  for (var idx = 0; idx < inDateRange.length; idx++) {
    final entry = inDateRange[idx];
    final debitVal = _roundCurrency(parseAmount(entry.debit));
    final creditVal = _roundCurrency(parseAmount(entry.credit));
    running = _roundCurrency(running + debitVal - creditVal);
    totalDebit = _roundCurrency(totalDebit + debitVal);
    totalCredit = _roundCurrency(totalCredit + creditVal);
    computedAll.add(
      ComputedLedgerRow(
        serialNo: startSerial + idx,
        entry: entry,
        debitVal: debitVal,
        creditVal: creditVal,
        runningBalance: running,
      ),
    );
  }

  final q = searchQuery.trim().toLowerCase();
  final rows = q.isEmpty
      ? computedAll
      : computedAll.where((r) {
          final e = r.entry;
          return e.narration.toLowerCase().contains(q) ||
              e.invNo.toLowerCase().contains(q) ||
              e.remark.toLowerCase().contains(q) ||
              formatStatementDate(e.date).toLowerCase().contains(q) ||
              e.date.toLowerCase().contains(q) ||
              e.debit.toLowerCase().contains(q) ||
              e.credit.toLowerCase().contains(q);
        }).toList();

  return ComputedStatement(
    rows: rows,
    totalDebit: totalDebit,
    totalCredit: totalCredit,
    closingBalance: running,
    priorEntriesCount: priorEntries.length,
    priorEntriesNet: priorEntriesNet,
  );
}

String _csvCell(dynamic val) {
  final str = val.toString();
  if (str.contains(',') || str.contains('"') || str.contains('\n')) {
    return '"${str.replaceAll('"', '""')}"';
  }
  return str;
}

String buildLedgerCsv({
  required LedgerDocument ledger,
  required ComputedStatement statement,
}) {
  final lines = <String>[
    'Account / Company,${_csvCell(ledger.company)}',
    'Period,${_csvCell("${formatHeaderDate(ledger.fromDate)} To ${formatHeaderDate(ledger.toDate)}")}',
    '',
    'S.No#,Date,Inv No#,Narration,DEBIT (Rs.),CREDIT (Rs.),BALANCE (Rs.),REMARK',
  ];

  if (ledger.showOpeningRow) {
    lines.add([
      1,
      formatStatementDate(ledger.fromDate),
      '',
      'OPENING BALANCE',
      '',
      '',
      formatAccountingNumber(ledger.openingBalance, NumberFormatMode.auto, zeroAsDash: true),
      ledger.openingRemark,
    ].map(_csvCell).join(','));
  }

  for (final r in statement.rows) {
    lines.add([
      r.serialNo,
      formatStatementDate(r.entry.date),
      r.entry.invNo,
      r.entry.narration,
      r.debitVal != 0 ? r.debitVal : '',
      r.creditVal != 0 ? r.creditVal : '',
      r.runningBalance,
      r.entry.remark.replaceAll('\n', ' | '),
    ].map(_csvCell).join(','));
  }

  lines.add([
    '',
    '',
    '',
    'TOTAL',
    statement.totalDebit,
    statement.totalCredit,
    statement.closingBalance,
    '',
  ].map(_csvCell).join(','));

  return lines.join('\r\n');
}
