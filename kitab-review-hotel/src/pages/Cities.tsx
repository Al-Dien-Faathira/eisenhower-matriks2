import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useData } from '../state/data';
import { Empty, ErrorBox, Img, PageTitle, Skeleton } from '../components/ui';
import { sortHotels } from '../lib/hotels';

export default function Cities() {
  const { data, error, reload } = useData();
  const hotels = data?.hotels || [];
  return (
    <div>
      <PageTitle title="Pilih kota" sub="Hotel yang sudah direview, dikelompokkan per kota." />
      {error && !data && <ErrorBox message={error} onRetry={() => reload()} />}
      <Link to="/hotel/semua" className="mb-4 flex items-center justify-between rounded-3xl bg-moss-soft px-5 py-4 text-cream-50 shadow-card">
        <div>
          <p className="font-bold">Semua kota</p>
          <p className="text-xs text-moss-200">{hotels.length} hotel</p>
        </div>
        <ChevronRight className="h-5 w-5" />
      </Link>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {!data && Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="aspect-[4/3]" />)}
        {data?.cities.map((c) => {
          const list = hotels.filter((h) => h.city === c);
          const cover = sortHotels(list, 'rating').find((h) => h.photos[0])?.photos[0];
          return (
            <Link key={c} to={`/hotel/kota/${encodeURIComponent(c)}`} className="group relative block aspect-[4/3] overflow-hidden rounded-3xl shadow-card">
              <Img src={cover} alt={c} className="absolute inset-0 h-full w-full transition group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-moss-900/85 via-moss-900/20 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-3.5 text-cream-50">
                <p className="text-[1.05rem] font-bold leading-tight">{c}</p>
                <p className="text-xs text-cream-100/80">{list.length} hotel</p>
              </div>
            </Link>
          );
        })}
      </div>
      {data && !data.cities.length && <Empty title="Belum ada kota" hint="Tambahkan tab kota di spreadsheet." />}
    </div>
  );
}
