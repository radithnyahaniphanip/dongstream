import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/config/app_config.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/vtt_parser.dart';
import '../../../core/widgets/shared_widgets.dart';
import '../view_models/home_view_model.dart';

class HomeView extends StatefulWidget {
  const HomeView({super.key, required this.viewModel});

  final HomeViewModel viewModel;

  @override
  State<HomeView> createState() => _HomeViewState();
}

class _HomeViewState extends State<HomeView> {
  final PageController _bannerController = PageController();
  int _activeBanner = 0;

  @override
  void initState() {
    super.initState();
    widget.viewModel.load();
  }

  @override
  void dispose() {
    _bannerController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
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
              onRetry: () => vm.load(),
            );
          }
          final feed = vm.feed;
          if (feed == null) return const SizedBox.shrink();

          return RefreshIndicator(
            onRefresh: () => vm.load(),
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
                          onTap: () {
                            if (b.latestEpisodeId != null) {
                              context.push('/watch/${b.latestEpisodeId}');
                            } else if (b.seriesSlug != null) {
                              context.push('/series/${b.seriesSlug}');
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
                if (feed.continueWatching.isNotEmpty) ...[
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
                      itemCount: feed.continueWatching.length,
                      separatorBuilder: (_, __) => const SizedBox(width: 12),
                      itemBuilder: (context, idx) {
                        final h = feed.continueWatching[idx];
                        final pos = VttParser.formatDuration(
                          Duration(seconds: h.positionSeconds.toInt()),
                        );
                        return InkWell(
                          onTap: () => context.push('/watch/${h.episodeId}'),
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
                          onTap: () => context.push('/series/${s.slug}'),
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
                          onTap: () => context.push('/series/${s.slug}'),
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
