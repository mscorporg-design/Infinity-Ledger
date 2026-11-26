import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../models/ledger.dart';
import '../theme/app_theme.dart';
import '../utils/ledger_format.dart';

class OverviewDeck extends StatelessWidget {
  final AppPalette palette;
  final LedgerDocument ledger;
  final ComputedStatement statement;
  final VoidCallback onAddRow;
  final VoidCallback onPrint;

  const OverviewDeck({
    super.key,
    required this.palette,
    required this.ledger,
    required this.statement,
    required this.onAddRow,
    required this.onPrint,
  });

  @override
  Widget build(BuildContext context) {
    final totalVolume = statement.totalDebit + statement.totalCredit;
    final debitShare =
        totalVolume > 0 ? ((statement.totalDebit / totalVolume) * 100).round() : 50;
    final creditShare = 100 - debitShare;

    final balanceLabel = statement.closingBalance > 0
        ? 'Receivable (Dr)'
        : statement.closingBalance < 0
            ? 'Advance / Payable (Cr)'
            : 'Settled Balance';

    final periodText =
        '${ledger.fromDate.isNotEmpty ? formatStatementDate(ledger.fromDate) : "Start"} — '
        '${ledger.toDate.isNotEmpty ? formatStatementDate(ledger.toDate) : "Present"}';

    return LayoutBuilder(
      builder: (context, constraints) {
        final isWide = constraints.maxWidth >= 820;
        final heroCard = _buildHeroCard(periodText, balanceLabel);
        final donutCard = _buildDonutCard(debitShare, creditShare);
        final metricTiles = _buildMetricTiles();

        if (isWide) {
          return Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Expanded(flex: 5, child: heroCard),
              const SizedBox(width: 14),
              Expanded(flex: 4, child: donutCard),
              const SizedBox(width: 14),
              Expanded(flex: 3, child: metricTiles),
            ],
          );
        }

        return Column(
          children: [
            heroCard,
            const SizedBox(height: 12),
            donutCard,
            const SizedBox(height: 12),
            metricTiles,
          ],
        );
      },
    );
  }

  Widget _buildHeroCard(String periodText, String balanceLabel) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(24),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFF6A463), Color(0xFFEE8942), Color(0xFFDF7932)],
        ),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFFEC7F39).withAlpha(palette.isDark ? 64 : 90),
            blurRadius: 24,
            offset: const Offset(0, 12),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '$periodText · $balanceLabel',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: Colors.white70,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Rs. ${formatAccountingNumber(statement.closingBalance, ledger.numberFormat, useParentheses: true, zeroAsDash: false)}',
                      style: const TextStyle(
                        fontSize: 28,
                        fontWeight: FontWeight.w800,
                        color: Colors.white,
                        letterSpacing: -0.5,
                      ),
                    ),
                  ],
                ),
              ),
              InkWell(
                onTap: onAddRow,
                borderRadius: BorderRadius.circular(22),
                child: Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                    color: palette.isDark ? const Color(0xFF191522) : Colors.white,
                    shape: BoxShape.circle,
                  ),
                  child: Icon(
                    Icons.add,
                    color: palette.isDark ? palette.textPrimary : const Color(0xFF2E202B),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Opening: Rs. ${formatAccountingNumber(ledger.openingBalance, ledger.numberFormat, useParentheses: true, zeroAsDash: false)}',
                style: const TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: Colors.white,
                ),
              ),
              FilledButton.icon(
                onPressed: onAddRow,
                style: FilledButton.styleFrom(
                  backgroundColor: Colors.white.withAlpha(56),
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                ),
                icon: const Icon(Icons.arrow_forward, size: 15),
                label: const Text(
                  'Add Transaction',
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildDonutCard(int debitShare, int creditShare) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: palette.card,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: palette.cardBorder),
      ),
      child: Row(
        children: [
          SizedBox(
            width: 84,
            height: 84,
            child: Stack(
              alignment: Alignment.center,
              children: [
                CustomPaint(
                  size: const Size(84, 84),
                  painter: _DonutPainter(
                    debitRatio: debitShare / 100.0,
                    debitColor: palette.apricot,
                    creditColor: palette.lavender,
                  ),
                ),
                Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      '$debitShare%',
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w800,
                        color: palette.textPrimary,
                      ),
                    ),
                    Text(
                      'Debit',
                      style: TextStyle(fontSize: 10, color: palette.textMuted),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Text(
                  'Statement Flow',
                  style: TextStyle(fontSize: 11, color: palette.textMuted),
                ),
                Text(
                  debitShare >= creditShare ? 'Sales Driven' : 'Payment Heavy',
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w800,
                    color: palette.textPrimary,
                  ),
                ),
                const SizedBox(height: 8),
                _flowRow(
                  'Debit ($debitShare%)',
                  formatAccountingNumber(statement.totalDebit, ledger.numberFormat),
                  palette.apricot,
                ),
                const SizedBox(height: 4),
                _flowRow(
                  'Credit ($creditShare%)',
                  formatAccountingNumber(statement.totalCredit, ledger.numberFormat),
                  palette.lavender,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _flowRow(String label, String amount, Color dotColor) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Row(
          children: [
            Container(
              width: 8,
              height: 8,
              decoration: BoxDecoration(color: dotColor, shape: BoxShape.circle),
            ),
            const SizedBox(width: 6),
            Text(
              label,
              style: TextStyle(fontSize: 12, color: palette.textSecondary),
            ),
          ],
        ),
        Text(
          amount,
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w700,
            color: palette.textPrimary,
          ),
        ),
      ],
    );
  }

  Widget _buildMetricTiles() {
    return Row(
      children: [
        Expanded(
          child: Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: palette.card,
              borderRadius: BorderRadius.circular(22),
              border: Border.all(color: palette.cardBorder),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'Entries',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: palette.textSecondary,
                      ),
                    ),
                    Container(
                      width: 28,
                      height: 28,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: palette.lavender.withAlpha(64),
                        shape: BoxShape.circle,
                      ),
                      child: Text(
                        '#',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w800,
                          color: palette.textPrimary,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Text(
                  '${statement.rows.length}',
                  style: TextStyle(
                    fontSize: 26,
                    fontWeight: FontWeight.w800,
                    color: palette.textPrimary,
                  ),
                ),
                Text(
                  'Active rows',
                  style: TextStyle(fontSize: 11, color: palette.textMuted),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: InkWell(
            onTap: onPrint,
            borderRadius: BorderRadius.circular(22),
            child: Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: palette.card,
                borderRadius: BorderRadius.circular(22),
                border: Border.all(color: palette.cardBorder),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        'PDF Export',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: palette.textSecondary,
                        ),
                      ),
                      Container(
                        width: 28,
                        height: 28,
                        decoration: BoxDecoration(
                          color: palette.apricotSoft,
                          shape: BoxShape.circle,
                        ),
                        child: Icon(Icons.print, size: 15, color: palette.apricot),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Text(
                    'Print Ready',
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                      color: palette.textPrimary,
                    ),
                  ),
                  Text(
                    'Boxed statement',
                    style: TextStyle(fontSize: 11, color: palette.textMuted),
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _DonutPainter extends CustomPainter {
  final double debitRatio;
  final Color debitColor;
  final Color creditColor;

  _DonutPainter({
    required this.debitRatio,
    required this.debitColor,
    required this.creditColor,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final stroke = 12.0;
    final rect = Offset(stroke / 2, stroke / 2) &
        Size(size.width - stroke, size.height - stroke);

    final bgPaint = Paint()
      ..color = creditColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke;

    final fgPaint = Paint()
      ..color = debitColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeCap = StrokeCap.round;

    canvas.drawArc(rect, 0, math.pi * 2, false, bgPaint);
    canvas.drawArc(
      rect,
      -math.pi / 2,
      math.pi * 2 * debitRatio.clamp(0.0, 1.0),
      false,
      fgPaint,
    );
  }

  @override
  bool shouldRepaint(covariant _DonutPainter oldDelegate) {
    return oldDelegate.debitRatio != debitRatio ||
        oldDelegate.debitColor != debitColor ||
        oldDelegate.creditColor != creditColor;
  }
}
