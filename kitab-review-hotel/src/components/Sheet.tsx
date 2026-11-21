import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/** Bottom sheet di HP, dialog di tengah pada layar lebar. */
export function Sheet({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[1100] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true">
      <div className="absolute inset-0 animate-fade bg-moss-900/50 backdrop-blur-[2px]" onClick={onClose} />
      <div
        className={`relative flex max-h-[88vh] w-full animate-up flex-col rounded-t-4xl bg-surface shadow-float sm:animate-pop sm:rounded-4xl ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-line sm:hidden" />
        <div className="flex items-center gap-3 px-5 pb-2 pt-3 sm:pt-5">
          <div className="min-w-0 flex-1 text-lg font-bold">{title}</div>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-surface2" aria-label="Tutup">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 pb-6 pb-safe">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
