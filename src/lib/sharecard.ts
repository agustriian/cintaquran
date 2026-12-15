// Membuat gambar kartu (1080x1350) untuk dibagikan ke WhatsApp / Instagram Story.

const W = 1080, H = 1350;
const TEAL = '#0A3D41', CORAL = '#FF7A59', CREAM = '#F3F6F4';

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

/** Perkecil font sampai teks muat dalam tinggi tertentu. */
function fit(ctx: CanvasRenderingContext2D, text: string, font: (s: number) => string, start: number, min: number, maxW: number, maxH: number, lh: number) {
  let size = start;
  let lines: string[] = [];
  for (; size >= min; size -= 2) {
    ctx.font = font(size);
    lines = wrap(ctx, text, maxW);
    if (lines.length * size * lh <= maxH) break;
  }
  return { size, lines };
}

function base(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = TEAL;
  ctx.fillRect(0, 0, W, H);
  // bulan sabit samar
  ctx.save();
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(900, 170, 260, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(820, 130, 230, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // lengkung mihrab
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(90, H - 150);
  ctx.lineTo(90, 520);
  ctx.bezierCurveTo(90, 250, 300, 150, 540, 150);
  ctx.bezierCurveTo(780, 150, 990, 250, 990, 520);
  ctx.lineTo(990, H - 150);
  ctx.stroke();
  ctx.restore();
}

function footer(ctx: CanvasRenderingContext2D) {
  const x = 372, y = H - 122;
  ctx.fillStyle = CORAL;
  roundRect(ctx, x, y, 60, 60, 16);
  ctx.fill();
  ctx.save();
  ctx.translate(x + 12, y + 12);
  ctx.scale(1.5, 1.5);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke(new Path2D('M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2z'));
  ctx.stroke(new Path2D('M22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z'));
  ctx.restore();
  ctx.fillStyle = '#fff';
  ctx.font = '700 44px Outfit, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CintaQuran', x + 78, y + 46);
  ctx.textAlign = 'center';
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function deliver(canvas: HTMLCanvasElement, name: string, text: string) {
  const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  if (!blob) return;
  const file = new File([blob], name, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return;
    } catch {
      /* dibatalkan: lanjut unduh */
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}

async function ready() {
  try {
    await Promise.all([document.fonts.load('400 60px Amiri'), document.fonts.load('700 40px Outfit'), document.fonts.load('600 30px "Plus Jakarta Sans"')]);
  } catch {
    /* tetap lanjut dengan font cadangan */
  }
}

export async function shareAyatCard({ arab, arti, ref }: { arab: string; arti: string; ref: string }) {
  await ready();
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  base(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFB49E';
  ctx.font = '800 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(ref.toUpperCase(), W / 2, 290);

  // Arab
  ctx.direction = 'rtl';
  const ar = fit(ctx, arab, (s) => `400 ${s}px Amiri, serif`, 76, 34, 780, 520, 1.75);
  ctx.fillStyle = '#fff';
  ctx.font = `400 ${ar.size}px Amiri, serif`;
  let y = 400 + ar.size;
  ar.lines.forEach((l) => {
    ctx.fillText(l, W / 2, y);
    y += ar.size * 1.75;
  });
  ctx.direction = 'ltr';

  // terjemahan
  const tr = fit(ctx, `“${arti}”`, (s) => `600 ${s}px "Plus Jakarta Sans", sans-serif`, 38, 22, 760, Math.max(160, H - 230 - y), 1.45);
  ctx.fillStyle = CREAM;
  ctx.font = `600 ${tr.size}px "Plus Jakarta Sans", sans-serif`;
  y += 20;
  tr.lines.forEach((l) => {
    ctx.fillText(l, W / 2, y);
    y += tr.size * 1.45;
  });
  footer(ctx);
  await deliver(c, `cintaquran-${ref.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.png`, `${ref} — dibagikan dari CintaQuran`);
}

export async function shareProgressCard({ name, streak, hafal, xp, level }: { name: string; streak: number; hafal: number; xp: number; level: string }) {
  await ready();
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  base(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFB49E';
  ctx.font = '800 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('PERJALANAN HAFALANKU', W / 2, 300);
  ctx.fillStyle = '#fff';
  ctx.font = '700 72px Outfit, sans-serif';
  ctx.fillText(name || 'Penghafal Qur’an', W / 2, 400);
  ctx.font = '600 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = CREAM;
  ctx.fillText(level, W / 2, 455);

  const stats: [string, string][] = [
    [String(streak), 'hari beruntun'],
    [String(hafal), 'surat hafal'],
    [String(xp), 'XP'],
  ];
  stats.forEach(([n, l], i) => {
    const x = 160 + i * 280, yy = 560;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    roundRect(ctx, x - 120, yy, 240, 250, 36);
    ctx.fill();
    ctx.fillStyle = i === 0 ? CORAL : '#fff';
    ctx.font = '700 96px Outfit, sans-serif';
    ctx.fillText(n, x, yy + 140);
    ctx.fillStyle = CREAM;
    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(l, x, yy + 200);
  });
  ctx.fillStyle = CREAM;
  ctx.font = '600 32px "Plus Jakarta Sans", sans-serif';
  ['“Sebaik-baik kalian adalah orang yang', 'belajar Al-Qur’an dan mengajarkannya.”', '(HR. Bukhari)'].forEach((l, i) => ctx.fillText(l, W / 2, 960 + i * 48));
  footer(ctx);
  await deliver(c, 'cintaquran-progres.png', 'Progres hafalanku di CintaQuran');
}

const appUrl = () => (typeof location !== 'undefined' ? location.origin : 'cintaquran');

/** Kartu hasil game (skor, pesan islami, logo CintaQuran). */
export async function shareGameResult({ game, correct, total, xp, name, title, sub }: { game: string; correct: number; total: number; xp: number; name?: string; title: string; sub: string }) {
  await ready();
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  base(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFB49E';
  ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`GAME QUR'AN · ${game.toUpperCase()}`, W / 2, 270);
  if (name) {
    ctx.fillStyle = CREAM;
    ctx.font = '600 36px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(name, W / 2, 330);
  }
  // lingkaran skor
  const score = Math.round((correct / Math.max(1, total)) * 100);
  ctx.save();
  ctx.lineWidth = 34;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.arc(W / 2, 600, 200, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = CORAL;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(W / 2, 600, 200, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * score) / 100);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#fff';
  ctx.font = '700 150px Outfit, sans-serif';
  ctx.fillText(String(score), W / 2, 652);
  ctx.fillStyle = CREAM;
  ctx.font = '700 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${correct} dari ${total} benar · +${xp} XP`, W / 2, 880);
  ctx.fillStyle = '#fff';
  const t = fit(ctx, title, (s) => `700 ${s}px Outfit, sans-serif`, 66, 40, 860, 150, 1.2);
  ctx.font = `700 ${t.size}px Outfit, sans-serif`;
  let y = 975;
  t.lines.forEach((l) => {
    ctx.fillText(l, W / 2, y);
    y += t.size * 1.2;
  });
  const sb = fit(ctx, sub, (s) => `600 ${s}px "Plus Jakarta Sans", sans-serif`, 30, 22, 820, 110, 1.4);
  ctx.fillStyle = CREAM;
  ctx.font = `600 ${sb.size}px "Plus Jakarta Sans", sans-serif`;
  y += 10;
  sb.lines.forEach((l) => {
    ctx.fillText(l, W / 2, y);
    y += sb.size * 1.4;
  });
  footer(ctx);
  await deliver(c, 'cintaquran-hasil-game.png', `Alhamdulillah, nilaiku ${score} di game "${game}" CintaQuran! Yuk ikut uji hafalan, gratis: ${appUrl()}`);
}

/** Kartu prestasi (selesai hafal surat / juz, khatam). */
export async function shareAchievement({ kicker, title, arab, sub, name }: { kicker: string; title: string; arab?: string; sub: string; name?: string }) {
  await ready();
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  base(ctx);
  ctx.textAlign = 'center';
  // medali
  ctx.fillStyle = '#F7C548';
  ctx.beginPath();
  ctx.arc(W / 2, 360, 110, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = CORAL;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 70, 440);
  ctx.lineTo(W / 2 - 110, 560);
  ctx.lineTo(W / 2 - 40, 530);
  ctx.lineTo(W / 2, 470);
  ctx.moveTo(W / 2 + 70, 440);
  ctx.lineTo(W / 2 + 110, 560);
  ctx.lineTo(W / 2 + 40, 530);
  ctx.lineTo(W / 2, 470);
  ctx.fill();
  ctx.fillStyle = '#F7C548';
  ctx.beginPath();
  ctx.arc(W / 2, 360, 110, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = TEAL;
  ctx.font = '700 120px Outfit, sans-serif';
  ctx.fillText('★', W / 2, 402);
  ctx.fillStyle = '#FFB49E';
  ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(kicker.toUpperCase(), W / 2, 640);
  ctx.fillStyle = '#fff';
  const t = fit(ctx, title, (s) => `700 ${s}px Outfit, sans-serif`, 80, 44, 880, 200, 1.15);
  ctx.font = `700 ${t.size}px Outfit, sans-serif`;
  let y = 640 + t.size + 20;
  t.lines.forEach((l) => {
    ctx.fillText(l, W / 2, y);
    y += t.size * 1.15;
  });
  if (arab) {
    ctx.direction = 'rtl';
    ctx.font = '400 72px Amiri, serif';
    ctx.fillText(arab, W / 2, y + 50);
    ctx.direction = 'ltr';
    y += 110;
  }
  ctx.fillStyle = CREAM;
  const sb = fit(ctx, sub, (s) => `600 ${s}px "Plus Jakarta Sans", sans-serif`, 34, 22, 820, 140, 1.4);
  ctx.font = `600 ${sb.size}px "Plus Jakarta Sans", sans-serif`;
  y += 30;
  sb.lines.forEach((l) => {
    ctx.fillText(l, W / 2, y);
    y += sb.size * 1.4;
  });
  if (name) {
    ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(`— ${name} —`, W / 2, H - 175);
  }
  footer(ctx);
  await deliver(c, 'cintaquran-prestasi.png', `${title} — Alhamdulillah! Dicatat di CintaQuran: ${appUrl()}`);
}
