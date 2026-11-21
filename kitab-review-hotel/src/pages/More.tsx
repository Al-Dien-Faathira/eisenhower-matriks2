import { Link } from 'react-router-dom';
import { BookOpen, ChevronRight, Info, MessageSquarePlus, Settings, ShieldCheck } from 'lucide-react';
import { useAuth } from '../state/auth';
import { PageTitle } from '../components/ui';

export default function More() {
  const { user } = useAuth();
  const items = [
    { to: '/request', icon: MessageSquarePlus, title: 'Request Review', sub: 'Usulkan hotel untuk direview' },
    { to: '/tentang', icon: Info, title: 'Tentang & Kontak', sub: 'Profil @lainwaktu.temulagi & kerja sama' },
    { to: '/setting', icon: Settings, title: 'Setting', sub: 'Tema, ukuran teks, logout' },
    { to: '/panduan', icon: BookOpen, title: 'Panduan', sub: 'Cara pakai, pasang ke home screen, arti kategori' },
    ...(user?.role === 'developer' ? [{ to: '/developer', icon: ShieldCheck, title: 'Developer', sub: 'Rekap klik, request, kualitas data' }] : []),
  ];
  return (
    <div>
      <PageTitle title="Lainnya" />
      <div className="mb-5 flex items-center gap-3 rounded-3xl bg-moss-soft p-4 text-cream-50 shadow-card">
        <span className="grid h-12 w-12 place-items-center rounded-full bg-cream-100 text-lg font-bold text-moss-800">{(user?.name || '?')[0].toUpperCase()}</span>
        <div>
          <p className="font-bold">{user?.name}</p>
          <p className="text-xs text-moss-200">
            @{user?.username} · {user?.role}
          </p>
        </div>
      </div>
      <div className="card divide-y divide-line p-1.5">
        {items.map((it) => (
          <Link key={it.to} to={it.to} className="flex items-center gap-3 rounded-2xl p-3 hover:bg-surface2">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-soft text-primary">
              <it.icon className="h-5 w-5" />
            </span>
            <div className="flex-1">
              <p className="font-semibold">{it.title}</p>
              <p className="text-xs text-muted">{it.sub}</p>
            </div>
            <ChevronRight className="h-4 w-4 text-muted" />
          </Link>
        ))}
      </div>
    </div>
  );
}
