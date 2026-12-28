import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;

import '../../core/config/app_config.dart';

class ApiException implements Exception {
  const ApiException(this.statusCode, this.message);

  final int statusCode;
  final String message;

  @override
  String toString() => 'ApiException($statusCode): $message';
}

class ApiClient {
  ApiClient({http.Client? client, this.baseUrl = AppConfig.apiBaseUrl})
      : _client = client ?? http.Client();

  final http.Client _client;
  final String baseUrl;
  String? _authToken;

  void setToken(String? token) {
    _authToken = token;
  }

  Uri _buildUri(String path, [Map<String, String>? query]) {
    final cleanBase = baseUrl.endsWith('/')
        ? baseUrl.substring(0, baseUrl.length - 1)
        : baseUrl;
    final cleanPath = path.startsWith('/') ? path : '/$path';
    final uri = Uri.parse('$cleanBase$cleanPath');
    if (query == null || query.isEmpty) return uri;
    return uri.replace(queryParameters: query);
  }

  Map<String, String> _headers({bool hasBody = false}) {
    final map = <String, String>{HttpHeaders.acceptHeader: 'application/json'};
    if (hasBody) {
      map[HttpHeaders.contentTypeHeader] = 'application/json; charset=UTF-8';
    }
    if (_authToken != null && _authToken!.isNotEmpty) {
      map[HttpHeaders.authorizationHeader] = 'Bearer $_authToken';
    }
    return map;
  }

  Map<String, dynamic> _decode(http.Response response) {
    final body = response.body.isEmpty
        ? <String, dynamic>{}
        : jsonDecode(response.body) as Map<String, dynamic>;

    if (response.statusCode >= 200 && response.statusCode < 300) {
      return body;
    }
    final msg = (body['error'] as String?) ?? 'Terjadi kesalahan jaringan.';
    throw ApiException(response.statusCode, msg);
  }

  Future<Map<String, dynamic>> get(
    String path, {
    Map<String, String>? query,
  }) async {
    final response = await _client.get(
      _buildUri(path, query),
      headers: _headers(),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> post(
    String path, {
    Map<String, dynamic>? body,
  }) async {
    final response = await _client.post(
      _buildUri(path),
      headers: _headers(hasBody: body != null),
      body: body != null ? jsonEncode(body) : null,
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> put(
    String path, {
    Map<String, dynamic>? body,
  }) async {
    final response = await _client.put(
      _buildUri(path),
      headers: _headers(hasBody: body != null),
      body: body != null ? jsonEncode(body) : null,
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> delete(String path) async {
    final response = await _client.delete(_buildUri(path), headers: _headers());
    return _decode(response);
  }

  Future<String> fetchText(String pathOrUrl) async {
    final uri = Uri.parse(AppConfig.resolveUrl(pathOrUrl));
    final response = await _client.get(uri);
    if (response.statusCode == 200) {
      return utf8.decode(response.bodyBytes);
    }
    throw ApiException(response.statusCode, 'Gagal memuat subtitle.');
  }
}
