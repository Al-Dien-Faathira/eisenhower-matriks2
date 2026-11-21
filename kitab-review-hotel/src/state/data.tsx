import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { DataPayload, Hotel } from '../../shared/types';
import { api, ApiError } from '../lib/api';
import { KEYS, ls } from '../lib/storage';
import { useAuth } from './auth';

interface DataCtx {
  data: DataPayload | null;
  loading: boolean;
  error: string;
  /** true = menampilkan data terakhir yang tersimpan karena sedang offline */
  offline: boolean;
  byId: Map<string, Hotel>;
  reload: (force?: boolean) => Promise<void>;
}

const Ctx = createContext<DataCtx | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const [data, setData] = useState<DataPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [offline, setOffline] = useState(false);
  const pendingTries = useRef(0);

  const reload = useCallback(async (force = false) => {
    setLoading(true);
    setError('');
    try {
      const d = await api<DataPayload>('/api/data' + (force ? '?refresh=1' : ''));
      setData(d);
      setOffline(false);
      ls.set(KEYS.data, JSON.stringify(d));
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 401) return;
      const cached = ls.json<DataPayload>(KEYS.data);
      if (cached) {
        setData((cur) => cur || cached);
        setOffline(err.offline);
        if (!err.offline) setError(err.message);
      } else setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status !== 'in') {
      setData(null);
      return;
    }
    const cached = ls.json<DataPayload>(KEYS.data);
    if (cached) setData(cached);
    pendingTries.current = 0;
    reload();
  }, [status, reload]);

  // Koordinat masih diproses di server -> ambil ulang beberapa kali.
  useEffect(() => {
    if (!data || data.coordPending <= 0 || offline || pendingTries.current >= 8) return;
    const t = setTimeout(() => {
      pendingTries.current++;
      reload();
    }, 20_000);
    return () => clearTimeout(t);
  }, [data, offline, reload]);

  useEffect(() => {
    const on = () => offline && reload();
    window.addEventListener('online', on);
    return () => window.removeEventListener('online', on);
  }, [offline, reload]);

  const byId = useMemo(() => new Map((data?.hotels || []).map((h) => [h.id, h])), [data]);

  return <Ctx.Provider value={{ data, loading, error, offline, byId, reload }}>{children}</Ctx.Provider>;
}

export function useData() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useData di luar DataProvider');
  return c;
}
