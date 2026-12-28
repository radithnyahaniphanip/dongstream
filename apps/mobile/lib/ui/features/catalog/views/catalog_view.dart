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
  String _selectedGenre = '';
  String _selectedSort = 'popular';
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
      _genres = await widget.catalogRepository.fetchGenres();
    } catch (_) {}
    await _loadSeries();
  }

  Future<void> _loadSeries() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final list = await widget.catalogRepository.searchSeries(
        query: _searchController.text.trim(),
        type: _selectedType,
        genre: _selectedGenre,
        sort: _selectedSort,
      );
      setState(() => _items = list);
    } catch (e) {
      setState(() => _error = 'Gagal memuat katalog: $e');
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
          const SizedBox(height: 8),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _error != null
                ? AsyncErrorView(message: _error!, onRetry: _loadSeries)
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
