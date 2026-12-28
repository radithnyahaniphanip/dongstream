import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

import '../../domain/models/episode.dart';
import '../../domain/models/series.dart';

class LocalLibraryStorage {
  static const String _bookmarksKey = 'dongstream_guest_bookmarks';
  static const String _historyKey = 'dongstream_guest_history';
  static const int _maxHistoryItems = 60;

  Future<List<SeriesSummary>> readBookmarks() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_bookmarksKey);
    if (raw == null || raw.isEmpty) return const [];
    try {
      final decoded = jsonDecode(raw) as List<dynamic>;
      return decoded
          .cast<Map<String, dynamic>>()
          .map<SeriesSummary>(SeriesSummary.fromJson)
          .toList();
    } catch (_) {
      return const [];
    }
  }

  Future<bool> isBookmarked(int seriesId) async {
    final items = await readBookmarks();
    return items.any((s) => s.id == seriesId);
  }

  Future<bool> toggleBookmark(SeriesSummary series) async {
    final items = List<SeriesSummary>.from(await readBookmarks());
    final existingIdx = items.indexWhere((s) => s.id == series.id);
    bool nowBookmarked;
    if (existingIdx >= 0) {
      items.removeAt(existingIdx);
      nowBookmarked = false;
    } else {
      items.insert(0, series);
      nowBookmarked = true;
    }
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      _bookmarksKey,
      jsonEncode(items.map((e) => e.toJson()).toList()),
    );
    return nowBookmarked;
  }

  Future<List<WatchHistoryItem>> readHistory() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_historyKey);
    if (raw == null || raw.isEmpty) return const [];
    try {
      final decoded = jsonDecode(raw) as List<dynamic>;
      return decoded
          .cast<Map<String, dynamic>>()
          .map<WatchHistoryItem>(WatchHistoryItem.fromJson)
          .toList();
    } catch (_) {
      return const [];
    }
  }

  Future<WatchHistoryItem?> readProgressForEpisode(int episodeId) async {
    final items = await readHistory();
    for (final item in items) {
      if (item.episodeId == episodeId) return item;
    }
    return null;
  }

  Future<void> upsertHistory(WatchHistoryItem item) async {
    final items = List<WatchHistoryItem>.from(await readHistory());
    items.removeWhere((h) => h.episodeId == item.episodeId);
    items.insert(0, item);
    if (items.length > _maxHistoryItems) {
      items.removeRange(_maxHistoryItems, items.length);
    }
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      _historyKey,
      jsonEncode(items.map((e) => e.toJson()).toList()),
    );
  }

  Future<void> removeHistoryItem(int episodeId) async {
    final items = List<WatchHistoryItem>.from(await readHistory());
    items.removeWhere((h) => h.episodeId == episodeId);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      _historyKey,
      jsonEncode(items.map((e) => e.toJson()).toList()),
    );
  }

  Future<void> clearHistory() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_historyKey);
  }
}
