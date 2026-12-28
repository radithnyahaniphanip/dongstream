class AppUser {
  const AppUser({
    required this.id,
    required this.username,
    required this.email,
    required this.displayName,
    required this.avatarColor,
    required this.role,
    required this.isActive,
    required this.createdAt,
  });

  final int id;
  final String username;
  final String email;
  final String displayName;
  final String avatarColor;
  final String role;
  final bool isActive;
  final String createdAt;

  bool get isAdmin => role == 'admin';

  factory AppUser.fromJson(Map<String, dynamic> json) {
    return AppUser(
      id: json['id'] as int,
      username: json['username'] as String,
      email: json['email'] as String,
      displayName: json['displayName'] as String,
      avatarColor: (json['avatarColor'] as String?) ?? '#E53935',
      role: (json['role'] as String?) ?? 'user',
      isActive: (json['isActive'] as bool?) ?? true,
      createdAt: (json['createdAt'] as String?) ?? '',
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'username': username,
      'email': email,
      'displayName': displayName,
      'avatarColor': avatarColor,
      'role': role,
      'isActive': isActive,
      'createdAt': createdAt,
    };
  }
}
