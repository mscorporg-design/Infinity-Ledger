import 'package:flutter/material.dart';
import '../models/ledger.dart';
import '../theme/app_theme.dart';
import '../utils/ledger_format.dart';

class StatementControls extends StatefulWidget {
  final AppPalette palette;
  final LedgerDocument ledger;
  final String searchQuery;
  final bool autoCategorize;
  final bool isCardView;
  final bool canUndo;
  final bool canRedo;
  final bool confirmClear;
  final int priorEntriesCount;
  final double priorEntriesNet;
  final ValueChanged<String> onCompanyChange;
  final ValueChanged<String> onFromDateChange;
  final ValueChanged<String> onToDateChange;
  final ValueChanged<double> onOpeningBalanceChange;
  final ValueChanged<String> onSearchChange;
  final ValueChanged<NumberFormatMode> onNumberFormatChange;
  final VoidCallback onToggleOpeningRow;
  final VoidCallback onToggleAutoCategorize;
  final ValueChanged<bool> onViewModeChange;
  final ValueChanged<String> onApplyPresetRange;
  final VoidCallback onAddRow;
  final VoidCallback onUndo;
  final VoidCallback onRedo;
  final VoidCallback onExportCsv;
  final VoidCallback onExportBackup;
  final VoidCallback onImportBackup;
  final VoidCallback onResetSample;
  final VoidCallback onRequestClear;
  final VoidCallback onConfirmClear;
  final VoidCallback onCancelClear;
  final VoidCallback onCarryForwardPrior;

  const StatementControls({
    super.key,
    required this.palette,
    required this.ledger,
    required this.searchQuery,
    required this.autoCategorize,
    required this.isCardView,
    required this.canUndo,
    required this.canRedo,
    required this.confirmClear,
    required this.priorEntriesCount,
    required this.priorEntriesNet,
    required this.onCompanyChange,
    required this.onFromDateChange,
    required this.onToDateChange,
    required this.onOpeningBalanceChange,
    required this.onSearchChange,
    required this.onNumberFormatChange,
    required this.onToggleOpeningRow,
    required this.onToggleAutoCategorize,
    required this.onViewModeChange,
    required this.onApplyPresetRange,
    required this.onAddRow,
    required this.onUndo,
    required this.onRedo,
    required this.onExportCsv,
    required this.onExportBackup,
    required this.onImportBackup,
    required this.onResetSample,
    required this.onRequestClear,
    required this.onConfirmClear,
    required this.onCancelClear,
    required this.onCarryForwardPrior,
  });

  @override
  State<StatementControls> createState() => _StatementControlsState();
}

class _StatementControlsState extends State<StatementControls> {
  bool _optionsExpanded = false;
  late TextEditingController _companyCtrl;
  late TextEditingController _openingCtrl;
  late TextEditingController _searchCtrl;

  @override
  void initState() {
    super.initState();
    _companyCtrl = TextEditingController(text: widget.ledger.company);
    _openingCtrl = TextEditingController(
      text: widget.ledger.openingBalance == 0
          ? '0'
          : widget.ledger.openingBalance.toString(),
    );
    _searchCtrl = TextEditingController(text: widget.searchQuery);
  }

