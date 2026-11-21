import { lazy, Suspense, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Columns2, ExternalLink, MapPin, Share2, ShoppingBag, Youtube, Instagram, Music2 } from 'lucide-react';
import { useData } from '../state/data';
import { useToast } from '../state/toast';
import { categoryInfo } from '../lib/categories';
import { dateId, priceLabel } from '../lib/format';
import { sortHotels } from '../lib/hotels';
import { Gallery } from '../components/Gallery';
import { BookingSheet, availableOtas } from '../components/BookingSheet';
import { HotelCard } from '../components/HotelCard';
import { Empty, RatingBadge, SectionHead, Skeleton } from '../components/ui';

const LeafletMap = lazy(() => import('../components/LeafletMap').then((m) => ({ default: m.LeafletMap })));

export default function HotelDetail() {
  const { id = '' } = useParams();
  const { data, byId } = useData();
  const nav = useNavigate();
  const toast = useToast();
  const [booking, setBooking] = useState(false);
  const h = byId.get(decodeURIComponent(id));

  const others = useMemo(() => {
    if (!h || !data) return [];
    return sortHotels(data.hotels.filter((x) => x.city === h.city && x.id !== h.id && x.name !== h.name), 'rating').slice(0, 3);
  }, [h, data]);

  if (!data)
    return (
      <div className="space-y-4">
        <Skeleton className="aspect-[4/3] w-full !rounded-4xl" />
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  if (!h) return <Empty title="Hotel tidak ditemukan" hint="Mungkin datanya sudah diubah atau disembunyikan." action={<Link to="/hotel" className="btn-primary">Lihat daftar hotel</Link>} />;

  const share = async () => {
    const url = location.href;
    const text = `${h.name}${h.roomType ? ' · ' + h.roomType : ''} — review @lainwaktu.temulagi`;
    try {
      if (navigator.share) await navigator.share({ title: h.name, text, url });
      else {
        await navigator.clipboard.writeText(url);
        toast('Link disalin');
      }
    } catch {
      /* dibatalkan */
    }
  };
  const videos = [
    { url: h.tiktok, label: 'TikTok', icon: Music2 },
    { url: h.instagram, label: 'Instagram', icon: Instagram },
    { url: h.youtube, label: 'YouTube', icon: Youtube },
  ].filter((v) => v.url);
  const otas = availableOtas(h);

  return (
    <div className="pb-24 lg:pb-0">
      <button onClick={() => (history.length > 1 ? nav(-1) : nav(`/hotel/kota/${encodeURIComponent(h.city)}`))} className="mb-3 flex items-center gap-1 text-sm font-semibold text-muted">
        <ChevronLeft className="h-4 w-4" /> Kembali
      </button>

      <div className="lg:grid lg:grid-cols-[1.25fr_1fr] lg:gap-8">
        <div>
          <Gallery photos={h.photos} alt={h.name} />
        </div>

        <div className="mt-5 lg:mt-0">
          <Link to={`/hotel/kota/${encodeURIComponent(h.city)}`} className="text-xs font-semibold uppercase tracking-wider text-brown">
            {h.city}
          </Link>
          <h1 className="mt-1 text-[1.6rem] font-extrabold leading-tight tracking-tight">{h.name}</h1>
          {h.roomType && <p className="text-muted">{h.roomType}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <RatingBadge value={h.rating} className="!text-base" />
            <span className="font-bold">{priceLabel(h)}</span>
          </div>

          <div className="mt-5 hidden gap-2 lg:flex">
            <button className="btn-primary flex-1" onClick={() => setBooking(true)} disabled={!otas.length}>
              <ShoppingBag className="h-4 w-4" /> Booking
            </button>
            <Link to={`/bandingkan?kota=${encodeURIComponent(h.city)}&a=${encodeURIComponent(h.id)}`} className="btn-ghost">
              <Columns2 className="h-4 w-4" /> Bandingkan
            </Link>
            <button className="btn-ghost" onClick={share} aria-label="Bagikan">
              <Share2 className="h-4 w-4" />
            </button>
          </div>

          {h.categories.length > 0 && (
            <section className="mt-6">
              <h2 className="h-section mb-2">Kategori</h2>
              <ul className="space-y-2">
                {h.categories.map((c) => {
                  const info = categoryInfo(c);
                  return (
                    <li key={c} className="flex gap-3 rounded-2xl bg-surface p-3 shadow-card">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-soft text-primary">
                        <info.icon className="h-[18px] w-[18px]" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold">{c}</p>
                        <p className="text-xs text-muted">{info.desc}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      </div>

      {h.review && (
        <section className="card mt-6 p-5">
          <h2 className="h-section mb-2">Review</h2>
          <p className="whitespace-pre-line text-[0.95rem] leading-relaxed">{h.review}</p>
          {(h.reviewDate || h.updateDate) && (
            <p className="mt-3 text-xs text-muted">
              {h.reviewDate && `Direview ${dateId(h.reviewDate)}`}
              {h.reviewDate && h.updateDate && ' · '}
              {h.updateDate && `Diperbarui ${dateId(h.updateDate)}`}
            </p>
          )}
        </section>
      )}

      {videos.length > 0 && (
        <section className="mt-6">
          <h2 className="h-section mb-3">Review video</h2>
          <div className="flex flex-wrap gap-2">
            {videos.map((v) => (
              <a key={v.label} href={v.url} target="_blank" rel="noopener noreferrer" className="btn-ghost">
                <v.icon className="h-4 w-4" /> {v.label}
              </a>
            ))}
          </div>
        </section>
      )}

      <section className="mt-6">
        <h2 className="h-section mb-3">Lokasi</h2>
        <div className="card overflow-hidden p-4">
          {h.address && (
            <p className="flex gap-2 text-sm">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brown" />
              {h.address}
            </p>
          )}
          {h.lat != null && (
            <Suspense fallback={<Skeleton className="mt-3 h-48" />}>
              <LeafletMap hotels={[h]} mini className="mt-3 h-48" />
            </Suspense>
          )}
          {h.mapsUrl ? (
            <a href={h.mapsUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost mt-3 w-full">
              <ExternalLink className="h-4 w-4" /> Buka di Google Maps
            </a>
          ) : (
            !h.address && <p className="text-sm text-muted">Lokasi belum tersedia.</p>
          )}
        </div>
      </section>

      {others.length > 0 && (
        <section className="mt-8">
          <SectionHead title={`Hotel lain di ${h.city}`} to={`/hotel/kota/${encodeURIComponent(h.city)}`} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {others.map((o) => (
              <HotelCard key={o.id} h={o} />
            ))}
          </div>
        </section>
      )}

      {/* Bar aksi bawah (HP) */}
      <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+76px)] z-[550] px-4 lg:hidden">
        <div className="mx-auto flex max-w-md gap-2 rounded-full bg-surface/95 p-1.5 shadow-float backdrop-blur">
          <button className="grid h-11 w-11 place-items-center rounded-full bg-surface2" onClick={share} aria-label="Bagikan">
            <Share2 className="h-[18px] w-[18px]" />
          </button>
          <Link to={`/bandingkan?kota=${encodeURIComponent(h.city)}&a=${encodeURIComponent(h.id)}`} className="grid h-11 w-11 place-items-center rounded-full bg-surface2" aria-label="Bandingkan">
            <Columns2 className="h-[18px] w-[18px]" />
          </Link>
          <button className="btn-brown flex-1" onClick={() => setBooking(true)} disabled={!otas.length}>
            <ShoppingBag className="h-4 w-4" /> {otas.length ? 'Booking' : 'Belum ada link booking'}
          </button>
        </div>
      </div>

      <BookingSheet h={h} open={booking} onClose={() => setBooking(false)} />
    </div>
  );
}
