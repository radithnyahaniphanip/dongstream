import '../../domain/models/user.dart';
import '../services/api_client.dart';
import '../services/token_storage.dart';

class AuthRepository {
  AuthRepository({
    required ApiClient apiClient,
    required TokenStorage tokenStorage,
  })  : _api = apiClient,
        _storage = tokenStorage;

  final ApiClient _api;
  final TokenStorage _storage;

  AppUser? _currentUser;
  AppUser? get currentUser => _currentUser;

  Future<AppUser?> restoreSession() async {
    final token = await _storage.readToken();
    if (token == null || token.isEmpty) return null;
    _api.setToken(token);
    try {
      final res = await _api.get('/api/auth/me');
      _currentUser = AppUser.fromJson(res['user'] as Map<String, dynamic>);
      return _currentUser;
    } catch (_) {
      await logout();
      return null;
    }
  }

  Future<AppUser> login({
    required String identifier,
    required String password,
  }) async {
    final res = await _api.post(
      '/api/auth/login',
      body: {'identifier': identifier, 'password': password},
    );
    final token = res['token'] as String;
    await _storage.saveToken(token);
    _api.setToken(token);
    _currentUser = AppUser.fromJson(res['user'] as Map<String, dynamic>);
    return _currentUser!;
  }

  Future<AppUser> register({
    required String username,
    required String email,
    required String password,
    required String displayName,
  }) async {
    final res = await _api.post(
      '/api/auth/register',
      body: {
        'username': username,
        'email': email,
        'password': password,
        'displayName': displayName,
      },
    );
    final token = res['token'] as String;
    await _storage.saveToken(token);
    _api.setToken(token);
    _currentUser = AppUser.fromJson(res['user'] as Map<String, dynamic>);
    return _currentUser!;
  }

  Future<void> logout() async {
    await _storage.clearToken();
    _api.setToken(null);
    _currentUser = null;
  }
}
