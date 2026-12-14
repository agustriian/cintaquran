/** @type {import('tailwindcss').Config} */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: v('bg'),
        card: v('card'),
        ink: v('ink'),
        muted: v('muted'),
        line: v('line'),
        teal: { DEFAULT: v('teal'), deep: v('teal-deep'), soft: v('teal-soft') },
        coral: { DEFAULT: v('coral'), soft: v('coral-soft'), ink: v('coral-ink') },
        sun: { DEFAULT: v('sun'), soft: v('sun-soft') },
        sky: { DEFAULT: v('sky'), soft: v('sky-soft') },
        lilac: { DEFAULT: v('lilac'), soft: v('lilac-soft') },
        rose: { soft: v('rose-soft') },
        danger: { DEFAULT: v('danger'), soft: v('danger-soft') },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        display: ['Outfit', 'system-ui', 'sans-serif'],
        arabic: ['Amiri', 'serif'],
        quran: ['"Amiri Quran"', 'Amiri', 'serif'],
      },
      boxShadow: {
        card: '0 6px 20px rgb(15 82 87 / 0.08)',
        coral: '0 8px 18px rgb(255 122 89 / 0.32)',
      },
      borderRadius: { '4xl': '2rem' },
    },
  },
  plugins: [],
};
