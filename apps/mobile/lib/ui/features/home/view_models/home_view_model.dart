import 'package:flutter/foundation.dart';

import '../../../../data/repositories/catalog_repository.dart';

class HomeViewModel extends ChangeNotifier {
  HomeViewModel({required CatalogRepository catalogRepository})
      : _catalog = catalogRepository;

  final CatalogRepository _catalog;

  HomeFeedData? feed;
  bool isLoading = false;
  String? errorMessage;

  Future<void> load() async {
    isLoading = true;
    errorMessage = null;
    notifyListeners();
    try {
      feed = await _catalog.fetchHome();
    } catch (e) {
      errorMessage = 'Gagal memuat beranda: $e';
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }
}
