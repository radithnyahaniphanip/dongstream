import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../data/repositories/auth_repository.dart';

class AuthView extends StatefulWidget {
  const AuthView({super.key, required this.authRepository});

  final AuthRepository authRepository;

  @override
  State<AuthView> createState() => _AuthViewState();
}

class _AuthViewState extends State<AuthView> {
  final _emailCtrl = TextEditingController(text: 'penonton@dongstream.id');
  final _passCtrl = TextEditingController(text: 'User123!');
  final _nameCtrl = TextEditingController();
  final _userCtrl = TextEditingController();
  bool _isRegister = false;
  bool _submitting = false;
  String? _error;

  @override
  void dispose() {
    _emailCtrl.dispose();
    _passCtrl.dispose();
    _nameCtrl.dispose();
    _userCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      if (_isRegister) {
        await widget.authRepository.register(
          username: _userCtrl.text.trim(),
          email: _emailCtrl.text.trim(),
          password: _passCtrl.text,
          displayName: _nameCtrl.text.trim(),
        );
      } else {
        await widget.authRepository.login(
          identifier: _emailCtrl.text.trim(),
          password: _passCtrl.text,
        );
      }
      if (mounted) context.pop();
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(_isRegister ? 'Daftar Akun' : 'Masuk Akun')),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          if (_isRegister) ...[
            TextField(
              controller: _nameCtrl,
              decoration: const InputDecoration(labelText: 'Nama Tampilan'),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _userCtrl,
              decoration: const InputDecoration(labelText: 'Username'),
            ),
            const SizedBox(height: 12),
          ],
          TextField(
            controller: _emailCtrl,
            decoration: InputDecoration(
              labelText: _isRegister ? 'Email' : 'Email / Username',
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _passCtrl,
            obscureText: true,
            decoration: const InputDecoration(labelText: 'Kata Sandi'),
          ),
          if (_error != null) ...[
            const SizedBox(height: 12),
            Text(_error!, style: const TextStyle(color: AppTheme.accent)),
          ],
          const SizedBox(height: 20),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.accent,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(vertical: 14),
            ),
            onPressed: _submitting ? null : _submit,
            child: Text(_isRegister ? 'Daftar Sekarang' : 'Masuk'),
          ),
          TextButton(
            onPressed: () => setState(() => _isRegister = !_isRegister),
            child: Text(
              _isRegister
                  ? 'Sudah punya akun? Masuk'
                  : 'Belum punya akun? Daftar',
            ),
          ),
        ],
      ),
    );
  }
}
