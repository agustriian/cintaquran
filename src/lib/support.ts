// Kontak pengembang lewat WhatsApp.
export const WA_NUMBER = '6285755643820';
export const APP_VERSION = '2.3';

export function waLink(kind: 'bantuan' | 'saran' | 'bug' | 'dukung') {
  const device = typeof navigator !== 'undefined' ? navigator.userAgent.replace(/\s+/g, ' ').slice(0, 120) : '';
  const text = {
    bantuan: 'Assalamualaikum, saya butuh bantuan soal aplikasi CintaQuran:\n\n',
    saran: 'Assalamualaikum, saya punya saran fitur untuk CintaQuran:\n\n',
    bug: `Assalamualaikum, saya menemukan masalah di CintaQuran:\n\n(ceritakan di sini)\n\n— versi ${APP_VERSION}, perangkat: ${device}`,
    dukung: 'Assalamualaikum, saya ingin mendukung pengembangan CintaQuran. Bagaimana caranya?',
  }[kind];
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`;
}
