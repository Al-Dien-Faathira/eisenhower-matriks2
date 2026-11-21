import { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useData } from '../state/data';
import { activeFilterCount, allCategories, applyFilter, filterFromParams, filterToParams, PRICE_PRESETS, SORTS, type HotelFilter } from '../lib/hotels';
import { KEYS, ls } from '../lib/storage';
import { rupiah } from '../lib/format';
import { HotelCard } from '../components/HotelCard';
import { FilterSheet } from '../components/FilterControls';
import { CardSkeletons, Empty, ErrorBox, PageTitle } from '../components/ui';

export default function CityHotels() {
  const { city: cityParam } = useParams();
  const city = cityParam ? decodeURIComponent(cityParam) : '';
  const all = !city;
  const { data, error, reload } = useData();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const scopeKey = city || '*';

  // Ingat filter terakhir per kota: kembali ke halaman tanpa parameter -> pulihkan.
  useEffect(() => {
    const saved = ls.json<Record<string, string>>(KEYS.hotelFilters) || {};
    if (![...params.keys()].length && saved[scopeKey]) setParams(new URLSearchParams(saved[scopeKey]), { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeKey]);
  useEffect(() => {
    const saved = ls.json<Record<string, string>>(KEYS.hotelFilters) || {};
    saved[scopeKey] = params.toString();
    ls.set(KEYS.hotelFilters, JSON.stringify(saved));
  }, [params, scopeKey]);

  const f = useMemo<HotelFilter>(() => ({ ...filterFromParams(params), city: city || undefined }), [params, city]);
  const base = useMemo(() => (data?.hotels || []).filter((h) => all || h.city === city), [data, city, all]);
  const list = useMemo(() => applyFilter(base, f), [base, f]);
  const cats = useMemo(() => allCategories(base), [base]);
  const set = (next: HotelFilter) => setParams(filterToParams({ ...next, city: undefined }, false), { replace: true });
  const nFilters = activeFilterCount(f);

  const pills: { label: string; clear: HotelFilter }[] = [];
  if (f.price) pills.push({ label: PRICE_PRESETS.find((p) => p.key === f.price)?.label || f.price, clear: { ...f, price: undefined } });
  if (f.max) pills.push({ label: `Maks ${rupiah(f.max)}`, clear: { ...f, max: undefined } });
  if (f.rating) pills.push({ label: `★ ${f.rating}+`, clear: { ...f, rating: undefined } });
  for (const c of f.cats || []) pills.push({ label: c, clear: { ...f, cats: f.cats!.filter((x) => x !== c) } });

  return (
    <div>
      <PageTitle title={all ? 'Semua hotel' : city} sub={data ? `${list.length} dari ${base.length} hotel` : 'Memuat…'} back="/hotel" />
      {error && !data && <ErrorBox message={error} onRetry={() => reload()} />}

      <div className="sticky top-[calc(env(safe-area-inset-top)+64px)] z-[400] -mx-4 bg-bg/90 px-4 pb-3 pt-1 backdrop-blur-md lg:top-[64px]">
        <div className="flex gap-2">
          <label className="flex flex-1 items-center gap-2.5 rounded-full bg-surface px-4 shadow-card">
            <Search className="h-4 w-4 text-muted" />
            <input
              className="w-full bg-transparent py-2.5 text-sm outline-none placeholder:text-muted"
              placeholder={all ? 'Cari nama hotel atau kota…' : `Cari hotel di ${city}…`}
              value={f.q || ''}
              type="search"
              onChange={(e) => set({ ...f, q: e.target.value || undefined })}
            />
          </label>
          <button onClick={() => setOpen(true)} className="relative grid h-11 w-11 place-items-center rounded-full bg-primary text-primary-ink shadow-card" aria-label="Filter">
            <SlidersHorizontal className="h-[18px] w-[18px]" />
            {nFilters > 0 && <span className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-brown text-[10px] font-bold text-white">{nFilters}</span>}
          </button>
        </div>
        <div className="no-scrollbar mt-2.5 flex gap-2 overflow-x-auto">
          <select className="chip appearance-none" value={f.sort || 'rating'} onChange={(e) => set({ ...f, sort: e.target.value as HotelFilter['sort'] })} aria-label="Urutkan">
            {SORTS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
          {pills.map((p) => (
            <button key={p.label} className="chip chip-on" onClick={() => set(p.clear)}>
              {p.label} <X className="h-3.5 w-3.5" />
            </button>
          ))}
        </div>
      </div>

      {!data ? (
        <CardSkeletons n={6} />
      ) : list.length ? (
        <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 xl:grid-cols-4">
          {list.map((h) => (
            <HotelCard key={h.id} h={h} showCity={all} />
          ))}
        </div>
      ) : (
        <Empty
          hint="Coba longgarkan filter harga, rating, atau kategori."
          action={nFilters > 0 || f.q ? <button className="btn-ghost" onClick={() => set({ sort: f.sort })}>Hapus semua filter</button> : undefined}
        />
      )}

      <FilterSheet open={open} onClose={() => setOpen(false)} value={f} onApply={set} categories={cats} count={(x) => applyFilter(base, x).length} />
    </div>
  );
}
