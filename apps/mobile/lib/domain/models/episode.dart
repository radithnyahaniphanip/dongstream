class WatchProgress {
  const WatchProgress({
    required this.positionSeconds,
    required this.durationSeconds,
    required this.progressPercent,
    required this.completed,
    required this.watchedAt,
  });

  final double positionSeconds;
  final double durationSeconds;
  final int progressPercent;
  final bool completed;
  final String watchedAt;

  factory WatchProgress.fromJson(Map<String, dynamic> json) {
    return WatchProgress(
      positionSeconds: (json['positionSeconds'] as num?)?.toDouble() ?? 0,
      durationSeconds: (json['durationSeconds'] as num?)?.toDouble() ?? 12,
      progressPercent: (json['progressPercent'] as num?)?.toInt() ?? 0,
      completed: (json['completed'] as bool?) ?? false,
      watchedAt: (json['watchedAt'] as String?) ?? '',
    );
  }

  Map<String, dynamic> toJson() => {
        'positionSeconds': positionSeconds,
        'durationSeconds': durationSeconds,
        'progressPercent': progressPercent,
        'completed': completed,
        'watchedAt': watchedAt,
      };
}

class VideoSource {
  const VideoSource({
    required this.id,
    required this.episodeId,
    required this.serverName,
    required this.quality,
    required this.format,
    required this.url,
    required this.isDefault,
  });

  final int id;
  final int episodeId;
  final String serverName;
  final String quality;
  final String format;
  final String url;
  final bool isDefault;

  factory VideoSource.fromJson(Map<String, dynamic> json) {
    return VideoSource(
      id: json['id'] as int,
      episodeId: json['episodeId'] as int,
      serverName: json['serverName'] as String,
      quality: json['quality'] as String,
      format: (json['format'] as String?) ?? 'mp4',
      url: json['url'] as String,
      isDefault: (json['isDefault'] as bool?) ?? false,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'episodeId': episodeId,
        'serverName': serverName,
        'quality': quality,
        'format': format,
        'url': url,
        'isDefault': isDefault,
      };
}

class SubtitleTrack {
  const SubtitleTrack({
    required this.id,
    required this.episodeId,
    required this.language,
    required this.label,
    required this.url,
    required this.isDefault,
  });

  final int id;
  final int episodeId;
  final String language;
  final String label;
  final String url;
  final bool isDefault;

  factory SubtitleTrack.fromJson(Map<String, dynamic> json) {
    return SubtitleTrack(
      id: json['id'] as int,
      episodeId: json['episodeId'] as int,
      language: json['language'] as String,
      label: json['label'] as String,
      url: json['url'] as String,
      isDefault: (json['isDefault'] as bool?) ?? false,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'episodeId': episodeId,
        'language': language,
        'label': label,
        'url': url,
        'isDefault': isDefault,
      };
}

class EpisodeSummary {
  const EpisodeSummary({
    required this.id,
    required this.seriesId,
    required this.episodeNumber,
    required this.title,
    required this.durationSeconds,
    required this.releaseDate,
    required this.viewsCount,
    this.synopsis,
    this.thumbnailUrl,
    this.progress,
  });

  final int id;
  final int seriesId;
  final double episodeNumber;
  final String title;
  final String? synopsis;
  final String? thumbnailUrl;
  final int durationSeconds;
  final String releaseDate;
  final int viewsCount;
  final WatchProgress? progress;

  factory EpisodeSummary.fromJson(Map<String, dynamic> json) {
    return EpisodeSummary(
      id: json['id'] as int,
      seriesId: json['seriesId'] as int,
      episodeNumber: (json['episodeNumber'] as num).toDouble(),
      title: json['title'] as String,
      synopsis: json['synopsis'] as String?,
      thumbnailUrl: json['thumbnailUrl'] as String?,
      durationSeconds: (json['durationSeconds'] as num?)?.toInt() ?? 12,
      releaseDate: (json['releaseDate'] as String?) ?? '',
      viewsCount: (json['viewsCount'] as num?)?.toInt() ?? 0,
      progress: json['progress'] is Map<String, dynamic>
          ? WatchProgress.fromJson(json['progress'] as Map<String, dynamic>)
          : null,
    );
  }
}

class EpisodeLinkRef {
  const EpisodeLinkRef({
    required this.id,
    required this.episodeNumber,
    required this.title,
  });

