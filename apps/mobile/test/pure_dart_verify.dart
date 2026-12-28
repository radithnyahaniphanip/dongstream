import '../lib/core/utils/vtt_parser.dart';
import '../lib/domain/models/episode.dart';
import '../lib/domain/models/series.dart';
import '../lib/domain/models/user.dart';

void _expect(bool condition, String message) {
  if (!condition) {
    throw StateError('Assertion failed: $message');
  }
}

void main() {
  var passed = 0;

  void check(String name, void Function() fn) {
    fn();
    passed += 1;
    print('  [PASS] $name');
  }

  print('Running DongStream pure-Dart verification tests...');

  check('VttParser parses WebVTT cues and resolves active timestamp', () {
    const sampleVtt = '''WEBVTT

00:00.500 --> 00:03.200
Langit sembilan pedang mulai membara!

00:03.500 --> 00:06.000
<i>"Segel kuno telah terbuka."</i>
''';
    final cues = VttParser.parse(sampleVtt);
    _expect(cues.length == 2, 'Expected 2 VTT cues, got ${cues.length}');
    _expect(
      VttParser.activeTextAt(cues, const Duration(seconds: 2)) ==
          'Langit sembilan pedang mulai membara!',
      'Unexpected cue at 2s',
    );
    _expect(
      VttParser.activeTextAt(cues, const Duration(seconds: 4)) ==
          '"Segel kuno telah terbuka."',
      'HTML italic tags should be stripped cleanly',
    );
    _expect(
      VttParser.activeTextAt(cues, const Duration(seconds: 10)) == null,
      'Expected null cue outside time range',
    );
  });

  check('VttParser parses SRT cues with comma decimal timestamps', () {
    const sampleSrt = '''1
00:00:01,250 --> 00:00:04,500
Halo dari subtitle format SRT!

2
00:00:05,000 --> 00:00:08,000
Pertarungan dimulai.
''';
    final cues = VttParser.parse(sampleSrt);
    _expect(cues.length == 2, 'Expected 2 SRT cues');
    _expect(
      cues.first.start == const Duration(seconds: 1, milliseconds: 250),
      'Start millisecond parsing mismatch',
    );
    _expect(
      VttParser.formatDuration(const Duration(seconds: 125)) == '02:05',
      'Duration formatting mismatch',
    );
    _expect(
      VttParser.formatDuration(
            const Duration(hours: 1, minutes: 2, seconds: 5),
          ) ==
          '1:02:05',
      'Hour duration formatting mismatch',
    );
  });

  check('SeriesSummary.fromJson / toJson roundtrip & schedule grouping', () {
    final json = <String, dynamic>{
      'id': 1,
      'title': 'Langit Sembilan Pedang',
      'altTitle': 'Jiu Tian Jian Di',
      'slug': 'langit-sembilan-pedang',
      'synopsis': 'Pendekar muda membangkitkan sembilan pedang.',
      'type': 'donghua',
      'status': 'ongoing',
      'releaseYear': 2026,
      'rating': 9.4,
      'studio': 'Jade Peak Animation',
      'posterUrl': '/assets/posters/poster_nine_heavens.jpg',
      'bannerUrl': '/assets/posters/banner_nine_heavens.jpg',
      'scheduleDay': 1,
      'scheduleTime': '10:00 WIB',
      'totalEpisodes': 4,
      'viewsCount': 284500,
      'genres': [
        {'id': 1, 'name': 'Action', 'slug': 'action'},
        {'id': 2, 'name': 'Cultivation', 'slug': 'cultivation'},
      ],
      'latestEpisodeId': 4,
      'latestEpisodeNumber': 4,
      'latestEpisodeTitle': 'Gema Pedang Sembilan Langit',
      'isBookmarked': true,
      'resumeEpisode': {
        'episodeId': 1,
        'episodeNumber': 1,
        'positionSeconds': 4.2,
        'progressPercent': 35,
      },
    };

    final model = SeriesSummary.fromJson(json);
    _expect(model.genres.length == 2, 'Genres length mismatch');
    _expect(model.isBookmarked, 'Bookmark flag mismatch');
    _expect(model.resumeEpisode?.progressPercent == 35, 'Resume % mismatch');

    final reEncoded = model.toJson();
    _expect(
      reEncoded['slug'] == 'langit-sembilan-pedang',
      'Roundtrip slug mismatch',
    );

    final days = ScheduleDay.groupByDay([model], todayDayNumber: 1);
    _expect(days.length == 7, 'Schedule must contain 7 days');
    _expect(
      days[0].dayName == 'Senin' && days[0].isToday,
      'Day 1 should be Senin today',
    );
    _expect(days[0].items.length == 1, 'Expected 1 series on Senin');
    _expect(
      days[6].dayName == 'Minggu' && days[6].items.isEmpty,
      'Minggu should be empty',
    );
  });

  check('EpisodeDetail.fromJson parses sources, subtitles & progress', () {
    final json = <String, dynamic>{
      'id': 1,
      'episodeNumber': 1,
      'title': 'Segel Pedang Pertama',
      'synopsis': 'Episode perdana.',
      'durationSeconds': 12,
      'series': {
        'id': 1,
        'slug': 'langit-sembilan-pedang',
        'title': 'Langit Sembilan Pedang',
        'type': 'donghua',
        'posterUrl': '/assets/posters/poster_nine_heavens.jpg',
        'isBookmarked': false,
      },
      'sources': [
        {
          'id': 10,
          'episodeId': 1,
          'serverName': 'Server ID-1 (Fast CDN)',
          'quality': '720p',
          'format': 'mp4',
          'url': '/api/media/demo_donghua_720p.mp4',
          'isDefault': true,
        },
        {
          'id': 11,
          'episodeId': 1,
          'serverName': 'Server HLS Adaptif',
          'quality': 'auto',
          'format': 'hls',
          'url': '/api/media/demo_donghua_hls/master.m3u8',
          'isDefault': false,
        },
      ],
      'subtitles': [
        {
          'id': 20,
          'episodeId': 1,
          'language': 'id',
          'label': 'Indonesia (Sub Indo)',
          'url': '/api/media/subs/demo_donghua_id.vtt',
          'isDefault': true,
        },
      ],
      'nextEpisode': {'id': 2, 'episodeNumber': 2, 'title': 'Sumpah'},
      'watchProgress': {
        'positionSeconds': 4.5,
        'durationSeconds': 12,
        'progressPercent': 38,
        'completed': false,
        'watchedAt': '2026-12-28T10:00:00Z',
      },
    };

    final detail = EpisodeDetail.fromJson(json);
    _expect(detail.sources.length == 2, 'Expected 2 video sources');
    _expect(detail.subtitles.length == 1, 'Expected 1 subtitle track');
    _expect(detail.nextEpisode?.id == 2, 'Next episode link mismatch');
    _expect(
      detail.watchProgress?.progressPercent == 38,
      'Watch progress mismatch',
    );
  });

  check('AppUser.fromJson / toJson roundtrip & admin flag', () {
    final admin = AppUser.fromJson({
      'id': 1,
      'username': 'admin',
      'email': 'admin@dongstream.id',
      'displayName': 'Administrator',
      'avatarColor': '#E53935',
      'role': 'admin',
      'isActive': true,
      'createdAt': '2026-12-28T00:00:00Z',
    });
    _expect(admin.isAdmin, 'Admin role helper should return true');
    _expect(
      admin.toJson()['email'] == 'admin@dongstream.id',
      'Email roundtrip failed',
    );
  });

  check('EpisodeDetail.allEpisodes and WatchHistoryItem.toJson roundtrip', () {
    final epDetail = EpisodeDetail.fromJson({
      'id': 10,
      'episodeNumber': 1,
      'title': 'Awal Perjalanan',
      'durationSeconds': 12,
      'series': {
        'id': 2,
        'slug': 'kaisar-api-abadi',
        'title': 'Kaisar Api Abadi',
        'type': 'donghua',
        'posterUrl': '/assets/posters/poster_flame_emperor.jpg',
        'isBookmarked': true,
      },
      'sources': [],
      'subtitles': [],
      'allEpisodes': [
        {
          'id': 10,
          'episodeNumber': 1,
          'title': 'Awal Perjalanan',
          'durationSeconds': 12,
          'watched': true,
          'completed': false,
          'progressPercent': 40,
        },
        {
          'id': 11,
          'episodeNumber': 2,
          'title': 'Api Kedua',
          'durationSeconds': 12,
          'watched': false,
          'completed': false,
          'progressPercent': 0,
        },
      ],
    });
    _expect(epDetail.allEpisodes.length == 2, 'Expected 2 compact episodes');
    _expect(
      epDetail.allEpisodes.first.progressPercent == 40,
      'Compact episode progress mismatch',
    );

    const hist = WatchHistoryItem(
      episodeId: 10,
      seriesId: 2,
      seriesSlug: 'kaisar-api-abadi',
      seriesTitle: 'Kaisar Api Abadi',
      seriesType: 'donghua',
      posterUrl: '/assets/posters/poster_flame_emperor.jpg',
      episodeNumber: 1,
      episodeTitle: 'Awal Perjalanan',
      positionSeconds: 4.8,
      durationSeconds: 12,
      progressPercent: 40,
      completed: false,
      watchedAt: '2026-12-28T10:00:00Z',
    );
    final decoded = WatchHistoryItem.fromJson(hist.toJson());
    _expect(
      decoded.episodeId == 10 && decoded.progressPercent == 40,
      'WatchHistoryItem roundtrip mismatch',
    );
  });

  print('All $passed pure-Dart verification checks passed!');
}
