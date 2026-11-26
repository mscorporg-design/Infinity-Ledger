import '../models/ledger.dart';
import 'ledger_format.dart';

NarrationSuggestion suggestNarrationOffline({
  required LedgerEntry targetEntry,
  required List<LedgerEntry> historyEntries,
  int? serialNo,
  bool autoApplied = false,
}) {
  final hasDebit = parseAmount(targetEntry.debit) > 0;
  final hasCredit = parseAmount(targetEntry.credit) > 0;
  final hasInv = targetEntry.invNo.trim().isNotEmpty;
  final remarkLower = targetEntry.remark.trim().toLowerCase();

  final history = historyEntries
      .where((e) => e.id != targetEntry.id && e.narration.trim().isNotEmpty)
      .toList();

  final scores = <String, double>{};

  for (final item in history) {
    final narration = item.narration.trim();
    final itemDebit = parseAmount(item.debit) > 0;
    final itemCredit = parseAmount(item.credit) > 0;
    final itemInv = item.invNo.trim().isNotEmpty;
    final itemRemark = item.remark.trim().toLowerCase();

    var weight = 1.0;
    if (hasDebit && itemDebit) weight += 4.0;
    if (hasCredit && itemCredit) weight += 4.0;
    if (hasInv && itemInv) weight += 2.0;
    if (!hasInv && !itemInv) weight += 1.0;

    if (remarkLower.isNotEmpty && itemRemark.isNotEmpty) {
      final tokens = remarkLower
          .split(RegExp(r'\s+'))
          .where((t) => t.length >= 3);
      for (final tok in tokens) {
        if (itemRemark.contains(tok)) weight += 2.0;
      }
    }

    scores[narration] = (scores[narration] ?? 0.0) + weight;
  }

  final defaults = hasCredit
      ? ['PAYMENT TRANSFER IN BAHL', 'BANK TRANSFER', 'CASH TRANSFER']
      : hasDebit
          ? ['SALES', 'CHEQUE RETURNED', 'CASH TRANSFER']
          : ['SALES', 'PAYMENT TRANSFER IN BAHL', 'BANK TRANSFER'];

  for (var i = 0; i < defaults.length; i++) {
    final label = defaults[i];
    scores.putIfAbsent(label, () => 0.5 - i * 0.1);
  }

  final ranked = scores.entries.toList()
    ..sort((a, b) => b.value.compareTo(a.value));
  final names = ranked.map((e) => e.key).toList();

  final primary = names.isNotEmpty ? names.first : defaults.first;
  final alternatives = names.skip(1).take(3).toList();

  return NarrationSuggestion(
    rowId: targetEntry.id,
    serialNo: serialNo,
    suggestedNarration: primary,
    alternatives: alternatives,
    confidence: history.isNotEmpty ? 'medium' : 'low',
    reason: 'Matched from saved ledger history',
    autoApplied: autoApplied,
  );
}
