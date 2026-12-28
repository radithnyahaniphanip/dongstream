class Genre {
  const Genre({
    required this.id,
    required this.name,
    required this.slug,
    this.seriesCount = 0,
  });

  final int id;
  final String name;
  final String slug;
  final int seriesCount;

  factory Genre.fromJson(Map<String, dynamic> json) {
    return Genre(
      id: json['id'] as int,
      name: json['name'] as String,
      slug: json['slug'] as String,
      seriesCount: (json['seriesCount'] as num?)?.toInt() ?? 0,
    );
  }

  Map<String, dynamic> toJson() {
    return {'id': id, 'name': name, 'slug': slug, 'seriesCount': seriesCount};
  }
}

class ResumeEpisodeInfo {
  const ResumeEpisodeInfo({
    required this.episodeId,
    required this.episodeNumber,
    required this.positionSeconds,
    required this.progressPercent,
  });

  final int episodeId;
  final double episodeNumber;
  final double positionSeconds;
  final int progressPercent;

  factory ResumeEpisodeInfo.fromJson(Map<String, dynamic> json) {
    return ResumeEpisodeInfo(
      episodeId: json['episodeId'] as int,
      episodeNumber: (json['episodeNumber'] as num).toDouble(),
      positionSeconds: (json['positionSeconds'] as num?)?.toDouble() ?? 0,
      progressPercent: (json['progressPercent'] as num?)?.toInt() ?? 0,
    );
  }

  Map<String, dynamic> toJson() => {
        'episodeId': episodeId,
        'episodeNumber': episodeNumber,
        'positionSeconds': positionSeconds,
        'progressPercent': progressPercent,
      };
}

class SeriesSummary {
  const SeriesSummary({
    required this.id,
    required this.title,
    required this.slug,
    required this.synopsis,
    required this.type,
    required this.status,
    required this.releaseYear,
    required this.rating,
    required this.studio,
    required this.posterUrl,
    required this.totalEpisodes,
    required this.viewsCount,
    required this.genres,
    this.altTitle,
    this.bannerUrl,
    this.scheduleDay,
    this.scheduleTime,
    this.latestEpisodeId,
    this.latestEpisodeNumber,
    this.latestEpisodeTitle,
    this.isBookmarked = false,
    this.resumeEpisode,
  });

  final int id;
  final String title;
  final String? altTitle;
  final String slug;
  final String synopsis;
  final String type;
  final String status;
  final int releaseYear;
  final double rating;
  final String studio;
  final String posterUrl;
  final String? bannerUrl;
  final int? scheduleDay;
  final String? scheduleTime;
  final int totalEpisodes;
  final int viewsCount;
  final List<Genre> genres;
  final int? latestEpisodeId;
  final double? latestEpisodeNumber;
  final String? latestEpisodeTitle;
  final bool isBookmarked;
  final ResumeEpisodeInfo? resumeEpisode;

  factory SeriesSummary.fromJson(Map<String, dynamic> json) {
    final rawGenres = (json['genres'] as List<dynamic>?) ?? const [];
    return SeriesSummary(
      id: json['id'] as int,
      title: json['title'] as String,
      altTitle: json['altTitle'] as String?,
      slug: json['slug'] as String,
      synopsis: (json['synopsis'] as String?) ?? '',
      type: (json['type'] as String?) ?? 'donghua',
      status: (json['status'] as String?) ?? 'ongoing',
      releaseYear: (json['releaseYear'] as num?)?.toInt() ?? 2026,
      rating: (json['rating'] as num?)?.toDouble() ?? 0.0,
      studio: (json['studio'] as String?) ?? 'DongStream',
      posterUrl: (json['posterUrl'] as String?) ?? '',
      bannerUrl: json['bannerUrl'] as String?,
      scheduleDay: (json['scheduleDay'] as num?)?.toInt(),
      scheduleTime: json['scheduleTime'] as String?,
      totalEpisodes: (json['totalEpisodes'] as num?)?.toInt() ?? 0,
      viewsCount: (json['viewsCount'] as num?)?.toInt() ?? 0,
      genres: rawGenres
          .cast<Map<String, dynamic>>()
          .map<Genre>(Genre.fromJson)
          .toList(),
      latestEpisodeId: (json['latestEpisodeId'] as num?)?.toInt(),
      latestEpisodeNumber: (json['latestEpisodeNumber'] as num?)?.toDouble(),
      latestEpisodeTitle: json['latestEpisodeTitle'] as String?,
      isBookmarked: (json['isBookmarked'] as bool?) ?? false,
      resumeEpisode: json['resumeEpisode'] is Map<String, dynamic>
          ? ResumeEpisodeInfo.fromJson(
              json['resumeEpisode'] as Map<String, dynamic>,
            )
          : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'title': title,
      'altTitle': altTitle,
      'slug': slug,
      'synopsis': synopsis,
      'type': type,
      'status': status,
      'releaseYear': releaseYear,
      'rating': rating,
      'studio': studio,
      'posterUrl': posterUrl,
      'bannerUrl': bannerUrl,
      'scheduleDay': scheduleDay,
      'scheduleTime': scheduleTime,
      'totalEpisodes': totalEpisodes,
      'viewsCount': viewsCount,
      'genres': genres.map((g) => g.toJson()).toList(),
      'latestEpisodeId': latestEpisodeId,
      'latestEpisodeNumber': latestEpisodeNumber,
      'latestEpisodeTitle': latestEpisodeTitle,
      'isBookmarked': isBookmarked,
      'resumeEpisode': resumeEpisode?.toJson(),
    };
  }
}

