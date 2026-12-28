/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          navy: '#0B1F3A',
          navyLight: '#142F54',
          emerald: '#10B981',
          emeraldDark: '#059669',
          surface: '#F4F6FA',
          ink: '#0F172A',
          muted: '#64748B',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 4px 20px -4px rgba(11, 31, 58, 0.08)',
        card: '0 2px 12px -2px rgba(11, 31, 58, 0.06)',
        nav: '0 -6px 24px -8px rgba(11, 31, 58, 0.12)',
      },
      padding: {
        safe: 'env(safe-area-inset-bottom)',
      },
    },
  },
  plugins: [],
};
