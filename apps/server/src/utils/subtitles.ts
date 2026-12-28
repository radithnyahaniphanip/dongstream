/**
 * Subtitle conversion and validation utilities.
 * Supports WebVTT (.vtt) passthrough and automatic SRT (.srt) -> WebVTT conversion.
 */

export function isWebVtt(content: string): boolean {
  const cleaned = content.replace(/^\uFEFF/, '').trimStart();
  return cleaned.startsWith('WEBVTT');
}

export function srtToVtt(raw: string): string {
  const normalized = raw
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();

  if (!normalized) {
    return 'WEBVTT\n\n';
  }

  if (normalized.startsWith('WEBVTT')) {
    return normalized + '\n';
  }

  // Convert SRT timestamp commas (00:00:01,500 --> 00:00:04,000) to WebVTT dots (.)
  const converted = normalized
    .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2')
    .replace(/(\d{2}:\d{2}),(\d{3})/g, '00:$1.$2');

  return `WEBVTT\n\n${converted}\n`;
}

export function normalizeSubtitleContent(raw: string, filenameOrExt = ''): string {
  const lower = filenameOrExt.toLowerCase();
  if (lower.endsWith('.vtt') || isWebVtt(raw)) {
    const clean = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    return clean.startsWith('WEBVTT') ? clean + '\n' : `WEBVTT\n\n${clean}\n`;
  }
  return srtToVtt(raw);
}
