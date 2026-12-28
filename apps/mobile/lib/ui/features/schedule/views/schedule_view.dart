import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/config/app_config.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../data/repositories/catalog_repository.dart';
import '../../../../domain/models/series.dart';
import '../../../core/widgets/shared_widgets.dart';

class ScheduleView extends StatefulWidget {
  const ScheduleView({super.key, required this.catalogRepository});

  final CatalogRepository catalogRepository;

  @override
  State<ScheduleView> createState() => _ScheduleViewState();
}

class _ScheduleViewState extends State<ScheduleView> {
  List<ScheduleDay> _days = const [];
  int _selectedDay = 1;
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
      final days = await widget.catalogRepository.fetchSchedule();
      final today = days.firstWhere((d) => d.isToday, orElse: () => days.first);
      if (mounted) {
        setState(() {
          _days = days;
          _selectedDay = today.dayNumber;
        });
      }
    } catch (e) {
      if (mounted) setState(() => _error = 'Gagal memuat jadwal: $e');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final currentDay = _days.isEmpty
        ? null
        : _days.firstWhere(
            (d) => d.dayNumber == _selectedDay,
            orElse: () => _days.first,
          );

    return Scaffold(
      appBar: AppBar(title: const Text('Jadwal Rilis Mingguan')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? AsyncErrorView(message: _error!, onRetry: _load)
              : Column(
                  children: [
                    SizedBox(
                      height: 52,
                      child: ListView.separated(
                        padding: const EdgeInsets.symmetric(horizontal: 16),
                        scrollDirection: Axis.horizontal,
                        itemCount: _days.length,
                        separatorBuilder: (_, __) => const SizedBox(width: 8),
                        itemBuilder: (context, idx) {
                          final d = _days[idx];
                          final active = d.dayNumber == _selectedDay;
                          return ChoiceChip(
                            label:
                                Text(d.isToday ? '${d.dayName} •' : d.dayName),
                            selected: active,
                            selectedColor: AppTheme.accent,
                            onSelected: (_) =>
                                setState(() => _selectedDay = d.dayNumber),
                          );
                        },
                      ),
                    ),
                    const SizedBox(height: 12),
                    Expanded(
                      child: currentDay == null || currentDay.items.isEmpty
                          ? const Center(
                              child: Text(
                                'Belum ada jadwal tayang di hari ini.',
                                style: TextStyle(color: AppTheme.textMuted),
                              ),
                            )
                          : ListView.separated(
                              padding: const EdgeInsets.all(16),
                              itemCount: currentDay.items.length,
                              separatorBuilder: (_, __) =>
                                  const SizedBox(height: 12),
                              itemBuilder: (context, idx) {
                                final s = currentDay.items[idx];
                                return Card(
                                  child: ListTile(
                                    contentPadding: const EdgeInsets.all(10),
                                    leading: ClipRRect(
                                      borderRadius: BorderRadius.circular(8),
                                      child: Image.network(
                                        AppConfig.resolveUrl(s.posterUrl),
                                        width: 52,
                                        height: 76,
                                        fit: BoxFit.cover,
                                        errorBuilder: (_, __, ___) => Container(
                                            color: AppTheme.bgSurface2),
                                      ),
                                    ),
                                    title: Text(
                                      s.title,
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                    subtitle: Text(
                                      '${s.scheduleTime ?? '19:00 WIB'} • ${s.studio}',
                                      style: const TextStyle(
                                        color: AppTheme.textMuted,
                                      ),
                                    ),
                                    trailing: ElevatedButton(
                                      style: ElevatedButton.styleFrom(
                                        backgroundColor: AppTheme.accent,
                                        foregroundColor: Colors.white,
                                      ),
                                      onPressed: () {
                                        if (s.latestEpisodeId != null) {
                                          context.push(
                                            '/watch/${s.latestEpisodeId}',
                                          );
                                        } else {
                                          context.push('/series/${s.slug}');
                                        }
                                      },
                                      child: const Text('Tonton'),
                                    ),
                                    onTap: () =>
                                        context.push('/series/${s.slug}'),
                                  ),
                                );
                              },
                            ),
                    ),
                  ],
                ),
    );
  }
}