  final int id;
  final double episodeNumber;
  final String title;

  factory EpisodeLinkRef.fromJson(Map<String, dynamic> json) {
    return EpisodeLinkRef(
      id: json['id'] as int,
      episodeNumber: (json['episodeNumber'] as num).toDouble(),
      title: json['title'] as String,
    );
  }
}

class EpisodeCompactItem {
  const EpisodeCompactItem({
    required this.id,
    required this.episodeNumber,
    required this.title,
    required this.durationSeconds,
    this.watched = false,
    this.completed = false,
    this.progressPercent = 0,
  });

  final int id;
  final double episodeNumber;
  final String title;
  final int durationSeconds;
  final bool watched;
  final bool completed;
  final int progressPercent;

  factory EpisodeCompactItem.fromJson(Map<String, dynamic> json) {
    return EpisodeCompactItem(
      id: json['id'] as int,
      episodeNumber: (json['episodeNumber'] as num).toDouble(),
      title: json['title'] as String,
      durationSeconds: (json['durationSeconds'] as num?)?.toInt() ?? 12,
      watched: (json['watched'] as bool?) ?? false,
      completed: (json['completed'] as bool?) ?? false,
      progressPercent: (json['progressPercent'] as num?)?.toInt() ?? 0,
    );
  }
}

class EpisodeDetail {
  const EpisodeDetail({
    required this.id,
    required this.seriesId,
    required this.seriesSlug,
    required this.seriesTitle,
    required this.seriesType,
    required this.posterUrl,
    required this.isBookmarked,
    required this.episodeNumber,
    required this.title,
    required this.durationSeconds,
    required this.sources,
    required this.subtitles,
    this.synopsis,
    this.prevEpisode,
    this.nextEpisode,
    this.allEpisodes = const [],
    this.watchProgress,
  });

  final int id;
  final int seriesId;
  final String seriesSlug;
  final String seriesTitle;
  final String seriesType;
  final String posterUrl;
  final bool isBookmarked;
  final double episodeNumber;
  final String title;
  final String? synopsis;
  final int durationSeconds;
  final List<VideoSource> sources;
  final List<SubtitleTrack> subtitles;
  final EpisodeLinkRef? prevEpisode;
  final EpisodeLinkRef? nextEpisode;
  final List<EpisodeCompactItem> allEpisodes;
  final WatchProgress? watchProgress;

  factory EpisodeDetail.fromJson(Map<String, dynamic> json) {
    final series = json['series'] as Map<String, dynamic>;
    final rawSources = (json['sources'] as List<dynamic>?) ?? const [];
    final rawSubs = (json['subtitles'] as List<dynamic>?) ?? const [];
    final rawAllEps = (json['allEpisodes'] as List<dynamic>?) ?? const [];
    return EpisodeDetail(
      id: json['id'] as int,
      seriesId: series['id'] as int,
      seriesSlug: series['slug'] as String,
      seriesTitle: series['title'] as String,
      seriesType: (series['type'] as String?) ?? 'donghua',
      posterUrl: (series['posterUrl'] as String?) ?? '',
      isBookmarked: (series['isBookmarked'] as bool?) ?? false,
      episodeNumber: (json['episodeNumber'] as num).toDouble(),
      title: json['title'] as String,
      synopsis: json['synopsis'] as String?,
      durationSeconds: (json['durationSeconds'] as num?)?.toInt() ?? 12,
      sources: rawSources
          .cast<Map<String, dynamic>>()
          .map<VideoSource>(VideoSource.fromJson)
          .toList(),
      subtitles: rawSubs
          .cast<Map<String, dynamic>>()
          .map<SubtitleTrack>(SubtitleTrack.fromJson)
          .toList(),
      prevEpisode: json['prevEpisode'] is Map<String, dynamic>
          ? EpisodeLinkRef.fromJson(json['prevEpisode'] as Map<String, dynamic>)
          : null,
      nextEpisode: json['nextEpisode'] is Map<String, dynamic>
          ? EpisodeLinkRef.fromJson(json['nextEpisode'] as Map<String, dynamic>)
          : null,
      allEpisodes: rawAllEps
          .cast<Map<String, dynamic>>()
          .map<EpisodeCompactItem>(EpisodeCompactItem.fromJson)
          .toList(),
      watchProgress: json['watchProgress'] is Map<String, dynamic>
          ? WatchProgress.fromJson(
              json['watchProgress'] as Map<String, dynamic>,
            )
          : null,
    );
  }
}

class LatestEpisodeItem {
  const LatestEpisodeItem({
    required this.episodeId,
    required this.episodeNumber,
    required this.episodeTitle,
    required this.seriesId,
    required this.seriesSlug,
    required this.seriesTitle,
    required this.seriesType,
    required this.posterUrl,
    required this.rating,
  });

