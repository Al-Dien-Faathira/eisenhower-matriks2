import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal } from 'lucide-react';
import { useData } from '../state/data';
import { activeFilterCount, allCategories, applyFilter, filterFromParams, filterToParams, type HotelFilter } from '../lib/hotels';
import { LeafletMap } from '../components/LeafletMap';
import { FilterSheet } from '../components/FilterControls';
import { HotelRow } from '../components/HotelCard';
import { Empty, PageTitle, Skeleton } from '../components/ui';

export default function MapPage() {
  const { data } = useData();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const f = useMemo(() => filterFromParams(params), [params]);
  const hotels = data?.hotels || [];
  const list = useMemo(() => applyFilter(hotels, f), [hotels, f]);
  const onMap = list.filter((h) => h.lat != null);
  const set = (n: HotelFilter) => {
    setSelected(null);
    setParams(filterToParams(n), { replace: true });
  };
  const n = activeFilterCount(f);

  return (
    <div>
      <PageTitle title="Maps" sub={data ? `${onMap.length} dari ${list.length} hotel tampil di peta` : 'Memuat…'} />
      <div className="mb-3 flex gap-2">
        <select className="chip flex-1 appearance-none !py-2.5" value={f.city || ''} onChange={(e) => set({ ...f, city: e.target.value || undefined })} aria-label="Kota">
          <option value="">Semua kota</option>
          {data?.cities.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <button className="chip relative !py-2.5" onClick={() => setOpen(true)}>
          <SlidersHorizontal className="h-4 w-4" /> Filter
          {n > 0 && <span className="grid h-5 w-5 place-items-center rounded-full bg-brown text-[10px] font-bold text-white">{n}</span>}
        </button>
      </div>

      {data ? (
        <LeafletMap
          hotels={onMap}
          selectedId={selected}
          onSelect={setSelected}
          onOpen={(id) => nav(`/hotel/${encodeURIComponent(id)}`)}
          fitKey={`${f.city}|${list.length}`}
          className="h-[52vh] min-h-[300px] shadow-card lg:h-[60vh]"
        />
      ) : (
        <Skeleton className="h-[52vh] w-full" />
      )}
      {data && data.coordPending > 0 && <p className="mt-2 text-center text-xs text-muted">Sedang memproses lokasi {data.coordPending} hotel…</p>}

      <h2 className="h-section mb-2 mt-6">Daftar hotel ({list.length})</h2>
      {data && !list.length ? (
        <Empty />
      ) : (
        <div className="card grid p-1.5 lg:grid-cols-2">
          {list.map((h) => (
            <HotelRow
              key={h.id}
              h={h}
              active={selected === h.id}
              onClick={() => {
                if (h.lat == null) return nav(`/hotel/${encodeURIComponent(h.id)}`);
                setSelected(h.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          ))}
        </div>
      )}
      <FilterSheet open={open} onClose={() => setOpen(false)} value={f} onApply={set} categories={allCategories(hotels)} showSort={false} count={(x) => applyFilter(hotels, x).length} />
    </div>
  );
}
