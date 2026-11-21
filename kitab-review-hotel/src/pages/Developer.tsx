import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, ExternalLink, Loader2, RefreshCw, ShieldAlert } from 'lucide-react';
import { OTA_LIST, REQUEST_STATUSES, type ClickRow, type Hotel, type ReviewRequest } from '../../shared/types';
import { api, ApiError } from '../lib/api';
import { dateId, dateTimeId, ymdLocal } from '../lib/format';
import { useAuth } from '../state/auth';
import { useData } from '../state/data';
import { useToast } from '../state/toast';
import { SimpleBar, SimpleLine } from '../components/Charts';
import { OTA_STYLE } from '../components/BookingSheet';
import { Empty, ErrorBox, PageTitle, Skeleton } from '../components/ui';
import { STATUS_STYLE } from './RequestReview';

type Tab = 'klik' | 'request' | 'kualitas';

export default function Developer() {
  const { user } = useAuth();
  const { reload, data } = useData();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('klik');
  const [busy, setBusy] = useState(false);
  const [sheetUrl, setSheetUrl] = useState('');

  useEffect(() => {
    if (user?.role === 'developer') api<{ sheetUrl: string }>('/api/dev/refresh').then((r) => setSheetUrl(r.sheetUrl)).catch(() => {});
  }, [user]);

  if (user?.role !== 'developer')
    return <Empty title="Menu ini khusus developer" hint="Akunmu tidak punya akses ke menu Developer." action={<Link to="/" className="btn-primary">Kembali ke Home</Link>} />;

  const refresh = async () => {
    setBusy(true);
    try {
      await api('/api/dev/refresh', { method: 'POST' });
      await reload(true);
      toast('Data & koordinat dimuat ulang');
    } catch (e) {
      toast((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageTitle title="Developer" sub={data ? `Data per ${dateTimeId(data.generatedAt)}` : undefined} />
      <div className="mb-5 flex flex-wrap gap-2">
        <button className="btn-primary" onClick={refresh} disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Refresh data
        </button>
        {sheetUrl && (
          <a className="btn-ghost" href={sheetUrl} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="h-4 w-4" /> Buka spreadsheet
          </a>
        )}
      </div>
      {data && data.coordPending > 0 && <p className="-mt-2 mb-4 text-xs text-muted">Koordinat {data.coordPending} hotel masih diproses otomatis di latar belakang…</p>}
      <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto">
        {(
          [
            ['klik', 'Rekap klik booking'],
            ['request', 'Request Review'],
            ['kualitas', 'Cek kualitas data'],
          ] as [Tab, string][]
        ).map(([k, l]) => (
          <button key={k} className={`chip ${tab === k ? 'chip-on' : ''}`} onClick={() => setTab(k)}>
            {l}
          </button>
        ))}
      </div>
      {tab === 'klik' && <Clicks />}
      {tab === 'request' && <Requests />}
      {tab === 'kualitas' && <Quality hotels={data?.hotels || []} warnings={data?.warnings || []} />}
    </div>
  );
}

/* ------------------------------------------------------------------ Rekap klik */

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return ymdLocal(d);
}

function csv(rows: (string | number)[][]) {
  return rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

type Agg = { key: string; label: string; sub?: string; total: number; ota: Record<string, number> };

function aggregate(rows: ClickRow[], keyFn: (r: ClickRow) => [string, string, string?]): Agg[] {
  const m = new Map<string, Agg>();
  for (const r of rows) {
    const [key, label, sub] = keyFn(r);
    const cur = m.get(key) || { key, label, sub, total: 0, ota: {} };
    cur.total++;
    cur.ota[r.ota] = (cur.ota[r.ota] || 0) + 1;
    m.set(key, cur);
  }
  return [...m.values()].sort((a, b) => b.total - a.total);
}

function Clicks() {
  const [preset, setPreset] = useState<'7' | '30' | 'custom'>('7');
  const [from, setFrom] = useState(daysAgo(6));
  const [to, setTo] = useState(daysAgo(0));
  const [rows, setRows] = useState<ClickRow[] | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (preset !== 'custom') {
      setFrom(daysAgo(Number(preset) - 1));
      setTo(daysAgo(0));
    }
  }, [preset]);

  const load = () => {
    setRows(null);
    setErr('');
    api<{ clicks: ClickRow[] }>(`/api/dev/clicks?from=${from}&to=${to}`)
      .then((r) => setRows(r.clicks))
      .catch((e: ApiError) => setErr(e.message));
  };
  useEffect(load, [from, to]);

  const perOta = useMemo(() => OTA_LIST.map((o) => ({ name: OTA_STYLE[o].label, value: (rows || []).filter((r) => r.ota === o).length })), [rows]);
  const trend = useMemo(() => {
    const out: { name: string; value: number }[] = [];
    if (!rows) return out;
    const counts = new Map<string, number>();
    for (const r of rows) {
      const k = ymdLocal(new Date(r.timestamp));
      counts.set(k, (counts.get(k) || 0) + 1);
    }
    const d = new Date(from + 'T00:00:00');
    const end = new Date(to + 'T00:00:00');
    for (let i = 0; d <= end && i < 400; i++) {
      const k = ymdLocal(d);
      out.push({ name: `${d.getDate()}/${d.getMonth() + 1}`, value: counts.get(k) || 0 });
      d.setDate(d.getDate() + 1);
    }
    return out;
  }, [rows, from, to]);
  const byCity = useMemo(() => aggregate(rows || [], (r) => [r.city, r.city]), [rows]);
  const byHotel = useMemo(() => aggregate(rows || [], (r) => [`${r.city}|${r.name}|${r.roomType}`, r.name, `${r.city}${r.roomType ? ' · ' + r.roomType : ''}`]), [rows]);

  const exportCsv = () => {
    if (!rows) return;
    download(
      `klik-booking_${from}_${to}.csv`,
      csv([['Timestamp', 'Username', 'Kota', 'Nama Hotel', 'Tipe Kamar', 'OTA'], ...rows.map((r) => [r.timestamp, r.username, r.city, r.name, r.roomType, r.ota])]),
    );
  };

  const table = (title: string, list: Agg[]) => (
    <section className="card mt-4 overflow-hidden">
      <h3 className="px-4 pt-4 font-bold">{title}</h3>
      <div className="overflow-x-auto">
        <table className="mt-2 w-full min-w-[480px] text-sm">
          <thead className="text-left text-xs text-muted">
            <tr>
              <th className="px-4 py-2 font-semibold">Nama</th>
              {OTA_LIST.map((o) => (
                <th key={o} className="px-2 py-2 text-right font-semibold">
                  {OTA_STYLE[o].label}
                </th>
              ))}
              <th className="px-4 py-2 text-right font-semibold">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {list.map((a) => (
              <tr key={a.key}>
                <td className="px-4 py-2">
                  <p className="font-medium">{a.label}</p>
                  {a.sub && <p className="text-xs text-muted">{a.sub}</p>}
                </td>
                {OTA_LIST.map((o) => (
                  <td key={o} className="px-2 py-2 text-right tabular-nums">
                    {a.ota[o] || 0}
                  </td>
                ))}
                <td className="px-4 py-2 text-right font-bold tabular-nums">{a.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <p className="p-6 text-center text-sm text-muted">Belum ada klik pada rentang ini.</p>}
      </div>
    </section>
  );

  return (
    <div>
      <div className="card flex flex-wrap items-end gap-2 p-4">
        {(['7', '30', 'custom'] as const).map((p) => (
          <button key={p} className={`chip ${preset === p ? 'chip-on' : ''}`} onClick={() => setPreset(p)}>
            {p === 'custom' ? 'Custom' : `${p} hari`}
          </button>
        ))}
        {preset === 'custom' && (
          <div className="flex w-full gap-2 sm:w-auto">
            <input type="date" className="input !py-2 text-sm" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} aria-label="Dari tanggal" />
            <input type="date" className="input !py-2 text-sm" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} aria-label="Sampai tanggal" />
          </div>
        )}
        <button className="btn-ghost ml-auto !py-2" onClick={exportCsv} disabled={!rows?.length}>
          <Download className="h-4 w-4" /> Export CSV
        </button>
      </div>
      <p className="mt-2 text-xs text-muted">
        {dateId(from)} – {dateId(to)}
      </p>

      {err && <div className="mt-4"><ErrorBox message={err} onRetry={load} /></div>}
      {!rows && !err && <Skeleton className="mt-4 h-64" />}
      {rows && (
        <>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            <div className="card col-span-2 p-4 sm:col-span-1">
              <p className="text-xs text-muted">Total klik</p>
              <p className="text-3xl font-extrabold">{rows.length}</p>
            </div>
            {perOta.map((o) => (
              <div key={o.name} className="card p-4">
                <p className="text-xs text-muted">{o.name}</p>
                <p className="text-2xl font-extrabold">{o.value}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <section className="card p-4">
              <h3 className="mb-2 font-bold">Klik per OTA</h3>
              <SimpleBar data={perOta} label="Klik" />
            </section>
            <section className="card p-4">
              <h3 className="mb-2 font-bold">Tren harian</h3>
              <SimpleLine data={trend} label="Klik" height={220} />
            </section>
          </div>
          {table('Per kota', byCity)}
          {table('Per hotel', byHotel)}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Request */

function Requests() {
  const [list, setList] = useState<ReviewRequest[] | null>(null);
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState<number | null>(null);
  const toast = useToast();
  const load = () => {
    setErr('');
    api<{ requests: ReviewRequest[] }>('/api/requests?all=1')
      .then((r) => setList(r.requests))
      .catch((e: ApiError) => setErr(e.message));
  };
  useEffect(load, []);

  const counts = useMemo(() => {
    const hotel = new Map<string, number>();
    const city = new Map<string, number>();
    for (const r of list || []) {
      const hk = `${r.hotelName.trim()} (${r.city.trim()})`;
      hotel.set(hk, (hotel.get(hk) || 0) + 1);
      city.set(r.city.trim(), (city.get(r.city.trim()) || 0) + 1);
    }
    const top = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
    return { hotel: top(hotel), city: top(city) };
  }, [list]);

  const setStatus = async (r: ReviewRequest, status: string) => {
    setSaving(r.row);
    try {
      await api('/api/requests', { method: 'PATCH', json: { row: r.row, timestamp: r.timestamp, status } });
      setList((cur) => cur?.map((x) => (x.row === r.row ? { ...x, status } : x)) || null);
      toast('Status diperbarui');
    } catch (e) {
      toast((e as ApiError).message);
      load();
    } finally {
      setSaving(null);
    }
  };

  if (err) return <ErrorBox message={err} onRetry={load} />;
  if (!list) return <Skeleton className="h-64" />;
  if (!list.length) return <Empty title="Belum ada request" />;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {[
          ['Request per hotel', counts.hotel],
          ['Request per kota', counts.city],
        ].map(([title, rows]) => (
          <section key={title as string} className="card p-4">
            <h3 className="mb-2 font-bold">{title as string}</h3>
            <ul className="space-y-1 text-sm">
              {(rows as [string, number][]).map(([k, n]) => (
                <li key={k} className="flex justify-between gap-3">
                  <span className="truncate">{k}</span>
                  <b className="tabular-nums">{n}</b>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <section className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs text-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Waktu</th>
                <th className="px-2 py-3 font-semibold">Pengguna</th>
                <th className="px-2 py-3 font-semibold">Hotel</th>
                <th className="px-2 py-3 font-semibold">Catatan</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.map((r) => (
                <tr key={r.row} className="align-top">
                  <td className="whitespace-nowrap px-4 py-3 text-xs">{dateTimeId(r.timestamp)}</td>
                  <td className="px-2 py-3">@{r.username}</td>
                  <td className="px-2 py-3">
                    <p className="font-medium">{r.hotelName}</p>
                    <p className="text-xs text-muted">{r.city}</p>
                  </td>
                  <td className="max-w-[220px] px-2 py-3 text-xs">{r.note || '-'}</td>
                  <td className="px-4 py-3">
                    <select
                      className={`rounded-full border-0 px-2.5 py-1 text-xs font-bold ${STATUS_STYLE[r.status] || STATUS_STYLE.Baru}`}
                      value={r.status}
                      disabled={saving === r.row}
                      onChange={(e) => setStatus(r, e.target.value)}
                    >
                      {REQUEST_STATUSES.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ Kualitas data */

const CHECKS: { key: string; label: string; test: (h: Hotel) => string | null }[] = [
  { key: 'harga', label: 'Tanpa Harga Angka', test: (h) => (h.price == null ? 'Kolom Harga Angka kosong / bukan angka' : null) },
  { key: 'foto', label: 'Tanpa Foto', test: (h) => (!h.photos.length ? 'Kolom Foto kosong' : null) },
  { key: 'video', label: 'Tanpa link video', test: (h) => (!h.tiktok && !h.instagram && !h.youtube ? 'Link TikTok / Instagram / YouTube kosong' : null) },
  { key: 'booking', label: 'Tanpa link booking', test: (h) => (!Object.keys(h.ota).length ? 'Semua kolom Traveloka / Tiket / Agoda / Trip kosong' : null) },
  { key: 'tanggal', label: 'Tanpa Tanggal', test: (h) => (!h.reviewDate ? 'Tanggal Review kosong / format tidak dikenal' : null) },
  { key: 'koordinat', label: 'Koordinat gagal', test: (h) => (h.coordStatus === 'ok' || h.coordStatus === 'pending' ? null : h.coordReason || 'Koordinat tidak terbaca') },
];

function Quality({ hotels, warnings }: { hotels: Hotel[]; warnings: string[] }) {
  const [active, setActive] = useState('koordinat');
  const check = CHECKS.find((c) => c.key === active)!;
  const issues = hotels.map((h) => ({ h, reason: check.test(h) })).filter((x) => x.reason);
  return (
    <div>
      <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto">
        {CHECKS.map((c) => {
          const n = hotels.filter((h) => c.test(h)).length;
          return (
            <button key={c.key} className={`chip ${active === c.key ? 'chip-on' : ''}`} onClick={() => setActive(c.key)}>
              {c.label}
              <span className={`rounded-full px-1.5 text-[11px] font-bold ${n ? 'bg-brown text-white' : 'bg-surface2 text-muted'}`}>{n}</span>
            </button>
          );
        })}
      </div>
      {warnings.length > 0 && (
        <div className="card mb-4 p-4 text-sm">
          <p className="mb-1 flex items-center gap-2 font-bold">
            <ShieldAlert className="h-4 w-4 text-brown" /> Baris yang gagal dibaca
          </p>
          <ul className="list-disc pl-5 text-xs text-muted">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}
      {issues.length ? (
        <div className="card divide-y divide-line">
          {issues.map(({ h, reason }) => (
            <div key={h.id} className="flex items-start gap-3 p-4">
              <div className="min-w-0 flex-1">
                <Link to={`/hotel/${encodeURIComponent(h.id)}`} className="font-semibold hover:text-primary">
                  {h.name}
                </Link>
                <p className="text-xs text-muted">
                  Tab {h.city} · baris {h.row}
                  {h.roomType ? ` · ${h.roomType}` : ''}
                </p>
                <p className="mt-1 text-sm text-brown">{reason}</p>
                {active === 'koordinat' && h.mapsUrl && (
                  <a href={h.mapsUrl} target="_blank" rel="noopener noreferrer" className="mt-1 block truncate text-xs text-primary underline">
                    {h.mapsUrl}
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Empty title="Semua beres 🎉" hint="Tidak ada hotel dengan masalah ini." />
      )}
    </div>
  );
}
