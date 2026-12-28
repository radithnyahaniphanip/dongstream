class SubtitleCue {
  const SubtitleCue({
    required this.start,
    required this.end,
    required this.text,
  });

  final Duration start;
  final Duration end;
  final String text;
}

/// Parser pure-Dart untuk subtitle format WebVTT (.vtt) dan SubRip (.srt).
class VttParser {
  VttParser._();

  static final RegExp _tagPattern = RegExp(r'<[^>]+>');
  static final RegExp _splitBlockPattern = RegExp(r'\n{2,}');

  static List<SubtitleCue> parse(String rawContent) {
    final normalized = rawContent
        .replaceFirst('\uFEFF', '')
        .replaceAll('\r\n', '\n')
        .replaceAll('\r', '\n')
        .trim();

    if (normalized.isEmpty) return const [];

    final blocks = normalized.split(_splitBlockPattern);
    final cues = <SubtitleCue>[];

    for (final block in blocks) {
      final lines = block.trim().split('\n');
      if (lines.isEmpty) continue;
      final head = lines.first.trim();
      if (head.startsWith('WEBVTT') || head.startsWith('NOTE')) continue;

      final timeIdx = lines.indexWhere((line) => line.contains('-->'));
      if (timeIdx == -1) continue;

      final parts = lines[timeIdx].split('-->');
      if (parts.length < 2) continue;

      final start = parseTimestamp(parts[0].trim().split(' ').first);
      final end = parseTimestamp(parts[1].trim().split(' ').first);
      if (end <= start) continue;

      final text = lines
          .sublist(timeIdx + 1)
          .join('\n')
          .replaceAll(_tagPattern, '')
          .trim();

      if (text.isNotEmpty) {
        cues.add(SubtitleCue(start: start, end: end, text: text));
      }
    }

    return cues;
  }

  static Duration parseTimestamp(String raw) {
    final clean = raw.trim().replaceAll(',', '.');
    final segments = clean.split(':');
    if (segments.length == 3) {
      final hours = int.tryParse(segments[0]) ?? 0;
      final minutes = int.tryParse(segments[1]) ?? 0;
      final secondsAndMs = segments[2].split('.');
      final seconds = int.tryParse(secondsAndMs[0]) ?? 0;
      final ms = secondsAndMs.length > 1
          ? int.tryParse(secondsAndMs[1].padRight(3, '0').substring(0, 3)) ?? 0
          : 0;
      return Duration(
        hours: hours,
        minutes: minutes,
        seconds: seconds,
        milliseconds: ms,
      );
    }
    if (segments.length == 2) {
      final minutes = int.tryParse(segments[0]) ?? 0;
      final secondsAndMs = segments[1].split('.');
      final seconds = int.tryParse(secondsAndMs[0]) ?? 0;
      final ms = secondsAndMs.length > 1
          ? int.tryParse(secondsAndMs[1].padRight(3, '0').substring(0, 3)) ?? 0
          : 0;
      return Duration(minutes: minutes, seconds: seconds, milliseconds: ms);
    }
    return Duration.zero;
  }

  static String? activeTextAt(List<SubtitleCue> cues, Duration position) {
    for (final cue in cues) {
      if (position >= cue.start && position <= cue.end) {
        return cue.text;
      }
    }
    return null;
  }

  static String formatDuration(Duration d) {
    final total = d.inSeconds < 0 ? 0 : d.inSeconds;
    final hours = total ~/ 3600;
    final minutes = (total % 3600) ~/ 60;
    final seconds = total % 60;
    final mm = minutes.toString().padLeft(2, '0');
    final ss = seconds.toString().padLeft(2, '0');
    return hours > 0 ? '$hours:$mm:$ss' : '$mm:$ss';
  }
}
