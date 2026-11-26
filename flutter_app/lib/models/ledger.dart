enum NumberFormatMode {
  auto,
  whole,
  decimals,
}

class LedgerEntry {
  final String id;
  final String date; // ISO YYYY-MM-DD
  final String invNo;
  final String narration;
  final String debit;
  final String credit;
  final String remark;
  final double order;

  const LedgerEntry({
    required this.id,
    required this.date,
    required this.invNo,
    required this.narration,
    required this.debit,
    required this.credit,
    required this.remark,
    required this.order,
  });

  LedgerEntry copyWith({
    String? id,
    String? date,
    String? invNo,
    String? narration,
    String? debit,
    String? credit,
    String? remark,
    double? order,
  }) {
    return LedgerEntry(
      id: id ?? this.id,
      date: date ?? this.date,
      invNo: invNo ?? this.invNo,
      narration: narration ?? this.narration,
      debit: debit ?? this.debit,
      credit: credit ?? this.credit,
      remark: remark ?? this.remark,
      order: order ?? this.order,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'date': date,
        'invNo': invNo,
        'narration': narration,
        'debit': debit,
        'credit': credit,
        'remark': remark,
        'order': order,
      };

  factory LedgerEntry.fromJson(Map<String, dynamic> json) {
    return LedgerEntry(
      id: (json['id'] ?? '').toString(),
      date: (json['date'] ?? '').toString(),
      invNo: (json['invNo'] ?? '').toString(),
      narration: (json['narration'] ?? '').toString(),
      debit: (json['debit'] ?? '').toString(),
      credit: (json['credit'] ?? '').toString(),
      remark: (json['remark'] ?? '').toString(),
      order: (json['order'] is num) ? (json['order'] as num).toDouble() : 0.0,
    );
  }
}

class LedgerDocument {
  final String id;
  final int updatedAt;
  final String company;
  final String fromDate;
  final String toDate;
  final double openingBalance;
  final String openingRemark;
  final bool showOpeningRow;
  final bool showSpacerRow;
  final NumberFormatMode numberFormat;
  final List<LedgerEntry> entries;

  const LedgerDocument({
    required this.id,
    required this.updatedAt,
    required this.company,
    required this.fromDate,
    required this.toDate,
    required this.openingBalance,
    required this.openingRemark,
    required this.showOpeningRow,
    required this.showSpacerRow,
    required this.numberFormat,
    required this.entries,
  });

  LedgerDocument copyWith({
    String? id,
    int? updatedAt,
    String? company,
    String? fromDate,
    String? toDate,
    double? openingBalance,
    String? openingRemark,
    bool? showOpeningRow,
    bool? showSpacerRow,
    NumberFormatMode? numberFormat,
    List<LedgerEntry>? entries,
  }) {
    return LedgerDocument(
      id: id ?? this.id,
      updatedAt: updatedAt ?? this.updatedAt,
      company: company ?? this.company,
      fromDate: fromDate ?? this.fromDate,
      toDate: toDate ?? this.toDate,
      openingBalance: openingBalance ?? this.openingBalance,
      openingRemark: openingRemark ?? this.openingRemark,
      showOpeningRow: showOpeningRow ?? this.showOpeningRow,
      showSpacerRow: showSpacerRow ?? this.showSpacerRow,
      numberFormat: numberFormat ?? this.numberFormat,
      entries: entries ?? this.entries,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'updatedAt': updatedAt,
        'company': company,
        'fromDate': fromDate,
        'toDate': toDate,
        'openingBalance': openingBalance,
        'openingRemark': openingRemark,
        'showOpeningRow': showOpeningRow,
        'showSpacerRow': showSpacerRow,
        'numberFormat': numberFormat.name,
        'entries': entries.map((e) => e.toJson()).toList(),
      };

  factory LedgerDocument.fromJson(Map<String, dynamic> json) {
    final modeStr = (json['numberFormat'] ?? 'auto').toString();
    final mode = NumberFormatMode.values.firstWhere(
      (m) => m.name == modeStr,
      orElse: () => NumberFormatMode.auto,
    );
    final rawEntries = (json['entries'] is List) ? (json['entries'] as List) : [];
    return LedgerDocument(
      id: (json['id'] ?? 'ledger-${DateTime.now().millisecondsSinceEpoch}').toString(),
      updatedAt: (json['updatedAt'] is num)
          ? (json['updatedAt'] as num).toInt()
          : DateTime.now().millisecondsSinceEpoch,
      company: (json['company'] ?? 'LALA LOCK (SMC-PRIVATE) LTD').toString(),
      fromDate: (json['fromDate'] ?? '').toString(),
      toDate: (json['toDate'] ?? '').toString(),
      openingBalance: (json['openingBalance'] is num)
          ? (json['openingBalance'] as num).toDouble()
          : 0.0,
      openingRemark: (json['openingRemark'] ?? '').toString(),
      showOpeningRow: json['showOpeningRow'] is bool ? json['showOpeningRow'] as bool : true,
      showSpacerRow: json['showSpacerRow'] is bool ? json['showSpacerRow'] as bool : true,
      numberFormat: mode,
      entries: rawEntries
          .whereType<Map>()
          .map((item) => LedgerEntry.fromJson(Map<String, dynamic>.from(item)))
          .toList(),
    );
  }
}

class MultiLedgerStore {
  final String activeLedgerId;
  final List<LedgerDocument> ledgers;

