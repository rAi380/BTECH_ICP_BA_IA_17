/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        base: '#0B1020',
        surface: '#151B2E',
        line: '#27304A',
        ink: '#E5E9F5',
        muted: '#8A93AD',
        indigo: {
          DEFAULT: '#6366F1',
        },
        teal: {
          DEFAULT: '#14B8A6',
        },
        amber: {
          DEFAULT: '#F59E0B',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
