import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:go_router/go_router.dart';

import 'core/config/app_config.dart';
import 'core/theme/app_theme.dart';
import 'data/repositories/auth_repository.dart';
import 'data/repositories/catalog_repository.dart';
import 'data/repositories/library_repository.dart';
import 'data/services/api_client.dart';
import 'data/services/token_storage.dart';
import 'ui/features/auth/views/auth_view.dart';
import 'ui/features/catalog/views/catalog_view.dart';
import 'ui/features/detail/views/detail_view.dart';
import 'ui/features/home/view_models/home_view_model.dart';
import 'ui/features/home/views/home_view.dart';
import 'ui/features/library/views/library_view.dart';
import 'ui/features/player/views/player_view.dart';
import 'ui/features/schedule/views/schedule_view.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();

  final apiClient = ApiClient();
  final tokenStorage = TokenStorage();
  final authRepository = AuthRepository(
    apiClient: apiClient,
    tokenStorage: tokenStorage,
  );
  final catalogRepository = CatalogRepository(apiClient: apiClient);
  final libraryRepository = LibraryRepository(apiClient: apiClient);

  await authRepository.restoreSession();

  runApp(
    DongStreamApp(
      authRepository: authRepository,
      catalogRepository: catalogRepository,
      libraryRepository: libraryRepository,
    ),
  );
}

class DongStreamApp extends StatefulWidget {
  const DongStreamApp({
    super.key,
    required this.authRepository,
    required this.catalogRepository,
    required this.libraryRepository,
  });

  final AuthRepository authRepository;
  final CatalogRepository catalogRepository;
  final LibraryRepository libraryRepository;

  @override
  State<DongStreamApp> createState() => _DongStreamAppState();
}

class _DongStreamAppState extends State<DongStreamApp> {
  late final GoRouter _router;
  late final HomeViewModel _homeViewModel;

  @override
  void initState() {
    super.initState();
    _homeViewModel = HomeViewModel(catalogRepository: widget.catalogRepository);

    _router = GoRouter(
      initialLocation: '/home',
      routes: [
        StatefulShellRoute.indexedStack(
          builder: (context, state, navigationShell) {
            return _MainScaffold(navigationShell: navigationShell);
          },
          branches: [
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: '/home',
                  builder: (_, __) => HomeView(
                    viewModel: _homeViewModel,
                    authRepository: widget.authRepository,
                    libraryRepository: widget.libraryRepository,
                  ),
                ),
              ],
            ),
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: '/catalog',
                  builder: (_, __) =>
                      CatalogView(catalogRepository: widget.catalogRepository),
                ),
              ],
            ),
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: '/schedule',
                  builder: (_, __) =>
                      ScheduleView(catalogRepository: widget.catalogRepository),
                ),
              ],
            ),
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: '/library',
                  builder: (_, __) => LibraryView(
                    authRepository: widget.authRepository,
                    libraryRepository: widget.libraryRepository,
                  ),
                ),
              ],
            ),
          ],
        ),
        GoRoute(
          path: '/series/:slug',
          builder: (context, state) => DetailView(
            slug: state.pathParameters['slug']!,
            catalogRepository: widget.catalogRepository,
            libraryRepository: widget.libraryRepository,
            authRepository: widget.authRepository,
          ),
        ),
        GoRoute(
          path: '/watch/:episodeId',
          builder: (context, state) => PlayerView(
            episodeId: int.parse(state.pathParameters['episodeId']!),
            catalogRepository: widget.catalogRepository,
            libraryRepository: widget.libraryRepository,
            authRepository: widget.authRepository,
          ),
        ),
        GoRoute(
          path: '/auth',
          builder: (_, __) => AuthView(authRepository: widget.authRepository),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      title: AppConfig.appName,
      debugShowCheckedModeBanner: false,
      theme: AppTheme.darkTheme(),
      routerConfig: _router,
      supportedLocales: const [Locale('id', 'ID'), Locale('en', 'US')],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
    );
  }
}

class _MainScaffold extends StatelessWidget {
  const _MainScaffold({required this.navigationShell});

  final StatefulNavigationShell navigationShell;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: navigationShell,
      bottomNavigationBar: NavigationBar(
        selectedIndex: navigationShell.currentIndex,
        onDestinationSelected: (idx) {
          navigationShell.goBranch(
            idx,
            initialLocation: idx == navigationShell.currentIndex,
          );
        },
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.home_outlined),
            selectedIcon: Icon(Icons.home),
            label: 'Beranda',
          ),
          NavigationDestination(
            icon: Icon(Icons.grid_view_outlined),
            selectedIcon: Icon(Icons.grid_view),
            label: 'Katalog',
          ),
          NavigationDestination(
            icon: Icon(Icons.calendar_month_outlined),
            selectedIcon: Icon(Icons.calendar_month),
            label: 'Jadwal',
          ),
          NavigationDestination(
            icon: Icon(Icons.bookmark_outline),
            selectedIcon: Icon(Icons.bookmark),
            label: 'Koleksi',
          ),
        ],
      ),
    );
  }
}
