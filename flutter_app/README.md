# Lala Lock Date Wise Ledger (Flutter)

Complete offline-first Flutter implementation matching the web app:
- Warm Pastel & High-Contrast Dark Mode toggle
- Multi-Ledger switcher + Add New Ledger
- Balance Hero Card + Statement Flow Donut Chart + Metric tiles
- Mobile Cards View & 8-Column Statement Sheet View
- Auto Running Balance, Parentheses for negative balances, `-` for zero
- Undo / Redo (40 steps), Search filter, Presets, Number Format (`Auto | Whole | .00`)
- Local History Smart Narration Auto-Fill & Suggest (`TRANSFER` convention)
- Boxed Landscape A4 PDF Export & Print, CSV Export, JSON Backup & Restore

## Setup & Run in Android Studio / VS Code

1. Open terminal inside the `flutter_app` folder:
   ```bash
   cd flutter_app
   flutter create . --project-name lala_lock_ledger --org com.lalalock
   flutter pub get
   ```
2. Run on connected phone/emulator:
   ```bash
   flutter run
   ```
3. Build release/debug APK:
   ```bash
   flutter build apk --release
   ```
   Output APK: `build/app/outputs/flutter-apk/app-release.apk`
