import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { SessionUser } from '../../shared/types';
import { api, ApiError } from '../lib/api';
import { KEYS, ls } from '../lib/storage';

export const IDLE_MS = 4 * 60 * 60 * 1000;
const PING_MS = 25 * 60 * 1000; // perpanjang cookie server selama pengguna masih aktif
export const IDLE_MESSAGE = 'Sesi berakhir karena tidak aktif lebih dari 4 jam';

type Status = 'checking' | 'in' | 'out';
interface AuthCtx {
  status: Status;
  user: SessionUser | null;
  message: string;
  /** true sesaat setelah login berhasil -> tampilkan "Update sejak kunjungan terakhir". */
  freshLogin: boolean;
  consumeFreshLogin: () => void;
  login: (username: string, password: string) => Promise<void>;
  logout: (reason?: 'idle' | 'expired' | 'manual') => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

function lastActivity(): number {
  return Number(ls.get(KEYS.activity) || 0);
}

/** Hapus semua jejak sesi di perangkat (data offline ikut dihapus). */
function clearLocal() {
  ls.del(KEYS.user);
  ls.del(KEYS.data);
  ls.del(KEYS.activity);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('checking');
  const [user, setUser] = useState<SessionUser | null>(null);
  const [message, setMessage] = useState('');
  const [freshLogin, setFreshLogin] = useState(false);
  const statusRef = useRef(status);
  statusRef.current = status;

  const logout = useCallback(async (reason: 'idle' | 'expired' | 'manual' = 'manual') => {
    clearLocal();
    setUser(null);
    setStatus('out');
    setMessage(reason === 'idle' ? IDLE_MESSAGE : reason === 'expired' ? 'Sesi berakhir, silakan login lagi.' : '');
    fetch('/api/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
  }, []);

  // Cek sesi saat aplikasi dibuka (termasuk dari home screen).
  useEffect(() => {
    const last = lastActivity();
    if (last && Date.now() - last > IDLE_MS) {
      clearLocal();
      setStatus('out');
      setMessage(IDLE_MESSAGE);
      fetch('/api/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
      return;
    }
    api<{ user: SessionUser }>('/api/me')
      .then(({ user }) => {
        setUser(user);
        ls.set(KEYS.user, JSON.stringify(user));
        ls.set(KEYS.activity, String(Date.now()));
        setStatus('in');
      })
      .catch((e: ApiError) => {
        const cached = ls.json<SessionUser>(KEYS.user);
        if (e.offline && cached && last && Date.now() - last < IDLE_MS) {
          setUser(cached); // offline tapi masih dalam batas 4 jam -> boleh lihat data terakhir
          setStatus('in');
        } else {
          clearLocal();
          setStatus('out');
        }
      });
  }, []);

  // Timer idle: direset oleh klik, sentuh, scroll, ketik, kembali ke tab.
  useEffect(() => {
    if (status !== 'in') return;
    let lastWrite = 0;
    let lastPing = Date.now();
    const touch = () => {
      const now = Date.now();
      if (now - lastActivity() > IDLE_MS) return void logout('idle');
      if (now - lastWrite > 10_000) {
        lastWrite = now;
        ls.set(KEYS.activity, String(now));
      }
      if (now - lastPing > PING_MS && navigator.onLine) {
        lastPing = now;
        api('/api/me').catch(() => {});
      }
    };
    const onVisible = () => document.visibilityState === 'visible' && touch();
    const events = ['pointerdown', 'keydown', 'touchstart', 'wheel'] as const;
    events.forEach((ev) => window.addEventListener(ev, touch, { passive: true }));
    window.addEventListener('scroll', touch, { passive: true, capture: true });
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', touch);
    const timer = window.setInterval(() => {
      if (Date.now() - lastActivity() > IDLE_MS) logout('idle');
    }, 30_000);
    const onUnauthorized = () => statusRef.current === 'in' && logout('expired');
    window.addEventListener('krh:unauthorized', onUnauthorized);
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, touch));
      window.removeEventListener('scroll', touch, { capture: true });
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', touch);
      window.removeEventListener('krh:unauthorized', onUnauthorized);
      clearInterval(timer);
    };
  }, [status, logout]);

  const login = useCallback(async (username: string, password: string) => {
    const { user } = await api<{ user: SessionUser; firstLogin: boolean }>('/api/login', {
      method: 'POST',
      json: { username, password },
    });
    ls.set(KEYS.user, JSON.stringify(user));
    ls.set(KEYS.activity, String(Date.now()));
    setUser(user);
    setMessage('');
    setFreshLogin(true);
    setStatus('in');
  }, []);

  const consumeFreshLogin = useCallback(() => setFreshLogin(false), []);

  return (
    <Ctx.Provider value={{ status, user, message, freshLogin, consumeFreshLogin, login, logout }}>{children}</Ctx.Provider>
  );
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth di luar AuthProvider');
  return c;
}
