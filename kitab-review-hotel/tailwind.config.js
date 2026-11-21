/** @type {import('tailwindcss').Config} */
const c = (v) => `rgb(var(--${v}) / <alpha-value>)`;
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: ['class'],
  theme: {
    extend: {
      colors: {
        bg: c('bg'),
        surface: c('surface'),
        surface2: c('surface2'),
        line: c('line'),
        ink: c('ink'),
        muted: c('muted'),
        primary: c('primary'),
        'primary-ink': c('primary-ink'),
        sage: c('sage'),
        soft: c('soft'),
        brown: c('brown'),
        moss: { 50: '#F3F6F0', 100: '#DCE6D3', 200: '#C2D4BA', 300: '#A8C3A0', 400: '#86A47E', 500: '#6E8B63', 600: '#557A5E', 700: '#3F5F47', 800: '#2F4D38', 900: '#1B2D22' },
        cream: { 50: '#FBF8F1', 100: '#F6F2E8', 200: '#EDE5D3', 300: '#E3D3C0' },
        cocoa: { 300: '#C9A88B', 400: '#B48F70', 500: '#A47E5F', 600: '#8A664A' },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        display: ['Fraunces', 'Georgia', 'serif'],
      },
      borderRadius: { '4xl': '2rem' },
      boxShadow: {
        card: '0 1px 2px rgb(0 0 0 / 0.04), 0 8px 24px -12px rgb(30 50 36 / 0.18)',
        float: '0 12px 32px -8px rgb(20 40 28 / 0.45)',
      },
      keyframes: {
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        up: { from: { transform: 'translateY(100%)' }, to: { transform: 'translateY(0)' } },
        fade: { from: { opacity: '0' }, to: { opacity: '1' } },
        pop: { from: { opacity: '0', transform: 'translateY(8px) scale(.98)' }, to: { opacity: '1', transform: 'none' } },
      },
      animation: {
        shimmer: 'shimmer 1.4s infinite',
        up: 'up .28s cubic-bezier(.2,.8,.2,1)',
        fade: 'fade .2s ease-out',
        pop: 'pop .25s ease-out',
      },
    },
  },
  plugins: [],
};
