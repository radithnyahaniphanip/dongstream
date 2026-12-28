import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:video_player/video_player.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import '../../../../core/config/app_config.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/vtt_parser.dart';
import '../../../../data/repositories/auth_repository.dart';
import '../../../../data/repositories/catalog_repository.dart';
import '../../../../data/repositories/library_repository.dart';
import '../../../../domain/models/episode.dart';
import '../../../../domain/models/series.dart';
import '../../../core/widgets/shared_widgets.dart';

class PlayerView extends StatefulWidget {
  const PlayerView({
    super.key,
    required this.episodeId,
    required this.catalogRepository,
    required this.libraryRepository,
    required this.authRepository,
  });

  final int episodeId;
  final CatalogRepository catalogRepository;
  final LibraryRepository libraryRepository;
  final AuthRepository authRepository;

  @override
  State<PlayerView> createState() => _PlayerViewState();
}

class _PlayerViewState extends State<PlayerView> {
  EpisodeDetail? _episode;
  VideoPlayerController? _controller;
  VideoSource? _activeSource;
  SubtitleTrack? _activeSub;
  List<SubtitleCue> _cues = const [];
  String? _currentCueText;
  double _subtitleFontSize = 13.5;
  double _speed = 1.0;
  bool _fullscreen = false;
  bool _locked = false;
  bool _showControls = true;
  bool _autoNext = true;
  bool _bookmarked = false;
  bool _loading = true;
  String? _error;
  final Set<int> _failedSourceIds = {};
  Timer? _syncTimer;
  Timer? _autoNextTimer;
  int _autoNextCountdown = 0;
  bool _autoNextTriggeredForCurrent = false;

  @override
  void initState() {
    super.initState();
    WakelockPlus.enable();
    _loadEpisode();
  }

  @override
  void dispose() {
    _syncTimer?.cancel();
    _autoNextTimer?.cancel();
    _syncProgress(force: true);
    _controller?.removeListener(_onVideoTick);
    _controller?.dispose();
    _exitFullscreen();
    WakelockPlus.disable();
    super.dispose();
  }

