class AppConfig {
  AppConfig._();

  /// Base URL API Backend.
  /// - Android Emulator: http://10.0.2.2:3000
  /// - Override saat build: --dart-define=API_BASE_URL=https://api.dongstream.id
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://dongstream.aryanz.workers.dev',
  );

  static const String appName = 'DongStream';
  static const String appVersion = '1.0.0';

  /// Mengubah path relatif server (/api/media/... atau /assets/...) menjadi URL absolut.
  static String resolveUrl(String pathOrUrl) {
    final trimmed = pathOrUrl.trim();
    if (trimmed.isEmpty) return '';
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }
    final normalizedBase = apiBaseUrl.endsWith('/')
        ? apiBaseUrl.substring(0, apiBaseUrl.length - 1)
        : apiBaseUrl;
    final normalizedPath = trimmed.startsWith('/') ? trimmed : '/$trimmed';
    return '$normalizedBase$normalizedPath';
  }
}
