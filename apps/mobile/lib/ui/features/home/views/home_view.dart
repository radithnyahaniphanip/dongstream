import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/config/app_config.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/vtt_parser.dart';
import '../../../../data/repositories/auth_repository.dart';
import '../../../../data/repositories/library_repository.dart';
import '../../../../domain/models/episode.dart';
import '../../../core/widgets/shared_widgets.dart';
import '../view_models/home_view_model.dart';

class HomeView extends StatefulWidget {
  const HomeView({
    super.key,
    required this.viewModel,
    required this.authRepository,
    required this.libraryRepository,
  });

  final HomeViewModel viewModel;
  final AuthRepository authRepository;
  final LibraryRepository libraryRepository;

  @override
  State<HomeView> createState() => _HomeViewState();
}

class _HomeViewState extends State<HomeView> {
  final PageController _bannerController = PageController();
  int _activeBanner = 0;
  List<WatchHistoryItem> _guestHistory = const [];

  @override
  void initState() {
    super.initState();
    _refreshAll();
  }

  @override
  void dispose() {
    _bannerController.dispose();
    super.dispose();
  }

  Future<void> _refreshAll() async {
    await widget.viewModel.load();
    await _loadGuestHistory();
  }

  Future<void> _loadGuestHistory() async {
    if (widget.authRepository.currentUser != null) {
      if (mounted && _guestHistory.isNotEmpty) {
        setState(() => _guestHistory = const []);
      }
      return;
    }
    final items = await widget.libraryRepository.localStorage.readHistory();
    if (mounted) {
      setState(() => _guestHistory = items);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isLoggedIn = widget.authRepository.currentUser != null;

    return Scaffold(
      appBar: AppBar(
        title: const Row(
          children: [
            Icon(Icons.play_circle_filled, color: AppTheme.accent, size: 28),
            SizedBox(width: 8),
            Text('Dong', style: TextStyle(fontWeight: FontWeight.w800)),
            Text(
              'Stream',
              style: TextStyle(
                fontWeight: FontWeight.w800,
                color: AppTheme.accent,
              ),
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'Cari serial',
            icon: const Icon(Icons.search),
            onPressed: () => context.go('/catalog'),
          ),
          IconButton(
            tooltip: isLoggedIn ? 'Koleksi & Akun' : 'Masuk Akun',
            icon: Icon(
              isLoggedIn ? Icons.account_circle : Icons.account_circle_outlined,
              color: isLoggedIn ? AppTheme.gold : null,
            ),
            onPressed: () async {
              if (isLoggedIn) {
                context.go('/library');
              } else {
                await context.push('/auth');
                await _refreshAll();
              }
            },
          ),
        ],
      ),
      body: ListenableBuilder(
        listenable: widget.viewModel,
        builder: (context, _) {
          final vm = widget.viewModel;
          if (vm.isLoading && vm.feed == null) {
            return const Center(child: CircularProgressIndicator());
          }
          if (vm.errorMessage != null && vm.feed == null) {
            return AsyncErrorView(
              message: vm.errorMessage!,
              onRetry: _refreshAll,
            );
          }
          final feed = vm.feed;
          if (feed == null) return const SizedBox.shrink();

          final continueList = isLoggedIn
              ? feed.continueWatching
              : _guestHistory;

          return RefreshIndicator(
            onRefresh: _refreshAll,
            child: ListView(
              children: [
                if (feed.banners.isNotEmpty) ...[
                  SizedBox(
                    height: 230,
                    child: PageView.builder(
                      controller: _bannerController,
                      itemCount: feed.banners.length,
                      onPageChanged: (idx) =>
                          setState(() => _activeBanner = idx),
                      itemBuilder: (context, idx) {
                        final b = feed.banners[idx];
                        return GestureDetector(
                          onTap: () async {
                            if (b.latestEpisodeId != null) {
                              await context.push('/watch/${b.latestEpisodeId}');
                              await _loadGuestHistory();
                            } else if (b.seriesSlug != null) {
                              await context.push('/series/${b.seriesSlug}');
                              await _loadGuestHistory();
                            }
                          },
                          child: Stack(
                            fit: StackFit.expand,
                            children: [
                              Image.network(
                                AppConfig.resolveUrl(b.imageUrl),
                                fit: BoxFit.cover,
                                errorBuilder: (_, __, ___) =>
                                    Container(color: AppTheme.bgSurface2),
                              ),
                              Container(
                                decoration: BoxDecoration(
                                  gradient: LinearGradient(
                                    begin: Alignment.bottomCenter,
                                    end: Alignment.topCenter,
                                    colors: [
                                      AppTheme.bgRoot,
                                      AppTheme.bgRoot.withValues(alpha: 0.25),
                                    ],
                                  ),
                                ),
                              ),
                              Positioned(
                                left: 16,
                                right: 16,
                                bottom: 18,
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      b.title,
                                      style: const TextStyle(
                                        fontSize: 22,
                                        fontWeight: FontWeight.w800,
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      b.subtitle,
                                      maxLines: 2,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        color: AppTheme.textSecondary,
                                        fontSize: 12.5,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        );
                      },
                    ),
                  ),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: List.generate(feed.banners.length, (i) {
                      final active = i == _activeBanner;
                      return Container(
                        margin: const EdgeInsets.symmetric(
                          horizontal: 3,
                          vertical: 8,
                        ),
                        width: active ? 22 : 6,
                        height: 4,
                        decoration: BoxDecoration(
                          color: active ? AppTheme.accent : AppTheme.bgSurface3,
                          borderRadius: BorderRadius.circular(999),
                        ),
                      );
                    }),
                  ),
                ],
                if (continueList.isNotEmpty) ...[
                  SectionHeader(
                    title: 'Lanjutkan Menonton',
                    actionLabel: 'Semua',
                    onAction: () => context.go('/library'),
                  ),
                  SizedBox(
                    height: 112,
                    child: ListView.separated(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      scrollDirection: Axis.horizontal,
                      itemCount: continueList.length,
                      separatorBuilder: (_, __) => const SizedBox(width: 12),
                      itemBuilder: (context, idx) {
                        final h = continueList[idx];
                        final pos = VttParser.formatDuration(
                          Duration(seconds: h.positionSeconds.toInt()),
                        );
                        return InkWell(
                          onTap: () async {
                            await context.push('/watch/${h.episodeId}');
                            await _refreshAll();
                          },
                          borderRadius: BorderRadius.circular(12),
                          child: Container(
                            width: 248,
                            padding: const EdgeInsets.all(10),
                            decoration: BoxDecoration(
                              color: AppTheme.bgSurface,
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(
                                color: Colors.white.withValues(alpha: 0.08),
                              ),
                            ),
                            child: Row(
                              children: [
                                ClipRRect(
                                  borderRadius: BorderRadius.circular(8),
                                  child: Image.network(
                                    AppConfig.resolveUrl(h.posterUrl),
                                    width: 62,
                                    height: 92,
                                    fit: BoxFit.cover,
                                    errorBuilder: (_, __, ___) =>
                                        Container(color: AppTheme.bgSurface2),
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    mainAxisAlignment: MainAxisAlignment.center,
                                    children: [
                                      Text(
                                        h.seriesTitle,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        'Ep ${h.episodeNumber.toInt()} • $pos',
                                        style: const TextStyle(
                                          fontSize: 12,
                                          color: AppTheme.textMuted,
                                        ),
                                      ),
                                      const SizedBox(height: 8),
                                      LinearProgressIndicator(
                                        value: (h.progressPercent / 100).clamp(
                                          0.0,
                                          1.0,
                                        ),
                                        backgroundColor: AppTheme.bgSurface3,
                                        color: AppTheme.accent,
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                ],
                if (feed.latestEpisodes.isNotEmpty) ...[
                  SectionHeader(
                    title: 'Update Episode Terbaru',
                    actionLabel: 'Jadwal',
                    onAction: () => context.go('/schedule'),
                  ),
                  SizedBox(
                    height: 256,
                    child: ListView.separated(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      scrollDirection: Axis.horizontal,
                      itemCount: feed.latestEpisodes.length,
                      separatorBuilder: (_, __) => const SizedBox(width: 12),
                      itemBuilder: (context, idx) {
                        final item = feed.latestEpisodes[idx];
                        return SizedBox(
                          width: 146,
                          child: _LatestEpisodeCard(
                            item: item,
                            onTap: () async {
                              await context.push('/watch/${item.episodeId}');
                              await _loadGuestHistory();
                            },
                          ),
                        );
                      },
                    ),
                  ),
                ],
                SectionHeader(
                  title: 'Donghua Populer',
                  actionLabel: 'Lihat',
                  onAction: () => context.go('/catalog'),
                ),
                SizedBox(
                  height: 256,
                  child: ListView.separated(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    scrollDirection: Axis.horizontal,
                    itemCount: feed.popularDonghua.length,
                    separatorBuilder: (_, __) => const SizedBox(width: 12),
                    itemBuilder: (context, idx) {
                      final s = feed.popularDonghua[idx];
                      return SizedBox(
                        width: 146,
                        child: SeriesCard(
                          series: s,
                          onTap: () async {
                            await context.push('/series/${s.slug}');
                            await _loadGuestHistory();
                          },
                        ),
                      );
                    },
                  ),
                ),
                SectionHeader(
                  title: 'Anime & Movie Pilihan',
                  actionLabel: 'Lihat',
                  onAction: () => context.go('/catalog'),
                ),
                SizedBox(
                  height: 256,
                  child: ListView.separated(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    scrollDirection: Axis.horizontal,
                    itemCount: feed.popularAnime.length,
                    separatorBuilder: (_, __) => const SizedBox(width: 12),
                    itemBuilder: (context, idx) {
                      final s = feed.popularAnime[idx];
                      return SizedBox(
                        width: 146,
                        child: SeriesCard(
                          series: s,
                          onTap: () async {
                            await context.push('/series/${s.slug}');
                            await _loadGuestHistory();
                          },
                        ),
                      );
                    },
                  ),
                ),
                const SizedBox(height: 28),
              ],
            ),
          );
        },
      ),
    );
  }
}

class _LatestEpisodeCard extends StatelessWidget {
  const _LatestEpisodeCard({required this.item, required this.onTap});

  final LatestEpisodeItem item;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final epNum = item.episodeNumber == item.episodeNumber.roundToDouble()
        ? item.episodeNumber.toInt().toString()
        : item.episodeNumber.toString();

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          AspectRatio(
            aspectRatio: 2 / 3,
            child: ClipRRect(
              borderRadius: BorderRadius.circular(14),
              child: Stack(
                fit: StackFit.expand,
                children: [
                  Image.network(
                    AppConfig.resolveUrl(item.posterUrl),
                    fit: BoxFit.cover,
                    errorBuilder: (_, __, ___) => Container(
                      color: AppTheme.bgSurface2,
                      child: const Icon(
                        Icons.movie_outlined,
                        color: AppTheme.textMuted,
                      ),
                    ),
                  ),
                  Positioned(
                    top: 8,
                    right: 8,
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 6,
                        vertical: 2,
                      ),
                      decoration: BoxDecoration(
                        color: AppTheme.bgRoot.withValues(alpha: 0.85),
                        borderRadius: BorderRadius.circular(6),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(
                            Icons.star,
                            size: 11,
                            color: AppTheme.gold,
                          ),
                          const SizedBox(width: 2),
                          Text(
                            item.rating.toStringAsFixed(1),
                            style: const TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w700,
                              color: AppTheme.gold,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  Positioned(
                    left: 0,
                    right: 0,
                    bottom: 0,
                    child: Container(
                      padding: const EdgeInsets.fromLTRB(8, 22, 8, 8),
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.bottomCenter,
                          end: Alignment.topCenter,
                          colors: [
                            AppTheme.bgRoot.withValues(alpha: 0.94),
                            Colors.transparent,
                          ],
                        ),
                      ),
                      child: Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 7,
                              vertical: 2,
                            ),
                            decoration: BoxDecoration(
                              color: AppTheme.accent,
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: Text(
                              'EP $epNum',
                              style: const TextStyle(
                                fontSize: 10,
                                fontWeight: FontWeight.w800,
                                color: Colors.white,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 8),
          Text(
            item.seriesTitle,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
          ),
          const SizedBox(height: 2),
          Text(
            item.episodeTitle,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(color: AppTheme.textMuted, fontSize: 11),
          ),
        ],
      ),
    );
  }
}
