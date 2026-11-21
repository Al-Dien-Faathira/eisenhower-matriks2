import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Loader2, Lock, User } from 'lucide-react';
import { useAuth } from '../state/auth';
import { ApiError } from '../lib/api';
import { LeafMark } from '../components/ui';

export default function Login() {
  const { login, message } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      await login(username, password);
    } catch (e) {
      setErr((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pt-safe pb-safe relative flex min-h-[100dvh] flex-col overflow-hidden bg-moss-gradient text-cream-100">
      {/* Daun dekoratif */}
      <LeafMark className="pointer-events-none absolute -right-16 -top-10 h-72 w-72 rotate-12 opacity-[0.07]" light />
      <LeafMark className="pointer-events-none absolute -bottom-24 -left-20 h-80 w-80 -rotate-12 opacity-[0.06]" light />

      <div className="relative mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 py-10">
        <div className="mb-10 text-center">
          <LeafMark className="mx-auto mb-5 h-20 w-20" light />
          <h1 className="font-display text-[2.4rem] font-light leading-[1.05] tracking-tight text-cream-50">
            Lainwaktu
            <br />
            <span className="italic text-moss-200">.temulagi</span>
          </h1>
          <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.3em] text-moss-200">Kitab Review Hotel</p>
        </div>

        {message && (
          <div className="mb-4 rounded-2xl border border-cream-100/20 bg-cream-100/10 px-4 py-3 text-center text-sm text-cream-50" role="status">
            {message}
          </div>
        )}

        <form onSubmit={submit} className="space-y-3">
          <label className="flex items-center gap-3 rounded-2xl bg-cream-50/10 px-4 ring-1 ring-cream-100/20 focus-within:ring-2 focus-within:ring-moss-200">
            <User className="h-[18px] w-[18px] text-moss-200" />
            <input
              className="w-full bg-transparent py-3.5 text-cream-50 outline-none placeholder:text-cream-100/50"
              placeholder="Username"
              autoComplete="username"
              autoCapitalize="none"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </label>
          <label className="flex items-center gap-3 rounded-2xl bg-cream-50/10 px-4 ring-1 ring-cream-100/20 focus-within:ring-2 focus-within:ring-moss-200">
            <Lock className="h-[18px] w-[18px] text-moss-200" />
            <input
              className="w-full bg-transparent py-3.5 text-cream-50 outline-none placeholder:text-cream-100/50"
              placeholder="Password"
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button type="button" onClick={() => setShow(!show)} className="text-moss-200" aria-label={show ? 'Sembunyikan password' : 'Tampilkan password'}>
              {show ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
            </button>
          </label>
          {err && (
            <p className="rounded-xl bg-cocoa-500/25 px-3 py-2 text-sm text-cream-50" role="alert">
              {err}
            </p>
          )}
          <button type="submit" disabled={busy} className="btn mt-2 w-full bg-cream-100 py-3.5 text-[0.95rem] text-moss-800 hover:bg-white">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Masuk
          </button>
        </form>
        <p className="mt-6 text-center text-xs text-moss-200/80">Akun dibuat oleh developer. Hubungi admin jika belum punya akun.</p>
      </div>
      <p className="relative pb-6 text-center text-[11px] text-cream-100/50">Version 1.0</p>
    </div>
  );
}
