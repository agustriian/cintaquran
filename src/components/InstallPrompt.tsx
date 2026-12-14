import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LogoMark } from './Layout';
import { Sheet } from './ui';
import { getState, setState } from '../lib/store';

// Ajakan memasang CintaQuran sebagai aplikasi (PWA).

interface BIPEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: BIPEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BIPEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    listeners.forEach((l) => l());
  });
}

export const isStandalone = () => typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
const isIOS = () => typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);

export function useInstall() {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((x) => x + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  const [iosHelp, setIosHelp] = useState(false);
  return {
    canInstall: !isStandalone() && (!!deferred || isIOS()),
    installed: isStandalone(),
    install: async () => {
      if (deferred) {
        await deferred.prompt();
        const r = await deferred.userChoice.catch(() => null);
        if (r?.outcome === 'accepted') deferred = null;
        force((x) => x + 1);
      } else if (isIOS()) setIosHelp(true);
    },
    iosHelp,
    closeIosHelp: () => setIosHelp(false),
  };
}

export function IosInstallSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Pasang di iPhone / iPad">
      <ol className="flex flex-col gap-3 text-sm font-semibold">
        <li className="flex gap-3"><span className="w-7 h-7 shrink-0 rounded-full bg-coral-soft flex items-center justify-center font-bold">1</span>Buka CintaQuran di <b>Safari</b>.</li>
        <li className="flex gap-3"><span className="w-7 h-7 shrink-0 rounded-full bg-coral-soft flex items-center justify-center font-bold">2</span>Ketuk tombol <b>Bagikan</b> (kotak dengan panah ke atas) di bawah layar.</li>
        <li className="flex gap-3"><span className="w-7 h-7 shrink-0 rounded-full bg-coral-soft flex items-center justify-center font-bold">3</span>Pilih <b>Tambah ke Layar Utama</b>, lalu ketuk <b>Tambah</b>.</li>
      </ol>
      <button className="btn-teal w-full mt-5" onClick={onClose}>Mengerti</button>
    </Sheet>
  );
}

/** Banner bawah yang muncul beberapa detik setelah website dibuka. */
export default function InstallPrompt() {
  const ins = useInstall();
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!ins.canInstall) return;
    const last = getState().installDismissed ?? 0;
    if (Date.now() - last < 3 * 86400000) return; // ditutup: tanya lagi 3 hari kemudian
    const t = setTimeout(() => setShow(true), 4000);
    return () => clearTimeout(t);
  }, [ins.canInstall]);

  const close = () => {
    setShow(false);
    setState((s) => ({ ...s, installDismissed: Date.now() }));
  };

  return (
    <>
      <AnimatePresence>
        {show && ins.canInstall && (
          <motion.div
            role="dialog"
            aria-label="Pasang aplikasi"
            initial={{ y: 120, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 120, opacity: 0 }}
            className="fixed z-50 left-3 right-3 bottom-[88px] md:bottom-6 md:left-auto md:right-6 md:w-[400px] bg-card border border-line rounded-3xl shadow-card p-4"
          >
            <div className="flex items-start gap-3">
              <LogoMark size={48} />
              <div className="flex-1 min-w-0">
                <p className="font-display text-lg font-bold leading-tight">Pasang CintaQuran sebagai aplikasi?</p>
                <p className="text-xs font-semibold text-muted mt-1">Buka lebih cepat dari layar HP, tampil penuh tanpa browser, dan bisa dipakai offline.</p>
              </div>
            </div>
            <div className="flex gap-2 mt-3">
              <button className="btn-ghost flex-1" onClick={close}>Nanti saja</button>
              <button className="btn-coral flex-1" onClick={async () => { await ins.install(); setShow(false); }}>Pasang</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <IosInstallSheet open={ins.iosHelp} onClose={ins.closeIosHelp} />
    </>
  );
}
