const TOKEN_KEY = 'dongstream_token';
const GUEST_BOOKMARKS_KEY = 'dongstream_guest_bookmarks';
const GUEST_HISTORY_KEY = 'dongstream_guest_history';

import type { SeriesSummary, WatchHistoryItem } from './types';

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getGuestBookmarks(): SeriesSummary[] {
  try {
    const raw = localStorage.getItem(GUEST_BOOKMARKS_KEY);
    return raw ? (JSON.parse(raw) as SeriesSummary[]) : [];
  } catch {
    return [];
  }
}

export function toggleGuestBookmark(series: SeriesSummary): boolean {
  const list = getGuestBookmarks();
  const idx = list.findIndex((s) => s.id === series.id);
  let added = false;
  if (idx >= 0) {
    list.splice(idx, 1);
  } else {
    list.unshift(series);
    added = true;
  }
  try {
    localStorage.setItem(GUEST_BOOKMARKS_KEY, JSON.stringify(list.slice(0, 100)));
  } catch {
    // ignore
  }
  return added;
}

export function isGuestBookmarked(seriesId: number): boolean {
  return getGuestBookmarks().some((s) => s.id === seriesId);
}

export function getGuestHistory(): WatchHistoryItem[] {
  try {
    const raw = localStorage.getItem(GUEST_HISTORY_KEY);
    return raw ? (JSON.parse(raw) as WatchHistoryItem[]) : [];
  } catch {
    return [];
  }
}

export function upsertGuestHistory(item: WatchHistoryItem): void {
  const list = getGuestHistory().filter((h) => h.episodeId !== item.episodeId);
  list.unshift(item);
  try {
    localStorage.setItem(GUEST_HISTORY_KEY, JSON.stringify(list.slice(0, 60)));
  } catch {
    // ignore
  }
}

export function removeGuestHistory(episodeId: number): void {
  const list = getGuestHistory().filter((h) => h.episodeId !== episodeId);
  try {
    localStorage.setItem(GUEST_HISTORY_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function clearGuestHistory(): void {
  try {
    localStorage.removeItem(GUEST_HISTORY_KEY);
  } catch {
    // ignore
  }
}
