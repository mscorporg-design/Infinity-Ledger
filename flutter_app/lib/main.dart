import 'package:flutter/material.dart';
import 'package:printing/printing.dart';
import 'data/default_ledger.dart';
import 'models/ledger.dart';
import 'services/storage_service.dart';
import 'theme/app_theme.dart';
import 'utils/ledger_format.dart';
import 'utils/offline_narration.dart';
import 'widgets/ledger_card_list.dart';
import 'widgets/ledger_statement_table.dart';
import 'widgets/ledger_switcher.dart';
import 'widgets/overview_deck.dart';
import 'widgets/smart_narration_banner.dart';
import 'widgets/statement_controls.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const LalaLedgerApp());
}

class LalaLedgerApp extends StatefulWidget {
  const LalaLedgerApp({super.key});

  @override
  State<LalaLedgerApp> createState() => _LalaLedgerAppState();
}

class _LalaLedgerAppState extends State<LalaLedgerApp> {
  final _storage = StorageService();
  bool _isDark = false;
  bool _autoCategorize = true;
  bool _loaded = false;
  late MultiLedgerStore _store;

  @override
  void initState() {
    super.initState();
    _initData();
  }

  Future<void> _initData() async {
    final loadedStore = await _storage.loadStore();
    final dark = await _storage.loadIsDark();
    final autoFill = await _storage.loadAutoCategorize();
    if (!mounted) return;
    setState(() {
      _store = loadedStore;
      _isDark = dark;
      _autoCategorize = autoFill;
      _loaded = true;
    });
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Lala Lock Date Wise Ledger',
      debugShowCheckedModeBanner: false,
      theme: buildAppTheme(_isDark),
      home: !_loaded
          ? const Scaffold(body: Center(child: CircularProgressIndicator()))
          : LedgerHomePage(
              storage: _storage,
              initialStore: _store,
              isDark: _isDark,
              autoCategorize: _autoCategorize,
              onToggleTheme: () {
                setState(() => _isDark = !_isDark);
                _storage.saveIsDark(_isDark);
              },
              onToggleAutoCategorize: () {
                setState(() => _autoCategorize = !_autoCategorize);
                _storage.saveAutoCategorize(_autoCategorize);
              },
            ),
    );
  }
}

class LedgerHomePage extends StatefulWidget {
  final StorageService storage;
  final MultiLedgerStore initialStore;
  final bool isDark;
  final bool autoCategorize;
  final VoidCallback onToggleTheme;
  final VoidCallback onToggleAutoCategorize;

  const LedgerHomePage({
    super.key,
    required this.storage,
    required this.initialStore,
    required this.isDark,
    required this.autoCategorize,
    required this.onToggleTheme,
    required this.onToggleAutoCategorize,
  });

  @override
  State<LedgerHomePage> createState() => _LedgerHomePageState();
}

class _LedgerHomePageState extends State<LedgerHomePage> {
  late MultiLedgerStore _store;
  final List<LedgerDocument> _undoStack = [];
  final List<LedgerDocument> _redoStack = [];
  final Set<String> _autoFilledIds = {};

  String _searchQuery = '';
  bool _confirmClear = false;
  bool _isCardView = true;
  bool _initializedViewMode = false;
  NarrationSuggestion? _suggestion;
  String? _lastAddedRowId;
  final ScrollController _scrollController = ScrollController();
  final GlobalKey _addedRowKey = GlobalKey();