  const MultiLedgerStore({
    required this.activeLedgerId,
    required this.ledgers,
  });

  LedgerDocument get activeLedger {
    for (final l in ledgers) {
      if (l.id == activeLedgerId) return l;
    }
    return ledgers.first;
  }

  MultiLedgerStore copyWith({
    String? activeLedgerId,
    List<LedgerDocument>? ledgers,
  }) {
    return MultiLedgerStore(
      activeLedgerId: activeLedgerId ?? this.activeLedgerId,
      ledgers: ledgers ?? this.ledgers,
    );
  }

  Map<String, dynamic> toJson() => {
        'activeLedgerId': activeLedgerId,
        'ledgers': ledgers.map((l) => l.toJson()).toList(),
      };

  factory MultiLedgerStore.fromJson(Map<String, dynamic> json) {
    final rawList = (json['ledgers'] is List) ? (json['ledgers'] as List) : [];
    final docs = rawList
        .whereType<Map>()
        .map((item) => LedgerDocument.fromJson(Map<String, dynamic>.from(item)))
        .toList();
    final activeId = (json['activeLedgerId'] ?? '').toString();
    final hasActive = docs.any((d) => d.id == activeId);
    return MultiLedgerStore(
      activeLedgerId: hasActive ? activeId : (docs.isNotEmpty ? docs.first.id : ''),
      ledgers: docs,
    );
  }
}

class ComputedLedgerRow {
  final int serialNo;
  final LedgerEntry entry;
  final double debitVal;
  final double creditVal;
  final double runningBalance;

  const ComputedLedgerRow({
    required this.serialNo,
    required this.entry,
    required this.debitVal,
    required this.creditVal,
    required this.runningBalance,
  });
}

class ComputedStatement {
  final List<ComputedLedgerRow> rows;
  final double totalDebit;
  final double totalCredit;
  final double closingBalance;
  final int priorEntriesCount;
  final double priorEntriesNet;

  const ComputedStatement({
    required this.rows,
    required this.totalDebit,
    required this.totalCredit,
    required this.closingBalance,
    required this.priorEntriesCount,
    required this.priorEntriesNet,
  });
}

class NarrationSuggestion {
  final String rowId;
  final int? serialNo;
  final String suggestedNarration;
  final List<String> alternatives;
  final String confidence;
  final String reason;
  final bool autoApplied;

  const NarrationSuggestion({
    required this.rowId,
    this.serialNo,
    required this.suggestedNarration,
    required this.alternatives,
    required this.confidence,
    required this.reason,
    required this.autoApplied,
  });
}
