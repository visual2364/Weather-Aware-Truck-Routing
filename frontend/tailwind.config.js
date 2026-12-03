/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Plus Jakarta Sans',
          'Inter',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        brand: {
          navy: '#0F172A',
          blue: '#2563EB',
          teal: '#0D9488',
          canvas: '#F1F5F9',
          muted: '#64748B',
        },
        risk: {
          low: '#16A34A',
          moderate: '#EAB308',
          high: '#F97316',
          severe: '#DC2626',
          noTravel: '#7F1D1D',
          unknown: '#64748B',
        },
      },
    },
  },
  plugins: [],
};
