import { Link } from 'react-router-dom';
import { Sparkles, RefreshCw } from 'lucide-react';
import type { Hotel } from '../../shared/types';
import type { UpdateGroup } from '../lib/hotels';
import { dateId } from '../lib/format';
import { Sheet } from './Sheet';
import { Img } from './ui';

function Item({ h, kind, onClose }: { h: Hotel; kind: 'baru' | 'update'; onClose: () => void }) {
  return (
    <Link to={`/hotel/${encodeURIComponent(h.id)}`} onClick={onClose} className="flex items-center gap-3 rounded-2xl p-2 hover:bg-surface2">
      <Img src={h.photos[0]} alt={h.name} className="h-12 w-12 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-1 text-sm font-semibold">{h.name}</p>
        <p className="line-clamp-1 text-xs text-muted">
          {h.roomType || 'Hotel'} · {kind === 'baru' ? `direview ${dateId(h.reviewDate)}` : `diperbarui ${dateId(h.updateDate)}`}
        </p>
      </div>
      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${kind === 'baru' ? 'bg-primary text-primary-ink' : 'bg-brown/15 text-brown'}`}>
        {kind === 'baru' ? 'Baru' : 'Update'}
      </span>
    </Link>
  );
}

export function UpdatesSheet({ open, onClose, groups, since }: { open: boolean; onClose: () => void; groups: UpdateGroup[]; since: string }) {
  return (
    <Sheet open={open} onClose={onClose} title="Update sejak kunjungan terakhir">
      <p className="-mt-1 mb-4 text-sm text-muted">Sejak {dateId(since)}</p>
      {groups.length === 0 ? (
        <div className="py-10 text-center text-sm text-muted">
          <Sparkles className="mx-auto mb-2 h-6 w-6 text-sage" />
          Belum ada hotel baru
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <section key={g.city}>
              <h3 className="mb-1 flex items-center gap-2 text-sm font-bold">
                {g.city}
                <span className="text-xs font-normal text-muted">
                  {g.added.length > 0 && `${g.added.length} baru`}
                  {g.added.length > 0 && g.updated.length > 0 && ' · '}
                  {g.updated.length > 0 && (
                    <>
                      <RefreshCw className="mb-0.5 inline h-3 w-3" /> {g.updated.length} diperbarui
                    </>
                  )}
                </span>
              </h3>
              {g.added.map((h) => (
                <Item key={h.id} h={h} kind="baru" onClose={onClose} />
              ))}
              {g.updated.map((h) => (
                <Item key={h.id} h={h} kind="update" onClose={onClose} />
              ))}
            </section>
          ))}
        </div>
      )}
    </Sheet>
  );
}