  Future<void> _loadEpisode() async {
    _autoNextTimer?.cancel();
    _autoNextCountdown = 0;
    _autoNextTriggeredForCurrent = false;
    _failedSourceIds.clear();

    if (!mounted) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final ep = await widget.catalogRepository.fetchEpisodeDetail(
        widget.episodeId,
      );
      _episode = ep;
      final isLoggedIn = widget.authRepository.currentUser != null;

      bool bm = ep.isBookmarked;
      double resumeSec = 0.0;
      if (isLoggedIn) {
        if (ep.watchProgress != null && !ep.watchProgress!.completed) {
          resumeSec = ep.watchProgress!.positionSeconds;
        }
      } else {
        bm = await widget.libraryRepository.isGuestBookmarked(ep.seriesId);
        final guestProg = await widget.libraryRepository
            .getGuestProgressForEpisode(ep.id);
        if (guestProg != null && !guestProg.completed) {
          resumeSec = guestProg.positionSeconds;
        }
      }
      _bookmarked = bm;

      if (ep.sources.isEmpty) {
        throw StateError('Belum ada sumber video langsung untuk episode ini.');
      }

      final defaultSrc = ep.sources.firstWhere(
        (s) => s.isDefault,
        orElse: () => ep.sources.firstWhere(
          (s) => s.format == 'mp4',
          orElse: () => ep.sources.first,
        ),
      );
      final defaultSub = ep.subtitles.isEmpty
          ? null
          : ep.subtitles.firstWhere(
              (s) => s.isDefault,
              orElse: () => ep.subtitles.first,
            );
      _activeSub = defaultSub;
      if (defaultSub != null) {
        await _loadSubtitles(defaultSub);
      }
      await _initVideoSourceWithFallback(
        defaultSrc,
        seekTo: Duration(seconds: resumeSec.toInt()),
      );
      _syncTimer?.cancel();
      _syncTimer = Timer.periodic(
        const Duration(seconds: 5),
        (_) => _syncProgress(),
      );
    } catch (e) {
      if (mounted) setState(() => _error = 'Gagal memuat video: $e');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _loadSubtitles(SubtitleTrack? track) async {
    _activeSub = track;
    if (track == null) {
      if (mounted) {
        setState(() {
          _cues = const [];
          _currentCueText = null;
        });
      }
      return;
    }
    try {
      final raw = await widget.catalogRepository.fetchSubtitleRaw(track.url);
      if (mounted) {
        setState(() {
          _cues = VttParser.parse(raw);
        });
      }
    } catch (_) {
      // Abaikan kegagalan load subtitle agar video tetap berjalan
    }
  }

  Future<void> _initVideoSourceWithFallback(
    VideoSource initialSource, {
    Duration seekTo = Duration.zero,
  }) async {
    final ep = _episode;
    if (ep == null) return;

    final candidates = <VideoSource>[initialSource];
    for (final s in ep.sources) {
      if (s.id != initialSource.id && !_failedSourceIds.contains(s.id)) {
        candidates.add(s);
      }
    }
    // Utamakan MP4 fallback langsung di dalam ExoPlayer
    candidates.sort((a, b) {
      if (a.id == initialSource.id) return -1;
      if (b.id == initialSource.id) return 1;
      if (a.format == 'mp4' && b.format != 'mp4') return -1;
      if (a.format != 'mp4' && b.format == 'mp4') return 1;
      return 0;
    });

    Object? lastError;
    for (var i = 0; i < candidates.length; i++) {
      final src = candidates[i];
      try {
        await _initVideoSource(src, seekTo: seekTo);
        if (i > 0 && mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                'Beralih otomatis ke ${src.serverName} (${src.quality.toUpperCase()}) di dalam player.',
              ),
            ),
          );
        }
        return;
      } catch (e) {
        _failedSourceIds.add(src.id);
        lastError = e;
      }
    }
    throw lastError ?? StateError('Semua server video gagal dimuat.');
  }

  Future<void> _initVideoSource(
    VideoSource source, {
    Duration seekTo = Duration.zero,
  }) async {
    final oldController = _controller;
    final wasPlaying = oldController?.value.isPlaying ?? true;

    final next = VideoPlayerController.networkUrl(
      Uri.parse(AppConfig.resolveUrl(source.url)),
    );
    try {
      await next.initialize();
      await next.setPlaybackSpeed(_speed);
      if (seekTo > Duration.zero && seekTo < next.value.duration) {
        await next.seekTo(seekTo);
      }
      next.addListener(_onVideoTick);
      if (wasPlaying) {
        await next.play();
      }
    } catch (e) {
      await next.dispose();
      rethrow;
    }

    if (mounted) {
      setState(() {
        _activeSource = source;
        _controller = next;
        _autoNextTriggeredForCurrent = false;
      });
    } else {
      await next.dispose();
      return;
    }
    oldController?.removeListener(_onVideoTick);
    await oldController?.dispose();
  }

  void _onVideoTick() {
    final c = _controller;
    final ep = _episode;
    if (c == null || !mounted) return;

    final val = c.value;
    if (_autoNext &&
        !_autoNextTriggeredForCurrent &&
        ep?.nextEpisode != null &&
        val.isInitialized &&
        val.duration > Duration.zero &&
        val.position >= val.duration - const Duration(milliseconds: 250) &&
        !val.isPlaying) {
      _autoNextTriggeredForCurrent = true;
      _startAutoNextCountdown();
    }

    final text = VttParser.activeTextAt(_cues, val.position);
    if (text != _currentCueText) {
      setState(() => _currentCueText = text);
    } else {
      setState(() {});
    }
  }

  void _startAutoNextCountdown() {
    _autoNextTimer?.cancel();
    if (!mounted) return;
    setState(() => _autoNextCountdown = 3);
    _autoNextTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      if (_autoNextCountdown <= 1) {
        timer.cancel();
        final nextId = _episode?.nextEpisode?.id;
        setState(() => _autoNextCountdown = 0);
        if (nextId != null) {
          context.pushReplacement('/watch/$nextId');
        }
      } else {
        setState(() => _autoNextCountdown -= 1);
      }
    });
  }

  void _cancelAutoNextCountdown() {
    _autoNextTimer?.cancel();
    if (mounted) setState(() => _autoNextCountdown = 0);
  }

  void _seekRelative(int seconds) {
    final c = _controller;
    if (c == null || !c.value.isInitialized) return;
    final target = c.value.position + Duration(seconds: seconds);
    final clamped = target < Duration.zero
        ? Duration.zero
        : (target > c.value.duration ? c.value.duration : target);
    c.seekTo(clamped);
  }

  void _syncProgress({bool force = false}) {
    final c = _controller;
    final ep = _episode;
    if (c == null || ep == null || !c.value.isInitialized) {
      return;
    }
    final pos = c.value.position.inMilliseconds / 1000.0;
    final dur = c.value.duration.inMilliseconds / 1000.0;
    if (dur <= 0 || (!force && pos < 1)) return;
    widget.libraryRepository
        .saveProgressUnified(
          isLoggedIn: widget.authRepository.currentUser != null,
          episode: ep,
          positionSeconds: pos,
          durationSeconds: dur,
          completed: pos / dur >= 0.9,
        )
        .catchError((_) {});
  }

  Future<void> _toggleBookmark() async {
    final ep = _episode;
    if (ep == null) return;
    final isLoggedIn = widget.authRepository.currentUser != null;
    final stub = SeriesSummary(
      id: ep.seriesId,
      title: ep.seriesTitle,
      slug: ep.seriesSlug,
      synopsis: ep.synopsis ?? '',
      type: ep.seriesType,
      status: 'ongoing',
      releaseYear: 2026,
      rating: 0.0,
      studio: 'DongStream',
      posterUrl: ep.posterUrl,
      totalEpisodes: ep.allEpisodes.length,
      viewsCount: 0,
      genres: const [],
      latestEpisodeId: ep.id,
      latestEpisodeNumber: ep.episodeNumber,
      latestEpisodeTitle: ep.title,
    );
    try {
      final state = await widget.libraryRepository.toggleBookmarkUnified(
        isLoggedIn: isLoggedIn,
        series: stub,
      );
      if (mounted) {
        setState(() => _bookmarked = state);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              state ? 'Disimpan ke Bookmark.' : 'Dihapus dari Bookmark.',
            ),
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('Gagal: $e')));
      }
    }
  }

  void _toggleFullscreen() {
    setState(() => _fullscreen = !_fullscreen);
    if (_fullscreen) {
      SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
      SystemChrome.setPreferredOrientations([
        DeviceOrientation.landscapeLeft,
        DeviceOrientation.landscapeRight,
      ]);
    } else {
      _exitFullscreen();
    }
  }

  void _exitFullscreen() {
    SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
    SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp]);
  }

  void _showQualitySheet() {
    final ep = _episode;
    if (ep == null) return;
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: AppTheme.bgSurface,
      builder: (ctx) => ListView(
        shrinkWrap: true,
        children: [
          const ListTile(
            title: Text(
              'Pilih Server & Resolusi (Native Stream)',
              style: TextStyle(fontWeight: FontWeight.w800),
            ),
          ),
          for (final src in ep.sources)
            ListTile(
              leading: Icon(
                _activeSource?.id == src.id
                    ? Icons.check_circle
                    : Icons.play_circle_outline,
                color: _activeSource?.id == src.id
                    ? AppTheme.accent
                    : AppTheme.textMuted,
              ),
              title: Text(
                '${src.quality.toUpperCase()} (${src.format.toUpperCase()})',
              ),
              subtitle: Text(src.serverName),
              onTap: () {
                Navigator.pop(ctx);
                final pos = _controller?.value.position ?? Duration.zero;
                _initVideoSourceWithFallback(src, seekTo: pos).catchError((e) {
                  if (mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text('Gagal pindah server: $e')),
                    );
                  }
                });
              },
            ),
        ],
      ),
    );
  }

  void _showSubtitleSheet() {
    final ep = _episode;
    if (ep == null) return;
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: AppTheme.bgSurface,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) => ListView(
          shrinkWrap: true,
          children: [
            const ListTile(
              title: Text(
                'Subtitle & Ukuran Teks',
                style: TextStyle(fontWeight: FontWeight.w800),
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
              child: Row(
                children: [
                  const Text(
                    'Ukuran: ',
                    style: TextStyle(color: AppTheme.textSecondary),
                  ),
                  const SizedBox(width: 8),
                  for (final entry in const [
                    ('Kecil', 11.5),
                    ('Sedang', 13.5),
                    ('Besar', 16.5),
                  ])
                    Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: ChoiceChip(
                        label: Text(entry.$1),
                        selected: _subtitleFontSize == entry.$2,
                        selectedColor: AppTheme.accent,
                        onSelected: (_) {
                          setState(() => _subtitleFontSize = entry.$2);
                          setSheetState(() {});
                        },
                      ),
                    ),
                ],
              ),
            ),
            const Divider(),
            ListTile(
              leading: Icon(
                _activeSub == null ? Icons.check_circle : Icons.subtitles_off,
                color: _activeSub == null
                    ? AppTheme.accent
                    : AppTheme.textMuted,
              ),
              title: const Text('Matikan Subtitle'),
              onTap: () {
                Navigator.pop(ctx);
                _loadSubtitles(null);
              },
            ),
            for (final sub in ep.subtitles)
              ListTile(
                leading: Icon(
                  _activeSub?.id == sub.id
                      ? Icons.check_circle
                      : Icons.subtitles,
                  color: _activeSub?.id == sub.id
                      ? AppTheme.accent
                      : AppTheme.textMuted,
                ),
                title: Text(sub.label),
                onTap: () {
                  Navigator.pop(ctx);
                  _loadSubtitles(sub);
                },
              ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Scaffold(
        backgroundColor: Colors.black,
        body: Center(child: CircularProgressIndicator()),
      );
    }
    if (_error != null || _episode == null) {
      return Scaffold(
        appBar: AppBar(),
        body: AsyncErrorView(message: _error ?? 'Error', onRetry: _loadEpisode),
      );
    }

    final ep = _episode!;
    final c = _controller;

    final playerBox = GestureDetector(
      onTap: () {
        if (_locked) return;
        setState(() => _showControls = !_showControls);
      },
      child: AspectRatio(
        aspectRatio: 16 / 9,
        child: Container(
          color: Colors.black,
          child: Stack(
            alignment: Alignment.center,
            children: [
              if (c != null && c.value.isInitialized) VideoPlayer(c),
              if (_currentCueText != null)
                Positioned(
                  left: 16,
                  right: 16,
                  bottom: (_showControls && !_locked) ? 60 : 18,
                  child: Center(
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: Colors.black.withValues(alpha: 0.72),
                        borderRadius: BorderRadius.circular(6),
                      ),
                      child: Text(
                        _currentCueText!,
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: _subtitleFontSize,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ),
                ),
              if (_locked)
                Positioned(
                  top: 12,
                  right: 12,
                  child: IconButton.filled(
                    style: IconButton.styleFrom(
                      backgroundColor: Colors.black54,
                    ),
                    tooltip: 'Buka kunci layar',
                    icon: const Icon(Icons.lock, color: AppTheme.gold),
                    onPressed: () => setState(() => _locked = false),
                  ),
                ),
              if (!_locked && _autoNextCountdown > 0 && ep.nextEpisode != null)
                Positioned(
                  right: 12,
                  bottom: 66,
                  child: Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AppTheme.bgRoot.withValues(alpha: 0.92),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: AppTheme.accent.withValues(alpha: 0.5),
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          'Episode berikutnya dalam ${_autoNextCountdown}d',
                          style: const TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.w700,
                            fontSize: 12.5,
                          ),
                        ),
                        const SizedBox(height: 8),
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            TextButton(
                              onPressed: _cancelAutoNextCountdown,
                              child: const Text('Batal'),
                            ),
                            const SizedBox(width: 6),
                            ElevatedButton(
                              style: ElevatedButton.styleFrom(
                                backgroundColor: AppTheme.accent,
                                foregroundColor: Colors.white,
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 12,
                                  vertical: 6,
                                ),
                              ),
                              onPressed: () {
                                _cancelAutoNextCountdown();
                                context.pushReplacement(
                                  '/watch/${ep.nextEpisode!.id}',
                                );
                              },
                              child: const Text('Putar Sekarang'),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              if (!_locked && _showControls && c != null)
                Positioned(
                  left: 0,
                  right: 0,
                  bottom: 0,
                  child: Container(
                    padding: const EdgeInsets.fromLTRB(8, 12, 8, 4),
                    decoration: const BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.bottomCenter,
                        end: Alignment.topCenter,
                        colors: [Colors.black87, Colors.transparent],
                      ),
                    ),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        VideoProgressIndicator(
                          c,
                          allowScrubbing: true,
                          colors: const VideoProgressColors(
                            playedColor: AppTheme.accent,
                            bufferedColor: Colors.white38,
                            backgroundColor: Colors.white24,
                          ),
                        ),
                        Row(
                          children: [
                            IconButton(
                              tooltip: 'Mundur 10 detik',
                              icon: const Icon(
                                Icons.replay_10,
                                color: Colors.white,
                                size: 21,
                              ),
                              onPressed: () => _seekRelative(-10),
                            ),
                            IconButton(
                              icon: Icon(
                                c.value.isPlaying
                                    ? Icons.pause
                                    : Icons.play_arrow,
                                color: Colors.white,
                              ),
                              onPressed: () {
                                _cancelAutoNextCountdown();
                                c.value.isPlaying ? c.pause() : c.play();
                              },
                            ),
                            IconButton(
                              tooltip: 'Maju 10 detik',
                              icon: const Icon(
                                Icons.forward_10,
                                color: Colors.white,
                                size: 21,
                              ),
                              onPressed: () => _seekRelative(10),
                            ),
                            Expanded(
                              child: Text(
                                '${VttParser.formatDuration(c.value.position)} / ${VttParser.formatDuration(c.value.duration)}',
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 11,
                                ),
                              ),
                            ),
                            IconButton(
                              tooltip: 'Kunci layar',
                              icon: const Icon(
                                Icons.lock_open,
                                color: Colors.white,
                                size: 19,
                              ),
                              onPressed: () => setState(() => _locked = true),
                            ),
                            IconButton(
                              tooltip: 'Subtitle',
                              icon: Icon(
                                Icons.closed_caption,
                                color: _activeSub != null
                                    ? AppTheme.gold
                                    : Colors.white,
                                size: 20,
                              ),
                              onPressed: _showSubtitleSheet,
                            ),
                            IconButton(
                              tooltip: 'Kualitas & Server',
                              icon: const Icon(
                                Icons.tune,
                                color: Colors.white,
                                size: 20,
                              ),
                              onPressed: _showQualitySheet,
                            ),
                            IconButton(
                              tooltip: 'Layar penuh',
                              icon: Icon(
                                _fullscreen
                                    ? Icons.fullscreen_exit
                                    : Icons.fullscreen,
                                color: Colors.white,
                                size: 21,
                              ),
                              onPressed: _toggleFullscreen,
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );

    if (_fullscreen) {
      return Scaffold(
        backgroundColor: Colors.black,
        body: Center(child: playerBox),
      );
    }

    return Scaffold(
      appBar: AppBar(
        title: Text('${ep.seriesTitle} • Ep ${ep.episodeNumber.toInt()}'),
      ),
      body: ListView(
        children: [
          playerBox,
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 3,
                      ),
                      decoration: BoxDecoration(
                        color: AppTheme.success.withValues(alpha: 0.2),
                        borderRadius: BorderRadius.circular(6),
                      ),
                      child: const Text(
                        'Native Player • Bebas Embed',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: AppTheme.success,
                        ),
                      ),
                    ),
                    if (_activeSource != null)
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 3,
                        ),
                        decoration: BoxDecoration(
                          color: AppTheme.bgSurface2,
                          borderRadius: BorderRadius.circular(6),
                        ),
                        child: Text(
                          '${_activeSource!.serverName} • ${_activeSource!.quality.toUpperCase()}',
                          style: const TextStyle(
                            fontSize: 11,
                            color: AppTheme.textSecondary,
                          ),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 10),
                Text(
                  'Episode ${ep.episodeNumber.toInt()} — ${ep.title}',
                  style: const TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    ActionChip(
                      avatar: const Icon(Icons.hd, size: 18),
                      label: Text(_activeSource?.quality.toUpperCase() ?? 'HD'),
                      onPressed: _showQualitySheet,
                    ),
                    ActionChip(
                      avatar: const Icon(Icons.subtitles, size: 18),
                      label: Text(_activeSub?.label ?? 'Sub Off'),
                      onPressed: _showSubtitleSheet,
                    ),
                    ActionChip(
                      avatar: const Icon(Icons.speed, size: 18),
                      label: Text('${_speed}x'),
                      onPressed: () {
                        const speeds = [0.75, 1.0, 1.25, 1.5, 2.0];
                        final next =
                            speeds[(speeds.indexOf(_speed) + 1) %
                                speeds.length];
                        _speed = next;
                        _controller?.setPlaybackSpeed(next);
                        setState(() {});
                      },
                    ),
                    FilterChip(
                      label: Text('Auto-Next: ${_autoNext ? 'ON' : 'OFF'}'),
                      selected: _autoNext,
                      selectedColor: AppTheme.accent.withValues(alpha: 0.25),
                      onSelected: (val) {
                        setState(() => _autoNext = val);
                        if (!val) _cancelAutoNextCountdown();
                      },
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton.icon(
                        icon: const Icon(Icons.chevron_left),
                        label: const Text('Prev'),
                        onPressed: ep.prevEpisode == null
                            ? null
                            : () => context.pushReplacement(
                                '/watch/${ep.prevEpisode!.id}',
                              ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: ElevatedButton.icon(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppTheme.accent,
                          foregroundColor: Colors.white,
                        ),
                        icon: const Icon(Icons.chevron_right),
                        label: const Text('Next'),
                        onPressed: ep.nextEpisode == null
                            ? null
                            : () => context.pushReplacement(
                                '/watch/${ep.nextEpisode!.id}',
                              ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    IconButton.filledTonal(
                      tooltip: 'Bookmark',
                      icon: Icon(
                        _bookmarked ? Icons.bookmark : Icons.bookmark_border,
                        color: _bookmarked ? AppTheme.gold : null,
                      ),
                      onPressed: _toggleBookmark,
                    ),
                  ],
                ),
                if (ep.synopsis != null && ep.synopsis!.isNotEmpty) ...[
                  const SizedBox(height: 14),
                  Text(
                    ep.synopsis!,
                    style: const TextStyle(
                      color: AppTheme.textSecondary,
                      height: 1.5,
                    ),
                  ),
                ],
                if (ep.allEpisodes.isNotEmpty) ...[
                  const SizedBox(height: 20),
                  Text(
                    'Daftar Episode (${ep.allEpisodes.length})',
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      for (final item in ep.allEpisodes)
                        ChoiceChip(
                          label: Text(
                            item.completed
                                ? 'Ep ${item.episodeNumber.toInt()} ✓'
                                : 'Ep ${item.episodeNumber.toInt()}',
                          ),
                          selected: item.id == ep.id,
                          selectedColor: AppTheme.accent,
                          onSelected: (_) {
                            if (item.id != ep.id) {
                              context.pushReplacement('/watch/${item.id}');
                            }
                          },
                        ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
