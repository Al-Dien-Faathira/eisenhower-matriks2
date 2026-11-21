import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Building2, MapPinned, MousePointerClick, Search, Wallet, X } from 'lucide-react';
import { useAuth } from '../state/auth';
import { useData } from '../state/data';
import { applyFilter, PRICE_PRESETS, allCategories, sortHotels, filterToParams } from '../lib/hotels';
import { rupiahShort, dateId } from '../lib/format';
import { norm } from '../lib/text';
import { HotelCard, HotelRow } from '../components/HotelCard';
import { SimpleBar } from '../components/Charts';
import { CardSkeletons, CategoryChip, Empty, ErrorBox, Img, SectionHead, Skeleton } from '../components/ui';
import type { Hotel } from '../../shared/types';

function greet() {
  const h = new Date().getHours();
  return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 19 ? 'Selamat sore' : 'Selamat malam';
}

export default function Home() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useData();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const [price, setPrice] = useState('');

  const hotels = data?.hotels || [];
  const searching = !!(q.trim() || city || price);
  const results = useMemo(() => (searching ? applyFilter(hotels, { q, city: city || undefined, price: price || undefined }) : []), [hotels, q, city, price, searching]);

  const stats = useMemo(() => {
    const priced = hotels.filter((h) => h.price != null);
    const avg = priced.length ? priced.reduce((s, h) => s + h.price!, 0) / priced.length : null;
    return { total: hotels.length, cities: data?.cities.length || 0, avg };
  }, [hotels, data]);

  const perCity = useMemo(
    () => (data?.cities || []).map((c) => ({ name: c, value: hotels.filter((h) => h.city === c).length })).sort((a, b) => b.value - a.value),
    [data, hotels],
  );
  const latest = useMemo(() => sortHotels(hotels, 'terbaru').slice(0, 5), [hotels]);
  const top = useMemo(() => sortHotels(hotels, 'rating').slice(0, 5), [hotels]);
  const cheapest = useMemo(
    () =>
      (data?.cities || [])
        .map((c) => sortHotels(hotels.filter((h) => h.city === c && h.price != null), 'murah')[0])
        .filter(Boolean) as Hotel[],
    [data, hotels],
  );
  const clicked = useMemo(() => {
    return (data?.topClicked || [])
      .map((t) => ({
        t,
        h: hotels.find((h) => h.city === t.city && norm(h.name) === norm(t.name) && norm(h.roomType) === norm(t.roomType)) ||
          hotels.find((h) => h.city === t.city && norm(h.name) === norm(t.name)),
      }))
      .filter((x) => x.h) as { t: { count: number }; h: Hotel }[];
  }, [data, hotels]);
  const cats = useMemo(() => allCategories(hotels), [hotels]);

  const findHotel = (cityName: string, name: string) =>
    name ? hotels.find((h) => norm(h.name) === norm(name) && (!cityName || h.city === cityName)) : undefined;

  return (
    <div className="space-y-8">
      {/* Hero: gradien hijau soft seperti contoh */}
      <section className="bg-hero -mx-4 -mt-1 rounded-b-4xl px-4 pb-6 pt-3 lg:mx-0 lg:mt-2 lg:rounded-4xl lg:px-8 lg:py-8">
        <p className="text-sm text-muted">{greet()},</p>
        <h1 className="text-[1.6rem] font-extrabold leading-tight tracking-tight">{user?.name || 'Kamu'} 👋</h1>
        <p className="mt-1 text-sm text-muted">Mau nginep di mana hari ini?</p>
        <label className="mt-4 flex items-center gap-3 rounded-full bg-surface px-4 shadow-card">
          <Search className="h-[18px] w-[18px] text-muted" />
          <input
            className="w-full bg-transparent py-3 text-[0.95rem] outline-none placeholder:text-muted"
            placeholder="Cari nama hotel atau kota…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            type="search"
          />
          {q && (
            <button onClick={() => setQ('')} aria-label="Hapus pencarian">
              <X className="h-4 w-4 text-muted" />
            </button>
          )}
        </label>
        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
          <select className="chip appearance-none pr-6" value={city} onChange={(e) => setCity(e.target.value)} aria-label="Filter kota">
            <option value="">Semua kota</option>
            {data?.cities.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          {PRICE_PRESETS.map((p) => (
            <button key={p.key} className={`chip ${price === p.key ? 'chip-on' : ''}`} onClick={() => setPrice(price === p.key ? '' : p.key)}>
              {p.label}
            </button>
          ))}
        </div>
      </section>

      {error && !data && <ErrorBox message={error} onRetry={() => reload()} />}

      {searching ? (
        <section>
          <SectionHead
            title={`Hasil pencarian (${results.length})`}
            to={`/hotel/${city ? 'kota/' + encodeURIComponent(city) : 'semua'}?${filterToParams({ q, price: price || undefined }, false)}`}
            action="Buka dengan filter lengkap"
          />
          {!data ? <CardSkeletons /> : results.length ? (
            <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 xl:grid-cols-4">
              {results.slice(0, 24).map((h) => (
                <HotelCard key={h.id} h={h} showCity />
              ))}
            </div>
          ) : (
            <Empty hint="Coba kata kunci lain atau longgarkan filter." />
          )}
        </section>
      ) : (
        <>
          {/* Statistik */}
          <section className="grid grid-cols-3 gap-2.5">
            {[
              { icon: Building2, label: 'Total hotel', value: data ? String(stats.total) : null },
              { icon: MapPinned, label: 'Total kota', value: data ? String(stats.cities) : null },
              { icon: Wallet, label: 'Rata-rata mulai', value: data ? rupiahShort(stats.avg) : null },
            ].map((s) => (
              <div key={s.label} className="card p-3.5">
                <s.icon className="mb-2 h-4 w-4 text-brown" />
                {s.value == null ? <Skeleton className="h-6 w-12" /> : <p className="whitespace-nowrap text-[1.05rem] font-extrabold leading-tight sm:text-2xl">{s.value}</p>}
                <p className="mt-0.5 text-[11px] text-muted sm:text-xs">{s.label}</p>
              </div>
            ))}
          </section>

          {/* Highlight */}
          {(data?.highlights.length || 0) > 0 && (
            <section>
              <SectionHead title="Lagi Viral & Menarik" />
              <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 lg:mx-0 lg:px-0">
                {data!.highlights.map((hl, i) => {
                  const target = findHotel(hl.city, hl.hotelName);
                  const href = target ? `/hotel/${encodeURIComponent(target.id)}` : hl.link;
                  const inner = (
                    <div className="relative h-44 w-[82vw] max-w-sm shrink-0 snap-start overflow-hidden rounded-3xl sm:h-48">
                      <Img src={hl.image || target?.photos[0]} alt={hl.title} className="absolute inset-0 h-full w-full" />
                      <div className="absolute inset-0 bg-gradient-to-r from-moss-900/85 via-moss-900/50 to-transparent" />
                      <div className="relative flex h-full max-w-[75%] flex-col p-4 text-cream-50">
                        {hl.city && <span className="mb-1 text-[11px] uppercase tracking-wider text-moss-200">{hl.city}</span>}
                        <p className="line-clamp-2 font-bold leading-snug">{hl.title}</p>
                        {hl.body && <p className="mt-1 line-clamp-2 text-xs text-cream-100/85">{hl.body}</p>}
                        {href && (
                          <span className="mt-auto inline-flex w-fit items-center gap-1 rounded-full bg-cream-100 px-3 py-1.5 text-xs font-semibold text-moss-800">
                            Lihat <ArrowUpRight className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </div>
                    </div>
                  );
                  if (!href) return <div key={i}>{inner}</div>;
                  return target ? (
                    <Link key={i} to={href}>
                      {inner}
                    </Link>
                  ) : (
                    <a key={i} href={href} target="_blank" rel="noopener noreferrer">
                      {inner}
                    </a>
                  );
                })}
              </div>
            </section>
          )}

          {/* Grafik per kota */}
          <section className="card p-4">
            <SectionHead title="Jumlah hotel per kota" to="/hotel" action="Pilih kota" />
            {data ? (
              perCity.length ? (
                <>
                  <SimpleBar data={perCity} label="Hotel" onBarClick={(c) => nav(`/hotel/kota/${encodeURIComponent(c)}`)} />
                  <p className="mt-1 text-center text-[11px] text-muted">Tap batang untuk melihat hotel di kota tersebut</p>
                </>
              ) : (
                <Empty title="Belum ada data kota" />
              )
            ) : (
              <Skeleton className="h-52 w-full" />
            )}
          </section>

          <section>
            <SectionHead title="Review Terbaru" to="/hotel/semua?sort=terbaru" />
            {!data && loading ? <CardSkeletons n={4} /> : (
              <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 lg:mx-0 lg:grid lg:grid-cols-5 lg:px-0">
                {latest.map((h) => (
                  <div key={h.id} className="w-40 shrink-0 lg:w-auto">
                    <HotelCard h={h} showCity />
                    {h.reviewDate && <p className="px-1 pt-1 text-[11px] text-muted">{dateId(h.reviewDate)}</p>}
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="grid gap-8 lg:grid-cols-2">
            <section>
              <SectionHead title="Rating Tertinggi" to="/hotel/semua" />
              <div className="card p-1.5">
                {top.map((h, i) => <HotelRow key={h.id} h={h} rank={i + 1} />)}
                {data && !top.length && <Empty title="Belum ada hotel" />}
                {!data && <Skeleton className="m-2 h-40" />}
              </div>
            </section>
            <section>
              <SectionHead title="Paling Banyak Diklik" />
              <p className="-mt-2 mb-3 text-xs text-muted">Klik tombol booking dalam 7 hari terakhir</p>
              <div className="card p-1.5">
                {clicked.map(({ t, h }, i) => (
                  <HotelRow
                    key={h.id + i}
                    h={h}
                    rank={i + 1}
                    extra={
                      <span className="flex items-center gap-1 rounded-full bg-soft px-2 py-1 text-xs font-semibold text-primary">
                        <MousePointerClick className="h-3 w-3" />
                        {t.count}
                      </span>
                    }
                  />
                ))}
                {data && !clicked.length && <p className="p-6 text-center text-sm text-muted">Belum ada klik minggu ini.</p>}
                {!data && <Skeleton className="m-2 h-40" />}
              </div>
            </section>
          </div>

          <section>
            <SectionHead title="Paling Murah per Kota" />
            <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 lg:mx-0 lg:grid lg:grid-cols-4 lg:px-0">
              {cheapest.map((h) => (
                <div key={h.id} className="w-40 shrink-0 lg:w-auto">
                  <HotelCard h={h} showCity />
                </div>
              ))}
            </div>
          </section>

          <section>
            <SectionHead title="Jelajah Kategori" />
            <div className="flex flex-wrap gap-2">
              {cats.map((c) => (
                <Link key={c} to={`/hotel/semua?kat=${encodeURIComponent(c)}`}>
                  <CategoryChip name={c} />
                </Link>
              ))}
              {!data && Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-9 w-28 !rounded-full" />)}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
