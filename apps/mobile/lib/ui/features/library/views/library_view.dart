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
    final isLoggedIn = widget.authRepository.currentUser != null;
    try {
      final results = await Future.wait([
        widget.libraryRepository.getBookmarks(isLoggedIn),
        widget.libraryRepository.getHistory(isLoggedIn),
      ]);
      if (mounted) {
        setState(() {
          _bookmarks = results[0] as List<SeriesSummary>;
          _history = results[1] as List<WatchHistoryItem>;
        });
      }
    } catch (e) {
      if (mounted) setState(() => _error = 'Gagal memuat koleksi: $e');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _confirmClearHistory() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppTheme.bgSurface,
        title: const Text('Hapus Semua Riwayat?'),
        content: const Text(
          'Seluruh catatan terakhir tonton akan dihapus permanen.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Batal'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.accent,
              foregroundColor: Colors.white,
            ),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Hapus'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    final isLoggedIn = widget.authRepository.currentUser != null;
    await widget.libraryRepository.clearHistoryUnified(isLoggedIn);
    await _load();
  }

  @override
  Widget build(BuildContext context) {
    final user = widget.authRepository.currentUser;
    final isLoggedIn = user != null;

    return DefaultTabController(
      length: 2,
      child: Scaffold(
        appBar: AppBar(
          title: const Text('Koleksi Saya'),
          actions: [
            if (_history.isNotEmpty)
              IconButton(
                tooltip: 'Hapus semua riwayat',
                icon: const Icon(Icons.delete_sweep_outlined),
                onPressed: _confirmClearHistory,
              ),
            if (isLoggedIn)
              IconButton(
                tooltip: 'Keluar',
                icon: const Icon(Icons.logout),
                onPressed: () async {
                  await widget.authRepository.logout();
                  await _load();
                },
              )
            else
              TextButton.icon(
                onPressed: () async {
                  await context.push('/auth');
                  await _load();
                },
                icon: const Icon(Icons.login, size: 18),
                label: const Text('Masuk'),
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
        body: Column(
          children: [
            if (!isLoggedIn)
              Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 10,
                ),
                color: AppTheme.bgSurface2,
                child: Row(
                  children: [
                    const Icon(
                      Icons.cloud_off_outlined,
                      size: 18,
                      color: AppTheme.gold,
                    ),
                    const SizedBox(width: 10),
                    const Expanded(
                      child: Text(
                        'Mode Lokal • Masuk untuk sinkronisasi Web & Android',
                        style: TextStyle(
                          fontSize: 12,
                          color: AppTheme.textSecondary,
                        ),
                      ),
                    ),
                    TextButton(
                      onPressed: () async {
                        await context.push('/auth');
                        await _load();
                      },
                      child: const Text(
                        'Masuk',
                        style: TextStyle(color: AppTheme.gold),
                      ),
                    ),
                  ],
                ),
              ),
            Expanded(
              child: _loading
                  ? const Center(child: CircularProgressIndicator())
                  : _error != null
                      ? AsyncErrorView(message: _error!, onRetry: _load)
                      : TabBarView(
                          children: [
                            _bookmarks.isEmpty
                                ? const Center(
                                    child: Text(
                                      'Belum ada bookmark tersimpan.',
                                      style:
                                          TextStyle(color: AppTheme.textMuted),
                                    ),
                                  )
                                : RefreshIndicator(
                                    onRefresh: _load,
                                    child: GridView.builder(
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
                                          onTap: () async {
                                            await context
                                                .push('/series/${s.slug}');
                                            await _load();
                                          },
                                        );
                                      },
                                    ),
                                  ),
                            _history.isEmpty
                                ? const Center(
                                    child: Text(
                                      'Riwayat tontonan masih kosong.',
                                      style:
                                          TextStyle(color: AppTheme.textMuted),
                                    ),
                                  )
                                : RefreshIndicator(
                                    onRefresh: _load,
                                    child: ListView.separated(
                                      padding: const EdgeInsets.all(16),
                                      itemCount: _history.length,
                                      separatorBuilder: (_, __) =>
                                          const SizedBox(height: 10),
                                      itemBuilder: (context, idx) {
                                        final h = _history[idx];
                                        final pos = VttParser.formatDuration(
                                          Duration(
                                            seconds: h.positionSeconds.toInt(),
                                          ),
                                        );
                                        return Card(
                                          child: ListTile(
                                            leading: ClipRRect(
                                              borderRadius:
                                                  BorderRadius.circular(
                                                8,
                                              ),
                                              child: Image.network(
                                                AppConfig.resolveUrl(
                                                    h.posterUrl),
                                                width: 48,
                                                height: 72,
                                                fit: BoxFit.cover,
                                                errorBuilder: (_, __, ___) =>
                                                    Container(
                                                  color: AppTheme.bgSurface2,
                                                ),
                                              ),
                                            ),
                                            title: Text(
                                              h.seriesTitle,
                                              style: const TextStyle(
                                                fontWeight: FontWeight.w700,
                                              ),
                                            ),
                                            subtitle: Column(
                                              crossAxisAlignment:
                                                  CrossAxisAlignment.start,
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
                                                  value:
                                                      (h.progressPercent / 100)
                                                          .clamp(0.0, 1.0),
                                                  color: AppTheme.accent,
                                                  backgroundColor:
                                                      AppTheme.bgSurface3,
                                                ),
                                              ],
                                            ),
                                            trailing: IconButton(
                                              icon: const Icon(
                                                Icons.delete_outline,
                                              ),
                                              onPressed: () async {
                                                await widget.libraryRepository
                                                    .deleteHistoryUnified(
                                                  isLoggedIn: isLoggedIn,
                                                  episodeId: h.episodeId,
                                                );
                                                await _load();
                                              },
                                            ),
                                            onTap: () async {
                                              await context.push(
                                                '/watch/${h.episodeId}',
                                              );
                                              await _load();
                                            },
                                          ),
                                        );
                                      },
                                    ),
                                  ),
                          ],
                        ),
            ),
          ],
        ),
      ),
    );
  }
}