  @override
  void didUpdateWidget(covariant StatementControls oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.ledger.company != _companyCtrl.text) {
      _companyCtrl.text = widget.ledger.company;
    }
    final expectedOpening = widget.ledger.openingBalance == 0
        ? '0'
        : widget.ledger.openingBalance.toString();
    if (oldWidget.ledger.id != widget.ledger.id ||
        (parseAmount(_openingCtrl.text) - widget.ledger.openingBalance).abs() > 0.001) {
      _openingCtrl.text = expectedOpening;
    }
    if (widget.searchQuery != _searchCtrl.text) {
      _searchCtrl.text = widget.searchQuery;
    }
  }

  @override
  void dispose() {
    _companyCtrl.dispose();
    _openingCtrl.dispose();
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickDate(String currentIso, ValueChanged<String> onSelected) async {
    final initial = DateTime.tryParse(currentIso) ?? DateTime.now();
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
      onSelected(iso);
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.palette;

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: p.card,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: p.cardBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _searchCtrl,
                  onChanged: widget.onSearchChange,
                  style: TextStyle(fontSize: 13, color: p.textPrimary),
                  decoration: InputDecoration(
                    hintText: 'Search narration, inv, bank...',
                    hintStyle: TextStyle(fontSize: 13, color: p.textMuted),
                    prefixIcon: Icon(Icons.search, size: 18, color: p.textMuted),
                    suffixIcon: widget.searchQuery.isNotEmpty
                        ? IconButton(
                            icon: Icon(Icons.close, size: 16, color: p.textMuted),
                            onPressed: () {
                              _searchCtrl.clear();
                              widget.onSearchChange('');
                            },
                          )
                        : null,
                    filled: true,
                    fillColor: p.inputFill,
                    isDense: true,
                    contentPadding: const EdgeInsets.symmetric(vertical: 10),
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                      borderSide: BorderSide(color: p.inputBorder),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              OutlinedButton.icon(
                onPressed: () => setState(() => _optionsExpanded = !_optionsExpanded),
                style: OutlinedButton.styleFrom(
                  backgroundColor: p.inputFill,
                  foregroundColor: p.textPrimary,
                  side: BorderSide(color: p.inputBorder),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                ),
                icon: Icon(Icons.tune, size: 16, color: p.apricot),
                label: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Text(
                      'Options',
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                    ),
                    Icon(
                      _optionsExpanded ? Icons.expand_less : Icons.expand_more,
                      size: 16,
                    ),
                  ],
                ),
              ),
            ],
          ),
          if (_optionsExpanded) ...[
            const SizedBox(height: 12),
            TextField(
              controller: _companyCtrl,
              onChanged: widget.onCompanyChange,
              style: TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w700,
                color: p.textPrimary,
              ),
              decoration: InputDecoration(
                labelText: 'Account / Company Name',
                labelStyle: TextStyle(fontSize: 12, color: p.textSecondary),
                filled: true,
                fillColor: p.inputFill,
                isDense: true,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(14),
                  borderSide: BorderSide(color: p.inputBorder),
                ),
              ),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: _dateTile(
                    label: 'From Date',
                    value: widget.ledger.fromDate.isEmpty
                        ? 'Any'
                        : formatStatementDate(widget.ledger.fromDate),
                    onTap: () => _pickDate(widget.ledger.fromDate, widget.onFromDateChange),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: _dateTile(
                    label: 'To Date',
                    value: widget.ledger.toDate.isEmpty
                        ? 'Any'
                        : formatStatementDate(widget.ledger.toDate),
                    onTap: () => _pickDate(widget.ledger.toDate, widget.onToDateChange),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: TextField(
                    controller: _openingCtrl,
                    keyboardType: const TextInputType.numberWithOptions(
                      decimal: true,
                      signed: true,
                    ),
                    textAlign: TextAlign.right,
                    onChanged: (v) => widget.onOpeningBalanceChange(parseAmount(v)),
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                      color: p.textPrimary,
                    ),
                    decoration: InputDecoration(
                      labelText: 'Opening (Rs.)',
                      labelStyle: TextStyle(fontSize: 11, color: p.textSecondary),
                      filled: true,
                      fillColor: p.inputFill,
                      isDense: true,
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(14),
                        borderSide: BorderSide(color: p.inputBorder),
                      ),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                _chipBtn(
                  label: 'All Dates',
                  selected: widget.ledger.fromDate.isEmpty && widget.ledger.toDate.isEmpty,
                  onTap: () => widget.onApplyPresetRange('all'),
                ),
                _chipBtn(
                  label: 'This Month',
                  selected: false,
                  onTap: () => widget.onApplyPresetRange('month'),
                ),
                _chipBtn(
                  label: 'Oct–Nov Statement',
                  selected: widget.ledger.fromDate == '2026-10-21' &&
                      widget.ledger.toDate == '2026-11-10',
                  onTap: () => widget.onApplyPresetRange('picture'),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                FilterChip(
                  label: const Text('Opening Row', style: TextStyle(fontSize: 12)),
                  selected: widget.ledger.showOpeningRow,
                  onSelected: (_) => widget.onToggleOpeningRow(),
                  selectedColor: p.apricotSoft,
                ),
                FilterChip(
                  label: const Text('AI Auto-Fill', style: TextStyle(fontSize: 12)),
                  selected: widget.autoCategorize,
                  onSelected: (_) => widget.onToggleAutoCategorize(),
                  selectedColor: p.lavenderSoft,
                ),
                ...NumberFormatMode.values.map((mode) {
                  final label = mode == NumberFormatMode.auto
                      ? 'Auto'
                      : mode == NumberFormatMode.whole
                          ? 'Whole'
                          : '.00';
                  return _chipBtn(
                    label: label,
                    selected: widget.ledger.numberFormat == mode,
                    onTap: () => widget.onNumberFormatChange(mode),
                  );
                }),
              ],
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                OutlinedButton.icon(
                  onPressed: widget.onExportBackup,
                  icon: Icon(Icons.save_alt, size: 15, color: p.lavender),
                  label: const Text('Backup', style: TextStyle(fontSize: 12)),
                ),
                OutlinedButton.icon(
                  onPressed: widget.onImportBackup,
                  icon: Icon(Icons.upload_file, size: 15, color: p.apricot),
                  label: const Text('Restore', style: TextStyle(fontSize: 12)),
                ),
                OutlinedButton.icon(
                  onPressed: widget.onResetSample,
                  icon: const Icon(Icons.restart_alt, size: 15),
                  label: const Text('Sample', style: TextStyle(fontSize: 12)),
                ),
                if (!widget.confirmClear)
                  FilledButton.icon(
                    onPressed: widget.onRequestClear,
                    style: FilledButton.styleFrom(
                      backgroundColor: p.dangerBg,
                      foregroundColor: p.dangerText,
                    ),
                    icon: const Icon(Icons.delete_outline, size: 15),
                    label: const Text('Clear', style: TextStyle(fontSize: 12)),
                  )
                else
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: p.dangerBg,
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          'Clear all?',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: p.dangerText,
                          ),
                        ),
                        TextButton(
                          onPressed: widget.onConfirmClear,
                          child: Text(
                            'Yes',
                            style: TextStyle(
                              fontWeight: FontWeight.w800,
                              color: p.dangerText,
                            ),
                          ),
                        ),
                        TextButton(
                          onPressed: widget.onCancelClear,
                          child: Text('Cancel', style: TextStyle(color: p.textPrimary)),
                        ),
                      ],
                    ),
                  ),
              ],
            ),
          ],
          if (widget.priorEntriesCount > 0) ...[
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: p.lavenderSoft,
                borderRadius: BorderRadius.circular(14),
              ),
              child: Wrap(
                spacing: 8,
                runSpacing: 4,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Text(
                    '${widget.priorEntriesCount} prior entries (net Rs. ${formatAccountingNumber(widget.priorEntriesNet, widget.ledger.numberFormat, zeroAsDash: false)})',
                    style: TextStyle(fontSize: 12, color: p.textPrimary),
                  ),
                  InkWell(
                    onTap: widget.onCarryForwardPrior,
                    child: Text(
                      'Carry forward as Opening Balance',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: p.apricot,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 10),
          Divider(height: 1, color: p.cardBorder),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  FilledButton.icon(
                    onPressed: widget.onAddRow,
                    style: FilledButton.styleFrom(
                      backgroundColor: p.apricot,
                      foregroundColor: p.isDark ? const Color(0xFF161018) : Colors.white,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                    ),
                    icon: const Icon(Icons.add, size: 17),
                    label: const Text(
                      'Add Transaction',
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                    ),
                  ),
                  const SizedBox(width: 6),
                  IconButton(
                    onPressed: widget.canUndo ? widget.onUndo : null,
                    tooltip: 'Undo',
                    icon: const Icon(Icons.undo, size: 18),
                  ),
                  IconButton(
                    onPressed: widget.canRedo ? widget.onRedo : null,
                    tooltip: 'Redo',
                    icon: const Icon(Icons.redo, size: 18),
                  ),
                ],
              ),
              SegmentedButton<bool>(
                segments: const [
                  ButtonSegment(
                    value: false,
                    icon: Icon(Icons.table_chart_outlined, size: 15),
                    label: Text('Sheet', style: TextStyle(fontSize: 12)),
                  ),
                  ButtonSegment(
                    value: true,
                    icon: Icon(Icons.grid_view_outlined, size: 15),
                    label: Text('Cards', style: TextStyle(fontSize: 12)),
                  ),
                ],
                selected: {widget.isCardView},
                onSelectionChanged: (s) => widget.onViewModeChange(s.first),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _dateTile({
    required String label,
    required String value,
    required VoidCallback onTap,
  }) {
    final p = widget.palette;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
        decoration: BoxDecoration(
          color: p.inputFill,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: p.inputBorder),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: TextStyle(fontSize: 10, color: p.textMuted)),
            const SizedBox(height: 2),
            Text(
              value,
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w700,
                color: p.textPrimary,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _chipBtn({
    required String label,
    required bool selected,
    required VoidCallback onTap,
  }) {
    final p = widget.palette;
    return ChoiceChip(
      label: Text(label, style: const TextStyle(fontSize: 12)),
      selected: selected,
      onSelected: (_) => onTap(),
      selectedColor: p.apricotSoft,
      labelStyle: TextStyle(
        fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
        color: p.textPrimary,
      ),
    );
  }
}
