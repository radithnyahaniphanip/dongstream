import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/config/app_config.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../data/repositories/auth_repository.dart';
import '../../../../data/repositories/catalog_repository.dart';
import '../../../../data/repositories/library_repository.dart';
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
  SeriesDetailData? _data;
  bool _bookmarked = false;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final d = await widget.catalogRepository.fetchSeriesDetail(widget.slug);
      setState(() {
        _data = d;
        _bookmarked = d.series.isBookmarked;
      });
    } catch (e) {
      setState(() => _error = 'Gagal memuat detail serial: $e');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _toggleBookmark() async {
    final s = _data?.series;
    if (s == null) return;
    if (widget.authRepository.currentUser == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Silakan masuk akun untuk Bookmark.')),
      );
      context.push('/auth');
      return;
    }
    try {
      final state = await widget.libraryRepository.toggleBookmark(s.id);
      if (mounted) setState(() => _bookmarked = state);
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
    final playEpId =
        s.resumeEpisode?.episodeId ??
        (episodes.isNotEmpty ? episodes.first.id : null);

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
                    if (s.altTitle != null) ...[
                      const SizedBox(height: 2),
                      Text(
                        s.altTitle!,
                        style: const TextStyle(color: AppTheme.textMuted),
                      ),
                    ],
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        Chip(label: Text(s.type.toUpperCase())),
                        Chip(label: Text('★ ${s.rating.toStringAsFixed(1)}')),
                        Chip(label: Text('${s.releaseYear}')),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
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
                    s.resumeEpisode != null &&
                            s.resumeEpisode!.positionSeconds > 0
                        ? 'Lanjutkan Ep ${s.resumeEpisode!.episodeNumber.toInt()}'
                        : 'Tonton Sekarang',
                  ),
                  onPressed: playEpId == null
                      ? null
                      : () => context.push('/watch/$playEpId'),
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
                onTap: () => context.push('/watch/${ep.id}'),
              ),
            ),
        ],
      ),
    );
  }
}
