/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        brand: {
          primary: 'var(--sw-primary)',
          'primary-hover': 'var(--sw-primary-hover)',
          'primary-soft': 'var(--sw-primary-soft)',
          secondary: 'var(--sw-secondary)',
          accent: 'var(--sw-accent)',
          'accent-soft': 'var(--sw-accent-soft)',
        },
        surface: {
          bg: 'var(--sw-bg)',
          card: 'var(--sw-surface)',
          elevated: 'var(--sw-surface-elevated)',
          border: 'var(--sw-border)',
        },
        ink: {
          primary: 'var(--sw-text)',
          muted: 'var(--sw-text-muted)',
        },
      },
      boxShadow: {
        card: '0 1px 3px 0 rgb(15 23 42 / 0.06), 0 1px 2px -1px rgb(15 23 42 / 0.04)',
        elevated: '0 10px 25px -5px rgb(15 23 42 / 0.1), 0 8px 10px -6px rgb(15 23 42 / 0.06)',
      },
    },
  },
  plugins: [],
};
