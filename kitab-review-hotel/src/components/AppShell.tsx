import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Bell, Building2, Columns2, Home, Map, Menu, ShieldCheck, WifiOff } from 'lucide-react';
import { useAuth } from '../state/auth';
import { useData } from '../state/data';
import { useToast } from '../state/toast';
import { updatesSince } from '../lib/hotels';
import { KEYS, ls } from '../lib/storage';
import { relative } from '../lib/format';
import { UpdatesSheet } from './UpdatesSheet';
import { LeafMark, Wordmark } from './ui';

const NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/hotel', label: 'Hotel', icon: Building2 },
  { to: '/bandingkan', label: 'Bandingkan', icon: Columns2 },
  { to: '/maps', label: 'Maps', icon: Map },
  { to: '/lainnya', label: 'Lainnya', icon: Menu, also: ['/request', '/tentang', '/setting', '/panduan'] },
];
const DEV = { to: '/developer', label: 'Developer', icon: ShieldCheck };

export function AppShell({ children }: { children: ReactNode }) {
  const { user, freshLogin, consumeFreshLogin } = useAuth();
  const { data, offline } = useData();
  const toast = useToast();
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  const items = user?.role === 'developer' ? [...NAV, DEV] : NAV;

  const updates = useMemo(() => updatesSince(data?.hotels || [], user?.since || ''), [data, user]);
  const seenKey = `${user?.username}|${user?.since}|${updates.total}`;
  const [seen, setSeen] = useState(() => ls.get(KEYS.seenUpdates) === seenKey);
  useEffect(() => {
    setSeen(ls.get(KEYS.seenUpdates) === seenKey);
  }, [seenKey]);

  // Pop-up "Update sejak kunjungan terakhir" setiap kali berhasil login.
  useEffect(() => {
    if (!freshLogin || !data) return;
    consumeFreshLogin();
    if (updates.total > 0) setOpen(true);
    else toast('Belum ada hotel baru');
  }, [freshLogin, data, updates.total, consumeFreshLogin, toast]);

  const openBell = () => {
    setOpen(true);
    ls.set(KEYS.seenUpdates, seenKey);
    setSeen(true);
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);

  const isActive = (it: (typeof NAV)[number] | typeof DEV) =>
    it.to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(it.to) || ('also' in it && it.also!.some((p) => loc.pathname.startsWith(p)));

  const bell = (
    <button onClick={openBell} className="relative grid h-10 w-10 place-items-center rounded-full bg-surface shadow-card" aria-label="Update hotel">
      <Bell className="h-[18px] w-[18px]" />
      {!seen && updates.total > 0 && (
        <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-brown px-1 text-[10px] font-bold text-white">
          {updates.total > 99 ? '99+' : updates.total}
        </span>
      )}
    </button>
  );

  return (
    <div className="min-h-screen lg:flex">
      {/* Sidebar desktop */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-moss-gradient p-5 text-cream-100 lg:flex">
        <div className="mb-8 flex items-center gap-2.5 px-2">
          <LeafMark className="h-9 w-9" light />
          <div>
            <Wordmark className="text-[1.15rem] text-cream-50" />
            <p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-moss-200">Kitab Review Hotel</p>
          </div>
        </div>
        <nav className="flex flex-col gap-1">
          {items.map((it) => (
            <NavLink
              key={it.to}
              to={it.to}
              className={() =>
                `flex items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-semibold transition ${isActive(it) ? 'bg-cream-100 text-moss-800' : 'text-cream-100/80 hover:bg-white/10'}`
              }
            >
              <it.icon className="h-[18px] w-[18px]" />
              {it.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto rounded-2xl bg-white/10 p-3 text-sm">
          <p className="font-semibold">{user?.name}</p>
          <p className="text-xs text-moss-200">@{user?.username} · {user?.role}</p>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Header */}
        <header className="pt-safe sticky top-0 z-[500] bg-bg/85 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 lg:px-8">
            <div className="flex min-w-0 flex-1 items-center gap-2 lg:hidden">
              <LeafMark className="h-8 w-8 text-primary" />
              <Wordmark className="truncate text-[1.1rem]" />
            </div>
            <div className="hidden flex-1 lg:block" />
            {offline && (
              <span className="flex items-center gap-1 rounded-full bg-brown/15 px-2.5 py-1 text-[11px] font-semibold text-brown" title={data ? `Data per ${relative(data.generatedAt)}` : ''}>
                <WifiOff className="h-3 w-3" /> data offline
              </span>
            )}
            {bell}
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 pb-32 pt-1 lg:px-8 lg:pb-12">{children}</main>
      </div>

      {/* Bottom nav mobile: pil hijau tua seperti contoh */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-[600] px-3 lg:hidden">
        <div className="mx-auto mb-3 flex max-w-md items-center justify-between rounded-full bg-moss-gradient p-1.5 shadow-float">
          {items.map((it) => {
            const active = isActive(it);
            return (
              <NavLink
                key={it.to}
                to={it.to}
                aria-label={it.label}
                className={`flex h-12 items-center justify-center gap-1.5 rounded-full transition-all ${active ? 'bg-cream-100 px-3.5 text-moss-800' : 'w-11 text-cream-100/80'}`}
              >
                <it.icon className="h-5 w-5 shrink-0" />
                {active && <span className="text-xs font-bold">{it.label}</span>}
              </NavLink>
            );
          })}
        </div>
      </nav>

      <UpdatesSheet open={open} onClose={() => setOpen(false)} groups={updates.groups} since={user?.since || ''} />
    </div>
  );
}
