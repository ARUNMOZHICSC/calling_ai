/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        jarvis: {
          black: '#05070d',
          navy: '#09111f',
          panel: '#0d1828',
          cyan: '#22d3ee',
          blue: '#3b82f6'
        }
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Space Grotesk', 'Inter', 'sans-serif']
      },
      boxShadow: {
        glow: '0 0 40px rgba(34, 211, 238, 0.12)'
      }
    }
  },
  plugins: []
};
