import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { PRICE_PRESETS, RATING_PRESETS, SORTS, type HotelFilter } from '../lib/hotels';
import { categoryInfo } from '../lib/categories';
import { Sheet } from './Sheet';

interface Props {
  open: boolean;
  onClose: () => void;
  value: HotelFilter;
  onApply: (f: HotelFilter) => void;
  categories: string[];
  showSort?: boolean;
  count: (f: HotelFilter) => number;
}

/** Sheet filter: harga (preset + maksimal custom), rating minimal, kategori (harus punya SEMUA), urutan. */
export function FilterSheet({ open, onClose, value, onApply, categories, showSort = true, count }: Props) {
  const [f, setF] = useState<HotelFilter>(value);
  useEffect(() => {
    if (open) setF(value);
  }, [open, value]);
  const toggleCat = (c: string) =>
    setF((cur) => ({ ...cur, cats: cur.cats?.includes(c) ? cur.cats.filter((x) => x !== c) : [...(cur.cats || []), c] }));
  const n = count(f);

  return (
    <Sheet open={open} onClose={onClose} title="Filter & urutkan" wide>
      <div className="space-y-6">
        {showSort && (
          <section>
            <p className="label">Urutkan</p>
            <div className="flex flex-wrap gap-2">
              {SORTS.map((s) => (
                <button key={s.key} className={`chip ${(f.sort || 'rating') === s.key ? 'chip-on' : ''}`} onClick={() => setF({ ...f, sort: s.key })}>
                  {s.label}
                </button>
              ))}
            </div>
          </section>
        )}
        <section>
          <p className="label">Harga per malam</p>
          <div className="flex flex-wrap gap-2">
            {PRICE_PRESETS.map((p) => (
              <button key={p.key} className={`chip ${f.price === p.key ? 'chip-on' : ''}`} onClick={() => setF({ ...f, price: f.price === p.key ? undefined : p.key })}>
                {p.label}
              </button>
            ))}
          </div>
          <label className="mt-3 block">
            <span className="mb-1 block text-xs font-medium text-muted">Harga maksimal (Rp)</span>
            <input
              className="input"
              inputMode="numeric"
              placeholder="mis. 250000"
              value={f.max ? String(f.max) : ''}
              onChange={(e) => {
                const v = parseInt(e.target.value.replace(/\D/g, ''), 10);
                setF({ ...f, max: isFinite(v) && v > 0 ? v : undefined });
              }}
            />
          </label>
        </section>
        <section>
          <p className="label">Rating minimal (skala 1–10)</p>
          <div className="flex flex-wrap gap-2">
            {RATING_PRESETS.map((r) => (
              <button key={r} className={`chip ${f.rating === r ? 'chip-on' : ''}`} onClick={() => setF({ ...f, rating: f.rating === r ? undefined : r })}>
                ★ {r}+
              </button>
            ))}
          </div>
        </section>
        <section>
          <p className="label">Kategori</p>
          <p className="-mt-1 mb-2 text-xs text-muted">Hotel harus punya semua kategori yang dipilih.</p>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => {
              const on = !!f.cats?.includes(c);
              const Icon = categoryInfo(c).icon;
              return (
                <button key={c} className={`chip ${on ? 'chip-on' : ''}`} onClick={() => toggleCat(c)} aria-pressed={on}>
                  {on ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                  {c}
                </button>
              );
            })}
          </div>
        </section>
      </div>
      <div className="sticky bottom-0 -mx-5 mt-6 flex gap-3 border-t border-line bg-surface px-5 pt-4">
        <button className="btn-ghost flex-1" onClick={() => setF({ q: f.q, city: f.city, sort: f.sort })}>
          Reset
        </button>
        <button
          className="btn-primary flex-[2]"
          onClick={() => {
            onApply(f);
            onClose();
          }}
        >
          Tampilkan {n} hotel
        </button>
      </div>
    </Sheet>
  );
}
