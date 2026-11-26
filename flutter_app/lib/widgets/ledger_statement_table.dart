import 'package:flutter/material.dart';
import '../models/ledger.dart';
import '../theme/app_theme.dart';
import '../utils/ledger_format.dart';

class LedgerStatementTable extends StatelessWidget {
  final AppPalette palette;
  final LedgerDocument ledger;
  final ComputedStatement statement;
  final String? highlightedRowId;
  final GlobalKey? highlightedRowKey;
  final void Function(String id, LedgerEntry Function(LedgerEntry current) patch)
      onUpdateEntry;
  final ValueChanged<String> onDeleteEntry;
  final void Function(String id, int serialNo) onRequestSuggest;
  final VoidCallback onAddRow;

  const LedgerStatementTable({
    super.key,
    required this.palette,
    required this.ledger,
    required this.statement,
    this.highlightedRowId,
    this.highlightedRowKey,
    required this.onUpdateEntry,
    required this.onDeleteEntry,
    required this.onRequestSuggest,
    required this.onAddRow,
  });

  @override
  Widget build(BuildContext context) {
    final p = palette;

    return Container(
      decoration: BoxDecoration(
        color: p.card,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: p.cardBorder),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 10),
            child: Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.end,
              spacing: 12,
              runSpacing: 6,
              children: [
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      ledger.company.isEmpty ? 'UNTITLED ACCOUNT' : ledger.company,
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w800,
                        color: p.textPrimary,
                      ),
                    ),
                    Text(
                      'Date Wise Ledger Statement',
                      style: TextStyle(fontSize: 11, color: p.textMuted),
                    ),
                  ],
                ),
                Text(
                  'From ${formatHeaderDate(ledger.fromDate)} To ${formatHeaderDate(ledger.toDate)}',
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: p.textSecondary,
                  ),
                ),
              ],
            ),
          ),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minWidth: 920),
              child: Column(
                children: [
                  _headerRow(p),
                  if (ledger.showOpeningRow) _openingRow(p),
                  if (statement.rows.isEmpty)
                    Padding(
                      padding: const EdgeInsets.all(24),
                      child: TextButton.icon(
                        onPressed: onAddRow,
                        icon: const Icon(Icons.add),
                        label: const Text('Add First Ledger Entry'),
                      ),
                    )
                  else
                    ...statement.rows.map(
                      (r) {
                        final isHighlighted = r.entry.id == highlightedRowId;
                        return Container(
                          key: isHighlighted ? highlightedRowKey : null,
                          child: _TableDataRow(
                            key: ValueKey('trow-${r.entry.id}'),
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
                  _totalsRow(p),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _headerRow(AppPalette p) {
    Widget th(String label, double width, {TextAlign align = TextAlign.left}) {
      return SizedBox(
        width: width,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
          child: Text(
            label,
            textAlign: align,
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w800,
              color: p.textSecondary,
            ),
          ),
        ),
      );
    }

    return Container(
      decoration: BoxDecoration(
        color: p.inputFill,
        border: Border.symmetric(horizontal: BorderSide(color: p.cardBorder)),
      ),
      child: Row(
        children: [
          th('S.No#', 54, align: TextAlign.center),
          th('Date', 96, align: TextAlign.center),
          th('Inv No#', 76, align: TextAlign.center),
          th('Narration', 210),
          th('DEBIT (Rs.)', 105, align: TextAlign.right),
          th('CREDIT (Rs.)', 105, align: TextAlign.right),
          th('BALANCE (Rs.)', 118, align: TextAlign.right),
          th('REMARK', 200),
          th('', 72),
        ],
      ),
    );
  }

  Widget _openingRow(AppPalette p) {
    return Container(
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: p.cardBorder)),
      ),
      child: Row(
        children: [
          _cell(54, '1', align: TextAlign.center, color: p.textMuted),
          _cell(
            96,
            ledger.fromDate.isNotEmpty ? formatStatementDate(ledger.fromDate) : '-',
            align: TextAlign.center,
            color: p.textPrimary,
          ),
          _cell(76, '', align: TextAlign.center),
          _cell(210, 'OPENING BALANCE', bold: true, color: p.textPrimary),
          _cell(105, '', align: TextAlign.right),
          _cell(105, '', align: TextAlign.right),
          _cell(
            118,
            formatAccountingNumber(
              ledger.openingBalance,
              ledger.numberFormat,
              useParentheses: true,
              zeroAsDash: true,
            ),
            align: TextAlign.right,
            bold: true,
            color: p.textPrimary,
          ),
          _cell(200, ledger.openingRemark, color: p.textSecondary),
          const SizedBox(width: 72),
        ],
      ),
    );
  }

  Widget _totalsRow(AppPalette p) {
    return Container(
      color: p.apricotSoft,
      child: Row(
        children: [
          const SizedBox(width: 54),
          const SizedBox(width: 96),
          const SizedBox(width: 76),
          _cell(210, 'TOTAL', bold: true, color: p.textPrimary),
          _cell(
            105,
            formatAccountingNumber(statement.totalDebit, ledger.numberFormat),
            align: TextAlign.right,
            bold: true,
            color: p.debitText,
          ),
          _cell(
            105,
            formatAccountingNumber(statement.totalCredit, ledger.numberFormat),
            align: TextAlign.right,
            bold: true,
            color: p.creditText,
          ),
          _cell(
            118,
            formatAccountingNumber(
              statement.closingBalance,
              ledger.numberFormat,
              useParentheses: true,
            ),
            align: TextAlign.right,
            bold: true,
            color: p.textPrimary,
          ),
          const SizedBox(width: 272),
        ],
      ),
    );
  }

  Widget _cell(
    double width,
    String text, {
    TextAlign align = TextAlign.left,
    bool bold = false,
    Color? color,
  }) {
    return SizedBox(
      width: width,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
        child: Text(
          text,
          textAlign: align,
          style: TextStyle(
            fontSize: 12,
            fontWeight: bold ? FontWeight.w800 : FontWeight.w500,
            color: color ?? palette.textPrimary,
          ),
        ),
      ),
    );
  }
}

