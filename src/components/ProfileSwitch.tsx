import { useState } from 'react';
import { Sheet } from './ui';
import { addProfile, deleteProfile, switchProfile, useProfiles } from '../lib/store';
import { sfx, toast } from '../lib/feedback';

export const AVA = ['bg-coral', 'bg-teal', 'bg-[#9B8CFF]', 'bg-[#5BC0EB]', 'bg-[#F7C548]', 'bg-[#E792A8]'];
export const initial = (n: string) => (n.trim()[0] || '?').toUpperCase();

/** Ganti / tambah profil (mis. tiap anak punya progres sendiri). */
export function ProfileSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pf = useProfiles();
  const [name, setName] = useState('');
  const add = () => {
    const n = name.trim();
    if (!n) return;
    addProfile(n.slice(0, 24));
    setName('');
    sfx.benar();
    toast(`Profil ${n} dibuat. Bismillah!`, 'ok');
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Siapa yang memakai?">
      <p className="text-xs text-muted mb-3 leading-snug">Tiap profil punya hafalan, XP, streak, dan setoran sendiri. Cocok untuk satu HP dipakai beberapa anak atau murid.</p>
      <div className="flex flex-col gap-1.5 mb-4">
        {pf.list.map((p) => {
          const on = p.id === pf.active;
          return (
            <div key={p.id} className={'flex items-center gap-3 min-h-[56px] px-3 rounded-2xl border ' + (on ? 'bg-teal-soft border-teal' : 'border-line')}>
              <button
                className="flex-1 flex items-center gap-3 text-left min-h-[52px]"
                onClick={() => {
                  sfx.tap();
                  switchProfile(p.id);
                  onClose();
                }}
              >
                <span className={'w-10 h-10 rounded-2xl text-white font-display font-bold text-lg flex items-center justify-center ' + AVA[p.color % AVA.length]}>{initial(p.name)}</span>
                <span className="font-bold">{p.name}</span>
                {on && <span className="text-[11px] font-extrabold text-teal">aktif</span>}
              </button>
              {pf.list.length > 1 && (
                <button
                  aria-label={`Hapus profil ${p.name}`}
                  className="w-10 h-10 rounded-xl text-muted hover:text-danger font-bold"
                  onClick={() => {
                    if (confirm(`Hapus profil "${p.name}" beserta semua progresnya? Tidak bisa dikembalikan.`)) deleteProfile(p.id);
                  }}
                >
                  ✕
                </button>
              )}
            </div>
          );
        })}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama profil baru, mis. Aisyah" aria-label="Nama profil baru" className="flex-1 min-h-[46px] px-3 rounded-xl border border-line bg-bg text-sm font-semibold" />
        <button className="btn-coral" disabled={!name.trim()}>
          Tambah
        </button>
      </form>
    </Sheet>
  );
}
