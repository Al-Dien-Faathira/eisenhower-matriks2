import { useEffect, useState } from 'react';
import { Download, PlusSquare, Share, X } from 'lucide-react';
import { canInstall, isIos, isStandalone, onInstallChange, promptInstall } from '../lib/install';
import { KEYS, ls } from '../lib/storage';

/** Kartu ajakan pasang ke home screen. iOS tidak punya tombol install otomatis -> tampilkan langkah manual. */
export function InstallHint({ always }: { always?: boolean }) {
  const [, force] = useState(0);
  const [hidden, setHidden] = useState(() => !always && ls.get(KEYS.iosHint) === '1');
  useEffect(() => onInstallChange(() => force((n) => n + 1)), []);
  if (isStandalone() || hidden) return null;
  const ios = isIos();
  if (!ios && !canInstall() && !always) return null;
  const close = () => {
    ls.set(KEYS.iosHint, '1');
    setHidden(true);
  };
  return (
    <div className="card relative p-4">
      {!always && (
        <button onClick={close} className="absolute right-3 top-3 text-muted" aria-label="Tutup">
          <X className="h-4 w-4" />
        </button>
      )}
      <p className="pr-6 font-semibold">Pasang ke home screen</p>
      {ios ? (
        <ol className="mt-2 space-y-1.5 text-sm text-muted">
          <li className="flex items-center gap-2">1. Buka di <b className="text-ink">Safari</b>, tap <Share className="h-4 w-4 text-primary" /> <b className="text-ink">Share</b></li>
          <li className="flex items-center gap-2">2. Pilih <PlusSquare className="h-4 w-4 text-primary" /> <b className="text-ink">Add to Home Screen</b></li>
          <li>3. Tap <b className="text-ink">Add</b> — ikon daun akan muncul di home screen.</li>
        </ol>
      ) : canInstall() ? (
        <button className="btn-primary mt-3" onClick={() => promptInstall()}>
          <Download className="h-4 w-4" /> Pasang aplikasi
        </button>
      ) : (
        <p className="mt-2 text-sm text-muted">
          Di Chrome Android: buka menu <b className="text-ink">⋮</b> lalu pilih <b className="text-ink">Install app / Tambahkan ke layar utama</b>.
        </p>
      )}
    </div>
  );
}
