import '../../domain/models/episode.dart';
import '../../domain/models/series.dart';
import '../services/api_client.dart';
import '../services/local_library_storage.dart';

class LibraryRepository {
  LibraryRepository({
    required ApiClient apiClient,
    LocalLibraryStorage? localStorage,
  })  : _api = apiClient,
        localStorage = localStorage ?? LocalLibraryStorage();

  final ApiClient _api;
  final LocalLibraryStorage localStorage;

  Future<List<SeriesSummary>> fetchBookmarks() async {
    final json = await _api.get('/api/bookmarks');
    return ((json['items'] as List<dynamic>?) ?? const [])
        .cast<Map<String, dynamic>>()
        .map<SeriesSummary>(SeriesSummary.fromJson)
        .toList();
  }

  Future<bool> toggleBookmark(int seriesId) async {
    final json = await _api.post('/api/bookmarks/$seriesId');
    return (json['bookmarked'] as bool?) ?? false;
  }

  Future<List<WatchHistoryItem>> fetchHistory() async {
    final json = await _api.get('/api/history');
    return ((json['items'] as List<dynamic>?) ?? const [])
        .cast<Map<String, dynamic>>()
        .map<WatchHistoryItem>(WatchHistoryItem.fromJson)
        .toList();
  }

  Future<void> saveWatchProgress({
    required int episodeId,
    required double positionSeconds,
    required double durationSeconds,
    required bool completed,
  }) async {
    await _api.put(
      '/api/history/$episodeId',
      body: {
        'positionSeconds': positionSeconds,
        'durationSeconds': durationSeconds,
        'completed': completed,
      },
    );
  }

  Future<void> deleteHistoryItem(int episodeId) async {
    await _api.delete('/api/history/$episodeId');
  }

  Future<void> clearHistory() async {
    await _api.delete('/api/history');
  }

  // Unified helpers for guest (local SharedPreferences) and logged-in (cloud API)

  Future<List<SeriesSummary>> getBookmarks(bool isLoggedIn) {
    return isLoggedIn ? fetchBookmarks() : localStorage.readBookmarks();
  }

  Future<List<WatchHistoryItem>> getHistory(bool isLoggedIn) {
    return isLoggedIn ? fetchHistory() : localStorage.readHistory();
  }

  Future<bool> isGuestBookmarked(int seriesId) {
    return localStorage.isBookmarked(seriesId);
  }

  Future<WatchHistoryItem?> getGuestProgressForEpisode(int episodeId) {
    return localStorage.readProgressForEpisode(episodeId);
  }

  Future<bool> toggleBookmarkUnified({
    required bool isLoggedIn,
    required SeriesSummary series,
  }) {
    if (isLoggedIn) {
      return toggleBookmark(series.id);
    }
    return localStorage.toggleBookmark(series);
  }

  Future<void> saveProgressUnified({
    required bool isLoggedIn,
    required EpisodeDetail episode,
    required double positionSeconds,
    required double durationSeconds,
    required bool completed,
  }) async {
    if (isLoggedIn) {
      await saveWatchProgress(
        episodeId: episode.id,
        positionSeconds: positionSeconds,
        durationSeconds: durationSeconds,
        completed: completed,
      );
      return;
    }

    final pct = durationSeconds <= 0
        ? 0
        : ((positionSeconds / durationSeconds) * 100).round().clamp(0, 100);
    await localStorage.upsertHistory(
      WatchHistoryItem(
        episodeId: episode.id,
        seriesId: episode.seriesId,
        seriesSlug: episode.seriesSlug,
        seriesTitle: episode.seriesTitle,
        seriesType: episode.seriesType,
        posterUrl: episode.posterUrl,
        episodeNumber: episode.episodeNumber,
        episodeTitle: episode.title,
        positionSeconds: positionSeconds,
        durationSeconds: durationSeconds,
        progressPercent: pct,
        completed: completed,
        watchedAt: DateTime.now().toUtc().toIso8601String(),
      ),
    );
  }

  Future<void> deleteHistoryUnified({
    required bool isLoggedIn,
    required int episodeId,
  }) {
    return isLoggedIn
        ? deleteHistoryItem(episodeId)
        : localStorage.removeHistoryItem(episodeId);
  }

  Future<void> clearHistoryUnified(bool isLoggedIn) {
    return isLoggedIn ? clearHistory() : localStorage.clearHistory();
  }
}
