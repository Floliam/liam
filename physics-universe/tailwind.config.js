/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        space: { 950: '#05060f', 900: '#0a0c1d', 800: '#11142b', 700: '#1a1e3d', 600: '#262b52' },
        neon: { blue: '#5b8cff', violet: '#9b6bff', cyan: '#3ee0ff', pink: '#ff5fd2', green: '#3ef0a8', amber: '#ffc14d', red: '#ff6b81' },
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(124,140,255,.25), 0 8px 32px -8px rgba(91,140,255,.35)',
      },
    },
  },
  plugins: [],
};
