import 'package:flutter/material.dart';
import '../models/ledger.dart';
import '../theme/app_theme.dart';

class LedgerSwitcher extends StatefulWidget {
  final AppPalette palette;
  final List<LedgerDocument> ledgers;
  final String activeLedgerId;
  final ValueChanged<String> onSelectLedger;
  final ValueChanged<String> onCreateLedger;
  final ValueChanged<String> onDeleteLedger;

  const LedgerSwitcher({
    super.key,
    required this.palette,
    required this.ledgers,
    required this.activeLedgerId,
    required this.onSelectLedger,
    required this.onCreateLedger,
    required this.onDeleteLedger,
  });

  @override
  State<LedgerSwitcher> createState() => _LedgerSwitcherState();
}

class _LedgerSwitcherState extends State<LedgerSwitcher> {
  bool _creating = false;
  String? _confirmDeleteId;
  final _controller = TextEditingController();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _submitNew() {
    widget.onCreateLedger(_controller.text);
    _controller.clear();
    setState(() => _creating = false);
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
          Wrap(
            spacing: 8,
            runSpacing: 8,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.menu_book_outlined, size: 17, color: p.apricot),
                  const SizedBox(width: 6),
                  Text(
                    'Ledgers',
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                      color: p.textSecondary,
                    ),
                  ),
                ],
              ),
              ...widget.ledgers.map((doc) {
                final isActive = doc.id == widget.activeLedgerId;
                final isConfirming = _confirmDeleteId == doc.id;
                final title = doc.company.trim().isEmpty ? 'Untitled Ledger' : doc.company;

                if (isConfirming) {
                  return Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                    decoration: BoxDecoration(
                      color: p.dangerBg,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: p.dangerText.withAlpha(102)),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          'Delete "$title"?',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: p.dangerText,
                          ),
                        ),
                        const SizedBox(width: 6),
                        InkWell(
                          onTap: () {
                            widget.onDeleteLedger(doc.id);
                            setState(() => _confirmDeleteId = null);
                          },
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                            decoration: BoxDecoration(
                              color: p.dangerText,
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: const Text(
                              'Yes',
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                                color: Colors.white,
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 4),
                        InkWell(
                          onTap: () => setState(() => _confirmDeleteId = null),
                          child: Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 3),
                            child: Text(
                              'Cancel',
                              style: TextStyle(fontSize: 11, color: p.textPrimary),
                            ),
                          ),
                        ),
                      ],
                    ),
                  );
                }

                return Container(
                  decoration: BoxDecoration(
                    color: isActive ? p.apricotSoft : p.inputFill,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(
                      color: isActive ? p.apricot : p.inputBorder,
                    ),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      InkWell(
                        onTap: () => widget.onSelectLedger(doc.id),
                        borderRadius: BorderRadius.circular(14),
                        child: Padding(
                          padding: EdgeInsets.only(
                            left: 12,
                            right: widget.ledgers.length > 1 ? 6 : 12,
                            top: 8,
                            bottom: 8,
                          ),
                          child: Text(
                            title,
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: p.textPrimary,
                            ),
                          ),
                        ),
                      ),
                      if (widget.ledgers.length > 1)
                        InkWell(
                          onTap: () => setState(() => _confirmDeleteId = doc.id),
                          borderRadius: BorderRadius.circular(12),
                          child: Padding(
                            padding: const EdgeInsets.only(right: 8, top: 6, bottom: 6),
                            child: Icon(Icons.close, size: 14, color: p.textMuted),
                          ),
                        ),
                    ],
                  ),
                );
              }),
            ],
          ),
          const SizedBox(height: 10),
          if (!_creating)
            FilledButton.icon(
              onPressed: () => setState(() => _creating = true),
              style: FilledButton.styleFrom(
                backgroundColor: p.isDark ? p.apricot : const Color(0xFF2E202B),
                foregroundColor: p.isDark ? const Color(0xFF161018) : Colors.white,
                minimumSize: const Size(double.infinity, 44),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
              ),
              icon: const Icon(Icons.add, size: 17),
              label: const Text(
                'Add New Ledger',
                style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
              ),
            )
          else
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _controller,
                    autofocus: true,
                    onSubmitted: (_) => _submitNew(),
                    style: TextStyle(fontSize: 13, color: p.textPrimary),
                    decoration: InputDecoration(
                      hintText: 'New ledger / party name...',
                      hintStyle: TextStyle(fontSize: 13, color: p.textMuted),
                      filled: true,
                      fillColor: p.inputFill,
                      isDense: true,
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 12,
                      ),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(14),
                        borderSide: BorderSide(color: p.inputBorder),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                FilledButton(
                  onPressed: _submitNew,
                  style: FilledButton.styleFrom(
                    backgroundColor: p.apricot,
                    foregroundColor: p.isDark ? const Color(0xFF161018) : Colors.white,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                  ),
                  child: const Text('Create'),
                ),
                IconButton(
                  onPressed: () => setState(() => _creating = false),
                  icon: Icon(Icons.close, color: p.textMuted),
                ),
              ],
            ),
        ],
      ),
    );
  }
}
