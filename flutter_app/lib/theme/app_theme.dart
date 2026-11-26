import 'package:flutter/material.dart';

class AppPalette {
  final bool isDark;
  final Color canvas;
  final Color card;
  final Color cardBorder;
  final Color inputFill;
  final Color inputBorder;
  final Color textPrimary;
  final Color textSecondary;
  final Color textMuted;
  final Color apricot;
  final Color apricotSoft;
  final Color lavender;
  final Color lavenderSoft;
  final Color debitTint;
  final Color debitText;
  final Color creditTint;
  final Color creditText;
  final Color dangerBg;
  final Color dangerText;

  const AppPalette({
    required this.isDark,
    required this.canvas,
    required this.card,
    required this.cardBorder,
    required this.inputFill,
    required this.inputBorder,
    required this.textPrimary,
    required this.textSecondary,
    required this.textMuted,
    required this.apricot,
    required this.apricotSoft,
    required this.lavender,
    required this.lavenderSoft,
    required this.debitTint,
    required this.debitText,
    required this.creditTint,
    required this.creditText,
    required this.dangerBg,
    required this.dangerText,
  });

  static const pastel = AppPalette(
    isDark: false,
    canvas: Color(0xFFFAF6F2),
    card: Color(0xFFFFFFFF),
    cardBorder: Color(0xFFEAE3DC),
    inputFill: Color(0xFFFAF7F4),
    inputBorder: Color(0xFFE7DFD8),
    textPrimary: Color(0xFF2E202B),
    textSecondary: Color(0xFF6C5E66),
    textMuted: Color(0xFF8A7C84),
    apricot: Color(0xFFEE8942),
    apricotSoft: Color(0xFFFDF2E9),
    lavender: Color(0xFF8D7FD4),
    lavenderSoft: Color(0xFFF5F1FC),
    debitTint: Color(0xFFFFF8F2),
    debitText: Color(0xFFB45309),
    creditTint: Color(0xFFF3FBF7),
    creditText: Color(0xFF157F54),
    dangerBg: Color(0xFFFDF0ED),
    dangerText: Color(0xFFB93829),
  );

  static const dark = AppPalette(
    isDark: true,
    canvas: Color(0xFF110E17),
    card: Color(0xFF1B1724),
    cardBorder: Color(0x1FFFFFFF),
    inputFill: Color(0xFF120F18),
    inputBorder: Color(0x22FFFFFF),
    textPrimary: Color(0xFFF6F1FA),
    textSecondary: Color(0xFFC4B8CF),
    textMuted: Color(0xFFA99CB5),
    apricot: Color(0xFFF6A463),
    apricotSoft: Color(0xFF2B201C),
    lavender: Color(0xFFB9ACEB),
    lavenderSoft: Color(0xFF241E34),
    debitTint: Color(0xFF29201B),
    debitText: Color(0xFFFBBF8B),
    creditTint: Color(0xFF152922),
    creditText: Color(0xFF6EE7B7),
    dangerBg: Color(0xFF3A1E22),
    dangerText: Color(0xFFF89E93),
  );
}

ThemeData buildAppTheme(bool isDark) {
  final p = isDark ? AppPalette.dark : AppPalette.pastel;
  return ThemeData(
    useMaterial3: true,
    brightness: isDark ? Brightness.dark : Brightness.light,
    scaffoldBackgroundColor: p.canvas,
    colorScheme: ColorScheme(
      brightness: isDark ? Brightness.dark : Brightness.light,
      primary: p.apricot,
      onPrimary: isDark ? const Color(0xFF161018) : Colors.white,
      secondary: p.lavender,
      onSecondary: isDark ? const Color(0xFF161018) : Colors.white,
      error: p.dangerText,
      onError: Colors.white,
      surface: p.card,
      onSurface: p.textPrimary,
    ),
  );
}
