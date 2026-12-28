import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/config/app_config.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/vtt_parser.dart';
import '../../../../data/repositories/auth_repository.dart';
import '../../../../data/repositories/library_repository.dart';
import '../../../../domain/models/episode.dart';
import '../../../../domain/models/series.dart';
import '../../../core/widgets/shared_widgets.dart';

class LibraryView extends StatefulWidget {
  const LibraryView({
    super.key,
    required this.authRepository,
    required this.libraryRepository,
  });

  final AuthRepository authRepository;
  final LibraryRepository libraryRepository;

  @override
  State<LibraryView> createState() => _LibraryViewState();
}

class _LibraryViewState extends State<LibraryView> {
  List<SeriesSummary> _bookmarks = const [];
  List<WatchHistoryItem> _history = const [];
  bool _loading = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    if (widget.authRepository.currentUser == null) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final results = await Future.wait([
        widget.libraryRepository.fetchBookmarks(),
        widget.libraryRepository.fetchHistory(),
      ]);
      setState(() {
        _bookmarks = results[0] as List<SeriesSummary>;
        _history = results[1] as List<WatchHistoryItem>;
      });
    } catch (e) {
      setState(() => _error = 'Gagal memuat koleksi: $e');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = widget.authRepository.currentUser;
    if (user == null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Koleksi Saya')),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(
                  Icons.bookmarks_outlined,
                  size: 48,
                  color: AppTheme.gold,
                ),
                const SizedBox(height: 12),
                const Text(
                  'Masuk untuk sinkronisasi Bookmark & Riwayat Nonton antara Android dan Web.',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: AppTheme.textSecondary),
                ),
                const SizedBox(height: 18),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.accent,
                    foregroundColor: Colors.white,
                  ),
                  onPressed: () async {
                    await context.push('/auth');
                    _load();
                    setState(() {});
                  },
                  child: const Text('Masuk / Daftar'),
                ),
              ],
            ),
          ),
        ),
      );
    }

    return DefaultTabController(
      length: 2,
      child: Scaffold(
        appBar: AppBar(
          title: const Text('Koleksi Saya'),
          actions: [
            IconButton(
              tooltip: 'Keluar',
              icon: const Icon(Icons.logout),
              onPressed: () async {
                await widget.authRepository.logout();
                setState(() {});
              },
            ),
          ],
          bottom: const TabBar(
            indicatorColor: AppTheme.accent,
            tabs: [
              Tab(text: 'Bookmark'),
              Tab(text: 'Riwayat'),
            ],
          ),
        ),
        body: _loading
            ? const Center(child: CircularProgressIndicator())
            : _error != null
            ? AsyncErrorView(message: _error!, onRetry: _load)
            : TabBarView(
                children: [
                  _bookmarks.isEmpty
                      ? const Center(child: Text('Belum ada bookmark.'))
                      : GridView.builder(
                          padding: const EdgeInsets.all(16),
                          gridDelegate:
                              const SliverGridDelegateWithFixedCrossAxisCount(
                                crossAxisCount: 2,
                                crossAxisSpacing: 14,
                                mainAxisSpacing: 18,
                                childAspectRatio: 0.57,
                              ),
                          itemCount: _bookmarks.length,
                          itemBuilder: (context, idx) {
                            final s = _bookmarks[idx];
                            return SeriesCard(
                              series: s,
                              onTap: () => context.push('/series/${s.slug}'),
                            );
                          },
                        ),
                  _history.isEmpty
                      ? const Center(child: Text('Riwayat masih kosong.'))
                      : ListView.separated(
                          padding: const EdgeInsets.all(16),
                          itemCount: _history.length,
                          separatorBuilder: (_, __) =>
                              const SizedBox(height: 10),
                          itemBuilder: (context, idx) {
                            final h = _history[idx];
                            final pos = VttParser.formatDuration(
                              Duration(seconds: h.positionSeconds.toInt()),
                            );
                            return Card(
                              child: ListTile(
                                leading: ClipRRect(
                                  borderRadius: BorderRadius.circular(8),
                                  child: Image.network(
                                    AppConfig.resolveUrl(h.posterUrl),
                                    width: 48,
                                    height: 72,
                                    fit: BoxFit.cover,
                                    errorBuilder: (_, __, ___) =>
                                        Container(color: AppTheme.bgSurface2),
                                  ),
                                ),
                                title: Text(
                                  h.seriesTitle,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                                subtitle: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'Ep ${h.episodeNumber.toInt()} • $pos (${h.progressPercent}%)',
                                      style: const TextStyle(
                                        fontSize: 12,
                                        color: AppTheme.textMuted,
                                      ),
                                    ),
                                    const SizedBox(height: 6),
                                    LinearProgressIndicator(
                                      value: (h.progressPercent / 100).clamp(
                                        0.0,
                                        1.0,
                                      ),
                                      color: AppTheme.accent,
                                      backgroundColor: AppTheme.bgSurface3,
                                    ),
                                  ],
                                ),
                                trailing: IconButton(
                                  icon: const Icon(Icons.delete_outline),
                                  onPressed: () async {
                                    await widget.libraryRepository
                                        .deleteHistoryItem(h.episodeId);
                                    _load();
                                  },
                                ),
                                onTap: () =>
                                    context.push('/watch/${h.episodeId}'),
                              ),
                            );
                          },
                        ),
                ],
              ),
      ),
    );
  }
}