  @override
  void initState() {
    super.initState();
    _store = widget.initialStore;
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_initializedViewMode) {
      _initializedViewMode = true;
      final width = MediaQuery.of(context).size.width;
      _isCardView = width < 768;
    }
  }

  LedgerDocument get _ledger => _store.activeLedger;

  void _commitLedgerChange(
    LedgerDocument Function(LedgerDocument prev) updater, {
    bool pushHistory = true,
  }) {
    final current = _ledger;
    final next = updater(current).copyWith(
      id: current.id,
      updatedAt: DateTime.now().millisecondsSinceEpoch,
    );
    setState(() {
      if (pushHistory) {
        _undoStack.add(current);
        if (_undoStack.length > 40) _undoStack.removeAt(0);
        _redoStack.clear();
      }
      _store = _store.copyWith(
        ledgers: _store.ledgers.map((l) => l.id == current.id ? next : l).toList(),
      );
    });
    widget.storage.saveStore(_store);
  }

  void _undo() {
    if (_undoStack.isEmpty) return;
    final prev = _undoStack.removeLast();
    setState(() {
      _redoStack.add(_ledger);
      _store = _store.copyWith(
        ledgers: _store.ledgers.map((l) => l.id == _ledger.id ? prev : l).toList(),
      );
    });
    widget.storage.saveStore(_store);
  }

  void _redo() {
    if (_redoStack.isEmpty) return;
    final next = _redoStack.removeLast();
    setState(() {
      _undoStack.add(_ledger);
      _store = _store.copyWith(
        ledgers: _store.ledgers.map((l) => l.id == _ledger.id ? next : l).toList(),
      );
    });
    widget.storage.saveStore(_store);
  }

  void _addRow() {
    final id = 'row-${DateTime.now().millisecondsSinceEpoch}';
    final defaultDate = _ledger.toDate.isNotEmpty
        ? _ledger.toDate
        : (_ledger.fromDate.isNotEmpty ? _ledger.fromDate : todayIso());
    final maxOrder = _ledger.entries.fold<double>(
      0.0,
      (m, e) => e.order > m ? e.order : m,
    );

    final newEntry = LedgerEntry(
      id: id,
      date: defaultDate,
      invNo: '',
      narration: '',
      debit: '',
      credit: '',
      remark: '',
      order: maxOrder + 1.0,
    );

    setState(() {
      _searchQuery = '';
      _lastAddedRowId = id;
    });
    _commitLedgerChange(
      (prev) => prev.copyWith(entries: [...prev.entries, newEntry]),
    );

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final ctx = _addedRowKey.currentContext;
      if (ctx != null) {
        Scrollable.ensureVisible(
          ctx,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeOutCubic,
          alignment: 0.3,
        );
      } else if (_scrollController.hasClients) {
        _scrollController.animateTo(
          _scrollController.position.maxScrollExtent,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeOutCubic,
        );
      }
    });
  }

  void _patchEntry(
    String id,
    LedgerEntry Function(LedgerEntry current) patch,
    ComputedStatement statement,
  ) {
    final oldEntry = _ledger.entries.where((e) => e.id == id).firstOrNull;
    if (oldEntry == null) return;
    final updated = patch(oldEntry);

    if (oldEntry.narration != updated.narration) {
      _autoFilledIds.remove(id);
    }

    var finalEntry = updated;
    NarrationSuggestion? nextSuggestion;

    final signalChanged = oldEntry.debit != updated.debit ||
        oldEntry.credit != updated.credit ||
        oldEntry.invNo != updated.invNo ||
        oldEntry.remark != updated.remark;

    final hasSignal = updated.debit.trim().isNotEmpty ||
        updated.credit.trim().isNotEmpty ||
        updated.invNo.trim().isNotEmpty ||
        updated.remark.trim().isNotEmpty;

    if (widget.autoCategorize &&
        signalChanged &&
        hasSignal &&
        (updated.narration.trim().isEmpty || _autoFilledIds.contains(id))) {
      final rowMatch = statement.rows.where((r) => r.entry.id == id).firstOrNull;
      final s = suggestNarrationOffline(
        targetEntry: updated,
        historyEntries: _ledger.entries,
        serialNo: rowMatch?.serialNo,
        autoApplied: true,
      );
      if (s.suggestedNarration.isNotEmpty && s.confidence != 'low') {
        finalEntry = updated.copyWith(narration: s.suggestedNarration);
        _autoFilledIds.add(id);
      }
      nextSuggestion = s;
    }

    final isIsoDate = RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(finalEntry.date);

    _commitLedgerChange((prev) {
      var nextFromDate = prev.fromDate;
      var nextToDate = prev.toDate;
      if (isIsoDate) {
        if (nextFromDate.isNotEmpty && finalEntry.date.compareTo(nextFromDate) < 0) {
          nextFromDate = finalEntry.date;
        }
        if (nextToDate.isNotEmpty && finalEntry.date.compareTo(nextToDate) > 0) {
          nextToDate = finalEntry.date;
        }
      }
      return prev.copyWith(
        fromDate: nextFromDate,
        toDate: nextToDate,
        entries: prev.entries
            .map((e) => e.id == id ? finalEntry : e)
            .toList(),
      );
    });

    if (nextSuggestion != null) {
      setState(() => _suggestion = nextSuggestion);
    }
  }

  void _deleteEntry(String id) {
    _autoFilledIds.remove(id);
    _commitLedgerChange(
      (prev) => prev.copyWith(
        entries: prev.entries.where((e) => e.id != id).toList(),
      ),
    );
    if (_suggestion?.rowId == id) {
      setState(() => _suggestion = null);
    }
  }

  void _requestSuggest(String id, int serialNo) {
    final target = _ledger.entries.where((e) => e.id == id).firstOrNull;
    if (target == null) return;
    setState(() {
      _suggestion = suggestNarrationOffline(
        targetEntry: target,
        historyEntries: _ledger.entries,
        serialNo: serialNo,
        autoApplied: false,
      );
    });
  }

  Future<void> _printPdf(ComputedStatement statement) async {
    final bytes = await widget.storage.buildStatementPdf(
      ledger: _ledger,
      statement: statement,
    );
    await Printing.layoutPdf(onLayout: (_) async => bytes);
  }

  Future<void> _restoreBackup() async {
    try {
      final restored = await widget.storage.pickAndRestoreBackupJson();
      if (restored == null || !mounted) return;
      setState(() {
        _store = restored;
        _undoStack.clear();
        _redoStack.clear();
        _searchQuery = '';
        _confirmClear = false;
        _suggestion = null;
      });
      await widget.storage.saveStore(_store);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Backup restored successfully.')),
        );
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Invalid backup JSON file.')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.isDark ? AppPalette.dark : AppPalette.pastel;
    final statement = computeLedgerStatement(
      entries: _ledger.entries,
      fromDate: _ledger.fromDate,
      toDate: _ledger.toDate,
      openingBalance: _ledger.openingBalance,
      showOpeningRow: _ledger.showOpeningRow,
      searchQuery: _searchQuery,
    );

    return Scaffold(
      appBar: AppBar(
        backgroundColor: p.card,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Date Wise Ledger',
              style: TextStyle(fontSize: 11, color: p.textMuted),
            ),
            Text(
              _ledger.company.isEmpty ? 'Untitled Account' : _ledger.company,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w800,
                color: p.textPrimary,
              ),
            ),
          ],
        ),
        actions: [
          IconButton(
            onPressed: widget.onToggleTheme,
            tooltip: widget.isDark ? 'Switch to Pastel' : 'Switch to Dark',
            icon: Icon(
              widget.isDark ? Icons.wb_sunny_outlined : Icons.nightlight_round,
              color: widget.isDark ? p.apricot : p.lavender,
            ),
          ),
          IconButton(
            onPressed: () => widget.storage.shareCsv(
              ledger: _ledger,
              statement: statement,
            ),
            tooltip: 'Export CSV',
            icon: Icon(Icons.download_outlined, color: p.textPrimary),
          ),
          Padding(
            padding: const EdgeInsets.only(right: 10),
            child: FilledButton.icon(
              onPressed: () => _printPdf(statement),
              style: FilledButton.styleFrom(
                backgroundColor: p.isDark ? p.apricot : const Color(0xFF2E202B),
                foregroundColor: p.isDark ? const Color(0xFF161018) : Colors.white,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
              ),
              icon: const Icon(Icons.print, size: 16),
              label: const Text('PDF', style: TextStyle(fontWeight: FontWeight.w700)),
            ),
          ),
        ],
      ),
      body: SafeArea(
        child: ListView(
          controller: _scrollController,
          padding: const EdgeInsets.fromLTRB(14, 14, 14, 90),
          children: [
            LedgerSwitcher(
              palette: p,
              ledgers: _store.ledgers,
              activeLedgerId: _store.activeLedgerId,
              onSelectLedger: (id) {
                setState(() {
                  _store = _store.copyWith(activeLedgerId: id);
                  _undoStack.clear();
                  _redoStack.clear();
                  _searchQuery = '';
                  _confirmClear = false;
                  _suggestion = null;
                });
                widget.storage.saveStore(_store);
              },
              onCreateLedger: (name) {
                final doc = createBlankLedgerDocument(name);
                setState(() {
                  _store = _store.copyWith(
                    activeLedgerId: doc.id,
                    ledgers: [..._store.ledgers, doc],
                  );
                  _undoStack.clear();
                  _redoStack.clear();
                  _searchQuery = '';
                  _confirmClear = false;
                  _suggestion = null;
                });
                widget.storage.saveStore(_store);
              },
              onDeleteLedger: (id) {
                if (_store.ledgers.length <= 1) return;
                final remaining = _store.ledgers.where((l) => l.id != id).toList();
                final nextId =
                    _store.activeLedgerId == id ? remaining.first.id : _store.activeLedgerId;
                setState(() {
                  _store = _store.copyWith(activeLedgerId: nextId, ledgers: remaining);
                  _undoStack.clear();
                  _redoStack.clear();
                  _suggestion = null;
                });
                widget.storage.saveStore(_store);
              },
            ),
            const SizedBox(height: 12),
            OverviewDeck(
              palette: p,
              ledger: _ledger,
              statement: statement,
              onAddRow: _addRow,
              onPrint: () => _printPdf(statement),
            ),
            const SizedBox(height: 12),
            StatementControls(
              palette: p,
              ledger: _ledger,
              searchQuery: _searchQuery,
              autoCategorize: widget.autoCategorize,
              isCardView: _isCardView,
              canUndo: _undoStack.isNotEmpty,
              canRedo: _redoStack.isNotEmpty,
              confirmClear: _confirmClear,
              priorEntriesCount: statement.priorEntriesCount,
              priorEntriesNet: statement.priorEntriesNet,
              onCompanyChange: (v) =>
                  _commitLedgerChange((l) => l.copyWith(company: v), pushHistory: false),
              onFromDateChange: (v) =>
                  _commitLedgerChange((l) => l.copyWith(fromDate: v)),
              onToDateChange: (v) =>
                  _commitLedgerChange((l) => l.copyWith(toDate: v)),
              onOpeningBalanceChange: (v) =>
                  _commitLedgerChange((l) => l.copyWith(openingBalance: v), pushHistory: false),
              onSearchChange: (q) => setState(() => _searchQuery = q),
              onNumberFormatChange: (m) =>
                  _commitLedgerChange((l) => l.copyWith(numberFormat: m)),
              onToggleOpeningRow: () => _commitLedgerChange(
                (l) => l.copyWith(showOpeningRow: !l.showOpeningRow),
              ),
              onToggleAutoCategorize: widget.onToggleAutoCategorize,
              onViewModeChange: (cards) => setState(() => _isCardView = cards),
              onApplyPresetRange: (preset) {
                if (preset == 'all') {
                  _commitLedgerChange((l) => l.copyWith(fromDate: '', toDate: ''));
                } else if (preset == 'month') {
                  _commitLedgerChange(
                    (l) => l.copyWith(fromDate: monthStartIso(), toDate: todayIso()),
                  );
                } else {
                  _commitLedgerChange(
                    (l) => l.copyWith(fromDate: '2026-10-21', toDate: '2026-11-10'),
                  );
                }
              },
              onAddRow: _addRow,
              onUndo: _undo,
              onRedo: _redo,
              onExportCsv: () => widget.storage.shareCsv(
                ledger: _ledger,
                statement: statement,
              ),
              onExportBackup: () => widget.storage.shareBackupJson(_store),
              onImportBackup: _restoreBackup,
              onResetSample: () {
                setState(() {
                  _confirmClear = false;
                  _searchQuery = '';
                  _suggestion = null;
                });
                _commitLedgerChange(
                  (prev) => createDefaultLedgerDocument(id: prev.id),
                );
              },
              onRequestClear: () => setState(() => _confirmClear = true),
              onConfirmClear: () {
                setState(() {
                  _confirmClear = false;
                  _suggestion = null;
                });
                _commitLedgerChange(
                  (l) => l.copyWith(openingBalance: 0.0, openingRemark: '', entries: []),
                );
              },
              onCancelClear: () => setState(() => _confirmClear = false),
              onCarryForwardPrior: () => _commitLedgerChange(
                (l) => l.copyWith(openingBalance: statement.priorEntriesNet),
              ),
            ),
            const SizedBox(height: 12),
            SmartNarrationBanner(
              palette: p,
              suggestion: _suggestion,
              onApply: (rowId, narration) {
                _autoFilledIds.remove(rowId);
                _commitLedgerChange(
                  (l) => l.copyWith(
                    entries: l.entries
                        .map((e) => e.id == rowId ? e.copyWith(narration: narration) : e)
                        .toList(),
                  ),
                );
                setState(() => _suggestion = null);
              },
              onDismiss: () => setState(() => _suggestion = null),
            ),
            if (_isCardView)
              LedgerCardList(
                palette: p,
                ledger: _ledger,
                rows: statement.rows,
                highlightedRowId: _lastAddedRowId,
                highlightedRowKey: _addedRowKey,
                onUpdateEntry: (id, patch) => _patchEntry(id, patch, statement),
                onDeleteEntry: _deleteEntry,
                onAddRow: _addRow,
                onRequestSuggest: _requestSuggest,
              )
            else
              LedgerStatementTable(
                palette: p,
                ledger: _ledger,
                statement: statement,
                highlightedRowId: _lastAddedRowId,
                highlightedRowKey: _addedRowKey,
                onUpdateEntry: (id, patch) => _patchEntry(id, patch, statement),
                onDeleteEntry: _deleteEntry,
                onRequestSuggest: _requestSuggest,
                onAddRow: _addRow,
              ),
          ],
        ),
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: _addRow,
        backgroundColor: p.apricot,
        foregroundColor: p.isDark ? const Color(0xFF161018) : Colors.white,
        child: const Icon(Icons.add),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _isCardView ? 0 : 1,
        backgroundColor: p.card,
        onDestinationSelected: (idx) {
          if (idx == 0) setState(() => _isCardView = true);
          if (idx == 1) setState(() => _isCardView = false);
          if (idx == 2) {
            widget.storage.shareCsv(ledger: _ledger, statement: statement);
          }
          if (idx == 3) _printPdf(statement);
        },
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.grid_view_outlined),
            label: 'Cards',
          ),
          NavigationDestination(
            icon: Icon(Icons.table_chart_outlined),
            label: 'Sheet',
          ),
          NavigationDestination(
            icon: Icon(Icons.download_outlined),
            label: 'CSV',
          ),
          NavigationDestination(
            icon: Icon(Icons.print_outlined),
            label: 'PDF',
          ),
        ],
      ),
    );
  }
}
