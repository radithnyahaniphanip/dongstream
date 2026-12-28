import '../../domain/models/episode.dart';
import '../../domain/models/series.dart';
import '../services/api_client.dart';

class HomeFeedData {
  const HomeFeedData({
    required this.banners,
    required this.continueWatching,
    required this.latestEpisodes,
    required this.popularDonghua,
    required this.popularAnime,
    required this.genres,
    required this.todayDayNumber,
  });

  final List<HeroBanner> banners;
  final List<WatchHistoryItem> continueWatching;
  final List<LatestEpisodeItem> latestEpisodes;
  final List<SeriesSummary> popularDonghua;
  final List<SeriesSummary> popularAnime;
  final List<Genre> genres;
  final int todayDayNumber;
}

class SeriesDetailData {
  const SeriesDetailData({
    required this.series,
    required this.episodes,
    required this.related,
  });

  final SeriesSummary series;
  final List<EpisodeSummary> episodes;
  final List<SeriesSummary> related;
}

class CatalogRepository {
  CatalogRepository({required ApiClient apiClient}) : _api = apiClient;

  final ApiClient _api;

  Future<HomeFeedData> fetchHome() async {
    final json = await _api.get('/api/home');
    return HomeFeedData(
      banners: ((json['banners'] as List<dynamic>?) ?? const [])
          .cast<Map<String, dynamic>>()
          .map<HeroBanner>(HeroBanner.fromJson)
          .toList(),
      continueWatching:
          ((json['continueWatching'] as List<dynamic>?) ?? const [])
              .cast<Map<String, dynamic>>()
              .map<WatchHistoryItem>(WatchHistoryItem.fromJson)
              .toList(),
      latestEpisodes: ((json['latestEpisodes'] as List<dynamic>?) ?? const [])
          .cast<Map<String, dynamic>>()
          .map<LatestEpisodeItem>(LatestEpisodeItem.fromJson)
          .toList(),
      popularDonghua: ((json['popularDonghua'] as List<dynamic>?) ?? const [])
          .cast<Map<String, dynamic>>()
          .map<SeriesSummary>(SeriesSummary.fromJson)
          .toList(),
      popularAnime: ((json['popularAnime'] as List<dynamic>?) ?? const [])
          .cast<Map<String, dynamic>>()
          .map<SeriesSummary>(SeriesSummary.fromJson)
          .toList(),
      genres: ((json['genres'] as List<dynamic>?) ?? const [])
          .cast<Map<String, dynamic>>()
          .map<Genre>(Genre.fromJson)
          .toList(),
      todayDayNumber: (json['todayDayNumber'] as num?)?.toInt() ?? 1,
    );
  }

  Future<List<SeriesSummary>> searchSeries({
    String query = '',
    String type = '',
    String status = '',
    String genre = '',
    String sort = 'latest',
  }) async {
    final params = <String, String>{'sort': sort};
    if (query.isNotEmpty) params['q'] = query;
    if (type.isNotEmpty) params['type'] = type;
    if (status.isNotEmpty) params['status'] = status;
    if (genre.isNotEmpty) params['genre'] = genre;

    final json = await _api.get('/api/series', query: params);
    return ((json['items'] as List<dynamic>?) ?? const [])
        .cast<Map<String, dynamic>>()
        .map<SeriesSummary>(SeriesSummary.fromJson)
        .toList();
  }

  Future<List<Genre>> fetchGenres() async {
    final json = await _api.get('/api/genres');
    return ((json['genres'] as List<dynamic>?) ?? const [])
        .cast<Map<String, dynamic>>()
        .map<Genre>(Genre.fromJson)
        .toList();
  }

  Future<List<ScheduleDay>> fetchSchedule() async {
    final json = await _api.get('/api/schedule');
    return ((json['days'] as List<dynamic>?) ?? const [])
        .cast<Map<String, dynamic>>()
        .map<ScheduleDay>(ScheduleDay.fromJson)
        .toList();
  }

  Future<SeriesDetailData> fetchSeriesDetail(String slug) async {
    final json = await _api.get('/api/series/$slug');
    return SeriesDetailData(
      series: SeriesSummary.fromJson(json['series'] as Map<String, dynamic>),
      episodes: ((json['episodes'] as List<dynamic>?) ?? const [])
          .cast<Map<String, dynamic>>()
          .map<EpisodeSummary>(EpisodeSummary.fromJson)
          .toList(),
      related: ((json['related'] as List<dynamic>?) ?? const [])
          .cast<Map<String, dynamic>>()
          .map<SeriesSummary>(SeriesSummary.fromJson)
          .toList(),
    );
  }

  Future<EpisodeDetail> fetchEpisodeDetail(int episodeId) async {
    final json = await _api.get('/api/episodes/$episodeId');
    return EpisodeDetail.fromJson(json['episode'] as Map<String, dynamic>);
  }

  Future<String> fetchSubtitleRaw(String url) => _api.fetchText(url);
}
