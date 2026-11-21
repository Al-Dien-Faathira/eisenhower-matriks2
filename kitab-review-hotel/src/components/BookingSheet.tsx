import { ExternalLink } from 'lucide-react';
import { OTA_LIST, type Hotel, type Ota } from '../../shared/types';
import { trackClick } from '../lib/api';
import { Sheet } from './Sheet';

export const OTA_STYLE: Record<Ota, { bg: string; label: string }> = {
  Traveloka: { bg: '#1BA0E2', label: 'Traveloka' },
  Tiket: { bg: '#0064D2', label: 'tiket.com' },
  Agoda: { bg: '#5C3C92', label: 'Agoda' },
  Trip: { bg: '#287DFA', label: 'Trip.com' },
};

export function availableOtas(h: Hotel): Ota[] {
  return OTA_LIST.filter((o) => h.ota[o]);
}

/** Tombol OTA: catat klik (sendBeacon) lalu buka link di tab baru. */
export function OtaButton({ h, ota }: { h: Hotel; ota: Ota }) {
  const s = OTA_STYLE[ota];
  return (
    <a
      href={h.ota[ota]}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => trackClick({ city: h.city, name: h.name, roomType: h.roomType, ota })}
      className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 transition hover:bg-surface2 active:scale-[.99]"
    >
      <span className="grid h-10 w-10 place-items-center rounded-xl text-sm font-extrabold text-white" style={{ background: s.bg }}>
        {s.label[0].toUpperCase()}
      </span>
      <span className="flex-1 font-semibold">{s.label}</span>
      <ExternalLink className="h-4 w-4 text-muted" />
    </a>
  );
}

export function BookingSheet({ h, open, onClose }: { h: Hotel; open: boolean; onClose: () => void }) {
  const otas = availableOtas(h);
  return (
    <Sheet open={open} onClose={onClose} title="Booking lewat">
      <p className="-mt-1 mb-4 text-sm text-muted">
        {h.name}
        {h.roomType ? ` · ${h.roomType}` : ''}
      </p>
      {otas.length ? (
        <div className="space-y-2">
          {otas.map((o) => (
            <OtaButton key={o} h={h} ota={o} />
          ))}
          <p className="pt-2 text-center text-xs text-muted">Link dibuka di tab baru. Harga bisa berbeda di tiap aplikasi.</p>
        </div>
      ) : (
        <p className="py-6 text-center text-sm text-muted">Belum ada link booking untuk hotel ini.</p>
      )}
    </Sheet>
  );
}
