/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        navy: {
          950: '#070b1a',
          900: '#0b1026',
          800: '#121936',
          700: '#1a2347',
        },
        electric: {
          400: '#45e6ff',
          500: '#22d3ee',
          600: '#06b6d4',
        },
        violet: {
          500: '#8b5cf6',
          600: '#7c3aed',
        }
      },
      boxShadow: {
        glow: '0 0 40px rgba(34, 211, 238, 0.15)',
        card: '0 10px 30px rgba(0,0,0,0.25)',
      },
      backgroundImage: {
        'hero-radial': 'radial-gradient(ellipse at top, rgba(124,58,237,0.25), transparent 50%), radial-gradient(ellipse at bottom right, rgba(34,211,238,0.18), transparent 40%)',
      }
    },
  },
  plugins: [],
}
