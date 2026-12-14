// Ikon ilustrasi CintaQuran (digambar khusus, bukan aset pihak lain).
// Garis luar mengikuti tema lewat class .cq-ic (lihat index.css).
const PATHS: Record<string, string> = {
  "quran": "<path d=\"M5 15v24c7-3 13-3 19 1 6-4 12-4 19-1V15\" fill=\"#0F5257\"/><path d=\"M8 12c6-2 11-1 16 3v22c-5-4-10-5-16-3z\" fill=\"#FFFFFF\"/><path d=\"M40 12c-6-2-11-1-16 3v22c5-4 10-5 16-3z\" fill=\"#FFFFFF\"/><path d=\"M12 19c3-1 6-.5 8 1M12 24c3-1 6-.5 8 1M28 20c2-1.5 5-2 8-1M28 25c2-1.5 5-2 8-1\" stroke-width=\"2\"/>",
  "mic": "<rect x=\"17\" y=\"5\" width=\"14\" height=\"24\" rx=\"7\" fill=\"#FF7A59\"/><path d=\"M21 11v6\" stroke=\"#FFFFFF\" stroke-width=\"2.5\"/><path d=\"M11 22a13 13 0 0 0 26 0\"/><path d=\"M24 35v7M17 42h14\"/>",
  "repeat": "<circle cx=\"24\" cy=\"24\" r=\"18\" fill=\"#5BC0EB\"/><path d=\"M14 22a10 10 0 0 1 18-5\" stroke=\"#FFFFFF\" stroke-width=\"3\"/><path d=\"M33 11v7h-7\" stroke=\"#FFFFFF\" stroke-width=\"3\"/><path d=\"M34 26a10 10 0 0 1-18 5\" stroke=\"#FFFFFF\" stroke-width=\"3\"/><path d=\"M15 37v-7h7\" stroke=\"#FFFFFF\" stroke-width=\"3\"/>",
  "game": "<path d=\"M14 15h20a10 10 0 0 1 10 10v3a8 8 0 0 1-14 5l-2-2h-8l-2 2a8 8 0 0 1-14-5v-3a10 10 0 0 1 10-10z\" fill=\"#9B8CFF\"/><path d=\"M14 20v9M9.5 24.5h9\" stroke-width=\"3\"/><circle cx=\"32\" cy=\"22\" r=\"2.6\" fill=\"#FF7A59\"/><circle cx=\"37\" cy=\"27\" r=\"2.6\" fill=\"#F7C548\"/>",
  "trophy": "<path d=\"M15 7h18v10a9 9 0 0 1-18 0z\" fill=\"#F7C548\"/><path d=\"M15 10H9a5 5 0 0 0 6 8M33 10h6a5 5 0 0 1-6 8\"/><path d=\"M24 26v7\"/><path d=\"M16 41h16l-2-8H18z\" fill=\"#FF7A59\"/><path d=\"M24 10.5l1.6 3.2 3.4.5-2.5 2.3.6 3.4-3.1-1.6-3.1 1.6.6-3.4-2.5-2.3 3.4-.5z\" fill=\"#FFFFFF\" stroke-width=\"1.6\"/>",
  "mosque": "<path d=\"M5 41V22l2-3 2 3v19\" fill=\"#5BC0EB\"/><path d=\"M43 41V22l-2-3-2 3v19\" fill=\"#5BC0EB\"/><path d=\"M11 41V28h26v13z\" fill=\"#FFFFFF\"/><path d=\"M12 28c0-8 6-12 12-15 6 3 12 7 12 15z\" fill=\"#0F5257\"/><path d=\"M24 13V9\"/><path d=\"M26 3.8a3.2 3.2 0 1 0 0 5.4 3.8 3.8 0 0 1 0-5.4z\" fill=\"#F7C548\" stroke-width=\"1.6\"/><path d=\"M20 41v-6a4 4 0 0 1 8 0v6\" fill=\"#FF7A59\"/><path d=\"M3 41h42\"/>",
  "compass": "<circle cx=\"24\" cy=\"24\" r=\"19\" fill=\"#5BC0EB\"/><circle cx=\"24\" cy=\"24\" r=\"13.5\" fill=\"#FFFFFF\"/><path d=\"M24 11.5l4.5 12.5h-9z\" fill=\"#FF6B5B\" stroke-width=\"2\"/><path d=\"M24 36.5l-4.5-12.5h9z\" fill=\"#0F3B3E\" stroke-width=\"2\"/><circle cx=\"24\" cy=\"24\" r=\"2.2\" fill=\"#F7C548\" stroke-width=\"1.6\"/>",
  "tasbih": "<circle cx=\"18.1\" cy=\"32.7\" r=\"3.6\" fill=\"#C98A4B\" stroke-width=\"1.8\"/><circle cx=\"13.2\" cy=\"28.8\" r=\"3.6\" fill=\"#C98A4B\" stroke-width=\"1.8\"/><circle cx=\"10.4\" cy=\"23.2\" r=\"3.6\" fill=\"#C98A4B\" stroke-width=\"1.8\"/><circle cx=\"10.3\" cy=\"17.0\" r=\"3.6\" fill=\"#C98A4B\" stroke-width=\"1.8\"/><circle cx=\"13.0\" cy=\"11.3\" r=\"3.6\" fill=\"#C98A4B\" stroke-width=\"1.8\"/><circle cx=\"17.9\" cy=\"7.4\" r=\"3.6\" fill=\"#C98A4B\" stroke-width=\"1.8\"/><circle cx=\"24.0\" cy=\"6.0\" r=\"3.6\" fill=\"#C98A4B\" stroke-width=\"1.8\"/><circle cx=\"30.0\" cy=\"7.4\" r=\"3.6\" fill=\"#C98A4B\" stroke-width=\"1.8\"/><circle cx=\"34.9\" cy=\"11.3\" r=\"3.6\" fill=\"#C98A4B\" stroke-width=\"1.8\"/><circle cx=\"37.7\" cy=\"16.9\" r=\"3.6\" fill=\"#C98A4B\" stroke-width=\"1.8\"/><circle cx=\"37.6\" cy=\"23.1\" r=\"3.6\" fill=\"#C98A4B\" stroke-width=\"1.8\"/><circle cx=\"34.9\" cy=\"28.8\" r=\"3.6\" fill=\"#C98A4B\" stroke-width=\"1.8\"/><circle cx=\"30.0\" cy=\"32.6\" r=\"3.6\" fill=\"#C98A4B\" stroke-width=\"1.8\"/><path d=\"M24 35v3\"/><circle cx=\"24\" cy=\"35\" r=\"3\" fill=\"#0F5257\" stroke-width=\"1.8\"/><path d=\"M21 39h6l-1 6h-4z\" fill=\"#0F5257\" stroke-width=\"2\"/>",
  "flame": "<path d=\"M24 45c8 0 13-5 13-12 0-8-6-11-8-20-4 3-6 7-6 11-2-2-3-4-3-7-5 5-9 9-9 16 0 7 5 12 13 12z\" fill=\"#FF7A59\"/><path d=\"M24 45c-4 0-6-3-6-6 0-4 3-6 5-9 1 3 3 4 5 6 1 1 2 2 2 4 0 3-2 5-6 5z\" fill=\"#F7C548\" stroke-width=\"2\"/>",
  "star": "<path d=\"M24 5l5.5 11.5 12.5 1.5-9.2 8.6 2.4 12.4L24 33l-11.2 6 2.4-12.4L6 18l12.5-1.5z\" fill=\"#9B8CFF\"/>",
  "moon": "<path d=\"M29 6a18 18 0 1 0 13 30A15 15 0 0 1 29 6z\" fill=\"#F7C548\"/><path d=\"M38 9l1.2 2.6 2.8.4-2 2 .5 2.8-2.5-1.3-2.5 1.3.5-2.8-2-2 2.8-.4z\" fill=\"#FFFFFF\" stroke-width=\"1.5\"/>",
  "home": "<path d=\"M6 22L24 7l18 15v19a2 2 0 0 1-2 2H30V31H18v12H8a2 2 0 0 1-2-2z\" fill=\"#FF7A59\"/>",
  "user": "<path d=\"M8 43a16 16 0 0 1 32 0z\" fill=\"#5BC0EB\"/><circle cx=\"24\" cy=\"16\" r=\"9\" fill=\"#FFE0E6\"/>",
  "bell": "<path d=\"M11 33c2-3 4-6 4-13a9 9 0 0 1 18 0c0 7 2 10 4 13z\" fill=\"#F7C548\"/><path d=\"M20 38a4 4 0 0 0 8 0\"/><path d=\"M24 7V5\"/>",
  "book2": "<path d=\"M10 6h24a4 4 0 0 1 4 4v32H14a4 4 0 0 1-4-4z\" fill=\"#FF8FA3\"/><path d=\"M10 38a4 4 0 0 1 4-4h24\"/><path d=\"M18 14h12M18 20h8\"/>",
  "puzzle": "<path d=\"M8 10h11a4 4 0 1 1 8 0h11v11a4 4 0 1 0 0 8v11H27a4 4 0 1 0-8 0H8z\" fill=\"#F7C548\"/>",
  "swords": "<circle cx=\"16\" cy=\"18\" r=\"7\" fill=\"#FFE0E6\"/><circle cx=\"32\" cy=\"18\" r=\"7\" fill=\"#5BC0EB\"/><path d=\"M4 42a12 12 0 0 1 24 0z\" fill=\"#FF8FA3\"/><path d=\"M20 42a12 12 0 0 1 24 0z\" fill=\"#5BC0EB\"/>",
  "question": "<circle cx=\"24\" cy=\"24\" r=\"19\" fill=\"#D7EFEA\"/><path d=\"M18 19a6 6 0 1 1 8.5 5.4c-1.7.8-2.5 2-2.5 3.6v1\" stroke-width=\"3\"/><path d=\"M24 35v.5\" stroke-width=\"3.5\"/>",
  "hash": "<rect x=\"6\" y=\"6\" width=\"36\" height=\"36\" rx=\"10\" fill=\"#FFE0E6\"/><path d=\"M15 19h18M15 29h18M21 13l-2 22M29 13l-2 22\" stroke-width=\"2.8\"/>",
  "layers": "<path d=\"M24 6l18 9-18 9-18-9z\" fill=\"#5BC0EB\"/><path d=\"M6 24l18 9 18-9\"/><path d=\"M6 33l18 9 18-9\"/>",
  "play": "<circle cx=\"24\" cy=\"24\" r=\"19\" fill=\"#F7C548\"/><path d=\"M19 15v18l14-9z\" fill=\"#0F3B3E\"/>",
  "pause": "<circle cx=\"24\" cy=\"24\" r=\"19\" fill=\"#F7C548\"/><rect x=\"17\" y=\"15\" width=\"5\" height=\"18\" rx=\"1.5\" fill=\"#0F3B3E\"/><rect x=\"26\" y=\"15\" width=\"5\" height=\"18\" rx=\"1.5\" fill=\"#0F3B3E\"/>",
  "eye": "<path d=\"M3 24s8-13 21-13 21 13 21 13-8 13-21 13S3 24 3 24z\" fill=\"#FFFFFF\"/><circle cx=\"24\" cy=\"24\" r=\"7\" fill=\"#5BC0EB\"/><circle cx=\"24\" cy=\"24\" r=\"2.5\" fill=\"#0F3B3E\"/>",
  "search": "<circle cx=\"21\" cy=\"21\" r=\"13\" fill=\"#D7EFEA\"/><path d=\"M31 31l11 11\" stroke-width=\"4\"/>",
  "back": "<path d=\"M29 10L15 24l14 14\" stroke-width=\"4\"/>",
  "bookmark": "<path d=\"M13 6h22v36l-11-8-11 8z\" fill=\"#F7C548\"/>",
  "share": "<path d=\"M24 30V8M15 16l9-9 9 9\" stroke-width=\"3.2\"/><path d=\"M10 24v14a4 4 0 0 0 4 4h20a4 4 0 0 0 4-4V24\" stroke-width=\"3.2\"/>",
  "lock": "<rect x=\"10\" y=\"21\" width=\"28\" height=\"21\" rx=\"5\" fill=\"#F7C548\"/><path d=\"M16 21v-5a8 8 0 0 1 16 0v5\"/>",
  "check": "<circle cx=\"24\" cy=\"24\" r=\"19\" fill=\"#0F5257\"/><path d=\"M15 24l6 6 12-13\" stroke=\"#FFFFFF\" stroke-width=\"4\"/>"
};

export type IconName = keyof typeof PATHS;

export default function Icon({ name, size = 28, label, className = '' }: { name: string; size?: number; label?: string; className?: string }) {
  return (
    <svg
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={'cq-ic shrink-0 ' + className}
      dangerouslySetInnerHTML={{ __html: PATHS[name] ?? '' }}
    />
  );
}
