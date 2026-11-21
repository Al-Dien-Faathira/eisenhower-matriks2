import { useState } from 'react';
import { LogOut, Monitor, Moon, RefreshCw, Sun } from 'lucide-react';
import { useAuth } from '../state/auth';
import { useData } from '../state/data';
import { getFont, getTheme, setFont, setTheme, type FontSize, type Theme } from '../state/prefs';
import { dateTimeId, relative } from '../lib/format';
import { InstallHint } from '../components/InstallHint';
import { PageTitle } from '../components/ui';

export default function Settings() {
  const { logout, user } = useAuth();
  const { data, offline, reload, loading } = useData();
  const [theme, setT] = useState<Theme>(getTheme());
  const [font, setF] = useState<FontSize>(getFont());

  const themes: { key: Theme; label: string; icon: typeof Sun }[] = [
    { key: 'light', label: 'Terang', icon: Sun },
    { key: 'dark', label: 'Gelap', icon: Moon },
    { key: 'system', label: 'Ikuti Sistem', icon: Monitor },
  ];
  const fonts: { key: FontSize; label: string }[] = [
    { key: 'sm', label: 'Kecil' },
    { key: 'md', label: 'Normal' },
    { key: 'lg', label: 'Besar' },
    { key: 'xl', label: 'Sangat besar' },
  ];

  return (
    <div className="space-y-6">
      <PageTitle title="Setting" back="/lainnya" />
      <section className="card p-5">
        <p className="label">Tema</p>
        <div className="grid grid-cols-3 gap-2">
          {themes.map((t) => (
            <button
              key={t.key}
              onClick={() => {
                setTheme(t.key);
                setT(t.key);
              }}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-xs font-semibold transition ${theme === t.key ? 'border-primary bg-soft text-primary' : 'border-line'}`}
            >
              <t.icon className="h-5 w-5" />
              {t.label}
            </button>
          ))}
        </div>
      </section>
      <section className="card p-5">
        <p className="label">Ukuran teks</p>
        <div className="flex flex-wrap gap-2">
          {fonts.map((f) => (
            <button
              key={f.key}
              className={`chip ${font === f.key ? 'chip-on' : ''}`}
              onClick={() => {
                setFont(f.key);
                setF(f.key);
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
      </section>
      <section className="card p-5 text-sm">
        <p className="label">Versi data</p>
        <p>{data ? `${dateTimeId(data.generatedAt)} (${relative(data.generatedAt)})` : '-'}</p>
        {offline && <p className="mt-1 text-brown">Sedang offline — menampilkan data terakhir yang tersimpan.</p>}
        <p className="mt-1 text-xs text-muted">Data diperbarui otomatis dari spreadsheet setiap ±5 menit.</p>
        <button className="btn-ghost mt-3" onClick={() => reload()} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Muat ulang
        </button>
      </section>
      <InstallHint always />
      <section className="card p-5 text-sm">
        <p className="label">Akun</p>
        <p>
          {user?.name} (@{user?.username})
        </p>
        <p className="mt-1 text-xs text-muted">Otomatis logout jika tidak aktif lebih dari 4 jam.</p>
        <button className="btn mt-3 w-full border border-brown/40 text-brown hover:bg-brown/10" onClick={() => logout('manual')}>
          <LogOut className="h-4 w-4" /> Logout
        </button>
      </section>
      <p className="text-center text-xs text-muted">Kitab Review Hotel v{__APP_VERSION__}</p>
    </div>
  );
}
