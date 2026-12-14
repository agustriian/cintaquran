import { useEffect, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';

export function BackButton({ to }: { to?: string }) {
  const nav = useNavigate();
  return (
    <button
      aria-label="Kembali"
      onClick={() => (to ? nav(to) : window.history.length > 1 ? nav(-1) : nav('/'))}
      className="w-11 h-11 shrink-0 rounded-2xl bg-card border border-line shadow-card flex items-center justify-center text-ink"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M15 6l-6 6 6 6" />
      </svg>
    </button>
  );
}

export function PageHeader({ title, kicker, back, right }: { title: string; kicker?: string; back?: boolean | string; right?: ReactNode }) {
  return (
    <header className="flex items-center gap-3 pt-5 pb-3">
      {back && <BackButton to={typeof back === 'string' ? back : undefined} />}
      <div className="flex-1 min-w-0">
        {kicker && <p className="kicker text-coral">{kicker}</p>}
        <h1 className="font-display text-2xl md:text-3xl font-bold truncate">{title}</h1>
      </div>
      {right}
    </header>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={'animate-pulse rounded-2xl bg-line ' + className} />;
}

export function ErrorBox({ msg, onRetry }: { msg: string; onRetry?: () => void }) {
  return (
    <div className="card p-6 text-center">
      <p className="font-display text-lg font-bold">Gagal memuat</p>
      <p className="text-sm text-muted mt-1">{msg}</p>
      <p className="text-xs text-muted mt-1">Periksa koneksi internet. Surat yang pernah dibuka tetap bisa dibaca offline.</p>
      {onRetry && (
        <button className="btn-teal mt-4" onClick={onRetry}>
          Coba lagi
        </button>
      )}
    </div>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
          <motion.div className="absolute inset-0 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="relative w-full md:max-w-md bg-card rounded-t-4xl md:rounded-4xl p-5 pb-8 max-h-[85vh] overflow-y-auto"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
          >
            <div className="w-10 h-1.5 rounded-full bg-line mx-auto mb-4 md:hidden" />
            <h2 className="font-display text-xl font-bold mb-3">{title}</h2>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button aria-pressed={on} onClick={() => onChange(!on)} className={'chip ' + (on ? 'bg-teal-soft border-teal text-teal' : 'bg-card border-line text-muted')}>
      {label}
    </button>
  );
}

export function Page({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={'mx-auto w-full px-4 md:px-8 pb-28 md:pb-12 ' + (wide ? 'max-w-6xl' : 'max-w-3xl')}
    >
      {children}
    </motion.div>
  );
}