  final int episodeId;
  final double episodeNumber;
  final String episodeTitle;
  final int seriesId;
  final String seriesSlug;
  final String seriesTitle;
  final String seriesType;
  final String posterUrl;
  final double rating;

  factory LatestEpisodeItem.fromJson(Map<String, dynamic> json) {
    return LatestEpisodeItem(
      episodeId: json['episodeId'] as int,
      episodeNumber: (json['episodeNumber'] as num).toDouble(),
      episodeTitle: json['episodeTitle'] as String,
      seriesId: json['seriesId'] as int,
      seriesSlug: json['seriesSlug'] as String,
      seriesTitle: json['seriesTitle'] as String,
      seriesType: (json['seriesType'] as String?) ?? 'donghua',
      posterUrl: (json['posterUrl'] as String?) ?? '',
      rating: (json['rating'] as num?)?.toDouble() ?? 0.0,
    );
  }
}

class WatchHistoryItem {
  const WatchHistoryItem({
    required this.episodeId,
    required this.seriesId,
    required this.seriesSlug,
    required this.seriesTitle,
    required this.seriesType,
    required this.posterUrl,
    required this.episodeNumber,
    required this.episodeTitle,
    required this.positionSeconds,
    required this.durationSeconds,
    required this.progressPercent,
    required this.completed,
    required this.watchedAt,
  });

  final int episodeId;
  final int seriesId;
  final String seriesSlug;
  final String seriesTitle;
  final String seriesType;
  final String posterUrl;
  final double episodeNumber;
  final String episodeTitle;
  final double positionSeconds;
  final double durationSeconds;
  final int progressPercent;
  final bool completed;
  final String watchedAt;

  factory WatchHistoryItem.fromJson(Map<String, dynamic> json) {
    return WatchHistoryItem(
      episodeId: json['episodeId'] as int,
      seriesId: json['seriesId'] as int,
      seriesSlug: json['seriesSlug'] as String,
      seriesTitle: json['seriesTitle'] as String,
      seriesType: (json['seriesType'] as String?) ?? 'donghua',
      posterUrl: (json['posterUrl'] as String?) ?? '',
      episodeNumber: (json['episodeNumber'] as num).toDouble(),
      episodeTitle: json['episodeTitle'] as String,
      positionSeconds: (json['positionSeconds'] as num?)?.toDouble() ?? 0,
      durationSeconds: (json['durationSeconds'] as num?)?.toDouble() ?? 12,
      progressPercent: (json['progressPercent'] as num?)?.toInt() ?? 0,
      completed: (json['completed'] as bool?) ?? false,
      watchedAt: (json['watchedAt'] as String?) ?? '',
    );
  }

  Map<String, dynamic> toJson() => {
        'episodeId': episodeId,
        'seriesId': seriesId,
        'seriesSlug': seriesSlug,
        'seriesTitle': seriesTitle,
        'seriesType': seriesType,
        'posterUrl': posterUrl,
        'episodeNumber': episodeNumber,
        'episodeTitle': episodeTitle,
        'positionSeconds': positionSeconds,
        'durationSeconds': durationSeconds,
        'progressPercent': progressPercent,
        'completed': completed,
        'watchedAt': watchedAt,
      };
}