class _TableDataRow extends StatefulWidget {
  final AppPalette palette;
  final ComputedLedgerRow row;
  final NumberFormatMode numberFormat;
  final ValueChanged<LedgerEntry Function(LedgerEntry current)> onUpdate;
  final VoidCallback onDelete;
  final VoidCallback onSuggest;

  const _TableDataRow({
    super.key,
    required this.palette,
    required this.row,
    required this.numberFormat,
    required this.onUpdate,
    required this.onDelete,
    required this.onSuggest,
  });

  @override
  State<_TableDataRow> createState() => _TableDataRowState();
}

class _TableDataRowState extends State<_TableDataRow> {
  late TextEditingController _invCtrl;
  late TextEditingController _narCtrl;
  late TextEditingController _debCtrl;
  late TextEditingController _creCtrl;
  late TextEditingController _remCtrl;

  @override
  void initState() {
    super.initState();
    final e = widget.row.entry;
    _invCtrl = TextEditingController(text: e.invNo);
    _narCtrl = TextEditingController(text: e.narration);
    _debCtrl = TextEditingController(text: e.debit);
    _creCtrl = TextEditingController(text: e.credit);
    _remCtrl = TextEditingController(text: e.remark);
  }

  @override
  void didUpdateWidget(covariant _TableDataRow oldWidget) {
    super.didUpdateWidget(oldWidget);
    final e = widget.row.entry;
    if (e.invNo != _invCtrl.text) _invCtrl.text = e.invNo;
    if (e.narration != _narCtrl.text) _narCtrl.text = e.narration;
    if (e.debit != _debCtrl.text) _debCtrl.text = e.debit;
    if (e.credit != _creCtrl.text) _creCtrl.text = e.credit;
    if (e.remark != _remCtrl.text) _remCtrl.text = e.remark;
  }

  @override
  void dispose() {
    _invCtrl.dispose();
    _narCtrl.dispose();
    _debCtrl.dispose();
    _creCtrl.dispose();
    _remCtrl.dispose();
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

    Widget inlineField(
      double width,
      TextEditingController ctrl,
      ValueChanged<String> onChanged, {
      TextAlign align = TextAlign.left,
      bool numeric = false,
      int maxLines = 1,
      Color? textColor,
      bool bold = false,
    }) {
      return SizedBox(
        width: width,
        child: TextField(
          controller: ctrl,
          onChanged: onChanged,
          textAlign: align,
          maxLines: maxLines,
          keyboardType: numeric
              ? const TextInputType.numberWithOptions(decimal: true)
              : TextInputType.multiline,
          style: TextStyle(
            fontSize: 12,
            fontWeight: bold ? FontWeight.w700 : FontWeight.w500,
            color: textColor ?? p.textPrimary,
          ),
          decoration: const InputDecoration(
            border: InputBorder.none,
            isDense: true,
            contentPadding: EdgeInsets.symmetric(horizontal: 8, vertical: 10),
          ),
        ),
      );
    }

    return Container(
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: p.cardBorder)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          SizedBox(
            width: 54,
            child: Text(
              '${widget.row.serialNo}',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 12, color: p.textMuted),
            ),
          ),
          SizedBox(
            width: 96,
            child: InkWell(
              onTap: _pickDate,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 10),
                child: Text(
                  formatStatementDate(e.date),
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: p.textPrimary,
                  ),
                ),
              ),
            ),
          ),
          inlineField(76, _invCtrl, (v) => widget.onUpdate((cur) => cur.copyWith(invNo: v)),
              align: TextAlign.center),
          inlineField(210, _narCtrl, (v) => widget.onUpdate((cur) => cur.copyWith(narration: v)),
              bold: true),
          inlineField(105, _debCtrl, (v) => widget.onUpdate((cur) => cur.copyWith(debit: v)),
              align: TextAlign.right, numeric: true, textColor: p.debitText, bold: true),
          inlineField(105, _creCtrl, (v) => widget.onUpdate((cur) => cur.copyWith(credit: v)),
              align: TextAlign.right, numeric: true, textColor: p.creditText, bold: true),
          SizedBox(
            width: 118,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
              child: Text(
                formatAccountingNumber(
                  widget.row.runningBalance,
                  widget.numberFormat,
                  useParentheses: true,
                ),
                textAlign: TextAlign.right,
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w800,
                  color: p.textPrimary,
                ),
              ),
            ),
          ),
          inlineField(200, _remCtrl, (v) => widget.onUpdate((cur) => cur.copyWith(remark: v)),
              maxLines: 2, textColor: p.textSecondary),
          SizedBox(
            width: 72,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                InkWell(
                  onTap: widget.onSuggest,
                  child: Padding(
                    padding: const EdgeInsets.all(4),
                    child: Icon(Icons.auto_fix_high, size: 16, color: p.apricot),
                  ),
                ),
                InkWell(
                  onTap: widget.onDelete,
                  child: Padding(
                    padding: const EdgeInsets.all(4),
                    child: Icon(Icons.delete_outline, size: 16, color: p.dangerText),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
