import { useMemo, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useData } from '../state/data';
import { priceLabel } from '../lib/format';
import { sortHotels, hotelTitle } from '../lib/hotels';
import { norm } from '../lib/text';
import { availableOtas, OtaButton, OTA_STYLE } from '../components/BookingSheet';
import { Empty, Img, PageTitle, RatingBadge, Skeleton } from '../components/ui';
import { categoryInfo } from '../lib/categories';
import type { Hotel } from '../../shared/types';

export default function Compare() {
  const { data } = useData();
  const [p, setP] = useSearchParams();
  const city = p.get('kota') || '';
  const list = useMemo(() => sortHotels((data?.hotels || []).filter((h) => h.city === city), 'rating'), [data, city]);
  const a = list.find((h) => h.id === p.get('a'));
  const b = list.find((h) => h.id === p.get('b'));

  const update = (k: string, v: string) => {
    const n = new URLSearchParams(p);
    if (v) n.set(k, v);
    else n.delete(k);
    if (k === 'kota') {
      n.delete('a');
      n.delete('b');
    }
    setP(n, { replace: true });
  };

  const select = (k: 'a' | 'b', other?: Hotel) => (
    <select className="input !py-2.5 text-sm" value={p.get(k) || ''} onChange={(e) => update(k, e.target.value)} disabled={!city} aria-label={`Hotel ${k === 'a' ? 1 : 2}`}>
      <option value="">Pilih hotel {k === 'a' ? 1 : 2}</option>
      {list.map((h) => (
        <option key={h.id} value={h.id} disabled={h.id === other?.id}>
          {hotelTitle(h)}
        </option>
      ))}
    </select>
  );

  const shared = new Set(a && b ? a.categories.map(norm).filter((c) => b.categories.map(norm).includes(c)) : []);

  const row = (label: string, render: (h: Hotel) => ReactNode) => (
    <div className="border-t border-line py-3">
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</p>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div>{render(a!)}</div>
        <div>{render(b!)}</div>
      </div>
    </div>
  );

  const cats = (h: Hotel) => (
      <div className="flex flex-wrap gap-1">
        {h.categories.map((c) => {
          const same = shared.has(norm(c));
          const Icon = categoryInfo(c).icon;
          return (
            <span key={c} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${same ? 'bg-primary text-primary-ink' : 'bg-surface2'}`}>
              {same ? <Check className="h-3 w-3" /> : <Icon className="h-3 w-3" />}
              {c}
            </span>
          );
        })}
        {!h.categories.length && '-'}
      </div>
    );

  return (
    <div>
      <PageTitle title="Bandingkan" sub="Bandingkan 2 hotel dari kota yang sama." />
      {!data ? (
        <Skeleton className="h-64" />
      ) : (
        <>
          <div className="card space-y-3 p-4">
            <select className="input !py-2.5 text-sm" value={city} onChange={(e) => update('kota', e.target.value)} aria-label="Kota">
              <option value="">Pilih kota</option>
              {data.cities.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              {select('a', b)}
              {select('b', a)}
            </div>
          </div>

          {!a || !b ? (
            <Empty title="Pilih kota lalu 2 hotel" hint="Hasil perbandingan akan tampil berdampingan di sini." />
          ) : (
            <div className="card mt-4 p-4">
              <div className="grid grid-cols-2 gap-3">
                {[a, b].map((h) => (
                  <Link key={h.id} to={`/hotel/${encodeURIComponent(h.id)}`}>
                    <Img src={h.photos[0]} alt={h.name} className="aspect-square w-full rounded-2xl" />
                    <p className="mt-2 line-clamp-2 text-sm font-bold leading-snug">{h.name}</p>
                  </Link>
                ))}
              </div>
              {row('Rating', (h) => <RatingBadge value={h.rating} />)}
              {row('Harga', (h) => <span className="font-semibold">{priceLabel(h)}</span>)}
              {row('Tipe kamar', (h) => h.roomType || '-')}
              {row(`Kategori (${shared.size} sama)`, cats)}
              {row('Alamat', (h) => <span className="text-xs">{h.address || '-'}</span>)}
              {row('OTA tersedia', (h) => <span className="text-xs">{availableOtas(h).map((o) => OTA_STYLE[o].label).join(', ') || '-'}</span>)}
              {row('Booking', (h) => (
                <div className="space-y-2">
                  {availableOtas(h).map((o) => (
                    <OtaButton key={o} h={h} ota={o} />
                  ))}
                  {!availableOtas(h).length && <span className="text-xs text-muted">Belum ada link</span>}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
