import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ChevronLeft, ImageOff, SearchX, Star } from 'lucide-react';
import { categoryInfo } from '../lib/categories';

export function LeafMark({ className = 'h-8 w-8', light = false }: { className?: string; light?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path d="M27 41c-7-1-11-6-11-13 6 0 11 4 11 13z" fill={light ? '#A8C3A0' : 'rgb(var(--sage))'} />
      <path d="M30 44c0-12 6-20 18-22 0 13-7 21-18 22z" fill="none" stroke={light ? '#F6F2E8' : 'currentColor'} strokeWidth="3" strokeLinejoin="round" />
      <path d="M30 44c5-6 9-11 14-17" stroke={light ? '#F6F2E8' : 'currentColor'} strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`font-display leading-none tracking-tight ${className}`}>
      Lainwaktu<span className="text-sage">.</span>temulagi
    </span>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} />;
}

export function CardSkeletons({ n = 4 }: { n?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="aspect-[4/5] w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}

export function Empty({ title = 'Belum ada hotel yang cocok', hint, action }: { title?: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-4 grid h-16 w-16 place-items-center rounded-full bg-soft text-primary">
        <SearchX className="h-7 w-7" />
      </div>
      <p className="font-semibold">{title}</p>
      {hint && <p className="mt-1 max-w-xs text-sm text-muted">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card flex items-start gap-3 p-4">
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-brown" />
      <div className="flex-1 text-sm">
        <p className="font-semibold">Ups, ada kendala</p>
        <p className="mt-0.5 text-muted">{message}</p>
        {onRetry && (
          <button className="link mt-2" onClick={onRetry}>
            Coba lagi
          </button>
        )}
      </div>
    </div>
  );
}

export function RatingBadge({ value, className = '' }: { value: number | null; className?: string }) {
  if (value == null) return null;
  return (
    <span className={`inline-flex items-center gap-1 text-sm font-semibold ${className}`} title="Rating pribadi skala 1-10">
      <Star className="h-3.5 w-3.5 fill-brown text-brown" />
      {value.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
      <span className="text-xs font-normal text-muted">/10</span>
    </span>
  );
}

export function CategoryChip({ name, on, onClick, small }: { name: string; on?: boolean; onClick?: () => void; small?: boolean }) {
  const { icon: Icon } = categoryInfo(name);
  const cls = `chip ${on ? 'chip-on' : ''} ${small ? '!px-2.5 !py-1 text-xs' : ''}`;
  const inner = (
    <>
      <Icon className={small ? 'h-3 w-3' : 'h-4 w-4'} />
      {name}
    </>
  );
  return onClick ? (
    <button type="button" className={cls} onClick={onClick} aria-pressed={on}>
      {inner}
    </button>
  ) : (
    <span className={cls}>{inner}</span>
  );
}

export function Img({ src, alt, className = '' }: { src?: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed)
    return (
      <div className={`grid place-items-center bg-gradient-to-br from-soft to-surface2 text-muted ${className}`}>
        {src ? <ImageOff className="h-6 w-6 opacity-60" /> : <LeafMark className="h-10 w-10 text-primary/60" />}
      </div>
    );
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`bg-surface2 object-cover ${className}`}
    />
  );
}

export function PageTitle({ title, sub, back, right }: { title: string; sub?: ReactNode; back?: string; right?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start gap-3">
      {back && (
        <Link to={back} className="-ml-1 mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface shadow-card" aria-label="Kembali">
          <ChevronLeft className="h-5 w-5" />
        </Link>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="text-[1.45rem] font-extrabold leading-tight tracking-tight">{title}</h1>
        {sub && <div className="mt-1 text-sm text-muted">{sub}</div>}
      </div>
      {right}
    </div>
  );
}

export function SectionHead({ title, to, action }: { title: string; to?: string; action?: string }) {
  return (
    <div className="mb-3 flex items-baseline justify-between">
      <h2 className="h-section">{title}</h2>
      {to && (
        <Link to={to} className="text-xs font-semibold text-muted hover:text-primary">
          {action || 'Lihat semua'}
        </Link>
      )}
    </div>
  );
}
