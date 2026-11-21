import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import type { Hotel } from '../../shared/types';
import { rupiahShort } from '../lib/format';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function pin(active = false) {
  const fill = active ? '#A47E5F' : '#3F5F47';
  return L.divIcon({
    className: 'krh-pin',
    iconSize: [34, 44],
    iconAnchor: [17, 42],
    popupAnchor: [0, -38],
    html: `<svg viewBox="0 0 34 44" width="34" height="44"><path d="M17 43s14-14.6 14-25.5C31 8.9 24.7 2 17 2S3 8.9 3 17.5C3 28.4 17 43 17 43z" fill="${fill}" stroke="#F6F2E8" stroke-width="2.5"/><path d="M15 25c-3.6-.5-5.6-3-5.6-6.6 3 0 5.6 2 5.6 6.6z" fill="#A8C3A0"/><path d="M16.5 26.5c0-6 3-10 9-11 0 6.5-3.5 10.5-9 11z" fill="none" stroke="#F6F2E8" stroke-width="1.6"/></svg>`,
  });
}

function popupHtml(h: Hotel) {
  const img = h.photos[0] ? `<img src="${esc(h.photos[0])}" referrerpolicy="no-referrer" style="width:100%;height:96px;object-fit:cover;border-radius:12px;margin-bottom:8px" loading="lazy" onerror="this.remove()">` : '';
  return `<div style="width:200px">${img}
    <div style="font-weight:700;font-size:14px;line-height:1.25">${esc(h.name)}</div>
    <div style="font-size:12px;opacity:.7;margin-top:2px">${esc(h.roomType || h.city)}</div>
    <div style="display:flex;justify-content:space-between;margin-top:6px;font-size:13px"><b>${h.price != null ? rupiahShort(h.price) : '-'}</b><span>★ ${h.rating ?? '-'}/10</span></div>
    <button data-open-hotel="${esc(h.id)}" style="margin-top:10px;width:100%;padding:8px 0;border-radius:999px;background:#3F5F47;color:#F6F2E8;font-weight:600;font-size:13px">Lihat detail</button>
  </div>`;
}

interface Props {
  hotels: Hotel[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  onOpen?: (id: string) => void;
  className?: string;
  /** Peta kecil 1 hotel (detail) */
  mini?: boolean;
  /** Ubah nilai ini untuk memaksa peta menyesuaikan zoom ke semua pin (mis. saat kota berganti). */
  fitKey?: string;
}

const INDONESIA: L.LatLngBoundsExpression = [[-10.5, 95.5], [5.5, 140.5]];

export function LeafletMap({ hotels, selectedId, onSelect, onOpen, className = 'h-80', mini, fitKey }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const markers = useRef(new Map<string, L.Marker>());
  const cb = useRef({ onSelect, onOpen });
  cb.current = { onSelect, onOpen };

  useEffect(() => {
    if (!el.current) return;
    const m = L.map(el.current, {
      zoomControl: !mini,
      attributionControl: true,
      scrollWheelZoom: !mini,
      dragging: true,
      tap: true,
    } as L.MapOptions);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    m.fitBounds(INDONESIA);
    layer.current = mini
      ? L.layerGroup().addTo(m)
      : (L as unknown as { markerClusterGroup: (o: object) => L.LayerGroup }).markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 48 }).addTo(m);
    const click = (e: MouseEvent) => {
      const t = (e.target as HTMLElement).closest('[data-open-hotel]');
      if (t) cb.current.onOpen?.(t.getAttribute('data-open-hotel')!);
    };
    el.current.addEventListener('click', click);
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el.current);
    const node = el.current;
    return () => {
      ro.disconnect();
      node.removeEventListener('click', click);
      m.remove();
      map.current = null;
    };
  }, [mini]);

  // Pin
  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    markers.current.clear();
    const pts = hotels.filter((h) => h.lat != null && h.lng != null);
    for (const h of pts) {
      const mk = L.marker([h.lat!, h.lng!], { icon: pin(), title: h.name });
      if (!mini) {
        mk.bindPopup(popupHtml(h), { closeButton: false });
        mk.on('click', () => cb.current.onSelect?.(h.id));
      }
      g.addLayer(mk);
      markers.current.set(h.id, mk);
    }
    if (pts.length === 1) m.setView([pts[0].lat!, pts[0].lng!], mini ? 15 : 14);
    else if (pts.length > 1) m.fitBounds(L.latLngBounds(pts.map((h) => [h.lat!, h.lng!] as [number, number])), { padding: [40, 40], maxZoom: 15 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hotels, fitKey, mini]);

  // Fokus ke pin terpilih
  useEffect(() => {
    const m = map.current;
    const g = layer.current as L.LayerGroup & { zoomToShowLayer?: (l: L.Layer, cb: () => void) => void };
    if (!m || !selectedId) return;
    const mk = markers.current.get(selectedId);
    if (!mk) return;
    markers.current.forEach((x, id) => x.setIcon(pin(id === selectedId)));
    if (g.zoomToShowLayer) g.zoomToShowLayer(mk, () => mk.openPopup());
    else {
      m.setView(mk.getLatLng(), Math.max(m.getZoom(), 15));
      mk.openPopup();
    }
  }, [selectedId]);

  return <div ref={el} className={`z-0 overflow-hidden rounded-3xl ${className}`} />;
}
