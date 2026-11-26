import 'package:flutter/material.dart';
import '../models/ledger.dart';
import '../theme/app_theme.dart';
import '../utils/ledger_format.dart';

class LedgerCardList extends StatelessWidget {
  final AppPalette palette;
  final LedgerDocument ledger;
  final List<ComputedLedgerRow> rows;
  final String? highlightedRowId;
  final GlobalKey? highlightedRowKey;
  final void Function(String id, LedgerEntry Function(LedgerEntry current) patch)
      onUpdateEntry;
  final ValueChanged<String> onDeleteEntry;
  final VoidCallback onAddRow;
  final void Function(String id, int serialNo) onRequestSuggest;

  const LedgerCardList({
    super.key,
    required this.palette,
    required this.ledger,
    required this.rows,
    this.highlightedRowId,
    this.highlightedRowKey,
    required this.onUpdateEntry,
    required this.onDeleteEntry,
    required this.onAddRow,
    required this.onRequestSuggest,
  });

  @override
  Widget build(BuildContext context) {
    final p = palette;
    return Column(
      children: [
        if (ledger.showOpeningRow)
          Container(
            margin: const EdgeInsets.only(bottom: 12),
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: p.card,
              borderRadius: BorderRadius.circular(22),
              border: Border.all(color: p.cardBorder),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      '#1 · ${ledger.fromDate.isNotEmpty ? formatStatementDate(ledger.fromDate) : "Opening"}',
                      style: TextStyle(fontSize: 12, color: p.textMuted),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: p.apricotSoft,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text(
                        'Bal: ${formatAccountingNumber(ledger.openingBalance, ledger.numberFormat)}',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w800,
                          color: p.textPrimary,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  'OPENING BALANCE',
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w800,
                    color: p.textPrimary,
                  ),
                ),
              ],
            ),
          ),
        if (rows.isEmpty)
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              color: p.card,
              borderRadius: BorderRadius.circular(22),
              border: Border.all(color: p.cardBorder),
            ),
            child: Column(
              children: [
                Text(
                  'No ledger entries yet.',
                  style: TextStyle(fontSize: 14, color: p.textSecondary),
                ),
                const SizedBox(height: 12),
                FilledButton.icon(
                  onPressed: onAddRow,
                  style: FilledButton.styleFrom(backgroundColor: p.apricot),
                  icon: const Icon(Icons.add),
                  label: const Text('Add First Entry'),
                ),
              ],
            ),
          )
        else
          ...rows.map(
            (r) {
              final isHighlighted = r.entry.id == highlightedRowId;
              return Container(
                key: isHighlighted ? highlightedRowKey : null,
                child: _EntryCard(
                  key: ValueKey('card-${r.entry.id}'),
                  palette: p,
                  row: r,
                  numberFormat: ledger.numberFormat,
                  onUpdate: (patch) => onUpdateEntry(r.entry.id, patch),
                  onDelete: () => onDeleteEntry(r.entry.id),
                  onSuggest: () => onRequestSuggest(r.entry.id, r.serialNo),
                ),
              );
            },
          ),
      ],
    );
  }
}

class _EntryCard extends StatefulWidget {
  final AppPalette palette;
  final ComputedLedgerRow row;
  final NumberFormatMode numberFormat;
  final ValueChanged<LedgerEntry Function(LedgerEntry current)> onUpdate;
  final VoidCallback onDelete;
  final VoidCallback onSuggest;

  const _EntryCard({
    super.key,
    required this.palette,
    required this.row,
    required this.numberFormat,
    required this.onUpdate,
    required this.onDelete,
    required this.onSuggest,
  });

  @override
  State<_EntryCard> createState() => _EntryCardState();
}

class _EntryCardState extends State<_EntryCard> {
  late TextEditingController _invCtrl;
  late TextEditingController _narrationCtrl;
  late TextEditingController _debitCtrl;
  late TextEditingController _creditCtrl;
  late TextEditingController _remarkCtrl;

  @override
  void initState() {
    super.initState();
    final e = widget.row.entry;
    _invCtrl = TextEditingController(text: e.invNo);
    _narrationCtrl = TextEditingController(text: e.narration);
    _debitCtrl = TextEditingController(text: e.debit);
    _creditCtrl = TextEditingController(text: e.credit);
    _remarkCtrl = TextEditingController(text: e.remark);
  }

  @override
  void didUpdateWidget(covariant _EntryCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    final e = widget.row.entry;
    if (e.invNo != _invCtrl.text) _invCtrl.text = e.invNo;
    if (e.narration != _narrationCtrl.text) _narrationCtrl.text = e.narration;
    if (e.debit != _debitCtrl.text) _debitCtrl.text = e.debit;
    if (e.credit != _creditCtrl.text) _creditCtrl.text = e.credit;
    if (e.remark != _remarkCtrl.text) _remarkCtrl.text = e.remark;
  }

