import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/config/app_config.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../data/repositories/auth_repository.dart';
import '../../../../data/repositories/catalog_repository.dart';
import '../../../../data/repositories/library_repository.dart';
import '../../../../domain/models/episode.dart';
import '../../../core/widgets/shared_widgets.dart';

class DetailView extends StatefulWidget {
  const DetailView({
    super.key,
    required this.slug,
    required this.catalogRepository,
    required this.libraryRepository,
    required this.authRepository,
  });

  final String slug;
  final CatalogRepository catalogRepository;
  final LibraryRepository libraryRepository;
  final AuthRepository authRepository;

  @override
  State<DetailView> createState() => _DetailViewState();
}

class _DetailViewState extends State<DetailView> {
  static const Map<int, String> _dayNames = {
    1: 'Senin',
    2: 'Selasa',
    3: 'Rabu',
    4: 'Kamis',
    5: 'Jumat',
    6: 'Sabtu',
    7: 'Minggu',
  };

  SeriesDetailData? _data;
  bool _bookmarked = false;
  WatchHistoryItem? _guestLatestHistory;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    if (!mounted) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final d = await widget.catalogRepository.fetchSeriesDetail(widget.slug);
      final isLoggedIn = widget.authRepository.currentUser != null;
      bool bm = d.series.isBookmarked;
      WatchHistoryItem? guestHist;
      if (!isLoggedIn) {
        bm = await widget.libraryRepository.isGuestBookmarked(d.series.id);
        final allGuestHist = await widget.libraryRepository.localStorage
            .readHistory();
        for (final h in allGuestHist) {
          if (h.seriesId == d.series.id) {
            guestHist = h;
            break;
          }
        }
      }
      if (mounted) {
        setState(() {
          _data = d;
          _bookmarked = bm;
          _guestLatestHistory = guestHist;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() => _error = 'Gagal memuat detail serial: $e');
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _toggleBookmark() async {
    final s = _data?.series;
    if (s == null) return;
    final isLoggedIn = widget.authRepository.currentUser != null;
    try {
      final state = await widget.libraryRepository.toggleBookmarkUnified(
        isLoggedIn: isLoggedIn,
        series: s,
      );
      if (mounted) {
        setState(() => _bookmarked = state);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              state
                  ? isLoggedIn
                        ? 'Tersimpan di Bookmark akun.'
                        : 'Tersimpan di Bookmark lokal.'
                  : 'Dihapus dari Bookmark.',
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

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    if (_error != null || _data == null) {
      return Scaffold(
        appBar: AppBar(),
        body: AsyncErrorView(
          message: _error ?? 'Tidak ditemukan',
          onRetry: _load,
        ),
      );
    }

    final s = _data!.series;
    final episodes = _data!.episodes;
    final related = _data!.related;
    final isLoggedIn = widget.authRepository.currentUser != null;
    final resumeEpId = isLoggedIn
        ? s.resumeEpisode?.episodeId
        : _guestLatestHistory?.episodeId;
    final resumeEpNum = isLoggedIn
        ? s.resumeEpisode?.episodeNumber
        : _guestLatestHistory?.episodeNumber;
    final resumePos = isLoggedIn
        ? (s.resumeEpisode?.positionSeconds ?? 0)
        : (_guestLatestHistory?.positionSeconds ?? 0);
    final playEpId =
        resumeEpId ?? (episodes.isNotEmpty ? episodes.first.id : null);

    final scheduleLabel = s.scheduleDay != null
        ? '${_dayNames[s.scheduleDay] ?? 'Rutin'}${s.scheduleTime != null ? ' • ${s.scheduleTime}' : ''}'
        : null;

    return Scaffold(
      appBar: AppBar(title: Text(s.title)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(14),
                child: Image.network(
                  AppConfig.resolveUrl(s.posterUrl),
                  width: 120,
                  height: 180,
                  fit: BoxFit.cover,
                  errorBuilder: (_, __, ___) =>
                      Container(color: AppTheme.bgSurface2),
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      s.title,
                      style: const TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    if (s.altTitle != null && s.altTitle!.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(
                        s.altTitle!,
                        style: const TextStyle(
                          color: AppTheme.textMuted,
                          fontSize: 13,
                        ),
                      ),
                    ],
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        Chip(
                          label: Text(s.type.toUpperCase()),
                          visualDensity: VisualDensity.compact,
                        ),
                        Chip(
                          label: Text(
                            s.status == 'ongoing' ? 'ONGOING' : 'TAMAT',
                          ),
                          backgroundColor: s.status == 'ongoing'
                              ? AppTheme.success.withValues(alpha: 0.2)
                              : AppTheme.bgSurface3,
                          visualDensity: VisualDensity.compact,
                        ),
                        Chip(
                          label: Text('★ ${s.rating.toStringAsFixed(1)}'),
                          visualDensity: VisualDensity.compact,
                        ),
                        Chip(
                          label: Text('${s.releaseYear}'),
                          visualDensity: VisualDensity.compact,
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Studio: ${s.studio}',
                      style: const TextStyle(
                        color: AppTheme.textSecondary,
                        fontSize: 12.5,
                      ),
                    ),
                    if (scheduleLabel != null) ...[
                      const SizedBox(height: 2),
                      Text(
                        'Jadwal: $scheduleLabel',
                        style: const TextStyle(
                          color: AppTheme.gold,
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
          if (s.genres.isNotEmpty) ...[
            const SizedBox(height: 12),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: [
                for (final g in s.genres)
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: AppTheme.bgSurface2,
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(
                        color: Colors.white.withValues(alpha: 0.08),
                      ),
                    ),
                    child: Text(
                      g.name,
                      style: const TextStyle(
                        fontSize: 11.5,
                        color: AppTheme.textSecondary,
                      ),
                    ),
                  ),
              ],
            ),
          ],
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.accent,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 12),
                  ),
                  icon: const Icon(Icons.play_arrow),
                  label: Text(
                    resumeEpNum != null && resumePos > 0
                        ? 'Lanjutkan Ep ${resumeEpNum.toInt()}'
                        : 'Tonton Sekarang',
                  ),
                  onPressed: playEpId == null
                      ? null
                      : () async {
                          await context.push('/watch/$playEpId');
                          _load();
                        },
                ),
              ),
              const SizedBox(width: 10),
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
          const SizedBox(height: 16),
          Text(
            s.synopsis,
            style: const TextStyle(color: AppTheme.textSecondary, height: 1.5),
          ),
          const SizedBox(height: 20),
          Text(
            'Daftar Episode (${episodes.length})',
            style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 10),
          for (final ep in episodes)
            Card(
              margin: const EdgeInsets.only(bottom: 8),
              child: ListTile(
                title: Text(
                  'Episode ${ep.episodeNumber.toInt()} — ${ep.title}',
                  style: const TextStyle(fontWeight: FontWeight.w600),
                ),
                subtitle: Text(
                  ep.progress != null && ep.progress!.completed
                      ? 'Selesai ditonton'
                      : 'Rilis ${ep.releaseDate}',
                  style: const TextStyle(
                    fontSize: 12,
                    color: AppTheme.textMuted,
                  ),
                ),
                trailing: const Icon(
                  Icons.play_circle_outline,
                  color: AppTheme.accent,
                ),
                onTap: () async {
                  await context.push('/watch/${ep.id}');
                  _load();
                },
              ),
            ),
          if (related.isNotEmpty) ...[
            const SizedBox(height: 18),
            const Text(
              'Serial Serupa',
              style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 12),
            SizedBox(
              height: 256,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: related.length,
                separatorBuilder: (_, __) => const SizedBox(width: 12),
                itemBuilder: (context, idx) {
                  final r = related[idx];
                  return SizedBox(
                    width: 146,
                    child: SeriesCard(
                      series: r,
                      onTap: () => context.push('/series/${r.slug}'),
                    ),
                  );
                },
              ),
            ),
          ],
          const SizedBox(height: 24),
        ],
      ),
    );
  }
}
