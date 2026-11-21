import { Link } from 'react-router-dom';
import { MapPinOff } from 'lucide-react';
import type { Hotel } from '../../shared/types';
import { priceLabel, rupiahShort } from '../lib/format';
import { CategoryChip, Img, RatingBadge } from './ui';

export function HotelCard({ h, showCity }: { h: Hotel; showCity?: boolean }) {
  return (
    <Link to={`/hotel/${encodeURIComponent(h.id)}`} className="group block animate-pop">
      <div className="relative overflow-hidden rounded-3xl">
        <Img src={h.photos[0]} alt={h.name} className="aspect-[4/5] w-full transition duration-300 group-hover:scale-[1.03]" />
        {showCity && (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-surface/90 px-2.5 py-1 text-[11px] font-semibold backdrop-blur">{h.city}</span>
        )}
      </div>
      <div className="px-1 pt-2">
        <p className="line-clamp-2 text-[0.9rem] font-semibold leading-snug">{h.name}</p>
        {h.roomType && <p className="line-clamp-1 text-xs text-muted">{h.roomType}</p>}
        <div className="mt-1 flex items-center justify-between gap-2">
          <span className="text-[0.95rem] font-bold">{h.price != null ? rupiahShort(h.price) : <span className="text-xs font-medium text-muted">{priceLabel(h)}</span>}</span>
          <RatingBadge value={h.rating} />
        </div>
        {h.categories.length > 0 && (
          <div className="no-scrollbar mt-2 flex gap-1 overflow-x-auto">
            {h.categories.slice(0, 3).map((c) => (
              <CategoryChip key={c} name={c} small />
            ))}
          </div>
        )}
      </div>
    </Link>
  );
}

export function HotelRow({ h, onClick, active, rank, extra }: { h: Hotel; onClick?: () => void; active?: boolean; rank?: number; extra?: React.ReactNode }) {
  const inner = (
    <>
      {rank != null && <span className="w-5 shrink-0 text-center font-display text-lg text-muted">{rank}</span>}
      <Img src={h.photos[0]} alt={h.name} className="h-16 w-16 shrink-0 rounded-2xl" />
      <div className="min-w-0 flex-1 text-left">
        <p className="line-clamp-1 text-sm font-semibold">{h.name}</p>
        <p className="line-clamp-1 text-xs text-muted">
          {h.city}
          {h.roomType ? ` · ${h.roomType}` : ''}
        </p>
        <div className="mt-1 flex items-center gap-3">
          <span className="whitespace-nowrap text-sm font-bold">{h.price != null ? rupiahShort(h.price) : '-'}</span>
          <RatingBadge value={h.rating} />
        </div>
        {h.coordStatus !== 'ok' && onClick && (
          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-brown">
            <MapPinOff className="h-3 w-3" /> lokasi belum tersedia di peta
          </p>
        )}
      </div>
      {extra}
    </>
  );
  const cls = `flex w-full items-center gap-3 rounded-3xl p-2.5 transition ${active ? 'bg-soft ring-2 ring-primary/40' : 'hover:bg-surface2'}`;
  return onClick ? (
    <button type="button" onClick={onClick} className={cls}>
      {inner}
    </button>
  ) : (
    <Link to={`/hotel/${encodeURIComponent(h.id)}`} className={cls}>
      {inner}
    </Link>
  );
}