  @override
  void dispose() {
    _invCtrl.dispose();
    _narrationCtrl.dispose();
    _debitCtrl.dispose();
    _creditCtrl.dispose();
    _remarkCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickDate() async {
    final initial = DateTime.tryParse(widget.row.entry.date) ?? DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime(2000),
      lastDate: DateTime(2100),
    );
    if (picked != null) {
      final iso = '${picked.year.toString().padLeft(4, '0')}-'
          '${picked.month.toString().padLeft(2, '0')}-'
          '${picked.day.toString().padLeft(2, '0')}';
      widget.onUpdate((cur) => cur.copyWith(date: iso));
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.palette;
    final e = widget.row.entry;
    final bal = widget.row.runningBalance;

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: p.card,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: p.cardBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              InkWell(
                onTap: _pickDate,
                borderRadius: BorderRadius.circular(10),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  decoration: BoxDecoration(
                    color: p.inputFill,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: p.inputBorder),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        '#${widget.row.serialNo} · ',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w800,
                          color: p.apricot,
                        ),
                      ),
                      Text(
                        formatStatementDate(e.date),
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: p.textPrimary,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const Spacer(),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: bal < 0 ? p.lavenderSoft : p.apricotSoft,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Text(
                  'Bal: ${formatAccountingNumber(bal, widget.numberFormat, useParentheses: true)}',
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w800,
                    color: p.textPrimary,
                  ),
                ),
              ),
              IconButton(
                onPressed: widget.onSuggest,
                tooltip: 'Suggest Narration',
                icon: Icon(Icons.auto_fix_high, size: 18, color: p.apricot),
              ),
              IconButton(
                onPressed: widget.onDelete,
                tooltip: 'Delete Entry',
                icon: Icon(Icons.delete_outline, size: 18, color: p.dangerText),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              SizedBox(
                width: 88,
                child: TextField(
                  controller: _invCtrl,
                  onChanged: (v) => widget.onUpdate((cur) => cur.copyWith(invNo: v)),
                  style: TextStyle(fontSize: 13, color: p.textPrimary),
                  decoration: InputDecoration(
                    labelText: 'Inv No#',
                    labelStyle: TextStyle(fontSize: 11, color: p.textMuted),
                    filled: true,
                    fillColor: p.inputFill,
                    isDense: true,
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: BorderSide(color: p.inputBorder),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: TextField(
                  controller: _narrationCtrl,
                  onChanged: (v) => widget.onUpdate((cur) => cur.copyWith(narration: v)),
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: p.textPrimary,
                  ),
                  decoration: InputDecoration(
                    labelText: 'Narration',
                    labelStyle: TextStyle(fontSize: 11, color: p.textMuted),
                    filled: true,
                    fillColor: p.inputFill,
                    isDense: true,
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: BorderSide(color: p.inputBorder),
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _debitCtrl,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  textAlign: TextAlign.right,
                  onChanged: (v) => widget.onUpdate((cur) => cur.copyWith(debit: v)),
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: p.debitText,
                  ),
                  decoration: InputDecoration(
                    labelText: 'DEBIT (Rs.)',
                    labelStyle: TextStyle(fontSize: 11, color: p.debitText),
                    filled: true,
                    fillColor: p.debitTint,
                    isDense: true,
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: BorderSide(color: p.inputBorder),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: TextField(
                  controller: _creditCtrl,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  textAlign: TextAlign.right,
                  onChanged: (v) => widget.onUpdate((cur) => cur.copyWith(credit: v)),
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: p.creditText,
                  ),
                  decoration: InputDecoration(
                    labelText: 'CREDIT (Rs.)',
                    labelStyle: TextStyle(fontSize: 11, color: p.creditText),
                    filled: true,
                    fillColor: p.creditTint,
                    isDense: true,
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: BorderSide(color: p.inputBorder),
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          TextField(
            controller: _remarkCtrl,
            maxLines: 2,
            onChanged: (v) => widget.onUpdate((cur) => cur.copyWith(remark: v)),
            style: TextStyle(fontSize: 12, color: p.textSecondary),
            decoration: InputDecoration(
              labelText: 'REMARK (Bank / Cheque)',
              labelStyle: TextStyle(fontSize: 11, color: p.textMuted),
              filled: true,
              fillColor: p.inputFill,
              isDense: true,
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(12),
                borderSide: BorderSide(color: p.inputBorder),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
