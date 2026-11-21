import { KEYS, ls } from '../lib/storage';

export type Theme = 'light' | 'dark' | 'system';
export type FontSize = 'sm' | 'md' | 'lg' | 'xl';

export function getTheme(): Theme {
  return (ls.get(KEYS.theme) as Theme) || 'system';
}

export function applyTheme(t: Theme = getTheme()) {
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#1A2C21' : '#F6F2E8');
}

export function setTheme(t: Theme) {
  ls.set(KEYS.theme, t);
  applyTheme(t);
}

export function getFont(): FontSize {
  return (ls.get(KEYS.font) as FontSize) || 'md';
}

export function setFont(f: FontSize) {
  ls.set(KEYS.font, f);
  if (f === 'md') delete document.documentElement.dataset.font;
  else document.documentElement.dataset.font = f;
}
