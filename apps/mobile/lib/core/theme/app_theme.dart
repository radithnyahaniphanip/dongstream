import 'package:flutter/material.dart';

class AppTheme {
  AppTheme._();

  static const Color bgRoot = Color(0xFF0B0D12);
  static const Color bgSurface = Color(0xFF12161F);
  static const Color bgSurface2 = Color(0xFF191F2C);
  static const Color bgSurface3 = Color(0xFF222A3A);

  static const Color accent = Color(0xFFE53935);
  static const Color gold = Color(0xFFF5A623);
  static const Color success = Color(0xFF2EA86F);

  static const Color textPrimary = Color(0xFFF4F6FA);
  static const Color textSecondary = Color(0xFFB4BCCB);
  static const Color textMuted = Color(0xFF7D879B);

  static ThemeData darkTheme() {
    final colorScheme = ColorScheme.dark(
      primary: accent,
      secondary: gold,
      surface: bgSurface,
      onPrimary: Colors.white,
      onSecondary: bgRoot,
      onSurface: textPrimary,
    );

    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      colorScheme: colorScheme,
      scaffoldBackgroundColor: bgRoot,
      appBarTheme: const AppBarTheme(
        backgroundColor: bgRoot,
        foregroundColor: textPrimary,
        elevation: 0,
        centerTitle: false,
      ),
      cardTheme: CardThemeData(
        color: bgSurface,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: BorderSide(color: Colors.white.withValues(alpha: 0.08)),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: bgSurface,
        indicatorColor: accent.withValues(alpha: 0.18),
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return TextStyle(
            fontSize: 12,
            fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
            color: selected ? accent : textMuted,
          );
        }),
        iconTheme: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return IconThemeData(color: selected ? accent : textMuted);
        }),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: bgSurface2,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: Colors.white.withValues(alpha: 0.08)),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: Colors.white.withValues(alpha: 0.08)),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: gold),
        ),
      ),
    );
  }
}
