import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../data/repositories/catalog_repository.dart';
import '../../../../domain/models/series.dart';
import '../../../core/widgets/shared_widgets.dart';

class CatalogView extends StatefulWidget {
  const CatalogView({super.key, required this.catalogRepository});

  final CatalogRepository catalogRepository;

  @override
  State<CatalogView> createState() => _CatalogViewState();
}

class _CatalogViewState extends State<CatalogView> {
  final TextEditingController _searchController = TextEditingController();
  List<SeriesSummary> _items = const [];
  List<Genre> _genres = const [];
  String _selectedType = '';
  String _selectedStatus = '';
  String _selectedGenre = '';
  String _selectedSort = 'latest';
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadInitial();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _loadInitial() async {
    try {
      final genres = await widget.catalogRepository.fetchGenres();
      if (mounted) _genres = genres;
    } catch (_) {}
    await _loadSeries();
  }

  Future<void> _loadSeries() async {
    if (!mounted) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final list = await widget.catalogRepository.searchSeries(
        query: _searchController.text.trim(),
        type: _selectedType,
        status: _selectedStatus,
        genre: _selectedGenre,
        sort: _selectedSort,
      );
      if (mounted) setState(() => _items = list);
    } catch (e) {
      if (mounted) setState(() => _error = 'Gagal memuat katalog: $e');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Katalog Anime & Donghua')),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _searchController,
                    textInputAction: TextInputAction.search,
                    onSubmitted: (_) => _loadSeries(),
                    decoration: InputDecoration(
                      hintText: 'Cari judul atau studio...',
                      prefixIcon: const Icon(Icons.search),
                      suffixIcon: IconButton(
                        icon: const Icon(Icons.arrow_forward),
                        onPressed: _loadSeries,
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                PopupMenuButton<String>(
                  tooltip: 'Urutkan',
                  icon: Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AppTheme.bgSurface2,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: Colors.white.withValues(alpha: 0.08),
                      ),
                    ),
                    child: const Icon(Icons.sort, size: 20),
                  ),
                  initialValue: _selectedSort,
                  onSelected: (val) {
                    _selectedSort = val;
                    _loadSeries();
                  },
                  itemBuilder: (_) => const [
                    PopupMenuItem(value: 'latest', child: Text('Terbaru')),
                    PopupMenuItem(value: 'popular', child: Text('Populer')),
                    PopupMenuItem(value: 'rating', child: Text('Rating')),
                    PopupMenuItem(value: 'az', child: Text('A-Z')),
                  ],
                ),
              ],
            ),
          ),
          SizedBox(
            height: 40,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              children: [
                for (final entry in const [
                  ('', 'Semua'),
                  ('donghua', 'Donghua'),
                  ('anime', 'Anime'),
                  ('movie', 'Movie'),
                ])
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(entry.$2),
                      selected: _selectedType == entry.$1,
                      selectedColor: AppTheme.accent,
                      onSelected: (_) {
                        _selectedType = entry.$1;
                        _loadSeries();
                      },
                    ),
                  ),
                const VerticalDivider(width: 16, indent: 8, endIndent: 8),
                for (final st in const [
                  ('', 'Semua Status'),
                  ('ongoing', 'Ongoing'),
                  ('completed', 'Tamat'),
                ])
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(st.$2),
                      selected: _selectedStatus == st.$1,
                      selectedColor: AppTheme.success.withValues(alpha: 0.35),
                      onSelected: (_) {
                        _selectedStatus = st.$1;
                        _loadSeries();
                      },
                    ),
                  ),
              ],
            ),
          ),
          if (_genres.isNotEmpty) ...[
            const SizedBox(height: 6),
            SizedBox(
              height: 38,
              child: ListView(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(horizontal: 16),
                children: [
                  for (final g in _genres)
                    Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: FilterChip(
                        label: Text(g.name),
                        selected: _selectedGenre == g.slug,
                        selectedColor: AppTheme.gold.withValues(alpha: 0.25),
                        onSelected: (val) {
                          _selectedGenre = val ? g.slug : '';
                          _loadSeries();
                        },
                      ),
                    ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 8),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _error != null
                    ? AsyncErrorView(message: _error!, onRetry: _loadSeries)
                    : _items.isEmpty
                        ? const Center(
                            child: Text(
                              'Tidak ada judul yang cocok dengan filter.',
                              style: TextStyle(color: AppTheme.textMuted),
                            ),
                          )
                        : GridView.builder(
                            padding: const EdgeInsets.all(16),
                            gridDelegate:
                                const SliverGridDelegateWithFixedCrossAxisCount(
                              crossAxisCount: 2,
                              crossAxisSpacing: 14,
                              mainAxisSpacing: 18,
                              childAspectRatio: 0.57,
                            ),
                            itemCount: _items.length,
                            itemBuilder: (context, idx) {
                              final s = _items[idx];
                              return SeriesCard(
                                series: s,
                                onTap: () => context.push('/series/${s.slug}'),
                              );
                            },
                          ),
          ),
        ],
      ),
    );
  }
}
