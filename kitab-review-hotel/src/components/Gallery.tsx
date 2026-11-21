import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Img } from './ui';

/** Galeri foto: geser (scroll-snap), tap untuk layar penuh. */
export function Gallery({ photos, alt }: { photos: string[]; alt: string }) {
  const [idx, setIdx] = useState(0);
  const [full, setFull] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  const onScroll = () => {
    const el = ref.current;
    if (el) setIdx(Math.round(el.scrollLeft / el.clientWidth));
  };

  if (!photos.length) return <Img alt={alt} className="aspect-[4/3] w-full rounded-4xl sm:aspect-[16/9]" />;

  return (
    <div className="relative">
      <div ref={ref} onScroll={onScroll} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto rounded-4xl">
        {photos.map((p, i) => (
          <button key={p + i} className="w-full shrink-0 snap-center" onClick={() => setFull(i)} aria-label={`Lihat foto ${i + 1}`}>
            <Img src={p} alt={`${alt} foto ${i + 1}`} className="aspect-[4/3] w-full sm:aspect-[16/9]" />
          </button>
        ))}
      </div>
      {photos.length > 1 && (
        <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5">
          {photos.map((_, i) => (
            <span key={i} className={`h-1.5 rounded-full transition-all ${i === idx ? 'w-5 bg-white' : 'w-1.5 bg-white/60'}`} />
          ))}
        </div>
      )}
      {full != null && <Lightbox photos={photos} start={full} alt={alt} onClose={() => setFull(null)} />}
    </div>
  );
}

function Lightbox({ photos, start, alt, onClose }: { photos: string[]; start: number; alt: string; onClose: () => void }) {
  const [i, setI] = useState(start);
  const touchX = useRef<number | null>(null);
  const go = (d: number) => setI((cur) => (cur + d + photos.length) % photos.length);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  return createPortal(
    <div
      className="fixed inset-0 z-[1300] flex animate-fade items-center justify-center bg-black/95"
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current == null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
        touchX.current = null;
      }}
    >
      <img src={photos[i]} alt={`${alt} foto ${i + 1}`} className="max-h-full max-w-full object-contain" referrerPolicy="no-referrer" />
      <button onClick={onClose} className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/15 text-white pt-safe" aria-label="Tutup">
        <X className="h-5 w-5" />
      </button>
      {photos.length > 1 && (
        <>
          <button onClick={() => go(-1)} className="absolute left-3 grid h-10 w-10 place-items-center rounded-full bg-white/15 text-white" aria-label="Sebelumnya">
            <ChevronLeft />
          </button>
          <button onClick={() => go(1)} className="absolute right-3 grid h-10 w-10 place-items-center rounded-full bg-white/15 text-white" aria-label="Berikutnya">
            <ChevronRight />
          </button>
          <span className="absolute bottom-6 rounded-full bg-white/15 px-3 py-1 text-sm text-white">
            {i + 1} / {photos.length}
          </span>
        </>
      )}
    </div>,
    document.body,
  );
}
