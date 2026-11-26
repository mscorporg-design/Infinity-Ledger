import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';
import 'package:file_picker/file_picker.dart';
import 'package:path_provider/path_provider.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:share_plus/share_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../data/default_ledger.dart';
import '../models/ledger.dart';
import '../utils/ledger_format.dart';

class StorageService {
  static const _storeKey = 'lalaLockLedgers.v3';
  static const _themeKey = 'lalaLockTheme.v1';
  static const _autoFillKey = 'lalaLockAutoFill.v1';

  Future<MultiLedgerStore> loadStore() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_storeKey);
      if (raw != null && raw.isNotEmpty) {
        final decoded = jsonDecode(raw);
        if (decoded is Map<String, dynamic>) {
          final store = MultiLedgerStore.fromJson(decoded);
          if (store.ledgers.isNotEmpty) return store;
        }
      }
    } catch (_) {
      // Fallback to default ledger store
    }
    return createInitialMultiLedgerStore();
  }

  Future<void> saveStore(MultiLedgerStore store) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_storeKey, jsonEncode(store.toJson()));
  }

  Future<bool> loadIsDark() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(_themeKey) == 'dark';
  }

  Future<void> saveIsDark(bool isDark) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_themeKey, isDark ? 'dark' : 'pastel');
  }

  Future<bool> loadAutoCategorize() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getBool(_autoFillKey) ?? true;
  }

  Future<void> saveAutoCategorize(bool value) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(_autoFillKey, value);
  }

  Future<void> shareCsv({
    required LedgerDocument ledger,
    required ComputedStatement statement,
  }) async {
    final csv = buildLedgerCsv(ledger: ledger, statement: statement);
    final dir = await getTemporaryDirectory();
    final safeCompany = ledger.company
        .replaceAll(RegExp(r'[^a-zA-Z0-9]+'), '-')
        .replaceAll(RegExp(r'^-|-$'), '')
        .toLowerCase();
    final file = File(
      '${dir.path}/${safeCompany.isEmpty ? 'ledger' : safeCompany}-${todayIso()}.csv',
    );
    await file.writeAsString(csv);
    await SharePlus.instance.share(
      ShareParams(
        files: [XFile(file.path, mimeType: 'text/csv')],
        subject: '${ledger.company} — Date Wise Ledger CSV',
      ),
    );
  }

  Future<void> shareBackupJson(MultiLedgerStore store) async {
    final payload = {
      'app': 'Lala Lock Date Wise Ledger',
      'version': 1,
      'exportedAt': DateTime.now().toIso8601String(),
      'store': store.toJson(),
    };
    final dir = await getTemporaryDirectory();
    final file = File('${dir.path}/lala-lock-ledger-backup-${todayIso()}.json');
    await file.writeAsString(const JsonEncoder.withIndent('  ').convert(payload));
    await SharePlus.instance.share(
      ShareParams(
        files: [XFile(file.path, mimeType: 'application/json')],
        subject: 'Lala Lock Ledger Backup',
      ),
    );
  }

  Future<MultiLedgerStore?> pickAndRestoreBackupJson() async {
    final file = await FilePicker.pickFile(
      type: FileType.custom,
      allowedExtensions: ['json'],
    );
    if (file == null) return null;

    final bytes = await file.readAsBytes();
    final String rawText = bytes.isNotEmpty
        ? utf8.decode(bytes)
        : (file.path != null
            ? await File(file.path!).readAsString()
            : throw const FormatException('Empty file'));

    final decoded = jsonDecode(rawText);
    if (decoded is! Map<String, dynamic>) {
      throw const FormatException('Invalid JSON structure');
    }
    final candidate = decoded['store'] is Map<String, dynamic>
        ? Map<String, dynamic>.from(decoded['store'] as Map)
        : decoded;
    final restored = MultiLedgerStore.fromJson(candidate);
    if (restored.ledgers.isEmpty) {
      throw const FormatException('No ledgers found in backup');
    }
    return restored;
  }

  Future<Uint8List> buildStatementPdf({
    required LedgerDocument ledger,
    required ComputedStatement statement,
  }) async {
    final doc = pw.Document();
    final periodText =
        'From ${formatHeaderDate(ledger.fromDate)} To ${formatHeaderDate(ledger.toDate)}';

    pw.Widget cellText(
      String text, {
      pw.TextAlign align = pw.TextAlign.left,
      bool bold = false,
      double fontSize = 8.5,
    }) {
      return pw.Padding(
        padding: const pw.EdgeInsets.symmetric(horizontal: 5, vertical: 4),
        child: pw.Text(
          text,
          textAlign: align,
          style: pw.TextStyle(
            fontSize: fontSize,
            fontWeight: bold ? pw.FontWeight.bold : pw.FontWeight.normal,
          ),
        ),
      );
    }

    final rows = <pw.TableRow>[
      pw.TableRow(
        decoration: const pw.BoxDecoration(color: PdfColors.grey200),
        children: [
          cellText('S.No#', align: pw.TextAlign.center, bold: true),
          cellText('Date', align: pw.TextAlign.center, bold: true),
          cellText('Inv No#', align: pw.TextAlign.center, bold: true),
          cellText('Narration', bold: true),
          cellText('DEBIT (Rs.)', align: pw.TextAlign.right, bold: true),
          cellText('CREDIT (Rs.)', align: pw.TextAlign.right, bold: true),
          cellText('BALANCE (Rs.)', align: pw.TextAlign.right, bold: true),
          cellText('REMARK', bold: true),
        ],
      ),
    ];

    if (ledger.showOpeningRow) {
      rows.add(
        pw.TableRow(
          children: [
            cellText('1', align: pw.TextAlign.center),
            cellText(
              ledger.fromDate.isNotEmpty ? formatStatementDate(ledger.fromDate) : '-',
              align: pw.TextAlign.center,
            ),
            cellText('', align: pw.TextAlign.center),
            cellText('OPENING BALANCE', bold: true),
            cellText('', align: pw.TextAlign.right),
            cellText('', align: pw.TextAlign.right),
            cellText(
              formatAccountingNumber(
                ledger.openingBalance,
                ledger.numberFormat,
                useParentheses: true,
                zeroAsDash: true,
              ),
              align: pw.TextAlign.right,
              bold: true,
            ),
            cellText(ledger.openingRemark),
          ],
        ),
      );
    }

    for (final r in statement.rows) {
      rows.add(
        pw.TableRow(
          children: [
            cellText('${r.serialNo}', align: pw.TextAlign.center),
            cellText(formatStatementDate(r.entry.date), align: pw.TextAlign.center),
            cellText(r.entry.invNo, align: pw.TextAlign.center),
            cellText(r.entry.narration),
            cellText(
              r.debitVal != 0
                  ? formatAccountingNumber(r.debitVal, ledger.numberFormat, zeroAsDash: false)
                  : '',
              align: pw.TextAlign.right,
            ),
            cellText(
              r.creditVal != 0
                  ? formatAccountingNumber(r.creditVal, ledger.numberFormat, zeroAsDash: false)
                  : '',
              align: pw.TextAlign.right,
            ),
            cellText(
              formatAccountingNumber(
                r.runningBalance,
                ledger.numberFormat,
                useParentheses: true,
                zeroAsDash: true,
              ),
              align: pw.TextAlign.right,
              bold: true,
            ),
            cellText(r.entry.remark),
          ],
        ),
      );
    }

    rows.add(
      pw.TableRow(
        decoration: const pw.BoxDecoration(color: PdfColors.grey100),
        children: [
          cellText(''),
          cellText(''),
          cellText(''),
          cellText('TOTAL', bold: true),
          cellText(
            formatAccountingNumber(statement.totalDebit, ledger.numberFormat, zeroAsDash: true),
            align: pw.TextAlign.right,
            bold: true,
          ),
          cellText(
            formatAccountingNumber(statement.totalCredit, ledger.numberFormat, zeroAsDash: true),
            align: pw.TextAlign.right,
            bold: true,
          ),
          cellText(
            formatAccountingNumber(
              statement.closingBalance,
              ledger.numberFormat,
              useParentheses: true,
              zeroAsDash: true,
            ),
            align: pw.TextAlign.right,
            bold: true,
          ),
          cellText(''),
        ],
      ),
    );

    doc.addPage(
      pw.MultiPage(
        pageFormat: PdfPageFormat.a4.landscape,
        margin: const pw.EdgeInsets.all(22),
        build: (context) => [
          pw.Row(
            mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
            crossAxisAlignment: pw.CrossAxisAlignment.end,
            children: [
              pw.Column(
                crossAxisAlignment: pw.CrossAxisAlignment.start,
                children: [
                  pw.Text(
                    ledger.company.isEmpty ? 'UNTITLED LEDGER' : ledger.company,
                    style: pw.TextStyle(fontSize: 15, fontWeight: pw.FontWeight.bold),
                  ),
                  pw.SizedBox(height: 2),
                  pw.Text(
                    'Date Wise Ledger Statement',
                    style: const pw.TextStyle(fontSize: 9.5, color: PdfColors.grey700),
                  ),
                ],
              ),
              pw.Text(
                periodText,
                style: pw.TextStyle(fontSize: 9.5, fontWeight: pw.FontWeight.bold),
              ),
            ],
          ),
          pw.SizedBox(height: 10),
          pw.Table(
            border: pw.TableBorder.all(color: PdfColors.black, width: 0.7),
            columnWidths: const {
              0: pw.FixedColumnWidth(36),
              1: pw.FixedColumnWidth(62),
              2: pw.FixedColumnWidth(48),
              3: pw.FlexColumnWidth(2.4),
              4: pw.FixedColumnWidth(72),
              5: pw.FixedColumnWidth(72),
              6: pw.FixedColumnWidth(78),
              7: pw.FlexColumnWidth(2.1),
            },
            children: rows,
          ),
        ],
      ),
    );

    return doc.save();
  }
}
