import { Component, type ReactNode } from 'react';
import { LeafMark } from './ui';

/** Jika ada error tak terduga di satu halaman, tampilkan pesan ramah (bukan layar putih). */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidUpdate(prev: { resetKey?: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex flex-col items-center px-6 py-16 text-center">
        <LeafMark className="mb-4 h-14 w-14 text-primary" />
        <p className="text-lg font-bold">Halaman ini sedang bermasalah</p>
        <p className="mt-1 max-w-xs text-sm text-muted">Coba muat ulang. Jika masih terjadi, kabari developer ya.</p>
        <button className="btn-primary mt-5" onClick={() => location.reload()}>
          Muat ulang
        </button>
      </div>
    );
  }
}