class HeroBanner {
  const HeroBanner({
    required this.id,
    required this.title,
    required this.subtitle,
    required this.imageUrl,
    required this.ctaUrl,
    this.seriesId,
    this.seriesSlug,
    this.seriesType,
    this.seriesRating,
    this.latestEpisodeId,
    this.latestEpisodeNumber,
  });

  final int id;
  final int? seriesId;
  final String? seriesSlug;
  final String? seriesType;
  final double? seriesRating;
  final int? latestEpisodeId;
  final double? latestEpisodeNumber;
  final String title;
  final String subtitle;
  final String imageUrl;
  final String ctaUrl;

  factory HeroBanner.fromJson(Map<String, dynamic> json) {
    return HeroBanner(
      id: json['id'] as int,
      seriesId: (json['seriesId'] as num?)?.toInt(),
      seriesSlug: json['seriesSlug'] as String?,
      seriesType: json['seriesType'] as String?,
      seriesRating: (json['seriesRating'] as num?)?.toDouble(),
      latestEpisodeId: (json['latestEpisodeId'] as num?)?.toInt(),
      latestEpisodeNumber: (json['latestEpisodeNumber'] as num?)?.toDouble(),
      title: json['title'] as String,
      subtitle: (json['subtitle'] as String?) ?? '',
      imageUrl: json['imageUrl'] as String,
      ctaUrl: (json['ctaUrl'] as String?) ?? '/catalog',
    );
  }
}

class ScheduleDay {
  const ScheduleDay({
    required this.dayNumber,
    required this.dayName,
    required this.isToday,
    required this.items,
  });

  final int dayNumber;
  final String dayName;
  final bool isToday;
  final List<SeriesSummary> items;

  factory ScheduleDay.fromJson(Map<String, dynamic> json) {
    final rawItems = (json['items'] as List<dynamic>?) ?? const [];
    return ScheduleDay(
      dayNumber: json['dayNumber'] as int,
      dayName: json['dayName'] as String,
      isToday: (json['isToday'] as bool?) ?? false,
      items: rawItems
          .cast<Map<String, dynamic>>()
          .map<SeriesSummary>(SeriesSummary.fromJson)
          .toList(),
    );
  }

  /// Helper untuk mengelompokkan daftar serial menjadi 7 hari (Senin–Minggu).
  static List<ScheduleDay> groupByDay(
    List<SeriesSummary> allSeries, {
    int todayDayNumber = 1,
  }) {
    const names = {
      1: 'Senin',
      2: 'Selasa',
      3: 'Rabu',
      4: 'Kamis',
      5: 'Jumat',
      6: 'Sabtu',
      7: 'Minggu',
    };
    return List.generate(7, (index) {
      final day = index + 1;
      return ScheduleDay(
        dayNumber: day,
        dayName: names[day]!,
        isToday: day == todayDayNumber,
        items: allSeries.where((s) => s.scheduleDay == day).toList(),
      );
    });
  }
}
