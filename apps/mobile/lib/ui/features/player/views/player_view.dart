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
  double _speed = 1.0;
  bool _fullscreen = false;
  bool _showControls = true;
  bool _loading = true;
  String? _error;
  Timer? _syncTimer;

  @override
  void initState() {
    super.initState();
    WakelockPlus.enable();
    _loadEpisode();
  }

  @override
  void dispose() {
    _syncTimer?.cancel();
    _syncProgress(force: true);
    _controller?.removeListener(_onVideoTick);
    _controller?.dispose();
    _exitFullscreen();
    WakelockPlus.disable();
    super.dispose();
  }

  Future<void> _loadEpisode() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final ep = await widget.catalogRepository.fetchEpisodeDetail(
        widget.episodeId,
      );
      _episode = ep;
      final defaultSrc = ep.sources.firstWhere(
        (s) => s.isDefault,
        orElse: () => ep.sources.first,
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
      final resumeSec =
          (ep.watchProgress != null && !ep.watchProgress!.completed)
          ? ep.watchProgress!.positionSeconds
          : 0.0;
      await _initVideoSource(
        defaultSrc,
        seekTo: Duration(seconds: resumeSec.toInt()),
      );
      _syncTimer = Timer.periodic(
        const Duration(seconds: 5),
        (_) => _syncProgress(),
      );
    } catch (e) {
      setState(() => _error = 'Gagal memuat video: $e');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _loadSubtitles(SubtitleTrack? track) async {
    _activeSub = track;
    if (track == null) {
      setState(() {
        _cues = const [];
        _currentCueText = null;
      });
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

  Future<void> _initVideoSource(
    VideoSource source, {
    Duration seekTo = Duration.zero,
  }) async {
    final oldController = _controller;
    final wasPlaying = oldController?.value.isPlaying ?? true;

    final next = VideoPlayerController.networkUrl(
      Uri.parse(AppConfig.resolveUrl(source.url)),
    );
    await next.initialize();
    await next.setPlaybackSpeed(_speed);
    if (seekTo > Duration.zero && seekTo < next.value.duration) {
      await next.seekTo(seekTo);
    }
    next.addListener(_onVideoTick);
    if (wasPlaying) {
      await next.play();
    }

    if (mounted) {
      setState(() {
        _activeSource = source;
        _controller = next;
      });
    }
    oldController?.removeListener(_onVideoTick);
    await oldController?.dispose();
  }

  void _onVideoTick() {
    final c = _controller;
    if (c == null || !mounted) return;
    final text = VttParser.activeTextAt(_cues, c.value.position);
    if (text != _currentCueText) {
      setState(() => _currentCueText = text);
    } else {
      setState(() {});
    }
  }

  void _syncProgress({bool force = false}) {
    final c = _controller;
    final ep = _episode;
    if (c == null || ep == null || widget.authRepository.currentUser == null) {
      return;
    }
    final pos = c.value.position.inMilliseconds / 1000.0;
    final dur = c.value.duration.inMilliseconds / 1000.0;
    if (dur <= 0 || (!force && pos < 1)) return;
    widget.libraryRepository
        .saveWatchProgress(
          episodeId: ep.id,
          positionSeconds: pos,
          durationSeconds: dur,
          completed: pos / dur >= 0.9,
        )
        .catchError((_) {});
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
              'Pilih Server & Resolusi',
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
                _initVideoSource(src, seekTo: pos);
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
      builder: (ctx) => ListView(
        shrinkWrap: true,
        children: [
          const ListTile(
            title: Text(
              'Pilih Subtitle',
              style: TextStyle(fontWeight: FontWeight.w800),
            ),
          ),
          ListTile(
            leading: Icon(
              _activeSub == null ? Icons.check_circle : Icons.subtitles_off,
              color: _activeSub == null ? AppTheme.accent : AppTheme.textMuted,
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
                _activeSub?.id == sub.id ? Icons.check_circle : Icons.subtitles,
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
      onTap: () => setState(() => _showControls = !_showControls),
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
                  bottom: _showControls ? 54 : 18,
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
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 13.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ),
                ),
              if (_showControls && c != null)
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
                              icon: Icon(
                                c.value.isPlaying
                                    ? Icons.pause
                                    : Icons.play_arrow,
                                color: Colors.white,
                              ),
                              onPressed: () {
                                c.value.isPlaying ? c.pause() : c.play();
                              },
                            ),
                            Text(
                              '${VttParser.formatDuration(c.value.position)} / ${VttParser.formatDuration(c.value.duration)}',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 11.5,
                              ),
                            ),
                            const Spacer(),
                            IconButton(
                              tooltip: 'Subtitle',
                              icon: Icon(
                                Icons.closed_caption,
                                color: _activeSub != null
                                    ? AppTheme.gold
                                    : Colors.white,
                              ),
                              onPressed: _showSubtitleSheet,
                            ),
                            IconButton(
                              tooltip: 'Kualitas & Server',
                              icon: const Icon(Icons.tune, color: Colors.white),
                              onPressed: _showQualitySheet,
                            ),
                            IconButton(
                              tooltip: 'Layar penuh',
                              icon: Icon(
                                _fullscreen
                                    ? Icons.fullscreen_exit
                                    : Icons.fullscreen,
                                color: Colors.white,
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
                    const SizedBox(width: 10),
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
                  ],
                ),
                if (ep.synopsis != null && ep.synopsis!.isNotEmpty) ...[
                  const SizedBox(height: 16),
                  Text(
                    ep.synopsis!,
                    style: const TextStyle(
                      color: AppTheme.textSecondary,
                      height: 1.5,
                    ),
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
