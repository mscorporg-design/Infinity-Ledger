import 'package:flutter/material.dart';
import '../models/ledger.dart';
import '../theme/app_theme.dart';

class SmartNarrationBanner extends StatelessWidget {
  final AppPalette palette;
  final NarrationSuggestion? suggestion;
  final void Function(String rowId, String narration) onApply;
  final VoidCallback onDismiss;

  const SmartNarrationBanner({
    super.key,
    required this.palette,
    required this.suggestion,
    required this.onApply,
    required this.onDismiss,
  });

  @override
  Widget build(BuildContext context) {
    final s = suggestion;
    if (s == null) return const SizedBox.shrink();

    final options = <String>{
      if (s.suggestedNarration.isNotEmpty) s.suggestedNarration,
      ...s.alternatives.where((a) => a.trim().isNotEmpty),
    }.toList();

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: palette.lavenderSoft,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: palette.lavender.withAlpha(90)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.auto_fix_high, size: 17, color: palette.apricot),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  s.autoApplied
                      ? 'Auto-filled Row${s.serialNo != null ? " #${s.serialNo}" : ""} · ${s.reason}'
                      : 'Smart Suggestion${s.serialNo != null ? " for Row #${s.serialNo}" : ""} · ${s.reason}',
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: palette.textPrimary,
                  ),
                ),
              ),
              IconButton(
                onPressed: onDismiss,
                icon: Icon(Icons.close, size: 17, color: palette.textMuted),
                padding: EdgeInsets.zero,
                constraints: const BoxConstraints(),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: [
              for (var i = 0; i < options.length; i++)
                ActionChip(
                  onPressed: () => onApply(s.rowId, options[i]),
                  backgroundColor: i == 0 ? palette.apricot : palette.card,
                  side: BorderSide(
                    color: i == 0 ? palette.apricot : palette.cardBorder,
                  ),
                  label: Text(
                    options[i],
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: i == 0
                          ? (palette.isDark ? const Color(0xFF161018) : Colors.white)
                          : palette.textPrimary,
                    ),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}
