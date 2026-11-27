/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        solari: {
          DEFAULT: '#F59E0B',
          gold: '#F2A900',
          ivory: '#FEF3C7',
        },
        umbri: {
          DEFAULT: '#A855F7',
          violet: '#9B30FF',
          obsidian: '#160B24',
        },
        terra: {
          DEFAULT: '#10B981',
          emerald: '#22E07B',
          bark: '#452715',
        },
        aether: {
          DEFAULT: '#06B6D4',
          cyan: '#00BFFF',
          indigo: '#1E1B4B',
        },
        nexus: {
          void: '#070913',
          panel: '#0D1224',
          card: '#131A33',
          border: '#1E294B',
        },
      },
      fontFamily: {
        display: ['"Cinzel"', '"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      animation: {
        'pulse-slow': 'pulse 3.2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'float-gentle': 'floatGentle 4s ease-in-out infinite',
      },
      keyframes: {
        floatGentle: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-5px)' },
        },
      },
    },
  },
  plugins: [],
};
