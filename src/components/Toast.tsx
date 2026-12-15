import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { onToast, type ToastKind } from '../lib/feedback';

/** Pesan singkat di atas layar (MaasyaaAllah, benar! / semangat). */
export default function ToastHost() {
  const [t, setT] = useState<{ id: number; text: string; sub?: string; kind: ToastKind } | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const off = onToast((x) => {
      setT(x);
      clearTimeout(timer);
      timer = setTimeout(() => setT(null), x.sub ? 3200 : 1900);
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, []);
  return (
    <div className="fixed top-3 inset-x-0 z-[70] flex justify-center pointer-events-none px-4" aria-live="polite">
      <AnimatePresence>
        {t && (
          <motion.div
            key={t.id}
            initial={{ y: -40, opacity: 0, scale: 0.95 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -30, opacity: 0 }}
            className={
              'max-w-sm w-full rounded-2xl px-4 py-3 shadow-lg text-center font-display font-bold ' +
              (t.kind === 'ok' ? 'bg-teal text-white' : t.kind === 'err' ? 'bg-coral text-white' : 'bg-card text-ink border border-line')
            }
          >
            <p className="text-[17px] leading-tight">{t.text}</p>
            {t.sub && <p className="text-xs font-semibold opacity-90 mt-1 font-sans">{t.sub}</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
