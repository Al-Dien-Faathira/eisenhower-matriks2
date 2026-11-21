import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import type { ReviewRequest } from '../../shared/types';
import { api, ApiError } from '../lib/api';
import { dateId } from '../lib/format';
import { useData } from '../state/data';
import { ErrorBox, PageTitle, Skeleton } from '../components/ui';

export const STATUS_STYLE: Record<string, string> = {
  Baru: 'bg-sage/30 text-primary',
  Dipertimbangkan: 'bg-brown/15 text-brown',
  'Sudah Direview': 'bg-primary text-primary-ink',
  Ditolak: 'bg-surface2 text-muted',
};

export default function RequestReview() {
  const { data } = useData();
  const [hotelName, setHotel] = useState('');
  const [city, setCity] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const [mine, setMine] = useState<ReviewRequest[] | null>(null);
  const [listErr, setListErr] = useState('');

  const load = () =>
    api<{ requests: ReviewRequest[] }>('/api/requests')
      .then((r) => setMine(r.requests))
      .catch((e: ApiError) => setListErr(e.message));
  useEffect(() => {
    load();
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      await api('/api/requests', { method: 'POST', json: { hotelName, city, note } });
      setDone(true);
      setHotel('');
      setNote('');
      load();
    } catch (e) {
      setErr((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageTitle title="Request Review" sub="Ada hotel yang pengen kamu lihat reviewnya? Usulkan di sini." back="/lainnya" />
      {done ? (
        <div className="card animate-pop p-6 text-center">
          <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-primary" />
          <p className="text-lg font-bold">Terima kasih! 🌿</p>
          <p className="mt-1 text-sm text-muted">Request kamu sudah tercatat. Pantau statusnya di bawah.</p>
          <button className="btn-ghost mt-4" onClick={() => setDone(false)}>
            Kirim request lain
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="card space-y-4 p-5">
          <label className="block">
            <span className="label">Nama Hotel *</span>
            <input className="input" value={hotelName} onChange={(e) => setHotel(e.target.value)} maxLength={150} required placeholder="mis. Hotel Kenangan" />
          </label>
          <label className="block">
            <span className="label">Kota *</span>
            <input className="input" list="krh-cities" value={city} onChange={(e) => setCity(e.target.value)} maxLength={60} required placeholder="Pilih atau ketik kota baru" />
            <datalist id="krh-cities">
              {data?.cities.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <label className="block">
            <span className="label">Catatan (opsional)</span>
            <textarea className="input min-h-24" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} placeholder="mis. pengen tahu kamar tipe deluxe-nya" />
          </label>
          {err && <p className="text-sm text-brown">{err}</p>}
          <button className="btn-primary w-full" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Kirim request
          </button>
        </form>
      )}

      <h2 className="h-section mb-3 mt-8">Request saya</h2>
      {listErr && <ErrorBox message={listErr} onRetry={load} />}
      {!mine && !listErr && <Skeleton className="h-24" />}
      {mine && !mine.length && <p className="text-sm text-muted">Belum ada request.</p>}
      <div className="space-y-2">
        {mine?.map((r) => (
          <div key={r.row} className="card flex items-start gap-3 p-4">
            <div className="flex-1">
              <p className="font-semibold">{r.hotelName}</p>
              <p className="text-xs text-muted">
                {r.city} · {dateId(r.timestamp)}
              </p>
              {r.note && <p className="mt-1 text-sm">{r.note}</p>}
            </div>
            <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold ${STATUS_STYLE[r.status] || STATUS_STYLE.Baru}`}>{r.status}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
