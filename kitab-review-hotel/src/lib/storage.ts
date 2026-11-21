// localStorage aman (bisa gagal di mode privat).
export const ls = {
  get(k: string): string | null {
    try { return localStorage.getItem(k); } catch { return null; }
  },
  set(k: string, v: string) {
    try { localStorage.setItem(k, v); } catch { /* abaikan */ }
  },
  del(k: string) {
    try { localStorage.removeItem(k); } catch { /* abaikan */ }
  },
  json<T>(k: string): T | null {
    const v = ls.get(k);
    if (!v) return null;
    try { return JSON.parse(v) as T; } catch { return null; }
  },
};

export const KEYS = {
  user: 'krh-user',
  activity: 'krh-last-activity',
  data: 'krh-data',
  theme: 'krh-theme',
  font: 'krh-font',
  hotelFilters: 'krh-hotel-filters',
  iosHint: 'krh-ios-hint',
  seenUpdates: 'krh-seen-updates',
};
